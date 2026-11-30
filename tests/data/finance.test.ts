import { migrate, type Db } from '../../src/data/db';
import { addPayment, dismissSms, getPayment, heldSms, importPayments, importStatement, listPayments, setPaymentCategory, trustSender } from '../../src/data/payments';
import type { SbiStatement, StatementRow } from '../../src/statement/parseSbiStatement';
import { testDb } from './testDb';

const DAY = 86_400_000;
const NOW = new Date(2026, 10, 30, 21).getTime(); // 30 Nov 2026, 9 PM
const icici = (id: string, payee: string, amount = 100, ref = '999999999999') => ({
  id,
  receivedAt: NOW - DAY,
  sender: 'AX-ICICIT',
  body: `ICICI Bank Acct XX123 debited for Rs ${amount.toFixed(2)} on 29-Nov-26; ${payee} credited. UPI:${ref}.`,
});
const row = (r: Partial<StatementRow>): StatementRow => ({
  date: '2026-11-29',
  kind: 'debit',
  amount: 100,
  balance: 1000,
  ref: '111111111111',
  payee: 'SOMEONE',
  vpa: 'someone@ok',
  selfTransfer: false,
  description: '',
  ...r,
});
const statement = (rows: StatementRow[]): SbiStatement => ({ holder: 'RAVI KUMAR', account: '456', rows });

let db: Db;
beforeEach(() => {
  db = testDb();
  migrate(db);
});

describe('spending category on payments', () => {
  it('is set on import from the brand table, else left to pick', () => {
    importPayments(db, [icici('a', 'PYU*MYNTRA DESI'), icici('b', 'SHARMA DHABA', 100, '888888888888')], NOW);
    expect(getPayment(db, 'a')?.category).toBe('clothing');
    expect(getPayment(db, 'b')?.category).toBeNull();
  });

  it("is remembered per payee when picked, and used for that payee's other and future payments", () => {
    importPayments(db, [icici('a', 'SHARMA DHABA', 100, '1'), icici('b', 'SHARMA DHABA', 50, '2'), icici('c', 'PYU*MYNTRA DESI', 9, '3')], NOW);
    setPaymentCategory(db, 'a', 'food', NOW);
    expect(getPayment(db, 'b')?.category).toBe('food');
    expect(getPayment(db, 'c')?.category).toBe('clothing');

    importPayments(db, [icici('d', 'SHARMA DHABA', 70, '4')], NOW);
    expect(getPayment(db, 'd')?.category).toBe('food');
  });

  it("doesn't overwrite a payment whose category was picked by hand", () => {
    importPayments(db, [icici('a', 'SWIGGY', 100, '1'), icici('b', 'SWIGGY', 50, '2')], NOW);
    setPaymentCategory(db, 'a', 'groceries', NOW); // this one was Instamart via Swiggy
    setPaymentCategory(db, 'b', 'food', NOW);
    expect(getPayment(db, 'a')?.category).toBe('groceries');
    expect(getPayment(db, 'b')?.category).toBe('food');
  });
});

describe('importing an SBI statement', () => {
  it('adds the debits of the last 6 months, categorised, with UPI id and reference; skips credits', () => {
    const r = importStatement(
      db,
      statement([
        row({ ref: '1', payee: 'ZOMATO', vpa: 'payzomato@', amount: 250.5 }),
        row({ ref: '2', kind: 'credit', amount: 500 }),
        row({ ref: '3', date: '2026-04-01', amount: 10 }), // older than 6 months
        row({ ref: null, payee: 'RAVI KUMAR', vpa: null, selfTransfer: true, amount: 40000, balance: 5 }),
      ]),
      NOW
    );
    expect(r).toEqual({ added: 2, matched: 0 });
    const zomato = getPayment(db, 'sbi-1')!;
    expect(zomato).toMatchObject({ source: 'SBI_UPI', amount: 250.5, date: '2026-11-29', merchantRaw: 'ZOMATO', merchant: 'zomato' });
    expect(zomato).toMatchObject({ category: 'food', ref: '1', vpa: 'payzomato@', timeKnown: false });
    expect(listPayments(db).find((p) => p.merchantRaw === 'RAVI KUMAR')?.category).toBe('self-transfer');
  });

  it('is safe to import again (same rows are not added twice)', () => {
    const s = statement([row({ ref: '1' }), row({ ref: null, payee: 'X', amount: 5, balance: 7 })]);
    importStatement(db, s, NOW);
    expect(importStatement(db, s, NOW)).toEqual({ added: 0, matched: 0 });
    expect(listPayments(db)).toHaveLength(2);
  });

  it('matches a payment already known from SMS (same reference) or added by hand (same day and amount)', () => {
    importPayments(db, [{ id: 'sms', receivedAt: NOW - DAY, sender: 'VM-SBIINB-T', body: 'Dear UPI user A/C X1234 debited by 100.00 on date 29Nov26 trf to SOMEONE Refno 111111111111 -SBI' }], NOW);
    const manual = addPayment(db, { amount: 74, merchant: null, payee: 'Chai shop', paidAt: new Date(2026, 10, 29, 18).getTime() }, NOW);
    const r = importStatement(db, statement([row({}), row({ ref: '222222222222', payee: 'Tea stal', vpa: 'q111222333', amount: 74 })]), NOW);
    expect(r).toEqual({ added: 0, matched: 2 });
    expect(getPayment(db, manual)).toMatchObject({ ref: '222222222222', vpa: 'q111222333', merchantRaw: 'Chai shop' });
  });

  it('leaves older payments as "only mine"; the last 7 days are to split (investments and own transfers never)', () => {
    importStatement(
      db,
      statement([
        row({ ref: '1', date: '2026-11-29' }),
        row({ ref: '2', date: '2026-11-01' }),
        row({ ref: '3', date: '2026-11-29', payee: 'ICCL - M', vpa: 'groww.iccl' }),
      ]),
      NOW
    );
    expect(['sbi-1', 'sbi-2', 'sbi-3'].map((id) => getPayment(db, id)?.status)).toEqual(['new', 'ignored', 'ignored']);
  });
});

describe('SMS from senders that are not a verified bank header', () => {
  const fake = { ...icici('f', 'SOMEONE', 5000, '7'), sender: '+919876543210' };
  const unlisted = { ...icici('u', 'SOMEONE', 80, '8'), sender: 'VM-SBIUPI-T' };

  it('are held for the owner to check instead of being added', () => {
    importPayments(db, [icici('a', 'SWIGGY'), fake, unlisted], NOW);
    expect(listPayments(db).map((p) => p.id)).toEqual(['a']);
    expect(heldSms(db, [icici('a', 'SWIGGY'), fake, unlisted]).map((h) => [h.id, h.sender, h.amount, h.canTrust])).toEqual([
      ['f', '+919876543210', 5000, false],
      ['u', 'VM-SBIUPI-T', 80, true],
    ]);
  });

  it("are added once their header is confirmed, and that header is trusted from then on", () => {
    trustSender(db, 'VM-SBIUPI-T', NOW);
    importPayments(db, [unlisted, { ...unlisted, id: 'u2', sender: 'AD-SBIUPI-S' }], NOW);
    expect(listPayments(db).map((p) => p.id).sort()).toEqual(['u', 'u2']);
    expect(() => trustSender(db, '+919876543210', NOW)).toThrow("A phone number can't be a bank");
  });

  it('can be dismissed as not a payment', () => {
    dismissSms(db, 'f');
    expect(heldSms(db, [fake])).toEqual([]);
  });
});
