// What I spent, for the Spending screen (product/spending-view.md): only my share of split payments,
// nothing moved to investments or my own accounts.
import type { PaymentSource, StoredPayment } from '../data/payments';
import { payeeLabel } from '../ui/paymentLabels';
import { SPEND_CATEGORIES } from './spendCategories';

export type SpendEntry = {
  id: string;
  date: string; // YYYY-MM-DD
  payee: string; // as shown: the owner's name for it, else the app's or bank's
  source: PaymentSource;
  category: string | null;
  amount: number; // what I spent: my share when split
  paid: number; // what left the account
  notSplit: boolean; // still to split: counted in full until it is
};
export type SpendFilter = { month: string | null; category?: string; source?: PaymentSource }; // month null = all
export type CategoryTotal = { key: string; category: string | null; total: number; count: number; percent: number };

const NOT_SPEND = new Set(SPEND_CATEGORIES.filter((c) => !c.spend).map((c) => c.id));
const UNSET = 'unset'; // key of "no category picked"
const sum = (amounts: number[]) => amounts.reduce((t, a) => t + Math.round(a * 100), 0) / 100; // in paise: no 0.30000000000000004

export const categoryKey = (category: string | null) => category ?? UNSET;

export function mySpending(payments: readonly StoredPayment[], myShare: ReadonlyMap<string, number>): SpendEntry[] {
  const out: SpendEntry[] = [];
  for (const p of payments) {
    if (p.category && NOT_SPEND.has(p.category)) continue;
    const amount = p.status === 'split' ? (myShare.get(p.id) ?? 0) : p.amount;
    if (!(amount > 0)) continue;
    out.push({
      id: p.id,
      date: p.date,
      payee: payeeLabel(p),
      source: p.source,
      category: p.category,
      amount,
      paid: p.amount,
      notSplit: p.status === 'new',
    });
  }
  return out;
}

/** The last `count` months up to the one `now` is in, oldest first: "2026-06" … "2026-11". */
export function lastMonths(now: number, count = 6): string[] {
  const d = new Date(now);
  return Array.from({ length: count }, (_, i) => {
    const m = new Date(d.getFullYear(), d.getMonth() - (count - 1 - i), 1);
    return `${m.getFullYear()}-${String(m.getMonth() + 1).padStart(2, '0')}`;
  });
}

export function monthTotals(entries: readonly SpendEntry[], months: readonly string[]): { month: string; total: number }[] {
  return months.map((month) => ({ month, total: sum(entries.filter((e) => e.date.startsWith(month)).map((e) => e.amount)) }));
}

/** The month `now` is in: its total so far and how many payments (the home headline). */
export function thisMonth(entries: readonly SpendEntry[], now: number): { month: string; total: number; count: number } {
  const [month] = lastMonths(now, 1);
  const mine = entries.filter((e) => e.date.startsWith(month));
  return { month, total: sum(mine.map((e) => e.amount)), count: mine.length };
}

export function filterSpending(entries: readonly SpendEntry[], f: SpendFilter): SpendEntry[] {
  return entries.filter(
    (e) =>
      (f.month === null || e.date.startsWith(f.month)) &&
      (f.category === undefined || categoryKey(e.category) === f.category) &&
      (f.source === undefined || e.source === f.source)
  );
}

/** Each category's total, biggest first, with its rounded % of all of them. */
export function byCategory(entries: readonly SpendEntry[]): CategoryTotal[] {
  const all = sum(entries.map((e) => e.amount));
  const groups = new Map<string, SpendEntry[]>();
  for (const e of entries) groups.set(categoryKey(e.category), [...(groups.get(categoryKey(e.category)) ?? []), e]);
  return [...groups]
    .map(([key, es]) => {
      const total = sum(es.map((e) => e.amount));
      return { key, category: es[0].category, total, count: es.length, percent: Math.round((total / all) * 100) };
    })
    .sort((a, b) => b.total - a.total);
}

export function sortSpending(entries: readonly SpendEntry[], by: 'amount' | 'date'): SpendEntry[] {
  const newest = (a: SpendEntry, b: SpendEntry) => b.date.localeCompare(a.date);
  return [...entries].sort((a, b) => (by === 'amount' ? b.amount - a.amount || newest(a, b) : newest(a, b) || b.amount - a.amount));
}
