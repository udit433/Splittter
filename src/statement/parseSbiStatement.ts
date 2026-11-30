// Reads the text of an SBI account statement PDF (the one SBI's WhatsApp banking sends): one entry per row.
// Works on the text with or without line breaks: rows are found by their two leading dates, and each row has
// one "amount balance" pair (anywhere in it). Page headers/footers are removed first (a row can continue on the next page).

export type StatementRow = {
  date: string; // YYYY-MM-DD
  kind: 'debit' | 'credit';
  amount: number;
  balance: number;
  ref: string | null; // UPI / IMPS / card reference: the same one bank SMS and UPI apps show
  payee: string; // as SBI prints it (UPI names are cut to 8 characters)
  vpa: string | null; // UPI id, often cut short
  selfTransfer: boolean; // to an account in my own name
  description: string;
};
export type SbiStatement = { holder: string; account: string; rows: StatementRow[]; unread: number }; // unread = rows with no amounts found

const HEADER = /Statement of\s+(?:(?:Mr|Ms|Mrs|Miss|Dr)\.?\s+)?(.+?)\s*\(A\/c-\s*[x*]*(\d+)\)/i;
const PAGE_NOISE = [
  /\*+\s*This is computer generated statement and does not require a signature\.?\s*\*+/gi,
  /Statement of .*? between \d{2}\/\d{2}\/\d{4} to \d{2}\/\d{2}\/\d{4}/gi,
  /Txn Date\s+Value Date\s+Description\s+Debit\s+Credit\s+Balance/gi,
  /\*+\s*End of Statement\s*\*+/gi,
];
const ROW_START = /(\d{2})-(\d{2})-(\d{4})\s+\d{2}-\d{2}-\d{4}\s+/g;
const AMOUNTS = /(\d[\d,]*\.\d{2})\s+(\d[\d,]*\.\d{2})/;
const BRANCH = /\s+(?:\d{10,}\s+)?AT\s+\d{5}\b.*$/; // "   0011111111111 AT 01234 SOME BRANCH CITY"

const num = (s: string) => Number(s.replace(/,/g, ''));
const digits = (s: string) => s.replace(/\D/g, '');
const squash = (s: string) => s.replace(/\s+/g, ' ').trim();

function payeeOf(desc: string): { ref: string | null; payee: string; vpa: string | null } {
  // UPI/DR/<reference>/<payee>[/<bank>/<UPI id>/…]: only the payee is needed, the rest may be missing.
  const upi = /UPI\/(?:DR|CR)\/([\d\s]+)\/([^/]*)(?:\/[^/]*(?:\/([^/]*))?)?/.exec(desc.replace(BRANCH, ''));
  if (upi) return { ref: digits(upi[1]), payee: squash(upi[2]) || 'Unknown payee', vpa: upi[3]?.replace(/\s+/g, '') || null };
  const imps = /IMPS\/([\d\s]+)\/([^/]*)\//.exec(desc);
  if (imps) return { ref: digits(imps[1]), payee: squash(imps[2]), vpa: null };
  const own = /DIRECT DR\s+\d+\s+OF\s+(?:(?:Mr|Ms|Mrs|Miss|Dr)\.?\s+)?(.+?)(?:\s+AT\s+\d{5}\b|$)/i.exec(desc);
  if (own) return { ref: null, payee: squash(own[1]), vpa: null };
  const card = /POS\s+ATM\s+PURCH\s+\S+\s+(\d{12})\s*(\S+)/i.exec(desc);
  if (card) return { ref: card[1], payee: card[2], vpa: null };
  const rest = desc.replace(BRANCH, '').replace(/^(?:WDL|DEP)\s+TFR\s+/i, '');
  return { ref: null, payee: squash(rest) || 'Unknown payee', vpa: null };
}

// "RAVI KUM" (UPI, cut short) / "RAVI KUMAR" (transfer) vs holder "RAVI KUMAR": same first name, surname starting alike.
function isOwnName(payee: string, holder: string): boolean {
  const [first, last = ''] = payee.toUpperCase().split(' ');
  const [hFirst, hLast = ''] = holder.toUpperCase().split(' ');
  return first === hFirst && last.length >= 2 && hLast.slice(0, 2) === last.slice(0, 2);
}

export function parseSbiStatement(text: string): SbiStatement | null {
  const head = HEADER.exec(text);
  if (!head) return null;
  const holder = squash(head[1]);
  let body = text;
  for (const re of PAGE_NOISE) body = body.replace(re, ' ');
  body = squash(body);

  const starts = [...body.matchAll(ROW_START)];
  const rows: StatementRow[] = [];
  let unread = 0;
  let prevBalance: number | null = null;
  starts.forEach((m, i) => {
    const segment = body.slice(m.index! + m[0].length, starts[i + 1]?.index ?? body.length);
    const a = AMOUNTS.exec(segment);
    if (!a) return unread++;
    // The amounts can sit mid-description when the PDF reader orders text by position: the row is both sides.
    const description = squash(`${segment.slice(0, a.index)} ${segment.slice(a.index + a[0].length)}`);
    const amount = num(a[1]);
    const balance = num(a[2]);
    const kind: StatementRow['kind'] =
      prevBalance !== null ? (balance < prevBalance ? 'debit' : 'credit') : /^DEP\b|\/CR\//i.test(description) ? 'credit' : 'debit';
    prevBalance = balance;
    const p = payeeOf(description);
    rows.push({
      date: `${m[3]}-${m[2]}-${m[1]}`,
      kind,
      amount,
      balance,
      ...p,
      selfTransfer: kind === 'debit' && isOwnName(p.payee, holder),
      description,
    });
  });
  return rows.length ? { holder, account: head[2], rows, unread } : null;
}
