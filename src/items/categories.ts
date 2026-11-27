// What kind of thing an item is. Each item gets one category; people pick the categories they don't
// have. Loosely follows quick-commerce aisles (Open Food Facts' taxonomy is far too fine-grained).
// These are built in (the extractor prompt's rules name some of them); the owner can add more in the
// app (custom: true, stored on the phone). Ids are stored, so rename names freely but don't change ids.
export type Category = { id: string; name: string; section: string; custom?: boolean };

export const CATEGORIES: readonly Category[] = [
  { id: 'milk', name: 'Milk & milk drinks', section: 'Dairy & eggs' },
  { id: 'curd', name: 'Curd, lassi & buttermilk', section: 'Dairy & eggs' },
  { id: 'paneer-cheese', name: 'Paneer & cheese', section: 'Dairy & eggs' },
  { id: 'butter-ghee', name: 'Butter, ghee & cream', section: 'Dairy & eggs' },
  { id: 'eggs', name: 'Eggs & egg dishes', section: 'Dairy & eggs' },

  { id: 'chicken', name: 'Chicken', section: 'Meat & fish' },
  { id: 'mutton', name: 'Mutton & lamb', section: 'Meat & fish' },
  { id: 'fish', name: 'Fish & seafood', section: 'Meat & fish' },
  { id: 'pork', name: 'Pork', section: 'Meat & fish' },
  { id: 'beef', name: 'Beef', section: 'Meat & fish' },
  { id: 'other-meat', name: 'Other meat', section: 'Meat & fish' },

  { id: 'vegetables', name: 'Vegetables', section: 'Fruits & vegetables' },
  { id: 'fruits', name: 'Fruits', section: 'Fruits & vegetables' },

  { id: 'veg-meal', name: 'Veg meals & dishes', section: 'Meals' },

  { id: 'staples', name: 'Atta, rice & dal', section: 'Kitchen' },
  { id: 'masala-oil', name: 'Masalas, oil & sauces', section: 'Kitchen' },
  { id: 'bread', name: 'Bread & bakery', section: 'Kitchen' },
  { id: 'instant', name: 'Noodles & instant food', section: 'Kitchen' },
  { id: 'breakfast', name: 'Cereals & spreads', section: 'Kitchen' },

  { id: 'snacks', name: 'Chips & namkeen', section: 'Snacks & sweets' },
  { id: 'biscuits', name: 'Biscuits & cookies', section: 'Snacks & sweets' },
  { id: 'chocolates', name: 'Chocolates & candy', section: 'Snacks & sweets' },
  { id: 'desserts', name: 'Desserts & sweets', section: 'Snacks & sweets' },
  { id: 'ice-cream', name: 'Ice cream', section: 'Snacks & sweets' },

  { id: 'tea-coffee', name: 'Tea & coffee', section: 'Drinks' },
  { id: 'soft-drinks', name: 'Juices & soft drinks', section: 'Drinks' },
  { id: 'water', name: 'Water', section: 'Drinks' },
  { id: 'alcohol', name: 'Alcohol', section: 'Drinks' },

  { id: 'household', name: 'Cleaning & household', section: 'Home & personal' },
  { id: 'personal-care', name: 'Personal care', section: 'Home & personal' },
  { id: 'stationery', name: 'Stationery', section: 'Home & personal' },
  { id: 'other', name: 'Other', section: 'Home & personal' },
];

/** Categories grouped by section, sections in first-seen order (built-ins first, then added ones). */
export function sections(cats: readonly Category[]) {
  return [...new Set(cats.map((c) => c.section))].map((section) => ({
    section,
    categories: cats.filter((c) => c.section === section),
  }));
}

export const categoryName = (cats: readonly Category[], id: string | null) =>
  (id && cats.find((c) => c.id === id)?.name) || 'Uncategorised';

/** Short label for a set of categories: a fully ticked section is named once. */
export function describeCategories(cats: readonly Category[], ids: readonly string[]): string {
  return sections(cats)
    .flatMap(({ section, categories }) => {
      const ticked = categories.filter((c) => ids.includes(c.id));
      return ticked.length === categories.length ? [section] : ticked.map((c) => c.name);
    })
    .join(', ');
}

/** A known category id, or null (untrusted input: model replies, stored values). */
export function parseCategory(cats: readonly Category[], value: unknown): string | null {
  return typeof value === 'string' && cats.some((c) => c.id === value) ? value : null;
}

/** Known category ids, each once, in list order. */
export function parseCategories(cats: readonly Category[], values: readonly unknown[]): string[] {
  return cats.map((c) => c.id).filter((id) => values.includes(id));
}

/** "Pet food & treats!" -> "pet-food-treats" */
export const slugify = (name: string) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

/** A person shares an item unless they don't have its category. Uncategorised items are shared by all. */
export function canHave(person: { avoids: readonly string[] }, category: string | null): boolean {
  return category === null || !person.avoids.includes(category);
}
