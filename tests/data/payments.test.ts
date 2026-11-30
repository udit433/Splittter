import { migrate, type Db } from '../../src/data/db';
import {
  addPayment,
  currentSummary,
  getPayment,
  getSplit,
  ignorePayment,
  importPayments,
  listPayments,
  listPeriods,
  paidAtFrom,
  periodSummary,
  purgeOld,
  saveDraft,
  saveSplit,
  settleNow,
} from '../../src/data/payments';
import { testDb } from './testDb';

const DAY = 86_400_000;
const NOW = new Date(2026, 10, 25, 12).getTime(); // 25 Nov 2026
const sms = (id: string, receivedAt: number, amount: number, payee = 'SWIGGY INSTAMAR') => ({
  id,
  receivedAt,
  sender: 'AX-ICICIT',
  body: `ICICI Bank Acct XX123 debited for Rs ${amount.toFixed(2)} on 14-Nov-26; ${payee} credited. UPI:111111111111.`,
});
const milk = { name: 'Milk', quantity: 2, price: 60, category: 'milk' };
const bread = { name: 'Bread', quantity: 1, price: 40, category: 'bakery' };

let db: Db;
beforeEach(() => {
  db = testDb();
  migrate(db);
});

describe('importing bank SMS', () => {
  it('adds each parsed debit once, as a new payment, newest first', () => {
    const messages = [sms('a', NOW - 2 * DAY, 100), sms('b', NOW - DAY, 238, 'ZEPTO MARKETPLA'), { ...sms('c', NOW, 1), body: 'OTP 1234' }];
    expect(importPayments(db, messages, NOW)).toBe(2);
    expect(importPayments(db, messages, NOW)).toBe(0);
    expect(listPayments(db).map((p) => [p.id, p.amount, p.merchant, p.status])).toEqual([
      ['b', 238, 'zepto', 'new'],
      ['a', 100, 'instamart', 'new'],
    ]);
  });

  it('recognises the payee of payments imported before its keyword was added', () => {
    importPayments(db, [sms('a', NOW, 100, 'BLINK COMMERCE P')], NOW);
    db.run('UPDATE payments SET merchant = NULL'); // as imported by an older keyword list
    importPayments(db, [], NOW);
    expect(getPayment(db, 'a')?.merchant).toBe('blinkit');
  });

  it('skips SMS older than 6 months', () => {
    expect(importPayments(db, [sms('old', NOW - 200 * DAY, 100)], NOW)).toBe(0);
  });
});

describe('adding a payment by hand (no SMS came)', () => {
  it('adds it as a new payment to split, for a known app or any payee', () => {
    const id = addPayment(db, { amount: 428, merchant: 'flipkart', payee: 'Flipkart', paidAt: NOW - 3600_000 }, NOW);
    expect(getPayment(db, id)).toMatchObject({ source: 'MANUAL', amount: 428, merchant: 'flipkart', merchantRaw: 'Flipkart', receivedAt: NOW - 3600_000, date: '2026-11-25', status: 'new' });
    const other = addPayment(db, { amount: 90, merchant: null, payee: 'Sharma Dhaba', paidAt: NOW }, NOW + 1);
    expect(getPayment(db, other)?.merchant).toBeNull();
  });

  it('rejects a missing amount or payee', () => {
    expect(() => addPayment(db, { amount: 0, merchant: null, payee: 'X', paidAt: NOW }, NOW)).toThrow('Enter the amount paid');
    expect(() => addPayment(db, { amount: 10, merchant: null, payee: ' ', paidAt: NOW }, NOW)).toThrow('Enter who was paid');
  });

  it('reads the time paid as HH:MM today or yesterday, never in the future', () => {
    expect(paidAtFrom('today', '10:05', NOW)).toBe(new Date(2026, 10, 25, 10, 5).getTime());
    expect(paidAtFrom('yesterday', '22:44', NOW)).toBe(new Date(2026, 10, 24, 22, 44).getTime());
    expect(paidAtFrom('today', '9.30', NOW)).toBe(new Date(2026, 10, 25, 9, 30).getTime());
    expect(paidAtFrom('today', '13:00', NOW)).toBeNull(); // NOW is 12:00
    expect(paidAtFrom('today', '25:00', NOW)).toBeNull();
    expect(paidAtFrom('today', 'soon', NOW)).toBeNull();
  });
});

