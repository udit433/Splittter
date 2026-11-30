import { dayLabel, monthName } from '../../src/ui/paymentLabels';

describe('date labels on the Spending screen', () => {
  it('names a month from YYYY-MM', () => {
    expect(monthName('2026-11')).toBe('November');
    expect(monthName('2027-01')).toBe('January');
  });

  it('labels a payment day from its full date (YYYY-MM-DD)', () => {
    expect(dayLabel('2026-11-23')).toBe('23 Nov');
    expect(dayLabel('2026-12-01')).toBe('1 Dec');
  });
});
