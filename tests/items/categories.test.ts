import {
  CATEGORIES,
  canHave,
  categoryName,
  describeCategories,
  parseCategories,
  parseCategory,
  sections,
  slugify,
} from '../../src/items/categories';

// Built-ins plus one the owner added in the app, in a new section.
const petFood = { id: 'my-pet-food', name: 'Pet food', section: 'Pets', custom: true };
const cats = [...CATEGORIES, petFood];

describe('categories', () => {
  it('have unique ids and every one sits in a section', () => {
    const ids = CATEGORIES.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(sections(CATEGORIES).flatMap((s) => s.categories)).toHaveLength(CATEGORIES.length);
  });

  it('groups an added category under its own new section, after the built-in ones', () => {
    expect(sections(cats).at(-1)).toEqual({ section: 'Pets', categories: [petFood] });
  });

  it('parse only known ids', () => {
    expect(parseCategory(cats, 'desserts')).toBe('desserts');
    expect(parseCategory(cats, 'my-pet-food')).toBe('my-pet-food');
    expect(parseCategory(CATEGORIES, 'my-pet-food')).toBeNull();
    expect(parseCategory(cats, 'Desserts')).toBeNull();
    expect(parseCategory(cats, undefined)).toBeNull();
    expect(parseCategories(cats, ['eggs', 'nope', 'my-pet-food', 'milk', 'eggs'])).toEqual(['milk', 'eggs', 'my-pet-food']);
  });

  it('names an unknown category Uncategorised', () => {
    expect(categoryName(cats, 'desserts')).toBe('Desserts & sweets');
    expect(categoryName(cats, 'my-pet-food')).toBe('Pet food');
    expect(categoryName(cats, null)).toBe('Uncategorised');
  });

  it('makes ids from names', () => {
    expect(slugify('  Pet food & treats! ')).toBe('pet-food-treats');
  });
});

describe('describeCategories', () => {
  it('names a whole section once, and single categories otherwise', () => {
    const meat = CATEGORIES.filter((c) => c.section === 'Meat & fish').map((c) => c.id);
    expect(describeCategories(cats, [...meat, 'eggs'])).toBe('Eggs & egg dishes, Meat & fish');
    expect(describeCategories(cats, ['my-pet-food'])).toBe('Pets');
    expect(describeCategories(cats, [])).toBe('');
  });
});

describe('canHave', () => {
  const swati = { avoids: ['milk', 'eggs'] };

  it('goes by the item category, not its ingredients', () => {
    expect(canHave(swati, 'desserts')).toBe(true); // tiramisu
    expect(canHave(swati, 'chicken')).toBe(true);
    expect(canHave(swati, 'milk')).toBe(false);
    expect(canHave(swati, 'eggs')).toBe(false);
  });

  it('shares uncategorised items with everyone', () => {
    expect(canHave(swati, null)).toBe(true);
  });
});
