import { amountIssue, cartCandidates, showsAmount } from '../../src/match/findCart';

const MIN = 60_000;
const paidAt = 1_000 * MIN;
const swiggy = 'in.swiggy.android';
const dump = (file: string, at: number, text: string, packageName = swiggy) => ({ packageName, file, savedAt: at, text });

describe('showsAmount', () => {
  it('finds the rupee amount with or without paise and commas', () => {
    expect(showsAmount('To Pay ₹238', 238)).toBe(true);
    expect(showsAmount('To Pay\n₹ 238.00', 238)).toBe(true);
    expect(showsAmount('₹289.40\nTOTAL', 289.4)).toBe(true);
    expect(showsAmount('Grand total ₹1,234', 1234)).toBe(true);
  });

  it('does not match a longer number or other paise', () => {
    expect(showsAmount('₹2380', 238)).toBe(false);
    expect(showsAmount('₹238.50', 238)).toBe(false);
    expect(showsAmount('238 items', 238)).toBe(false);
  });
});

describe('cartCandidates', () => {
  const payment = { merchant: 'instamart', receivedAt: paidAt, amount: 238 };

  it('returns nothing for a payee that is not a known app', () => {
    expect(cartCandidates({ ...payment, merchant: null }, [dump('cart-1', paidAt - MIN, 'To Pay ₹238')])).toEqual([]);
  });

  it("groups that app's snapshots into sessions, ignoring other apps, old captures and the skipped-screen file", () => {
    const dumps = [
      dump('cart-1', paidAt - 3 * MIN, 'Milk\nTo Pay ₹238'),
      dump('cart-2', paidAt - 2 * MIN, 'Bread\nItem total\nTo Pay ₹238'),
      dump('cart-3', paidAt - 2 * MIN + 1, 'Bread\nItem total\nTo Pay ₹238'), // same text again: kept once
      dump('cart-0', paidAt - 90 * MIN, 'To Pay ₹238'), // before the 60-minute window
      dump('cart-9', paidAt - MIN, 'To Pay ₹238', 'com.zeptoconsumerapp'),
      dump('last-skipped.txt', paidAt, 'home screen'),
    ];
    expect(cartCandidates(payment, dumps)).toEqual([['Milk\nTo Pay ₹238', 'Bread\nItem total\nTo Pay ₹238']]);
  });

  it('starts a new session after a gap or when an order page follows a cart', () => {
    const dumps = [
      dump('cart-1', paidAt - 40 * MIN, 'old cart To Pay ₹500'),
      dump('cart-2', paidAt - 5 * MIN, 'new cart To Pay ₹238'),
      dump('ORD123-3', paidAt + 10 * MIN, 'Order #ORD123 Paid ₹238'),
    ];
    expect(cartCandidates(payment, dumps)).toHaveLength(3);
  });

  it('puts sessions showing the paid amount first (order pages before carts), then the cart closest before the payment', () => {
    const dumps = [
      dump('cart-1', paidAt - 40 * MIN, 'cart A To Pay ₹238'),
      dump('cart-2', paidAt - 5 * MIN, 'cart B To Pay ₹199'),
      dump('cart-3', paidAt - 20 * MIN, 'cart C To Pay ₹238'),
      dump('ORD9-4', paidAt + 30 * MIN, 'Order #ORD9 Paid ₹238'),
    ];
    expect(cartCandidates(payment, dumps).map((s) => s[0])).toEqual([
      'Order #ORD9 Paid ₹238',
      'cart C To Pay ₹238',
      'cart A To Pay ₹238',
      'cart B To Pay ₹199',
    ]);
  });

  it('takes an order page opened days later only when it shows the paid amount', () => {
    const dumps = [
      dump('ORD7-1', paidAt + 3 * 24 * 60 * MIN, 'Order #ORD7 Paid ₹238'),
      dump('ORD8-2', paidAt + 3 * 24 * 60 * MIN + 10 * MIN, 'Order #ORD8 Paid ₹500'),
    ];
    expect(cartCandidates(payment, dumps)).toEqual([['Order #ORD7 Paid ₹238']]);
  });

  it('searches the whole day for a statement payment (date known, time not)', () => {
    const noon = new Date(2026, 10, 29, 12).getTime();
    const morning = new Date(2026, 10, 29, 8).getTime();
    const dayBefore = new Date(2026, 10, 28, 22).getTime();
    const dumps = [dump('cart-1', morning, 'cart To Pay ₹238'), dump('cart-2', dayBefore, 'old To Pay ₹238')];
    expect(cartCandidates({ ...payment, receivedAt: noon, timeKnown: false }, dumps)).toEqual([['cart To Pay ₹238']]);
  });

  it('keeps only the latest snapshots of a long session', () => {
    const dumps = Array.from({ length: 12 }, (_, i) => dump(`cart-${i}`, paidAt - 10 * MIN + i * 1000, `snap ${i}`));
    const [session] = cartCandidates(payment, dumps);
    expect(session).toHaveLength(8);
    expect(session.at(-1)).toBe('snap 11');
  });
});

describe('amountIssue', () => {
  it('is null when the bill total matches the payment within a rupee', () => {
    expect(amountIssue(238.4, 238)).toBeNull();
  });

  it('explains a mismatch or a missing total', () => {
    expect(amountIssue(199, 238)).toBe('Cart total ₹199 is not the ₹238 paid');
    expect(amountIssue(null, 238)).toBe('No total found on the cart');
  });
});
