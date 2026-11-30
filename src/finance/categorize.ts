// Picks a payment's spending category: the owner's saved pick for that payee first, then the brand table.
import { BRAND_KEYWORDS } from './brandKeywords';

export type Payee = { merchantRaw: string; vpa: string | null };

const clean = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]+/g, ' ').trim();

/** Identifies a payee for saved picks: the UPI id when known (stable), else the cleaned payee name. */
export function payeeKey(p: Payee): string {
  return p.vpa ? `vpa:${p.vpa.toLowerCase().replace(/\s+/g, '')}` : `name:${clean(p.merchantRaw)}`;
}

const KEYWORDS = Object.entries(BRAND_KEYWORDS)
  .map(([kw, category]) => ({ kw: clean(kw), category }))
  .sort((a, b) => b.kw.length - a.kw.length);

/** `learned` = the owner's saved pick for a payee key (src/data/payeeCategories.ts), or null. */
export function categorize(p: Payee, learned: (key: string) => string | null): string | null {
  const saved = learned(payeeKey(p));
  if (saved) return saved;
  const text = ` ${clean(`${p.merchantRaw} ${p.vpa ?? ''}`)} `;
  const hit = KEYWORDS.find(({ kw }) => text.includes(kw.length <= 5 ? ` ${kw} ` : ` ${kw}`));
  return hit?.category ?? null;
}
