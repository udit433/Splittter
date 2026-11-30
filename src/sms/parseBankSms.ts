// Reads a bank debit SMS in any of the common Indian bank wordings: amount, account, date and payee.
// Built to not miss a debit: unknown payee or no date still gives a payment (the receive date is used then).

export type BankTxn = {
  source: 'ICICI_CC' | 'ICICI_UPI' | 'SBI_UPI' | 'OTHER'; // ICICI_UPI / SBI_UPI = any debit from that bank account
  amount: number;
  account: string | null; // masked card/account digits as shown in the SMS
  date: string | null; // YYYY-MM-DD, null when the SMS has no date
  merchantRaw: string;
  ref: string | null; // UPI / IMPS reference (same as on the bank statement), when the SMS has one
};

// The phone-side filter (modules/bank-sms SmsReceiver.kt) uses these four too; a test keeps them in sync.
// No "/" inside them: they are copied as-is into Kotlin raw strings.
export const DEBIT_WORD = /\b(?:debited|debit|spent|sent|paid|withdrawn|deducted|purchase|txn of|transaction of)\b/i;
export const NOT_A_DEBIT =
  /\b(?:otp|one time password|will be debited|to be debited|is due|declined|failed|unsuccessful|reversed|refunded|received|requested|credited to your)\b/i;
// A masked account or card number ("XX1234", "A/C *5678", "ending 1234", "Card 1234"): bank SMS have one, shop receipts don't.
export const BANK_MARK = /(?:^|[^a-z0-9])[x*]+\d{3,6}|ending\s*(?:with\s*)?\d{4}|card\s*(?:no\.?\s*)?\d{4}/i;
export const AMOUNT = /(?:\b(?:rs\.?|inr)|₹)\s*(\d[\d,]*(?:\.\d{1,2})?)|\bdebited by\s*(\d[\d,]*(?:\.\d{1,2})?)/i;

// "Avl Lmt: Rs 30,565.10", "Avl Bal Rs 1,000.00", "Avl bal:INR 5,000.00": removed before taking the amount.
const BALANCE = /\b(?:avl\.?|avbl\.?|available)\s*(?:bal(?:ance)?|lmt|limit)\b[^0-9]{0,12}\d[\d,]*(?:\.\d+)?/gi;
// "Refno 1111…", "Ref no", "Ref", "reference number is", "RRN:", "UPI:1111…", "UPI/P2M/1111…/".
const REF = /\b(?:ref(?:erence)?\s*(?:no|number)?\.?\s*(?:is)?|rrn|upi)\s*[:.]?\s*(\d{6,})|UPI\/P2[AM]\/(\d{6,})/i;
const ACCOUNT = /(?:^|[^a-z0-9])[x*]+(\d{3,6})|ending\s*(?:with\s*)?(\d{4})|card\s*(?:no\.?\s*)?(\d{4})/i;

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const DATES: [RegExp, (m: RegExpExecArray) => [string, number, string]][] = [
  // 2026-11-27
  [/\b(\d{4})-(\d{2})-(\d{2})\b/, (m) => [m[3], Number(m[2]), m[1]]],
  // 28-Nov-26, 21Sep26, 27-NOV-2026, 27 Nov 26
  [new RegExp(`\\b(\\d{1,2})[-\\s]?(${MONTHS.join('|')})[a-z]*[-\\s,]*(\\d{4}|\\d{2})\\b`, 'i'), (m) => [m[1], MONTHS.indexOf(m[2].toLowerCase()) + 1, m[3]]],
  // 27/11/26, 27-11-2026 (day first)
  [/\b(\d{1,2})[/-](\d{1,2})[/-](\d{4}|\d{2})\b/, (m) => [m[1], Number(m[2]), m[3]]],
];

// Payee, tried in order; the first match wins.
const PAYEE: RegExp[] = [
  /;\s*(.+?)\s+credited\b/i, // "…; SWIGGY INSTAMAR credited."
  /\btrf to\s+(.+?)\s+Ref\s*no\b/i, // "trf to SWIGGY INSTAMART Refno"
  /\bto VPA\s+\S+\s+(.+?)\s+on\b/i, // "to VPA swiggy@icici SWIGGY on"
  /\bUPI\/P2[AM]\/\d+\/([^/]+?)(?=\/|\s+Not\b|\s*$)/i, // "UPI/P2M/1234/ZEPTO MARKETPLACE Not you?"
  /\bat\s+(.+?)(?=\s+on\s|\.\s|\.$|\s+Avl\b|\s+Not\b|$)/i, // "at PYU*MYNTRA DESI." / "At AMAZON On 2026-…"
  /\btowards\s+(.+?)(?=\s+via\b|\s+on\s|\s+mandate\b|\.\s|\.$|$)/i, // "towards Google Play via UPI AutoPay"
  /\bInfo:?\s*(.+?)(?=\.\s|\.$|\s+Avl\b|$)/i, // "Info: ACH D- NACH-…."
  /\b(?:sent|paid)\b.*?\bto\s+(.+?)(?=\s+on\s|\.UPI|\.\s|\s+Ref\b|$)/i, // "Sent Rs.450 From … To RAMESH KUMAR On"
  /\d{1,2}-[a-z]{3}-\d{2}\s+on\s+(.+?)\.\s*Avl\b/i, // ICICI card, older: "on 16-Nov-26 on ZEPTO MARKETPLA. Avl"
];

function dateOf(body: string): string | null {
  for (const [re, parts] of DATES) {
    const m = re.exec(body);
    if (!m) continue;
    const [day, month, year] = parts(m);
    if (month < 1 || month > 12 || Number(day) < 1 || Number(day) > 31) continue;
    const yyyy = year.length === 2 ? `20${year}` : year;
    return `${yyyy}-${String(month).padStart(2, '0')}-${day.padStart(2, '0')}`;
  }
  return null;
}

function sourceOf(body: string): BankTxn['source'] {
  const card = /\bcard\b/i.test(body) && !/\bdebit card\b/i.test(body);
  // Not a UPI id like "swiggy@icici".
  if (/(?:^|[^@\w.])icici\b/i.test(body)) return card ? 'ICICI_CC' : 'ICICI_UPI';
  if (/(?:^|[^@\w.])(?:sbi|state bank)\b/i.test(body)) return card ? 'OTHER' : 'SBI_UPI';
  return 'OTHER';
}

export function parseBankSms(body: string): BankTxn | null {
  if (!DEBIT_WORD.test(body) || NOT_A_DEBIT.test(body) || !BANK_MARK.test(body)) return null;
  const a = AMOUNT.exec(body.replace(BALANCE, ''));
  if (!a) return null;
  const amount = Number((a[1] ?? a[2]).replace(/,/g, ''));
  if (!(amount > 0)) return null;
  const acct = ACCOUNT.exec(body);
  const payee = PAYEE.map((re) => re.exec(body)?.[1]?.trim()).find((x) => x);
  const ref = REF.exec(body);
  return {
    source: sourceOf(body),
    amount,
    account: acct ? (acct[1] ?? acct[2] ?? acct[3]) : null,
    date: dateOf(body),
    merchantRaw: payee || 'Unknown payee',
    ref: ref ? (ref[1] ?? ref[2]) : null,
  };
}
