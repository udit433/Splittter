import { readFileSync } from 'node:fs';
import { BANK_SENDER, isBankSender, senderHeader } from '../../src/sms/senders';

describe('senderHeader', () => {
  it('reads the registered header, whatever the operator prefix and message type', () => {
    expect(senderHeader('BP-ICICIT-S')).toBe('ICICIT');
    expect(senderHeader('JD-ICICIT-T')).toBe('ICICIT');
    expect(senderHeader('AX-ICICIB')).toBe('ICICIB');
    expect(senderHeader('VM-SBIINB')).toBe('SBIINB');
    expect(senderHeader('ICICIB')).toBe('ICICIB');
  });

  it('is null for phone numbers, promotional and government senders', () => {
    expect(senderHeader('+919876543210')).toBeNull();
    expect(senderHeader('9876543210')).toBeNull();
    expect(senderHeader('AD-ICICIB-P')).toBeNull();
    expect(senderHeader('VK-GOVTIN-G')).toBeNull();
    expect(senderHeader('ICICI Bank')).toBeNull();
  });
});

describe('isBankSender', () => {
  it('trusts the verified ICICI and SBI headers', () => {
    for (const s of ['BP-ICICIT-S', 'JD-ICICIT-T', 'AX-ICICIB', 'VM-SBIINB-T', 'BZ-CBSSBI', 'AD-SBIBNK-S', 'SBYONO', 'VK-ATMSBI-T', 'BV-SBIPSG']) {
      expect([s, isBankSender(s, [])]).toEqual([s, true]);
    }
  });

  it('does not trust lookalikes, phone numbers or promotions', () => {
    for (const s of ['AX-ICICIX', 'JD-ICIClT', '+919876543210', 'AD-ICICIB-P', 'VM-SBIUPI']) {
      expect([s, isBankSender(s, [])]).toEqual([s, false]);
    }
  });

  it('trusts a header the owner has confirmed', () => {
    expect(isBankSender('VM-SBIUPI-T', ['SBIUPI'])).toBe(true);
    expect(isBankSender('+919876543210', ['9876543210'])).toBe(false);
  });

  it('is the same list on the phone side (SmsReceiver.kt)', () => {
    const kotlin = readFileSync('modules/bank-sms/android/src/main/java/expo/modules/banksms/SmsReceiver.kt', 'utf8');
    expect(kotlin).toContain(`"""${BANK_SENDER.source}"""`);
  });
});
