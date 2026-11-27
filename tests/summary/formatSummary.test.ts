import { formatSummary, rupees } from '../../src/summary/formatSummary';

describe('rupees', () => {
  it('uses Indian grouping and shows paise only when there are any', () => {
    expect(rupees(238)).toBe('₹238');
    expect(rupees(1234567.5)).toBe('₹12,34,567.50');
    expect(rupees(0.1 + 0.2)).toBe('₹0.30');
  });
});

describe('formatSummary', () => {
  it('gives the per-person amounts to type into Splitwise, then the items for its notes', () => {
    const text = formatSummary({
      groupName: 'Padma House',
      total: 338,
      people: [
        { name: 'Aryan', amount: 159 },
        { name: 'Me', amount: 60 },
        { name: 'Swati', amount: 119 },
      ],
      payments: [
        {
          paymentId: 'a',
          payee: 'instamart',
          amount: 100,
          receivedAt: new Date(2026, 10, 14, 9).getTime(),
          items: [
            { name: 'Milk', quantity: 2, price: 60, category: 'milk' },
            { name: 'Bread', quantity: 1, price: 40, category: null },
          ],
        },
        { paymentId: 'b', payee: 'ZEPTO MARKETPLA', amount: 238, receivedAt: new Date(2026, 10, 21, 9).getTime(), items: [] },
      ],
    });
    expect(text).toBe(
      [
        'Padma House: ₹338 (14 Nov – 21 Nov)',
        'Aryan ₹159',
        'Me ₹60',
        'Swati ₹119',
        '',
        '14 Nov · Instamart ₹100: Milk ×2, Bread',
        '21 Nov · Zepto Marketpla ₹238',
      ].join('\n')
    );
  });
});
