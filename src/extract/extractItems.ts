// Turns captured cart/order screen text into a clean item list using a (free) LLM behind any
// OpenAI-compatible chat endpoint (Gemini, Groq, OpenRouter), then checks the answer against the bill.

import { applyKnownItems, type KnownItem } from '../data/knownItems.ts';
import { parseCategory, type Category } from '../items/categories.ts';

export type ExtractedItem = { name: string; quantity: number; price: number; category: string | null }; // price = line total charged
export type Extraction = {
  items: ExtractedItem[];
  itemTotal: number | null; // bill's item subtotal after item discounts
  statedItemCount: number | null; // e.g. "5 items" shown on screen
  finalAmount: number | null; // what was/will be paid; should match the bank SMS
};

function systemPrompt(categories: readonly Category[], known: readonly KnownItem[]) {
  const examples = known.length
    ? `\nThe owner has classified these items; use the same category for the same or a very similar item:\n${known
        .map((k) => `${k.name} → ${k.category}`)
        .join('\n')}\n`
    : '';
  return `You read text captured from an Android shopping or food-delivery app screen (accessibility text, top to bottom).
It may hold several overlapping scroll snapshots of the same screen; an item seen in more than one snapshot counts once.
Extract ONLY the items actually in this cart or order. Ignore recommendations, "add to cart"/"add item" suggestions, deals, coupons, tips, donations and ads.
Per item: name; quantity = units ordered (default 1); price = amount charged for that line after item discounts (selling price, not the struck-out MRP).
Text wrapped in ~~ ~~ was shown struck through on screen (an original price before discount): never use it as the price.
category = the one id below that best says what the item IS (not every ingredient in it):
${categories.map((c) => `${c.id}: ${c.name}`).join('\n')}
Cooked dishes go by their main meat, fish or egg if they have one (chicken shawarma → chicken, egg roll → eggs); cakes, sweets and puddings → desserts (tiramisu → desserts); other cooked food → veg-meal. Milkshakes and cold coffee → milk.
${examples}itemTotal = the bill's item subtotal after item discounts (e.g. "Item Total", "Items total", "Item Bill", "Selling price"), else null.
statedItemCount = the item count the screen states (e.g. "5 items"), else null.
finalAmount = the amount actually paid or to pay after all fees and discounts (e.g. "To Pay", "Paid", "Grand Total", "Bill Total", "Total amount"); if a later "Paid" amount follows discounts, use it. Else null.
Reply with JSON only, no prose:
{"items":[{"name":string,"quantity":number,"price":number,"category":string}],"itemTotal":number|null,"statedItemCount":number|null,"finalAmount":number|null}`;
}

const PHONE = /(\+91[\s-]?)?\b[\dX]{10}\b/g;

/** Shrinks screen snapshots before sending: drops blank/repeated lines, masks phone numbers. */
export function prepareScreenText(snapshots: string[]): string {
  const clean = snapshots.map((s) =>
    s
      .split('\n')
      .map((l) => l.trim())
      .filter((l, i, all) => l !== '' && l !== all[i - 1])
      .join('\n')
      .replace(PHONE, '[phone]')
  );
  return clean.length === 1 ? clean[0] : clean.map((s, i) => `--- snapshot ${i + 1} ---\n${s}`).join('\n');
}

export function parseExtraction(content: string, categories: readonly Category[]): Extraction {
  const json = JSON.parse(content.slice(content.indexOf('{'), content.lastIndexOf('}') + 1));
  if (!Array.isArray(json.items)) throw new Error(`Model reply has no items list: ${content.slice(0, 200)}`);
  const num = (v: unknown) => (typeof v === 'number' ? v : null);
  return {
    items: json.items.map((i: Record<string, unknown>) => ({
      name: String(i.name),
      quantity: Number(i.quantity ?? 1),
      price: Number(i.price),
      category: parseCategory(categories, i.category),
    })),
    itemTotal: num(json.itemTotal),
    statedItemCount: num(json.statedItemCount),
    finalAmount: num(json.finalAmount),
  };
}