describe('a payment', () => {
  beforeEach(() => importPayments(db, [sms('a', NOW - DAY, 100), sms('b', NOW, 238)], NOW));

  it('keeps the extracted items as a draft', () => {
    saveDraft(db, 'a', { items: [milk, bread], issues: ['x'], from: 'cart' });
    expect(getPayment(db, 'a')?.draft).toEqual({ items: [milk, bread], issues: ['x'], from: 'cart' });
    expect(getPayment(db, 'zzz')).toBeNull();
  });

  it('can be ignored', () => {
    ignorePayment(db, 'a');
    expect(getPayment(db, 'a')?.status).toBe('ignored');
  });

  it('is split: shares must add up to the amount paid', () => {
    expect(() =>
      saveSplit(db, { paymentId: 'a', groupName: 'Pine House', items: [milk, bread], shares: [{ personId: 1, name: 'Me', amount: 90 }] }, NOW)
    ).toThrow('Shares add up to ₹90, not ₹100');

    const shares = [
      { personId: 1, name: 'Me', amount: 60 },
      { personId: 2, name: 'Amit', amount: 40 },
    ];
    saveSplit(db, { paymentId: 'a', groupName: 'Pine House', items: [milk, bread], shares }, NOW);
    expect(getPayment(db, 'a')?.status).toBe('split');
    expect(getSplit(db, 'a')).toEqual({ groupName: 'Pine House', items: [milk, bread], shares, settled: false, method: null });

    // Saving again replaces it.
    saveSplit(db, { paymentId: 'a', groupName: null, items: [], shares: [{ personId: 1, name: 'Me', amount: 100 }] }, NOW);
    expect(getSplit(db, 'a')?.shares).toEqual([{ personId: 1, name: 'Me', amount: 100 }]);
  });

  it('keeps how it was split by hand (method and what was typed), so it reopens the same', () => {
    const shares = [
      { personId: 1, name: 'Me', amount: 66.67 },
      { personId: 2, name: 'Amit', amount: 33.33 },
    ];
    const method = { kind: 'shares' as const, values: { 1: '2', 2: '1' } };
    saveSplit(db, { paymentId: 'a', groupName: null, items: [], shares, method }, NOW);
    expect(getSplit(db, 'a')?.method).toEqual(method);
  });
});

describe('summary and settling', () => {
  beforeEach(() => {
    importPayments(db, [sms('a', NOW - 3 * DAY, 100), sms('b', NOW - DAY, 238, 'ZEPTO MARKETPLA'), sms('c', NOW, 50)], NOW);
    saveSplit(db, {
      paymentId: 'a',
      groupName: 'Pine House',
      items: [milk, bread],
      shares: [
        { personId: 1, name: 'Me', amount: 60 },
        { personId: 2, name: 'Amit', amount: 40 },
      ],
    }, NOW);
    saveSplit(db, {
      paymentId: 'b',
      groupName: 'Pine House',
      items: [],
      shares: [
        { personId: 2, name: 'Amit', amount: 119 },
        { personId: 4, name: 'Sonal', amount: 119 },
      ],
    }, NOW);
    saveSplit(db, { paymentId: 'c', groupName: null, items: [bread], shares: [{ personId: 1, name: 'Me', amount: 50 }] }, NOW);
  });

  it('adds up the unsettled splits per group and person', () => {
    expect(currentSummary(db)).toEqual([
      { groupName: 'No group', total: 50, people: [{ name: 'Me', amount: 50 }], payments: [{ paymentId: 'c', payee: 'instamart', amount: 50, receivedAt: NOW, items: [bread] }] },
      {
        groupName: 'Pine House',
        total: 338,
        people: [
          { name: 'Amit', amount: 159 },
          { name: 'Me', amount: 60 },
          { name: 'Sonal', amount: 119 },
        ],
        payments: [
          { paymentId: 'a', payee: 'instamart', amount: 100, receivedAt: NOW - 3 * DAY, items: [milk, bread] },
          { paymentId: 'b', payee: 'zepto', amount: 238, receivedAt: NOW - DAY, items: [] },
        ],
      },
    ]);
  });

  it('settle now moves everything to history and starts a fresh summary', () => {
    const before = currentSummary(db);
    const id = settleNow(db, NOW);
    expect(currentSummary(db)).toEqual([]);
    expect(listPeriods(db)).toEqual([{ id, startedAt: NOW - 3 * DAY, closedAt: NOW, total: 388 }]);
    expect(periodSummary(db, id)).toEqual(before);
    expect(getSplit(db, 'a')?.settled).toBe(true);
    expect(() => saveSplit(db, { paymentId: 'a', groupName: null, items: [], shares: [{ personId: 1, name: 'Me', amount: 100 }] }, NOW)).toThrow(
      'Already settled'
    );
    expect(() => settleNow(db, NOW)).toThrow('Nothing to settle');
  });
});

describe('purgeOld', () => {
  it('deletes payments, splits and periods older than 6 months', () => {
    const old = NOW - 190 * DAY;
    importPayments(db, [sms('old', old, 100), sms('new', NOW, 50)], old);
    saveSplit(db, { paymentId: 'old', groupName: null, items: [], shares: [{ personId: 1, name: 'Me', amount: 100 }] }, old);
    settleNow(db, old);
    saveSplit(db, { paymentId: 'new', groupName: null, items: [], shares: [{ personId: 1, name: 'Me', amount: 50 }] }, NOW);

    purgeOld(db, NOW);
    expect(listPayments(db).map((p) => p.id)).toEqual(['new']);
    expect(listPeriods(db)).toEqual([]);
    expect(currentSummary(db)[0].total).toBe(50);
  });
});
