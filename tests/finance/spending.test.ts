import type { StoredPayment } from '../../src/data/payments';
import { byCategory, filterSpending, lastMonths, monthTotals, mySpending, sortSpending, thisMonth, type SpendEntry } from '../../src/finance/spending';

const pay = (p: Partial<StoredPayment> & { id: string }): StoredPayment => ({
  receivedAt: 0,
  source: 'ICICI_UPI',
  amount: 100,
  date: '2026-11-10',
  merchantRaw: 'SOMEONE',
  merchant: null,
  ref: null,
  status: 'ignored',
  draft: null,
  category: null,
  categorySet: false,
  vpa: null,
  timeKnown: true,
  payeeName: null,
  ...p,
});

describe('mySpending', () => {
  const payments = [
    pay({ id: 'mine', amount: 250, status: 'ignored', category: 'food', merchant: 'swiggy' }),
    pay({ id: 'split', amount: 900, status: 'split', category: 'groceries' }),
    pay({ id: 'split-not-me', amount: 300, status: 'split', category: 'groceries' }),
    pay({ id: 'to-split', amount: 400, status: 'new', category: 'groceries' }),
    pay({ id: 'sip', amount: 2000, category: 'investment' }),
    pay({ id: 'own', amount: 30000, category: 'self-transfer' }),
    pay({ id: 'unset', amount: 75, category: null, merchantRaw: 'TEA STALL' }),
  ];
  const shares = new Map([['split', 225]]);
  const s = mySpending(payments, shares);

  it('counts only my share of a split payment, and nothing when I had no share', () => {
    expect(s.find((e) => e.id === 'split')).toMatchObject({ amount: 225, paid: 900 });
    expect(s.find((e) => e.id === 'split-not-me')).toBeUndefined();
  });

  it('counts payments kept as mine, and ones not split yet, in full', () => {
    expect(s.find((e) => e.id === 'mine')).toMatchObject({ amount: 250, notSplit: false, payee: 'Swiggy' });
    expect(s.find((e) => e.id === 'to-split')).toMatchObject({ amount: 400, notSplit: true });
  });

  it('leaves out investments and transfers to my own accounts, keeps payments with no category', () => {
    expect(s.map((e) => e.id)).toEqual(['mine', 'split', 'to-split', 'unset']);
    expect(s.find((e) => e.id === 'unset')).toMatchObject({ category: null, payee: 'Tea Stall' });
  });

  it("shows the owner's name for a payee as typed", () => {
    expect(mySpending([pay({ id: 'n', merchantRaw: 'RAMESHWA', payeeName: 'Rameshwar dairy' })], shares)[0].payee).toBe('Rameshwar dairy');
  });
});

const entry = (e: Partial<SpendEntry> & { id: string }): SpendEntry => ({
  date: '2026-11-10',
  payee: 'X',
  source: 'ICICI_UPI',
  category: null,
  amount: 100,
  paid: 100,
  notSplit: false,
  ...e,
});

describe('months', () => {
  it('lists the last 6 months up to this one, oldest first, across a year end', () => {
    expect(lastMonths(new Date(2026, 10, 30).getTime())).toEqual(['2026-06', '2026-07', '2026-08', '2026-09', '2026-10', '2026-11']);
    expect(lastMonths(new Date(2027, 1, 3).getTime(), 3)).toEqual(['2026-12', '2027-01', '2027-02']);
  });

  it('totals each month, with months that had nothing as zero (to the paisa)', () => {
    const es = [entry({ id: 'a', date: '2026-11-01', amount: 0.1 }), entry({ id: 'b', date: '2026-11-30', amount: 0.2 }), entry({ id: 'c', date: '2026-09-15', amount: 50 })];
    expect(monthTotals(es, ['2026-09', '2026-10', '2026-11'])).toEqual([
      { month: '2026-09', total: 50 },
      { month: '2026-10', total: 0 },
      { month: '2026-11', total: 0.3 },
    ]);
  });
});

describe('thisMonth (the home headline)', () => {
  it('gives the month, its total and how many payments, for the month `now` is in', () => {
    const es = [entry({ id: 'a', date: '2026-12-01', amount: 100.5 }), entry({ id: 'b', date: '2026-12-02', amount: 50 }), entry({ id: 'c', date: '2026-11-30', amount: 999 })];
    expect(thisMonth(es, new Date(2026, 11, 2, 9).getTime())).toEqual({ month: '2026-12', total: 150.5, count: 2 });
    expect(thisMonth([], new Date(2026, 11, 2).getTime())).toEqual({ month: '2026-12', total: 0, count: 0 });
  });
});

describe('filters, categories and sorting', () => {
  const es = [
    entry({ id: 'a', date: '2026-11-02', category: 'food', amount: 300, source: 'SBI_UPI' }),
    entry({ id: 'b', date: '2026-11-20', category: 'food', amount: 120 }),
    entry({ id: 'c', date: '2026-11-05', category: 'rent', amount: 12000, source: 'SBI_UPI' }),
    entry({ id: 'd', date: '2026-11-07', category: null, amount: 80 }),
    entry({ id: 'e', date: '2026-10-07', category: 'food', amount: 999 }),
  ];

  it('filters by month (null = all months), category ("unset" = none picked) and account', () => {
    expect(filterSpending(es, { month: '2026-11' }).map((e) => e.id)).toEqual(['a', 'b', 'c', 'd']);
    expect(filterSpending(es, { month: null }).length).toBe(5);
    expect(filterSpending(es, { month: '2026-11', category: 'food' }).map((e) => e.id)).toEqual(['a', 'b']);
    expect(filterSpending(es, { month: null, category: 'unset' }).map((e) => e.id)).toEqual(['d']);
    expect(filterSpending(es, { month: '2026-11', source: 'SBI_UPI' }).map((e) => e.id)).toEqual(['a', 'c']);
  });

  it('adds up each category, biggest first, with its share of the total', () => {
    expect(byCategory(filterSpending(es, { month: '2026-11' }))).toEqual([
      { key: 'rent', category: 'rent', total: 12000, count: 1, percent: 96 },
      { key: 'food', category: 'food', total: 420, count: 2, percent: 3 },
      { key: 'unset', category: null, total: 80, count: 1, percent: 1 },
    ]);
    expect(byCategory([])).toEqual([]);
  });

  it('sorts biggest first or newest first', () => {
    expect(sortSpending(es, 'amount').map((e) => e.id)).toEqual(['c', 'e', 'a', 'b', 'd']);
    expect(sortSpending(es, 'date').map((e) => e.id)).toEqual(['b', 'd', 'c', 'a', 'e']);
  });
});
