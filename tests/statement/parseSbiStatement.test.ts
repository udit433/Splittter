import { parseSbiStatement } from '../../src/statement/parseSbiStatement';
import { SBI_STATEMENT, SBI_STATEMENT_BY_POSITION } from './sbiFixture';

describe('parseSbiStatement', () => {
  const s = parseSbiStatement(SBI_STATEMENT)!;

  it('reads the account and holder from the header', () => {
    expect(s.account).toBe('456');
    expect(s.holder).toBe('RAVI KUMAR');
  });

  it('reads every row, across wrapped lines and page breaks', () => {
    expect(s.rows.map((r) => [r.date, r.kind, r.amount])).toEqual([
      ['2026-06-01', 'debit', 120],
      ['2026-06-02', 'debit', 250.5],
      ['2026-06-03', 'credit', 50000],
      ['2026-06-04', 'debit', 2000],
      ['2026-06-10', 'debit', 30000],
      ['2026-06-11', 'debit', 5],
      ['2026-06-15', 'debit', 1000],
      ['2026-06-20', 'debit', 199],
      ['2026-06-22', 'credit', 500],
    ]);
  });

  it('reads UPI payments: reference, payee and UPI id (line breaks inside them removed)', () => {
    expect(s.rows[0]).toMatchObject({ ref: '111111111111', payee: 'SHOPKEEP', vpa: 'shopkeeper', selfTransfer: false });
    expect(s.rows[1]).toMatchObject({ ref: '222222222222', payee: 'ZOMATO', vpa: 'payzomato@' });
    expect(s.rows[3]).toMatchObject({ ref: '444444444444', payee: 'ICCL - M', vpa: 'groww.iccl' });
    expect(s.rows[6]).toMatchObject({ ref: '666666666666', payee: 'RAVI KUM', vpa: 'ravi.kumar' });
    expect(s.rows[7]).toMatchObject({ ref: '777777777777', payee: 'CAFE', vpa: 'cafe-0001' });
  });

  it('marks transfers to my own accounts', () => {
    expect(s.rows[4]).toMatchObject({ payee: 'RAVI KUMAR', ref: null, selfTransfer: true });
    expect(s.rows[6].selfTransfer).toBe(true); // UPI to own name
    expect(s.rows[0].selfTransfer).toBe(false);
  });

  it('reads a card purchase', () => {
    expect(s.rows[5]).toMatchObject({ ref: '555555555555', payee: 'SOMEDIGITALSERVICES', vpa: null });
  });

  it('works the same when the text comes without line breaks', () => {
    const flat = parseSbiStatement(SBI_STATEMENT.replace(/\n/g, ' '))!;
    expect(flat.rows.map((r) => [r.date, r.amount, r.ref])).toEqual(s.rows.map((r) => [r.date, r.amount, r.ref]));
  });

  it('returns null for something that is not an SBI statement', () => {
    expect(parseSbiStatement('Hello')).toBeNull();
  });

  it('has nothing it could not read in a well-formed statement', () => {
    expect(s.unread).toBe(0);
  });
});

describe('parseSbiStatement, text ordered by position (as on the phone)', () => {
  const s = parseSbiStatement(SBI_STATEMENT_BY_POSITION)!;

  it('reads the payee after UPI/DR/<reference>/ even when the amounts sit in the middle of the row', () => {
    expect(s.rows.map((r) => [r.date, r.amount, r.ref, r.payee, r.vpa])).toEqual([
      ['2026-06-01', 120, '111111111111', 'SHOPKEEP', 'shopkeeper'],
      ['2026-06-02', 250.5, '222222222222', 'ZOMATO', 'payzomato@'],
      ['2026-06-03', 99, '333333333333', 'A B C FOODS', 'abcfoods'],
      ['2026-06-04', 50, '444444444444', 'MOHAN ST', null],
      ['2026-06-06', 10, '666666666666', 'TEA STAL', 'q111222333@'],
    ]);
  });

  it('counts the rows it could not read (no amounts found)', () => {
    expect(s.unread).toBe(1);
  });
});
