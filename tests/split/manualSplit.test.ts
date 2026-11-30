import { manualSplit } from '../../src/split/manualSplit';

const entries = (...values: string[]) => values.map((value, i) => ({ personId: i + 1, value }));
const amounts = (r: ReturnType<typeof manualSplit>) => r.shares.map((s) => s.amount);

describe('manualSplit', () => {
  describe('exact amounts', () => {
    it('uses the amounts as typed when they add up to the total (commas allowed)', () => {
      const r = manualSplit('amounts', 1500, entries('1,000', '500'));
      expect(r).toEqual({ shares: [{ personId: 1, amount: 1000 }, { personId: 2, amount: 500 }], issue: null });
    });

    it('says how much is left, or how much is over', () => {
      expect(manualSplit('amounts', 1500, entries('1000', '')).issue).toBe('₹500 left to split');
      expect(manualSplit('amounts', 1500, entries('1000', '600.5')).issue).toBe('₹100.50 more than the total');
    });
  });

  describe('percentages', () => {
    it('turns percentages into rupees that add up to the total exactly', () => {
      expect(amounts(manualSplit('percent', 100, entries('33.33', '33.33', '33.34')))).toEqual([33.33, 33.33, 33.34]);
      expect(amounts(manualSplit('percent', 99.99, entries('50', '50')))).toEqual([50, 49.99]);
      expect(manualSplit('percent', 99.99, entries('50', '50')).issue).toBeNull();
    });

    it('needs them to add up to 100%', () => {
      const r = manualSplit('percent', 1000, entries('50', '40'));
      expect(r.issue).toBe('Adds up to 90%, not 100%');
      expect(amounts(r)).toEqual([500, 400]);
    });
  });

  describe('shares (ratio)', () => {
    it('splits by ratio, to the paisa', () => {
      expect(amounts(manualSplit('shares', 1500, entries('2', '1')))).toEqual([1000, 500]);
      expect(amounts(manualSplit('shares', 100, entries('1', '1', '1')))).toEqual([33.34, 33.33, 33.33]);
      expect(amounts(manualSplit('shares', 100, entries('1.5', '0', '0.5')))).toEqual([75, 0, 25]);
    });

    it('needs at least one share', () => {
      const r = manualSplit('shares', 100, entries('0', ''));
      expect(r.issue).toBe('Give someone a share');
      expect(amounts(r)).toEqual([0, 0]);
    });
  });

  it('rejects anything that is not a number of 0 or more', () => {
    expect(manualSplit('amounts', 100, entries('abc', '100')).issue).toBe('Enter numbers only (0 or more)');
    expect(manualSplit('shares', 100, entries('-1', '2')).issue).toBe('Enter numbers only (0 or more)');
  });
});
