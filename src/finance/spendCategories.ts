// What a payment was for (finance), unlike item categories (src/items/categories.ts: who eats what, for splits).
// `spend: false` = money moved, not spent (left out of spending totals).

export type SpendCategory = { id: string; name: string; spend: boolean };

export const SPEND_CATEGORIES: readonly SpendCategory[] = [
  { id: 'groceries', name: 'Groceries', spend: true },
  { id: 'food', name: 'Food & dining', spend: true },
  { id: 'commute', name: 'Commute', spend: true },
  { id: 'fuel', name: 'Fuel', spend: true },
  { id: 'bike', name: 'Bike maintenance', spend: true },
  { id: 'entertainment', name: 'Entertainment & subscriptions', spend: true },
  { id: 'clothing', name: 'Clothing', spend: true },
  { id: 'shopping', name: 'Shopping', spend: true },
  { id: 'rent', name: 'Rent', spend: true },
  { id: 'maid', name: 'Maid & home help', spend: true },
  { id: 'bills', name: 'Bills & recharges', spend: true },
  { id: 'health', name: 'Health & fitness', spend: true },
  { id: 'travel', name: 'Travel', spend: true },
  { id: 'other', name: 'Other', spend: true },
  { id: 'investment', name: 'Investments', spend: false },
  { id: 'self-transfer', name: 'Own accounts', spend: false },
];

/** Pass the full list (src/data/spendCategories.ts) to name the owner's own categories too. */
export const spendCategoryName = (id: string | null, all: readonly SpendCategory[] = SPEND_CATEGORIES) =>
  all.find((c) => c.id === id)?.name ?? 'Not set';
