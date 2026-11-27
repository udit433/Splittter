// Payments (from bank SMS), their splits, and the summary periods closed with "Settle now".
import type { ExtractedItem } from '../extract/extractItems';
import { identifyMerchant } from '../sms/identifyMerchant';
import { toPayments, type BankSms, type Payment } from '../sms/payments';
import { rupees } from '../summary/money';
import type { Db } from './db';

export const KEEP_MS = 183 * 86_400_000; // 6 months; older payments, splits and periods are deleted

export type Draft = { items: ExtractedItem[]; issues: string[]; from: 'cart' | 'photo' | 'none' };
export type PaymentStatus = 'new' | 'split' | 'ignored';
export type PaymentSource = Payment['source'] | 'MANUAL'; // MANUAL = added by hand (no SMS came)
export type StoredPayment = Omit<Payment, 'source'> & { source: PaymentSource; status: PaymentStatus; draft: Draft | null };
export type Share = { personId: number | null; name: string; amount: number };
export type Split = { groupName: string | null; items: ExtractedItem[]; shares: Share[]; settled: boolean };
export type GroupSummary = {
  groupName: string;
  total: number;
  people: { name: string; amount: number }[];
  payments: { paymentId: string; payee: string; amount: number; receivedAt: number; items: ExtractedItem[] }[];
};

type PaymentRow = {
  id: string;
  received_at: number;
  source: PaymentSource;
  amount: number;
  date: string;
  merchant_raw: string;
  merchant: string | null;
  status: PaymentStatus;
  draft: string | null;
};

const toStored = (r: PaymentRow): StoredPayment => ({
  id: r.id,
  receivedAt: r.received_at,
  source: r.source,
  amount: r.amount,
  date: r.date,
  merchantRaw: r.merchant_raw,
  merchant: r.merchant,
  status: r.status,
  draft: r.draft ? JSON.parse(r.draft) : null,
});
const paise = (n: number) => Math.round(n * 100);

/** Adds debit SMS not seen before (and not older than 6 months); returns how many were added. */
export function importPayments(db: Db, messages: readonly BankSms[], now: number): number {
  let added = 0;
  db.transaction(() => {
    for (const p of toPayments(messages)) {
      if (p.receivedAt < now - KEEP_MS) continue;
      if (db.all('SELECT 1 FROM payments WHERE id = ?', [p.id]).length) continue;
      db.run(
        'INSERT INTO payments (id, received_at, source, amount, date, merchant_raw, merchant) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [p.id, p.receivedAt, p.source, p.amount, p.date, p.merchantRaw, p.merchant]
      );
      added++;
    }
    // Payees not recognised when imported may be now (keywords are added over time).
    for (const r of db.all<{ id: string; merchant_raw: string }>('SELECT id, merchant_raw FROM payments WHERE merchant IS NULL')) {
      const merchant = identifyMerchant(r.merchant_raw);
      if (merchant) db.run('UPDATE payments SET merchant = ? WHERE id = ?', [merchant, r.id]);
    }
  });
  return added;
}

/** A payment whose SMS never came (e.g. SBI); `merchant` = app id, or null for any other payee. Returns its id. */
export function addPayment(db: Db, p: { amount: number; merchant: string | null; payee: string; paidAt: number }, now: number): string {
  if (!(p.amount > 0)) throw new Error('Enter the amount paid');
  if (!p.payee.trim()) throw new Error('Enter who was paid');
  const id = `manual-${now}`;
  const d = new Date(p.paidAt);
  const date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  db.run('INSERT INTO payments (id, received_at, source, amount, date, merchant_raw, merchant) VALUES (?, ?, ?, ?, ?, ?, ?)', [
    id,
    p.paidAt,
    'MANUAL',
    p.amount,
    date,
    p.payee.trim(),
    p.merchant,
  ]);
  return id;
}

/** "22:44" (or "9.30") today or yesterday → time in ms; null if not a time or in the future. */
export function paidAtFrom(day: 'today' | 'yesterday', hhmm: string, now: number): number | null {
  const m = /^(\d{1,2})[:.](\d{2})$/.exec(hhmm.trim());
  if (!m || Number(m[1]) > 23 || Number(m[2]) > 59) return null;
  const d = new Date(now);
  if (day === 'yesterday') d.setDate(d.getDate() - 1);
  d.setHours(Number(m[1]), Number(m[2]), 0, 0);
  return d.getTime() > now ? null : d.getTime();
}

export function listPayments(db: Db): StoredPayment[] {
  return db.all<PaymentRow>('SELECT * FROM payments ORDER BY received_at DESC').map(toStored);
}

export function getPayment(db: Db, id: string): StoredPayment | null {
  const row = db.all<PaymentRow>('SELECT * FROM payments WHERE id = ?', [id])[0];
  return row ? toStored(row) : null;
}

/** Items read for this payment, kept so the LLM isn't asked again when the review screen reopens. */
export function saveDraft(db: Db, id: string, draft: Draft) {
  db.run('UPDATE payments SET draft = ? WHERE id = ?', [JSON.stringify(draft), id]);
}

export function ignorePayment(db: Db, id: string) {
  db.run("UPDATE payments SET status = 'ignored' WHERE id = ?", [id]);
}

