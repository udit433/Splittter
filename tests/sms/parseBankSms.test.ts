import { readFileSync } from 'node:fs';
import { AMOUNT, BANK_MARK, DEBIT_WORD, NOT_A_DEBIT, parseBankSms } from '../../src/sms/parseBankSms';

// Real SMS formats; account/card digits, limits and reference numbers masked.
const ICICI_CC_SPEND =
  'INR 281.00 spent using ICICI Bank Card XX1234 on 16-Nov-26 on ZEPTO MARKETPLA. Avl Limit: INR 7,000.00. If not you, call 1800 2662/SMS BLOCK 1234 to 9215676766.';
const ICICI_CC_SPEND_2 =
  'Rs 6,022.00 spent on ICICI Bank Card XX1234 on 28-Nov-26 at PYU*MYNTRA DESI. Avl Lmt: Rs 30,565.10. To dispute, call 18002662/SMS BLOCK 1234 to 9215676766. To convert this txn to EMI give a missed call on 9924667667. Know more about EMI conversion at https://icici.co/ICICIT/a/xxxx';
const ICICI_UPI_DEBIT =
  'ICICI Bank Acct XX123 debited for Rs 238.00 on 14-Nov-26; SWIGGY INSTAMAR credited. UPI:111111111111. Call 18002662 for dispute. SMS BLOCK 123 to 9215676766.';
const ICICI_AUTOPAY =
  'Rs 210.00 successfully debited from ICICI Bank XX123 on 29-Nov-26 towards Google Play via UPI AutoPay mandate . RRN: 111111111111';
const SBI_UPI_DEBIT =
  'Dear UPI user A/C X1234 debited by 211.00 on date 21Sep26 trf to SWIGGY INSTAMART Refno 111111111111 If not u? call-1800111109 for other services-18001234-SBI';

describe('parseBankSms: real formats', () => {
  it('parses an ICICI credit card spend (both wordings)', () => {
    expect(parseBankSms(ICICI_CC_SPEND)).toEqual({ source: 'ICICI_CC', amount: 281, account: '1234', date: '2026-11-16', merchantRaw: 'ZEPTO MARKETPLA', ref: null });
    expect(parseBankSms(ICICI_CC_SPEND_2)).toEqual({ source: 'ICICI_CC', amount: 6022, account: '1234', date: '2026-11-28', merchantRaw: 'PYU*MYNTRA DESI', ref: null });
  });

  it('parses an ICICI account UPI debit and a UPI AutoPay debit', () => {
    expect(parseBankSms(ICICI_UPI_DEBIT)).toEqual({ source: 'ICICI_UPI', amount: 238, account: '123', date: '2026-11-14', merchantRaw: 'SWIGGY INSTAMAR', ref: '111111111111' });
    expect(parseBankSms(ICICI_AUTOPAY)).toEqual({ source: 'ICICI_UPI', amount: 210, account: '123', date: '2026-11-29', merchantRaw: 'Google Play', ref: '111111111111' });
  });

  it('parses an SBI account UPI debit', () => {
    expect(parseBankSms(SBI_UPI_DEBIT)).toEqual({ source: 'SBI_UPI', amount: 211, account: '1234', date: '2026-09-21', merchantRaw: 'SWIGGY INSTAMART', ref: '111111111111' });
  });

  it('pads a single-digit SBI day', () => {
    expect(parseBankSms(SBI_UPI_DEBIT.replace('21Sep26', '1Oct26'))?.date).toBe('2026-10-01');
  });

  it('handles amounts with thousands separators', () => {
    expect(parseBankSms(ICICI_CC_SPEND.replace('INR 281.00', 'INR 1,240.50'))?.amount).toBe(1240.5);
    expect(parseBankSms(ICICI_UPI_DEBIT.replace('Rs 238.00', 'Rs 1,238.00'))?.amount).toBe(1238);
    expect(parseBankSms(SBI_UPI_DEBIT.replace('by 211.00', 'by 1,211.00'))?.amount).toBe(1211);
  });
});

