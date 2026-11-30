import { BRAND_KEYWORDS } from '../../src/finance/brandKeywords';
import { categorize, payeeKey } from '../../src/finance/categorize';
import { SPEND_CATEGORIES } from '../../src/finance/spendCategories';

const none = () => null;

describe('payeeKey', () => {
  it('uses the UPI id when there is one, else the cleaned payee name', () => {
    expect(payeeKey({ merchantRaw: 'MOHAN ST', vpa: 'paytmqr1ab' })).toBe('vpa:paytmqr1ab');
    expect(payeeKey({ merchantRaw: 'Gopal st', vpa: 'q12345 678@' })).toBe('vpa:q12345678@');
    expect(payeeKey({ merchantRaw: 'pyu*Myntra  Desi', vpa: null })).toBe('name:PYU MYNTRA DESI');
  });
});

describe('categorize', () => {
  it('recognises major brands from SMS payee names and statement UPI ids', () => {
    expect(categorize({ merchantRaw: 'PYU*MYNTRA DESI', vpa: null }, none)).toBe('clothing');
    expect(categorize({ merchantRaw: 'SWIGGY INSTAMAR', vpa: null }, none)).toBe('groceries');
    expect(categorize({ merchantRaw: 'SWIGGY', vpa: null }, none)).toBe('food');
    expect(categorize({ merchantRaw: 'ZOMATO', vpa: 'pay zomato@' }, none)).toBe('food');
    expect(categorize({ merchantRaw: 'NETFLIX', vpa: 'netflixupi' }, none)).toBe('entertainment');
    expect(categorize({ merchantRaw: 'ICCL - M', vpa: 'groww.iccl' }, none)).toBe('investment');
    expect(categorize({ merchantRaw: 'Google Play', vpa: null }, none)).toBe('entertainment');
    expect(categorize({ merchantRaw: 'HARDCASTLE RESTAU', vpa: null }, none)).toBe('food'); // McDonald's (west/south)
    expect(categorize({ merchantRaw: 'H AND M HENNES', vpa: null }, none)).toBe('clothing');
    expect(categorize({ merchantRaw: 'ROPPEN TRANSPORTA', vpa: null }, none)).toBe('commute'); // Rapido
    expect(categorize({ merchantRaw: 'INDIAN OIL CORP', vpa: null }, none)).toBe('fuel');
  });

  it('picks the longest keyword, so JioMart is groceries and JioHotstar is entertainment', () => {
    expect(categorize({ merchantRaw: 'JIOMART', vpa: null }, none)).toBe('groceries');
    expect(categorize({ merchantRaw: 'JIOHOTSTAR', vpa: null }, none)).toBe('entertainment');
    expect(categorize({ merchantRaw: 'RELIANCE JIO', vpa: null }, none)).toBe('bills');
  });

  it('matches short keywords only as whole words', () => {
    expect(categorize({ merchantRaw: 'KFC INDIA', vpa: null }, none)).toBe('food');
    expect(categorize({ merchantRaw: 'UBER INDIA', vpa: null }, none)).toBe('commute');
    expect(categorize({ merchantRaw: 'UBERTO TRADERS', vpa: null }, none)).toBeNull();
    expect(categorize({ merchantRaw: 'PVRINOXLTD', vpa: null }, none)).toBeNull();
  });

  it("uses the owner's saved choice first, even over a brand", () => {
    const learned = (key: string) => ({ 'vpa:paytmqr1ab': 'groceries', 'name:SWIGGY': 'groceries' })[key] ?? null;
    expect(categorize({ merchantRaw: 'MOHAN ST', vpa: 'paytmqr1ab' }, learned)).toBe('groceries');
    expect(categorize({ merchantRaw: 'SWIGGY', vpa: null }, learned)).toBe('groceries');
  });

  it('returns null for a payee it cannot place', () => {
    expect(categorize({ merchantRaw: 'RAMESHWA', vpa: 'rameshwar' }, none)).toBeNull();
    expect(categorize({ merchantRaw: 'Unknown payee', vpa: null }, none)).toBeNull();
  });
});

describe('the brand table', () => {
  it('only points at real spending categories', () => {
    const ids = new Set(SPEND_CATEGORIES.map((c) => c.id));
    for (const [kw, cat] of Object.entries(BRAND_KEYWORDS)) expect([kw, ids.has(cat)]).toEqual([kw, true]);
  });

  it('has the major brands for each everyday category', () => {
    const count = (cat: string) => Object.values(BRAND_KEYWORDS).filter((c) => c === cat).length;
    for (const cat of ['groceries', 'food', 'commute', 'fuel', 'entertainment', 'clothing', 'shopping', 'bills', 'health', 'travel']) {
      expect([cat, count(cat) >= 10]).toEqual([cat, true]);
    }
  });
});
