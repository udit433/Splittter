import type { Extraction } from '../../src/extract/extractItems';
import { NO_CART, needsCartRead, readCart } from '../../src/match/readCart';

const paidAt = 1_000_000_000;
const payment = { merchant: 'instamart', receivedAt: paidAt, amount: 238 };
const cap = (file: string, at: number, text: string) => ({ packageName: 'in.swiggy.android', file, savedAt: at, text });
const milk = { name: 'Milk', quantity: 1, price: 238, category: 'milk' };
const result = (finalAmount: number | null): Extraction => ({ items: [milk], itemTotal: 238, statedItemCount: null, finalAmount });

describe('needsCartRead', () => {
  it('reads on first open, and again while no cart had been found (it may have been captured since)', () => {
    expect(needsCartRead(null)).toBe(true);
    expect(needsCartRead({ items: [], issues: [NO_CART], from: 'none' })).toBe(true);
  });

  it('keeps items already read, a bill photo, or a chosen equal split', () => {
    expect(needsCartRead({ items: [milk], issues: [], from: 'cart' })).toBe(false);
    expect(needsCartRead({ items: [milk], issues: [], from: 'photo' })).toBe(false);
    expect(needsCartRead({ items: [], issues: [], from: 'none' })).toBe(false);
  });
});

describe('readCart', () => {
  it('says so when nothing was captured for the payment', async () => {
    const extract = jest.fn();
    expect(await readCart(payment, [], extract)).toEqual({ items: [], issues: ['No cart was captured for this payment'], from: 'none' });
    expect(extract).not.toHaveBeenCalled();
  });

  it('uses the first candidate whose total matches the payment', async () => {
    const captures = [cap('cart-1', paidAt - 60_000, 'To Pay ₹238'), cap('cart-2', paidAt - 30 * 60_000, 'To Pay ₹500')];
    const extract = jest.fn().mockResolvedValue(result(238));
    expect(await readCart(payment, captures, extract)).toEqual({ items: [milk], issues: [], from: 'cart' });
    expect(extract).toHaveBeenCalledWith('in.swiggy.android', ['To Pay ₹238']);
  });

  it('skips a matching total with no items (e.g. only the bill part of a cart) for a later order page with items', async () => {
    const captures = [cap('cart-1', paidAt - 60_000, 'Price details\n2 items\nTotal amount ₹238'), cap('OD1-2', paidAt + 600_000, 'Milk ₹238\nTotal amount ₹238')];
    const extract = jest
      .fn()
      .mockResolvedValueOnce({ items: [], itemTotal: 238, statedItemCount: 1, finalAmount: 238 })
      .mockResolvedValueOnce(result(238));
    expect(await readCart(payment, captures, extract)).toEqual({ items: [milk], issues: [], from: 'cart' });
    expect(extract).toHaveBeenCalledTimes(2);
  });

  it('keeps a matching total with problems over a mismatch', async () => {
    const captures = [cap('cart-1', paidAt - 60_000, 'a'), cap('cart-2', paidAt - 120_000, 'b')];
    const extract = jest
      .fn()
      .mockResolvedValueOnce({ items: [], itemTotal: 238, statedItemCount: null, finalAmount: 238 })
      .mockResolvedValueOnce(result(199));
    const draft = await readCart(payment, captures, extract);
    expect(draft.issues).toEqual(['no items found', 'items add up to ₹0, bill says ₹238']);
  });

  it('tries up to three candidates, then keeps the first with the mismatch flagged', async () => {
    const captures = [1, 2, 3, 4].map((i) => cap(`cart-${i}`, paidAt - i * 10 * 60_000, `cart ${i}`));
    const extract = jest.fn().mockResolvedValue(result(199));
    const draft = await readCart(payment, captures, extract);
    expect(extract).toHaveBeenCalledTimes(3);
    expect(draft).toEqual({ items: [milk], issues: ['Cart total ₹199 is not the ₹238 paid'], from: 'cart' });
  });
});
