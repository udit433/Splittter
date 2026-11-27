import type { Draft } from '../data/payments';
import { checkExtraction, type Extraction } from '../extract/extractItems';
import { amountIssue, cartCandidates, MERCHANT_APPS, type Capture } from './findCart';

const MAX_TRIES = 3; // each try is one LLM request
export const NO_CART = 'No cart was captured for this payment';

/** Read the cart when the review opens: first time, or no cart was found before (it may be captured by now). */
export function needsCartRead(draft: Draft | null): boolean {
  return draft === null || (draft.from === 'none' && draft.issues.includes(NO_CART));
}

/** Reads the items of the cart this payment was for: best candidates first, until one's total matches. */
export async function readCart(
  payment: { merchant: string | null; receivedAt: number; amount: number },
  captures: readonly Capture[],
  extract: (packageName: string, snapshots: string[]) => Promise<Extraction>
): Promise<Draft> {
  const candidates = cartCandidates(payment, captures).slice(0, MAX_TRIES);
  if (candidates.length === 0) return { items: [], issues: [NO_CART], from: 'none' };
  const pkg = MERCHANT_APPS[payment.merchant!];
  // Best = total matches the payment, then fewest problems (a cart captured without its item rows has none).
  let best: { draft: Draft; score: number } | null = null;
  for (const snapshots of candidates) {
    const e = await extract(pkg, snapshots);
    const mismatch = amountIssue(e.finalAmount, payment.amount);
    const problems = checkExtraction(e).issues;
    const draft: Draft = { items: e.items, issues: [...(mismatch ? [mismatch] : []), ...problems], from: 'cart' };
    const score = (mismatch ? 100 : 0) + problems.length;
    if (score === 0) return draft;
    if (!best || score < best.score) best = { draft, score };
  }
  return best!.draft;
}
