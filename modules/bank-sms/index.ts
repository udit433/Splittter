import { requireNativeModule } from 'expo';
import type { BankSms } from '../../src/sms/payments';

type BankSmsNative = {
  getMessages(): BankSms[]; // debit SMS saved by SmsReceiver (even while Splitter was closed), oldest first; id = file name
};

export default requireNativeModule<BankSmsNative>('BankSms');