/** Saves (or replaces) a payment's split; the shares must add up to the amount paid. */
export function saveSplit(
  db: Db,
  s: { paymentId: string; groupName: string | null; items: ExtractedItem[]; shares: Share[] },
  now: number
) {
  const payment = getPayment(db, s.paymentId);
  if (!payment) throw new Error('Payment not found');
  const sum = s.shares.reduce((t, x) => t + paise(x.amount), 0);
  if (sum !== paise(payment.amount)) throw new Error(`Shares add up to ${rupees(sum / 100)}, not ${rupees(payment.amount)}`);
  if (getSplit(db, s.paymentId)?.settled) throw new Error("Already settled; it's in History");
  db.transaction(() => {
    db.run('DELETE FROM splits WHERE payment_id = ?', [s.paymentId]);
    db.run('INSERT INTO splits (payment_id, group_name, items, saved_at) VALUES (?, ?, ?, ?)', [
      s.paymentId,
      s.groupName,
      JSON.stringify(s.items),
      now,
    ]);
    for (const x of s.shares) {
      db.run('INSERT INTO split_shares (payment_id, person_id, name, amount) VALUES (?, ?, ?, ?)', [s.paymentId, x.personId, x.name, x.amount]);
    }
    db.run("UPDATE payments SET status = 'split' WHERE id = ?", [s.paymentId]);
  });
}

export function getSplit(db: Db, paymentId: string): Split | null {
  const row = db.all<{ group_name: string | null; items: string; period_id: number | null }>(
    'SELECT group_name, items, period_id FROM splits WHERE payment_id = ?',
    [paymentId]
  )[0];
  if (!row) return null;
  const shares = db.all<{ person_id: number | null; name: string; amount: number }>(
    'SELECT person_id, name, amount FROM split_shares WHERE payment_id = ? ORDER BY rowid',
    [paymentId]
  );
  return {
    groupName: row.group_name,
    items: JSON.parse(row.items),
    shares: shares.map((x) => ({ personId: x.person_id, name: x.name, amount: x.amount })),
    settled: row.period_id !== null,
  };
}

function summarize(db: Db, where: string, params: (number | null)[]): GroupSummary[] {
  const splits = db.all<{ payment_id: string; group_name: string | null; items: string; amount: number; received_at: number; payee: string }>(
    `SELECT s.payment_id, s.group_name, s.items, p.amount, p.received_at, COALESCE(p.merchant, p.merchant_raw) AS payee
     FROM splits s JOIN payments p ON p.id = s.payment_id WHERE ${where} ORDER BY p.received_at`,
    params
  );
  const groups = new Map<string, { total: number; people: Map<string, number>; payments: GroupSummary['payments'] }>();
  for (const s of splits) {
    const name = s.group_name ?? 'No group';
    const g = groups.get(name) ?? { total: 0, people: new Map<string, number>(), payments: [] as GroupSummary['payments'] };
    groups.set(name, g);
    g.total += paise(s.amount);
    g.payments.push({ paymentId: s.payment_id, payee: s.payee, amount: s.amount, receivedAt: s.received_at, items: JSON.parse(s.items) });
    for (const x of db.all<{ name: string; amount: number }>('SELECT name, amount FROM split_shares WHERE payment_id = ?', [s.payment_id])) {
      g.people.set(x.name, (g.people.get(x.name) ?? 0) + paise(x.amount));
    }
  }
  return [...groups.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([groupName, g]) => ({
      groupName,
      total: g.total / 100,
      people: [...g.people.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([name, p]) => ({ name, amount: p / 100 })),
      payments: g.payments,
    }));
}

/** Saved splits not yet settled, per group. */
export function currentSummary(db: Db): GroupSummary[] {
  return summarize(db, 's.period_id IS NULL', []);
}

export function periodSummary(db: Db, periodId: number): GroupSummary[] {
  return summarize(db, 's.period_id = ?', [periodId]);
}

/** Closes the current summary into History; returns the new period's id. */
export function settleNow(db: Db, now: number): number {
  const first = db.all<{ started: number | null }>(
    'SELECT MIN(p.received_at) AS started FROM splits s JOIN payments p ON p.id = s.payment_id WHERE s.period_id IS NULL'
  )[0]?.started;
  if (first === null || first === undefined) throw new Error('Nothing to settle');
  let id = 0;
  db.transaction(() => {
    id = db.run('INSERT INTO periods (started_at, closed_at) VALUES (?, ?)', [first, now]).lastInsertRowId;
    db.run('UPDATE splits SET period_id = ? WHERE period_id IS NULL', [id]);
  });
  return id;
}

export function listPeriods(db: Db): { id: number; startedAt: number; closedAt: number; total: number }[] {
  return db
    .all<{ id: number; started_at: number; closed_at: number; total: number }>(
      `SELECT r.id, r.started_at, r.closed_at, COALESCE(SUM(p.amount), 0) AS total
       FROM periods r LEFT JOIN splits s ON s.period_id = r.id LEFT JOIN payments p ON p.id = s.payment_id
       GROUP BY r.id ORDER BY r.closed_at DESC`
    )
    .map((r) => ({ id: r.id, startedAt: r.started_at, closedAt: r.closed_at, total: paise(r.total) / 100 }));
}

/** Deletes payments (with their splits) older than 6 months, then periods left empty. */
export function purgeOld(db: Db, now: number) {
  db.transaction(() => {
    db.run('DELETE FROM payments WHERE received_at < ?', [now - KEEP_MS]);
    db.run('DELETE FROM periods WHERE id NOT IN (SELECT period_id FROM splits WHERE period_id IS NOT NULL)');
  });
}
