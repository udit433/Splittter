export type BankTxn = {
  source: 'ICICI_CC' | 'ICICI_UPI' | 'SBI_UPI';
  amount: number;
  account: string; // masked card/account digits as shown in the SMS
  date: string; // YYYY-MM-DD
  merchantRaw: string;
};

const MONTHS: Record<string, string> = {
  Jan: '01', Feb: '02', Mar: '03', Apr: '04', May: '05', Jun: '06',
  Jul: '07', Aug: '08', Sep: '09', Oct: '10', Nov: '11', Dec: '12',
};

// Every pattern captures: amount, account, day, month (Jan…), 2-digit year, merchant.
const PATTERNS: { source: BankTxn['source']; re: RegExp; order: [number, number, number, number, number, number] }[] = [
  {
    // "INR 281.00 spent using ICICI Bank Card XX1234 on 16-Nov-26 on ZEPTO MARKETPLA. Avl Limit: ..."
    source: 'ICICI_CC',
    re: /^INR ([\d,]+\.\d{2}) spent using ICICI Bank Card XX(\d+) on (\d{1,2})-([A-Za-z]{3})-(\d{2}) on (.+?)\. Avl Limit/,
    order: [1, 2, 3, 4, 5, 6],
  },
  {
    // "ICICI Bank Acct XX123 debited for Rs 238.00 on 14-Nov-26; SWIGGY INSTAMAR credited. UPI:..."
    source: 'ICICI_UPI',
    re: /^ICICI Bank Acct XX(\d+) debited for Rs ([\d,]+\.\d{2}) on (\d{1,2})-([A-Za-z]{3})-(\d{2}); (.+?) credited\./,
    order: [2, 1, 3, 4, 5, 6],
  },
  {
    // "Dear UPI user A/C X1234 debited by 211.00 on date 21Sep26 trf to SWIGGY INSTAMART Refno ..."
    source: 'SBI_UPI',
    re: /^Dear UPI user A\/C X(\d+) debited by ([\d,]+(?:\.\d{1,2})?) on date (\d{1,2})([A-Za-z]{3})(\d{2}) trf to (.+?) Refno/,
    order: [2, 1, 3, 4, 5, 6],
  },
];

export function parseBankSms(body: string): BankTxn | null {
  for (const { source, re, order } of PATTERNS) {
    const m = re.exec(body);
    if (!m) continue;
    const [amount, account, day, mon, yy, merchant] = order.map((i) => m[i]);
    return {
      source,
      amount: Number(amount.replace(/,/g, '')),
      account,
      date: `20${yy}-${MONTHS[mon]}-${day.padStart(2, '0')}`,
      merchantRaw: merchant.trim(),
    };
  }
  return null;
}
