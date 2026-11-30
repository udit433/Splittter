// Finds the captured cart (or order page) a bank payment was for. Captures are raw screen text saved by
// modules/screen-reader; the LLM then reads the best candidate and its total is checked against the SMS.

import { groupIndian } from '../summary/money';

export type Capture = { packageName: string; file: string; savedAt: number; text: string };

/** Merchant id (src/sms/merchantKeywords.ts) → the app it was captured in. */
export const MERCHANT_APPS: Record<string, string> = {
  instamart: 'in.swiggy.android',
  swiggy: 'in.swiggy.android',
  zomato: 'com.application.zomato',
  zepto: 'com.zeptoconsumerapp',
  blinkit: 'com.grofers.customerapp',
  flipkart: 'com.flipkart.android',
  ownly: 'com.ownly.customer',
};

const MIN = 60_000;
const BEFORE_MS = 60 * MIN; // carts captured up to an hour before paying
const AFTER_MS = 24 * 60 * MIN; // order pages opened later that day (any later day if they show the paid amount)
const GAP_MS = 5 * MIN; // a longer pause starts a new session
const MAX_SNAPSHOTS = 8; // keeps the LLM request small

/** True when the text shows ₹<amount> (with or without paise and Indian commas). */
export function showsAmount(text: string, amount: number): boolean {
  const rupees = Math.floor(amount);
  const paise = Math.round((amount - rupees) * 100);
  const whole = String(rupees);
  const withCommas = groupIndian(rupees);
  const num = whole === withCommas ? whole : `(?:${whole}|${withCommas})`;
  const decimals = paise === 0 ? '(?:\\.00?)?' : paise % 10 === 0 ? `\\.${paise / 10}0?` : `\\.${String(paise).padStart(2, '0')}`;
  return new RegExp(`₹\\s?${num}${decimals}(?![\\d.,]*\\d)`).test(text);
}

// "cart-<ts>.txt" → "cart"; "<order id>-<ts>.txt" → the order id; "screen-<ts>.txt" → "screen".
const sessionKey = (file: string) => file.replace(/\.txt$/, '').replace(/-\d+$/, '');

/**
 * The capture sessions that may hold this payment's items, best first: sessions showing the paid amount
 * (order pages, then carts), then carts closest before the payment, then later order pages.
 * Each session = its snapshots' texts.
 */
export function cartCandidates(
  payment: { merchant: string | null; receivedAt: number; amount: number; timeKnown?: boolean },
  captures: readonly Capture[]
): string[][] {
  const pkg = payment.merchant ? MERCHANT_APPS[payment.merchant] : undefined;
  if (!pkg) return [];
  // A statement payment has a date but no time: search that whole day (and the next, for order pages).
  const dayStart = new Date(payment.receivedAt).setHours(0, 0, 0, 0);
  const from = payment.timeKnown === false ? dayStart : payment.receivedAt - BEFORE_MS;
  const to = payment.timeKnown === false ? dayStart + 2 * AFTER_MS : payment.receivedAt + AFTER_MS;
  const mine = captures
    .filter((c) => c.packageName === pkg && !c.file.startsWith('last-skipped') && c.savedAt >= from)
    .sort((a, b) => a.savedAt - b.savedAt);

  const sessions: { key: string; end: number; texts: string[] }[] = [];
  for (const c of mine) {
    const key = sessionKey(c.file);
    const last = sessions.at(-1);
    if (last && last.key === key && c.savedAt - last.end <= GAP_MS) {
      if (!last.texts.includes(c.text)) last.texts.push(c.text);
      last.end = c.savedAt;
    } else {
      sessions.push({ key, end: c.savedAt, texts: [c.text] });
    }
  }

  // An order page showing the amount is what was actually charged (after out-of-stock removals), and
  // lists every item; the last cart snapshot before paying is often just its bill.
  const rank = (s: (typeof sessions)[number]) => {
    const paid = s.texts.some((t) => showsAmount(t, payment.amount));
    return [paid ? 0 : 1, paid && s.key !== 'cart' ? 0 : 1, s.end <= payment.receivedAt ? 0 : 1, Math.abs(payment.receivedAt - s.end)];
  };
  const byRank = (a: number[], b: number[]) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2] || a[3] - b[3];
  return sessions
    .filter((s) => s.end <= to || s.texts.some((t) => showsAmount(t, payment.amount)))
    .map((s) => ({ s, r: rank(s) }))
    .sort((a, b) => byRank(a.r, b.r))
    .map(({ s }) => s.texts.slice(-MAX_SNAPSHOTS));
}

/** Why the captured bill can't be trusted for this payment, or null when its total matches. */
export function amountIssue(billTotal: number | null, paid: number): string | null {
  if (billTotal === null) return 'No total found on the cart';
  if (Math.abs(billTotal - paid) <= 1) return null;
  return `Cart total ₹${billTotal} is not the ₹${paid} paid`;
}
