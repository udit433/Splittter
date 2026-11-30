// How payments are named on screen (Payments, Spending).
export const SOURCE: Record<string, string> = { ICICI_CC: 'ICICI card', ICICI_UPI: 'ICICI UPI', SBI_UPI: 'SBI UPI', OTHER: 'Bank', MANUAL: 'Added by you' };

// "instamart" → "Instamart"; an unknown payee as the bank wrote it, "AMAZON PAY" → "Amazon Pay".
export const titleCase = (s: string) => s.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
/** "2026-11" → "November". */
export const monthName = (ym: string) => MONTHS[Number(ym.slice(5, 7)) - 1];
/** "2026-11-23" → "23 Nov". */
export const dayLabel = (ymd: string) => `${Number(ymd.slice(8))} ${monthName(ymd).slice(0, 3)}`;

/** The owner's name for the payee as typed, else the app's or bank's name. */
export const payeeLabel = (p: { payeeName: string | null; merchant: string | null; merchantRaw: string }) =>
  p.payeeName ?? titleCase(p.merchant ?? p.merchantRaw);
