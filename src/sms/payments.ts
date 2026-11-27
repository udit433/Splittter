import { identifyMerchant } from './identifyMerchant';
import { parseBankSms, type BankTxn } from './parseBankSms';

export type BankSms = { id: string; receivedAt: number; sender: string; body: string }; // as saved by modules/bank-sms
export type Payment = Omit<BankTxn, 'account'> & { id: string; receivedAt: number; merchant: string | null };

/** Bank debit SMS → payments (newest first). `merchant` is the app id when the payee is a known app. */
export function toPayments(messages: readonly BankSms[]): Payment[] {
  return messages
    .flatMap((m) => {
      const txn = parseBankSms(m.body);
      if (!txn) return [];
      const { account: _account, ...rest } = txn;
      return [{ id: m.id, receivedAt: m.receivedAt, ...rest, merchant: identifyMerchant(txn.merchantRaw) }];
    })
    .sort((a, b) => b.receivedAt - a.receivedAt);
}
