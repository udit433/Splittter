import { parseBankSms } from '../../src/sms/parseBankSms';

// Real SMS formats; account/card digits, limits and reference numbers masked.
const ICICI_CC_SPEND =
  'INR 281.00 spent using ICICI Bank Card XX1234 on 16-Nov-26 on ZEPTO MARKETPLA. Avl Limit: INR 7,000.00. If not you, call 1800 2662/SMS BLOCK 1234 to 9215676766.';
const ICICI_UPI_DEBIT =
  'ICICI Bank Acct XX123 debited for Rs 238.00 on 14-Nov-26; SWIGGY INSTAMAR credited. UPI:111111111111. Call 18002662 for dispute. SMS BLOCK 123 to 9215676766.';
const SBI_UPI_DEBIT =
  'Dear UPI user A/C X1234 debited by 211.00 on date 21Sep26 trf to SWIGGY INSTAMART Refno 111111111111 If not u? call-1800111109 for other services-18001234-SBI';

describe('parseBankSms', () => {
  it('parses an ICICI credit card spend', () => {
    expect(parseBankSms(ICICI_CC_SPEND)).toEqual({
      source: 'ICICI_CC',
      amount: 281,
      account: '1234',
      date: '2026-11-16',
      merchantRaw: 'ZEPTO MARKETPLA',
    });
  });

  it('parses an ICICI account UPI debit', () => {
    expect(parseBankSms(ICICI_UPI_DEBIT)).toEqual({
      source: 'ICICI_UPI',
      amount: 238,
      account: '123',
      date: '2026-11-14',
      merchantRaw: 'SWIGGY INSTAMAR',
    });
  });

  it('parses an SBI account UPI debit', () => {
    expect(parseBankSms(SBI_UPI_DEBIT)).toEqual({
      source: 'SBI_UPI',
      amount: 211,
      account: '1234',
      date: '2026-09-21',
      merchantRaw: 'SWIGGY INSTAMART',
    });
  });

  it('pads a single-digit SBI day', () => {
    expect(parseBankSms(SBI_UPI_DEBIT.replace('21Sep26', '1Oct26'))?.date).toBe('2026-10-01');
  });

  it('handles amounts with thousands separators', () => {
    expect(parseBankSms(ICICI_CC_SPEND.replace('INR 281.00', 'INR 1,240.50'))?.amount).toBe(1240.5);
    expect(parseBankSms(ICICI_UPI_DEBIT.replace('Rs 238.00', 'Rs 1,238.00'))?.amount).toBe(1238);
    expect(parseBankSms(SBI_UPI_DEBIT.replace('by 211.00', 'by 1,211.00'))?.amount).toBe(1211);
  });

  it('ignores non-transaction messages', () => {
    expect(parseBankSms('123456 is the OTP for your ICICI Bank Card XX1234.')).toBeNull();
  });
});
