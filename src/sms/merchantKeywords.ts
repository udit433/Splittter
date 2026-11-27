// Bank SMS payee name keyword → merchant. Edit freely; order doesn't matter (longest match wins).
// Add entries only from real SMS samples, and only with the owner's OK.
// Names are truncated/misspelt by banks, so keep keywords short but specific.
export const MERCHANT_KEYWORDS: Record<string, string> = {
  INSTAMAR: 'instamart', // SWIGGY INSTAMAR(T), SWIIGY INSTAMAR
  INSTAMRT: 'instamart', // PYU*INSTAMRT G
  SWIGGY: 'swiggy', // Swiggy food
  CTRLX: 'ownly', // CTRLX TECHNOLOG
  ZOMATO: 'zomato', // ZOMATO CYBS
  ZEPTO: 'zepto', // ZEPTO MARKETPLA
  BLINKIT: 'blinkit', // not yet seen in a real SMS; added with OK on 2026-11-26
  'BLINK COMMERCE': 'blinkit', // company name on card statements
  FLIPKART: 'flipkart', // FLIPKART INTERNET / PAYMENTS (Minutes and normal shopping); not yet seen in a real SMS
};
