// Payee keyword → spending category (src/finance/spendCategories.ts), for the major Indian brands.
// Matched against the SMS payee name and the statement's UPI id, upper-cased with punctuation as spaces.
// Keywords of 5 letters or fewer must be a whole word ("UBER" ≠ "UBERTO"); longer ones may start a word
// ("NETFLIX" in "NETFLIXUPI"). The longest match wins ("JIOMART" over "JIO"). The owner's own picks
// (saved per payee) always come first. Company names are the legal names banks often show instead.
export const BRAND_KEYWORDS: Record<string, string> = {
  // Groceries
  INSTAMART: 'groceries',
  INSTAMAR: 'groceries', // SWIGGY INSTAMAR (truncated)
  INSTAMRT: 'groceries',
  ZEPTO: 'groceries',
  BLINKIT: 'groceries',
  'BLINK COMMERCE': 'groceries',
  GROFERS: 'groceries',
  BIGBASKET: 'groceries',
  'BIG BASKET': 'groceries',
  'INNOVATIVE RETAIL': 'groceries', // bigbasket's company
  DMART: 'groceries',
  'AVENUE SUPERMART': 'groceries', // DMart's company
  JIOMART: 'groceries',
  'RELIANCE FRESH': 'groceries',
  'RELIANCE SMART': 'groceries',
  'MORE RETAIL': 'groceries',
  SPENCERS: 'groceries',
  'NATURES BASKET': 'groceries',
  'COUNTRY DELIGHT': 'groceries',
  MILKBASKET: 'groceries',
  LICIOUS: 'groceries',
  FRESHTOHOME: 'groceries',
  'AMAZON FRESH': 'groceries',

  // Food & dining
  SWIGGY: 'food',
  ZOMATO: 'food',
  MCDONALD: 'food',
  HARDCASTLE: 'food', // McDonald's (west & south)
  'CONNAUGHT PLAZA': 'food', // McDonald's (north & east)
  'BURGER KING': 'food',
  BURGERKING: 'food',
  KFC: 'food',
  DOMINO: 'food',
  'JUBILANT FOODWORKS': 'food', // Domino's
  'PIZZA HUT': 'food',
  SUBWAY: 'food',
  STARBUCKS: 'food',
  CHAAYOS: 'food',
  'CAFE COFFEE DAY': 'food',
  'THIRD WAVE': 'food',
  'BLUE TOKAI': 'food',
  HALDIRAM: 'food',
  BEHROUZ: 'food',
  'REBEL FOODS': 'food', // Faasos, Behrouz, Oven Story
  FAASOS: 'food',
  'WOW MOMO': 'food',
  'BIRYANI BY KILO': 'food',
  'BARBEQUE NATION': 'food',
  'TACO BELL': 'food',
  EATCLUB: 'food',

  // Commute
  RAPIDO: 'commute',
  ROPPEN: 'commute', // Rapido's company
  UBER: 'commute',
  OLACABS: 'commute',
  'OLA CABS': 'commute',
  'ANI TECHNOLOGIES': 'commute', // Ola's company
  'NAMMA YATRI': 'commute',
  BLUSMART: 'commute',
  YULU: 'commute',
  BOUNCE: 'commute',
  BMRCL: 'commute', // Bengaluru metro
  DMRC: 'commute', // Delhi metro
  'METRO RAIL': 'commute',
  FASTAG: 'commute',
  PARKING: 'commute',

  // Fuel
  'INDIAN OIL': 'fuel',
  IOCL: 'fuel',
  HPCL: 'fuel',
  'HINDUSTAN PETROLEUM': 'fuel',
  BPCL: 'fuel',
  'BHARAT PETROLEUM': 'fuel',
  SHELL: 'fuel',
  NAYARA: 'fuel',
  'JIO BP': 'fuel',
  'RELIANCE BP': 'fuel',
  'ESSAR OIL': 'fuel',
  'PETROL PUMP': 'fuel',
  'FILLING STATION': 'fuel',
  'SERVICE STATION': 'fuel', // most Indian petrol pumps are named "… Service Station"

  // Bike maintenance
  'ROYAL ENFIELD': 'bike',
  'HERO MOTOCORP': 'bike',
  'HONDA MOTORCYCLE': 'bike',
  'BAJAJ AUTO': 'bike',
  'TVS MOTOR': 'bike',
  YAMAHA: 'bike',
  'SUZUKI MOTORCYCLE': 'bike',
  KTM: 'bike',
  GOMECHANIC: 'bike',
  'BIKE SERVICE': 'bike',

  // Entertainment & subscriptions
  NETFLIX: 'entertainment',
  SPOTIFY: 'entertainment',
  BOOKMYSHOW: 'entertainment',
  BIGTREE: 'entertainment', // BookMyShow's company
  PVR: 'entertainment',
  INOX: 'entertainment',
  CINEPOLIS: 'entertainment',
  JIOHOTSTAR: 'entertainment',
  HOTSTAR: 'entertainment',
  'NOVI DIGITAL': 'entertainment', // Hotstar's company
  SONYLIV: 'entertainment',
  ZEE5: 'entertainment',
  'PRIME VIDEO': 'entertainment',
  YOUTUBE: 'entertainment',
  'GOOGLE PLAY': 'entertainment',
  'APPLE MEDIA': 'entertainment',
  'DISTRICT MOVIE': 'entertainment', // Zomato's District
  PLAYSTATION: 'entertainment',
  STEAM: 'entertainment',

  // Clothing
  MYNTRA: 'clothing',
  AJIO: 'clothing',
  HENNES: 'clothing', // H&M
  'H AND M': 'clothing',
  ZARA: 'clothing',
  INDITEX: 'clothing', // Zara's company
  UNIQLO: 'clothing',
  TRENT: 'clothing', // Westside, Zudio
  ZUDIO: 'clothing',
  WESTSIDE: 'clothing',
  'MAX FASHION': 'clothing',
  'LIFESTYLE INTERNATIONAL': 'clothing',
  PANTALOONS: 'clothing',
  'ADITYA BIRLA FASHION': 'clothing',
  'SHOPPERS STOP': 'clothing',
  LEVI: 'clothing',
  NIKE: 'clothing',
  ADIDAS: 'clothing',
  PUMA: 'clothing',
  BEWAKOOF: 'clothing',
  'SOULED STORE': 'clothing',
  SNITCH: 'clothing',
  DECATHLON: 'clothing',

  // Shopping
  AMAZON: 'shopping',
  FLIPKART: 'shopping',
  MEESHO: 'shopping',
  NYKAA: 'shopping',
  CROMA: 'shopping',
  'RELIANCE DIGITAL': 'shopping',
  IKEA: 'shopping',
  PEPPERFRY: 'shopping',
  'URBAN LADDER': 'shopping',
  'TATA CLIQ': 'shopping',
  FIRSTCRY: 'shopping',
  LENSKART: 'shopping',
  'APPLE INDIA': 'shopping',
  'VIJAY SALES': 'shopping',

  // Rent
  NOBROKER: 'rent',
  NESTAWAY: 'rent',
  'STANZA LIVING': 'rent',
  ZOLO: 'rent',

  // Maid & home help
  'URBAN COMPANY': 'maid',
  URBANCLAP: 'maid',
  SNABBIT: 'maid',
  PRONTO: 'maid',
  BROOMEES: 'maid',
  HOUSEJOY: 'maid',

  // Bills & recharges
  AIRTEL: 'bills',
  JIO: 'bills',
  'RELIANCE JIO': 'bills',
  VODAFONE: 'bills',
  BSNL: 'bills',
  BESCOM: 'bills', // Bengaluru electricity
  'TATA POWER': 'bills',
  'ADANI ELECTRICITY': 'bills',
  BSES: 'bills',
  MSEDCL: 'bills',
  BWSSB: 'bills', // Bengaluru water
  'ACT FIBERNET': 'bills',
  HATHWAY: 'bills',
  'TATA PLAY': 'bills',
  INDANE: 'bills',
  'HP GAS': 'bills',
  BHARATGAS: 'bills',

  // Health & fitness
  APOLLO: 'health',
  PHARMEASY: 'health',
  NETMEDS: 'health',
  '1MG': 'health',
  MEDPLUS: 'health',
  PRACTO: 'health',
  CULTFIT: 'health',
  'CULT FIT': 'health',
  CUREFIT: 'health',
  HEALTHIFYME: 'health',
  FORTIS: 'health',
  'MANIPAL HOSPITAL': 'health',
  'NARAYANA HEALTH': 'health',

  // Travel
  IRCTC: 'travel',
  MAKEMYTRIP: 'travel',
  GOIBIBO: 'travel',
  CLEARTRIP: 'travel',
  INDIGO: 'travel',
  INTERGLOBE: 'travel', // IndiGo's company
  'AIR INDIA': 'travel',
  AKASA: 'travel',
  SPICEJET: 'travel',
  REDBUS: 'travel',
  OYO: 'travel',
  AIRBNB: 'travel',
  IXIGO: 'travel',
  EASEMYTRIP: 'travel',
  ZOOMCAR: 'travel',

  // Investments (not spending)
  GROWW: 'investment',
  ICCL: 'investment', // Indian Clearing Corp: mutual fund purchases
  'INDIAN CLEARING': 'investment',
  ZERODHA: 'investment',
  KUVERA: 'investment',
  UPSTOX: 'investment',
  'ANGEL ONE': 'investment',
  'PAYTM MONEY': 'investment',
  SMALLCASE: 'investment',
  INDMONEY: 'investment',
  'MUTUAL FUND': 'investment',
};
