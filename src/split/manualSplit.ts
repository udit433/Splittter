// Splitting by hand: each person's exact amount, percentage, or shares (a ratio like 2 : 1), turned into
// rupees to the paisa that add up to the payment (ready for Splitwise's "exact amounts").
import { rupees } from '../summary/money';
import { roundToTotal } from './splitBill';

export type SplitMethod = 'amounts' | 'percent' | 'shares';
export type ManualEntry = { personId: number; value: string }; // as typed; empty = 0

const paise = (n: number) => Math.round(n * 100);

export function manualSplit(
  method: SplitMethod,
  total: number,
  entries: readonly ManualEntry[]
): { shares: { personId: number; amount: number }[]; issue: string | null } {
  const values = entries.map((e) => (e.value.trim() === '' ? 0 : Number(e.value.replace(/,/g, ''))));
  const zero = () => entries.map((e) => ({ personId: e.personId, amount: 0 }));
  if (values.some((v) => !Number.isFinite(v) || v < 0)) return { shares: zero(), issue: 'Enter numbers only (0 or more)' };
  const shares = (amounts: number[]) => entries.map((e, i) => ({ personId: e.personId, amount: amounts[i] }));
  const sum = values.reduce((a, b) => a + b, 0);

  if (method === 'amounts') {
    const left = paise(total) - values.reduce((t, v) => t + paise(v), 0);
    const issue = left > 0 ? `${rupees(left / 100)} left to split` : left < 0 ? `${rupees(-left / 100)} more than the total` : null;
    return { shares: shares(values.map((v) => paise(v) / 100)), issue };
  }
  if (method === 'percent') {
    const exact = values.map((v) => (total * v) / 100);
    if (Math.abs(sum - 100) > 1e-9) {
      return { shares: shares(exact.map((a) => paise(a) / 100)), issue: `Adds up to ${Number(sum.toFixed(2))}%, not 100%` };
    }
    return { shares: shares(roundToTotal(exact, total)), issue: null };
  }
  if (sum === 0) return { shares: zero(), issue: 'Give someone a share' };
  return { shares: shares(roundToTotal(values.map((v) => (total * v) / sum), total)), issue: null };
}
