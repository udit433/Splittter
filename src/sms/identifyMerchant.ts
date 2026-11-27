import { MERCHANT_KEYWORDS } from './merchantKeywords';

/** Longest keyword contained in the (case-insensitive) payee name wins, e.g. INSTAMAR beats SWIGGY. */
export function identifyMerchant(merchantRaw: string, keywords: Record<string, string> = MERCHANT_KEYWORDS): string | null {
  const upper = merchantRaw.toUpperCase();
  const match = Object.keys(keywords)
    .filter((kw) => upper.includes(kw.toUpperCase()))
    .sort((a, b) => b.length - a.length)[0];
  return match ? keywords[match] : null;
}
