import { identifyMerchant } from './identifyMerchant';
import { parseBankSms, type BankTxn } from './parseBankSms';

export type BankSms = { id: string; receivedAt: number; sender: string; body: string }; // as saved by modules/bank-sms
export type Payment = Omit<BankTxn, 'account' | 'date'> & { id: string; receivedAt: number; date: string; merchant: string | null };

const ymd = (ms: number) => {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/** Bank debit SMS → payments (newest first). `merchant` is the app id when the payee is a known app. */
export function toPayments(messages: readonly BankSms[]): Payment[] {
  return messages
    .flatMap((m) => {
      const txn = parseBankSms(m.body);
      if (!txn) return [];
      const { account: _account, date, ...rest } = txn;
      return [{ id: m.id, receivedAt: m.receivedAt, ...rest, date: date ?? ymd(m.receivedAt), merchant: identifyMerchant(txn.merchantRaw) }];
    })
    .sort((a, b) => b.receivedAt - a.receivedAt);
}
