import { shortRupees } from '../../src/summary/money';

describe('shortRupees (month columns)', () => {
  it('keeps small amounts whole and shortens thousands and lakhs', () => {
    expect(shortRupees(0)).toBe('₹0');
    expect(shortRupees(950.4)).toBe('₹950');
    expect(shortRupees(12345)).toBe('₹12.3k');
    expect(shortRupees(40000)).toBe('₹40k');
    expect(shortRupees(123456)).toBe('₹1.2L');
    expect(shortRupees(9_99_999)).toBe('₹10L');
  });
});
