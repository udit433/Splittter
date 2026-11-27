import { identifyMerchant } from '../../src/sms/identifyMerchant';

describe('identifyMerchant', () => {
  it('recognises Zepto from the truncated card descriptor', () => {
    expect(identifyMerchant('ZEPTO MARKETPLA')).toBe('zepto');
  });

  it('recognises Instamart from every payee name seen, including misspellings', () => {
    expect(identifyMerchant('SWIGGY INSTAMAR')).toBe('instamart');
    expect(identifyMerchant('SWIGGY INSTAMART')).toBe('instamart');
    expect(identifyMerchant('SWIIGY INSTAMAR')).toBe('instamart');
    expect(identifyMerchant('PYU*INSTAMRT G')).toBe('instamart');
  });

  it('recognises Swiggy food, Ownly and Zomato', () => {
    expect(identifyMerchant('SWIGGY')).toBe('swiggy');
    expect(identifyMerchant('CTRLX TECHNOLOG')).toBe('ownly');
    expect(identifyMerchant('ZOMATO CYBS')).toBe('zomato');
  });

  it('recognises Blinkit and Flipkart by app or company name', () => {
    expect(identifyMerchant('BLINKIT')).toBe('blinkit');
    expect(identifyMerchant('BLINK COMMERCE P')).toBe('blinkit');
    expect(identifyMerchant('FLIPKART INTERNE')).toBe('flipkart');
    expect(identifyMerchant('PYU*FLIPKART PAY')).toBe('flipkart');
  });

  it('returns null for unknown merchants', () => {
    expect(identifyMerchant('SHARMA DHABA')).toBeNull();
  });

  it('picks the longest matching keyword, so new entries can go anywhere in the list', () => {
    const keywords = { SWIGGY: 'swiggy', 'SWIGGY DINEOUT': 'dineout' };
    expect(identifyMerchant('swiggy dineout', keywords)).toBe('dineout');
    expect(identifyMerchant('SWIGGY', keywords)).toBe('swiggy');
  });
});
