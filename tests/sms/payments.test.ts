import { toPayments } from '../../src/sms/payments';

describe('toPayments', () => {
  const icici = 'ICICI Bank Acct XX123 debited for Rs 238.00 on 14-Nov-26; SWIGGY INSTAMAR credited. UPI:111111111111. Call 18002662 for dispute.';
  const sbi = 'Dear UPI user A/C X1234 debited by 211.00 on date 21Sep26 trf to SOME SHOP Refno 111111111111. If not u? call -1800111109 for other services-18001234-SBI';

  it('turns bank debit SMS into payments, newest first, with the app when known', () => {
    const payments = toPayments([
      { id: 'a', receivedAt: 1000, sender: 'AX-ICICIT', body: icici },
      { id: 'b', receivedAt: 2000, sender: 'JD-SBIUPI', body: sbi },
    ]);
    expect(payments).toEqual([
      { id: 'b', receivedAt: 2000, source: 'SBI_UPI', amount: 211, date: '2026-09-21', merchantRaw: 'SOME SHOP', ref: '111111111111', merchant: null },
      { id: 'a', receivedAt: 1000, source: 'ICICI_UPI', amount: 238, date: '2026-11-14', merchantRaw: 'SWIGGY INSTAMAR', ref: '111111111111', merchant: 'instamart' },
    ]);
  });

  it('uses the day the SMS arrived when it has no date', () => {
    const at = new Date(2026, 10, 30, 21, 0).getTime();
    const [p] = toPayments([{ id: 'd', receivedAt: at, sender: 'AX-ICICIT', body: 'Rs 99.00 debited from your ICICI Bank Acct XX123 towards NETFLIX.' }]);
    expect(p.date).toBe('2026-11-30');
  });

  it('skips messages that are not a known debit format', () => {
    expect(toPayments([{ id: 'c', receivedAt: 1, sender: 'AX-ICICIT', body: 'Rs 500 debited towards OTP 1234...' }])).toEqual([]);
  });
});
