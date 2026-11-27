import { splitBill } from '../../src/split/splitBill';

const MEAT = ['chicken', 'mutton', 'fish', 'pork', 'beef', 'other-meat'];
const me = { id: 1, avoids: [] };
const aryan = { id: 2, avoids: [] };
const avantika = { id: 3, avoids: MEAT };
const swati = { id: 4, avoids: ['milk', 'eggs'] };
const flat = [me, aryan, avantika, swati];

const amounts = (r: ReturnType<typeof splitBill>) => Object.fromEntries(r.shares.map((s) => [s.personId, s.amount]));

describe('splitBill', () => {
  it('splits each item among the people who have its category', () => {
    const r = splitBill(
      [
        { name: 'Chicken biryani', price: 300, category: 'chicken' }, // me, aryan, swati
        { name: 'Amul Taaza milk', price: 210, category: 'milk' }, // me, aryan, avantika
        { name: 'Bread', price: 40, category: 'bread' }, // everyone
      ],
      550,
      flat
    );
    expect(amounts(r)).toEqual({ 1: 180, 2: 180, 3: 80, 4: 110 });
    expect(r.nobodyCanHave).toEqual([]);
  });

  it('shares desserts and uncategorised items with everyone', () => {
    const r = splitBill(
      [
        { name: 'Tiramisu', price: 200, category: 'desserts' },
        { name: 'Mystery', price: 40, category: null },
      ],
      240,
      flat
    );
    expect(amounts(r)).toEqual({ 1: 60, 2: 60, 3: 60, 4: 60 });
  });

  it('spreads fees and discounts in proportion to item shares', () => {
    const items = [
      { name: 'Chicken', price: 300, category: 'chicken' }, // me, swati: 150 each
      { name: 'Milk', price: 100, category: 'milk' }, // me, avantika: 50 each
    ];
    // ₹40 of fees on ₹400 of items = +10% each
    expect(amounts(splitBill(items, 440, [me, avantika, swati]))).toEqual({ 1: 220, 3: 55, 4: 165 });
    // ₹40 discount = -10% each
    expect(amounts(splitBill(items, 360, [me, avantika, swati]))).toEqual({ 1: 180, 3: 45, 4: 135 });
  });

  it('rounds to paise and still adds up to the total exactly', () => {
    const r = splitBill([{ name: 'Pizza', price: 100, category: 'veg-meal' }], 100, [me, aryan, avantika]);
    const paise = r.shares.map((s) => Math.round(s.amount * 100));
    expect(paise.reduce((a, b) => a + b, 0)).toBe(10000);
    expect(paise.sort()).toEqual([3333, 3333, 3334]);
  });

  it('splits an item nobody in the group can have among everyone, and reports it', () => {
    const avoidsAll = { id: 5, avoids: ['chicken'] };
    const r = splitBill([{ name: 'Chicken roll', price: 120, category: 'chicken' }], 120, [avantika, avoidsAll]);
    expect(amounts(r)).toEqual({ 3: 60, 5: 60 });
    expect(r.nobodyCanHave.map((i) => i.name)).toEqual(['Chicken roll']);
  });

  it('splits the total equally when there are no item prices', () => {
    expect(amounts(splitBill([], 90, [me, aryan, swati]))).toEqual({ 1: 30, 2: 30, 4: 30 });
  });

  it('needs at least one person', () => {
    expect(() => splitBill([], 90, [])).toThrow(/nobody/i);
  });
});
