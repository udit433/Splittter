// Which SMS senders are the bank. Indian business SMS come from a registered header, shown as
// "<operator code>-<HEADER>-<type>" (e.g. BP-ICICIT-S): the 2-letter operator code and the type letter
// (S service, T transactional, P promotional, G government; added by the network) vary; the header doesn't.
// Banks never send alerts from a phone number.
//
// Verified headers (checked 2026-11-30):
// - SBI: SBIBNK, SBIINB, SBYONO, ATMSBI (SBI's official X account); SBIPSG, SBICRD (SBI's YONO phishing guide);
//   CBSSBI (Jago Grahak Jago fraud alert).
// - ICICI: ICICIB, ICICIT (fraud-awareness guides; ICICI itself only says "the bank's short name, not a number").
// Anything else that reads like a debit is held for the owner to confirm (src/data/payments.ts heldSms).
// The phone side (SmsReceiver.kt) uses BANK_SENDER too: a test keeps them in sync. No "/" in it.
export const BANK_SENDER = /^(?:[A-Z]{2}-)?(?:ICICIT|ICICIB|SBIINB|SBIBNK|SBYONO|ATMSBI|SBIPSG|CBSSBI|SBICRD)(?:-[ST])?$/i;

const BUSINESS_SENDER = /^(?:[A-Z]{2}-)?([A-Z0-9]{3,9})(?:-([STPG]))?$/i;

/** The registered header of a service/transactional business sender; null for phone numbers, promotions, government. */
export function senderHeader(sender: string): string | null {
  const m = BUSINESS_SENDER.exec(sender.trim());
  if (!m || /^\d+$/.test(m[1]) || m[2]?.toUpperCase() === 'P' || m[2]?.toUpperCase() === 'G') return null;
  return m[1].toUpperCase();
}

/** A verified bank header, or one the owner confirmed (`trusted` = headers). */
export function isBankSender(sender: string, trusted: readonly string[]): boolean {
  if (BANK_SENDER.test(sender.trim())) return true;
  const header = senderHeader(sender);
  return header !== null && trusted.includes(header);
}