// Common wordings used by Indian banks (reconstructed, not real samples): a debit in any of them must not be missed.
describe('parseBankSms: other common wordings', () => {
  const cases: [string, string, { source: string; amount: number; date: string | null; merchantRaw: string }][] = [
    [
      'SBI debit by transfer',
      'Dear Customer, Your A/C XXXXX1234 has a debit by transfer of Rs 500.00 on 27/11/26. Avl Bal Rs 1,000.00-SBI',
      { source: 'SBI_UPI', amount: 500, date: '2026-11-27', merchantRaw: 'Unknown payee' },
    ],
    [
      'SBI IMPS',
      'Your a/c no. XXXXXXXX1234 is debited for Rs.2,500.00 on 27-11-2026 and a/c XXXXXX5678 credited (IMPS Ref no 111111111111). -SBI',
      { source: 'SBI_UPI', amount: 2500, date: '2026-11-27', merchantRaw: 'Unknown payee' },
    ],
    [
      'UPI "Sent … To … On"',
      'Sent Rs.450.00 From HDFC Bank A/C *1234 To RAMESH KUMAR On 27/11/26 Ref 111111111111 Not You? Call 18002586161/SMS BLOCK UPI to 7308080808',
      { source: 'OTHER', amount: 450, date: '2026-11-27', merchantRaw: 'RAMESH KUMAR' },
    ],
    [
      'card "Spent … On … At … On"',
      'Spent Rs.1,299 On HDFC Bank Card 1234 At AMAZON PAY INDIA On 2026-11-27:10:20:30 Not You? To Block+Reissue Call 18002586161',
      { source: 'OTHER', amount: 1299, date: '2026-11-27', merchantRaw: 'AMAZON PAY INDIA' },
    ],
    [
      'debited "to VPA … name on"',
      'Rs.500.00 has been debited from account **1234 to VPA swiggy@icici SWIGGY on 27-11-26. Your UPI transaction reference number is 111111111111.',
      { source: 'OTHER', amount: 500, date: '2026-11-27', merchantRaw: 'SWIGGY' },
    ],
    [
      'UPI/P2M/ref/name',
      'INR 320.00 debited A/c no. XX1234 27-11-26, 10:20:30 UPI/P2M/111111111111/ZEPTO MARKETPLACE Not you? SMS BLOCKUPI Cust ID to 919951860002 Axis Bank',
      { source: 'OTHER', amount: 320, date: '2026-11-27', merchantRaw: 'ZEPTO MARKETPLACE' },
    ],
    [
      'Info: line',
      'UPDATE: INR 1,000.00 debited from HDFC Bank XX1234 on 27-NOV-26. Info: ACH D- NACH-INDIAN CLEARING CORP. Avl bal:INR 5,000.00',
      { source: 'OTHER', amount: 1000, date: '2026-11-27', merchantRaw: 'ACH D- NACH-INDIAN CLEARING CORP' },
    ],
    [
      'ATM withdrawal',
      'Rs 2,000.00 withdrawn from ICICI Bank Acct XX123 on 27-Nov-26 at ATM BANGALORE. Avl Bal Rs 9,000.00',
      { source: 'ICICI_UPI', amount: 2000, date: '2026-11-27', merchantRaw: 'ATM BANGALORE' },
    ],
    [
      'Sent to a VPA',
      'Sent Rs.80.00 from Kotak Bank AC X1234 to rapido.driver@ybl on 27-11-26.UPI Ref 111111111111. Not you, https://kotak.com/KBANKT/Fraud',
      { source: 'OTHER', amount: 80, date: '2026-11-27', merchantRaw: 'rapido.driver@ybl' },
    ],
    [
      'no date in the SMS',
      'Rs 99.00 debited from your ICICI Bank Acct XX123 towards NETFLIX.',
      { source: 'ICICI_UPI', amount: 99, date: null, merchantRaw: 'NETFLIX' },
    ],
  ];

  it.each(cases)('%s', (_, body, expected) => {
    expect(parseBankSms(body)).toMatchObject(expected);
  });

  it('keeps the UPI / IMPS / card reference, to match the same payment from a statement', () => {
    const refOf = (i: number) => parseBankSms(cases[i][1])?.ref;
    expect([refOf(1), refOf(2), refOf(4), refOf(5), refOf(8)]).toEqual(Array(5).fill('111111111111'));
    expect(refOf(0)).toBeNull();
  });
});

describe('parseBankSms: not a payment', () => {
  it.each([
    ['an OTP', '123456 is the OTP for your ICICI Bank Card XX1234 for Rs 500.00. Do not share.'],
    ['a credit', 'Rs 500.00 credited to your A/c XX1234 on 27-Nov-26 by UPI from RAMESH. -ICICI'],
    ['a future debit', 'Rs 499.00 will be debited from A/c XX1234 on 01-Dec-26 towards Netflix mandate.'],
    ['a bill due reminder', 'ICICI Bank Card XX1234: Total amt Rs 5,000.00 is due on 05-Dec-26. Pay now.'],
    ['a failed payment', 'Txn of Rs 500.00 on ICICI Bank Card XX1234 at AMAZON declined due to insufficient limit.'],
    ['a reversal', 'Rs 500.00 debited from A/c XX1234 on 27-Nov-26 has been reversed.'],
    ['a card bill payment received', 'Payment of Rs 5,000.00 received on your ICICI Bank Credit Card XX1234. Thank you.'],
    ['a merchant receipt (no bank account shown)', 'You paid Rs 238 for your Swiggy order #123456. Thanks!'],
    ['a collect request', 'RAMESH has requested Rs 500.00 from your A/c XX1234 via UPI. Ignore if not you.'],
  ])('ignores %s', (_, body) => {
    expect(parseBankSms(body)).toBeNull();
  });
});

describe('the phone-side SMS filter', () => {
  // SmsReceiver.kt decides which SMS are kept (and notified) with the same patterns: keep them in sync.
  it('uses the same patterns as the parser', () => {
    const kotlin = readFileSync('modules/bank-sms/android/src/main/java/expo/modules/banksms/SmsReceiver.kt', 'utf8');
    for (const re of [DEBIT_WORD, NOT_A_DEBIT, BANK_MARK, AMOUNT]) expect(kotlin).toContain(`"""${re.source}"""`);
  });
});