/** The model can miss items that were scrolled off-screen; the bill tells us when that happened. */
export function checkExtraction(e: Extraction): { complete: boolean; issues: string[] } {
  const issues: string[] = [];
  if (e.items.length === 0) issues.push('no items found');
  const sum = e.items.reduce((s, i) => s + i.price, 0);
  if (e.itemTotal !== null && Math.abs(sum - e.itemTotal) > 1) issues.push(`items add up to ₹${sum}, bill says ₹${e.itemTotal}`);
  const units = e.items.reduce((s, i) => s + i.quantity, 0);
  if (e.statedItemCount !== null && e.statedItemCount !== e.items.length && e.statedItemCount !== units) {
    issues.push(`found ${e.items.length} items, screen says ${e.statedItemCount}`);
  }
  return { complete: issues.length === 0, issues };
}

type FetchFn = (url: string, init: { method: string; headers: Record<string, string>; body: string }) => Promise<{
  ok: boolean;
  status?: number;
  json(): Promise<any>;
  text(): Promise<string>;
}>;

// Gemini's free tier often answers 503 "high demand" (Google's capacity, not our quota): wait and
// retry the same model. 429 = that model's quota is used up: go straight to the next model.
const BUSY = new Set([500, 502, 503, 504]);
const RETRY_WAITS_MS = [2000, 5000];

type ExtractOptions = { categories: readonly Category[]; known: readonly KnownItem[] };
type UserContent = string | ({ type: 'text'; text: string } | { type: 'image_url'; image_url: { url: string } })[];

const PHOTO_NOTE = 'You are given a photo or screenshot of a bill or order instead of screen text; read it the same way.\n';

/** `models` are tried in order; the first that answers wins. */
export function createItemExtractor(opts: {
  apiKey: string;
  models: string[];
  baseUrl: string;
  fetchFn?: FetchFn;
  sleep?: (ms: number) => Promise<void>;
}) {
  const fetchFn = opts.fetchFn ?? (fetch as unknown as FetchFn);
  const sleep = opts.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  return {
    /**
     * `categories` = built-in plus added ones (listCategories). `known` = items the owner classified by
     * hand: sent as examples, and their category always wins.
     */
    async extract(packageName: string, snapshots: string[], o: ExtractOptions): Promise<Extraction> {
      return ask(systemPrompt(o.categories, o.known), `App: ${packageName}\n\n${prepareScreenText(snapshots)}`, o);
    },

    /** A bill photo or screenshot (no cart was captured). `base64` = the image bytes, no data-URL prefix. */
    async extractImage(base64: string, mimeType: string, o: ExtractOptions): Promise<Extraction> {
      return ask(
        PHOTO_NOTE + systemPrompt(o.categories, o.known),
        [
          { type: 'text', text: 'The bill:' },
          { type: 'image_url', image_url: { url: `data:${mimeType};base64,${base64}` } },
        ],
        o
      );
    },
  };

  async function ask(system: string, user: UserContent, { categories, known }: ExtractOptions): Promise<Extraction> {
    const body = (model: string) =>
      JSON.stringify({
        model,
        temperature: 0,
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: user },
        ],
      });
    const errors: string[] = [];
    for (const model of opts.models) {
      let error = '';
      let nextModel = false;
      for (let attempt = 0; attempt <= RETRY_WAITS_MS.length && !nextModel; attempt++) {
        if (attempt > 0) await sleep(RETRY_WAITS_MS[attempt - 1]);
        let res;
        try {
          res = await fetchFn(`${opts.baseUrl}/chat/completions`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${opts.apiKey}`, 'Content-Type': 'application/json' },
            body: body(model),
          });
        } catch (e) {
          error = `${model}: ${(e as Error).message}`; // network error / timeout: retry
          continue;
        }
        if (res.ok) {
          const e = parseExtraction((await res.json()).choices[0].message.content, categories);
          return { ...e, items: applyKnownItems(e.items, known) };
        }
        error = `${model}: ${res.status} ${(await res.text()).slice(0, 300)}`;
        if (res.status === 429) nextModel = true;
        else if (!BUSY.has(res.status ?? 0)) throw new Error(`LLM request failed: ${[...errors, error].join(' | ')}`);
      }
      errors.push(error);
    }
    throw new Error(`LLM request failed: ${errors.join(' | ')}`);
  }
}
