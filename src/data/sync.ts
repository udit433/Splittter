import BankSms from '../../modules/bank-sms';
import type { Db } from './db';
import { importPayments, purgeOld } from './payments';

/** Brings in bank SMS saved while Splitter was closed and drops anything older than 6 months. */
export function syncPayments(db: Db) {
  const now = Date.now();
  importPayments(db, BankSms.getMessages(), now);
  purgeOld(db, now);
}
