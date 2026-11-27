import { DatabaseSync } from 'node:sqlite';
import { deleteCategory, listCategories, saveCategory } from '../../src/data/categories';
import { migrate, type Db } from '../../src/data/db';
import { deleteGroup, listGroups, saveGroup } from '../../src/data/groups';
import { applyKnownItems, deleteKnownItem, listKnownItems, saveKnownItem } from '../../src/data/knownItems';
import { deletePerson, listPeople, savePerson } from '../../src/data/people';

// The app uses expo-sqlite; tests run the same SQL on Node's built-in SQLite.
function testDb(): Db {
  const d = new DatabaseSync(':memory:');
  return {
    exec: (sql) => d.exec(sql),
    run: (sql, params = []) => ({ lastInsertRowId: Number(d.prepare(sql).run(...params).lastInsertRowid) }),
    all: <T,>(sql: string, params: (string | number | null)[] = []) => d.prepare(sql).all(...params).map((r) => ({ ...r }) as T),
    transaction: (fn) => {
      d.exec('BEGIN');
      try {
        fn();
        d.exec('COMMIT');
      } catch (e) {
        d.exec('ROLLBACK');
        throw e;
      }
    },
  };
}

let db: Db;
beforeEach(() => {
  db = testDb();
  migrate(db);
});

describe('first run', () => {
  it('starts with the flat and the Padma House group', () => {
    expect(listPeople(db)).toEqual([
      { id: 2, name: 'Aryan', avoids: [] },
      { id: 3, name: 'Avantika', avoids: ['chicken', 'mutton', 'fish', 'pork', 'beef', 'other-meat'] },
      { id: 1, name: 'Me', avoids: [] },
      { id: 4, name: 'Swati', avoids: ['milk', 'eggs'] },
    ]);
    expect(listKnownItems(db)).toEqual([]);
    expect(listGroups(db)).toEqual([{ id: 1, name: 'Padma House', memberIds: [1, 2, 3, 4] }]);
  });

  it('migrating again changes nothing', () => {
    migrate(db);
    expect(listPeople(db)).toHaveLength(4);
    expect(listGroups(db)).toHaveLength(1);
  });
});

describe('people', () => {
  it('adds and edits a person', () => {
    const id = savePerson(db, { name: '  Rohan ', avoids: ['alcohol', 'not-a-category'] });
    expect(listPeople(db).find((p) => p.id === id)).toEqual({ id, name: 'Rohan', avoids: ['alcohol'] });
    savePerson(db, { id, name: 'Rohan K', avoids: [] });
    expect(listPeople(db).find((p) => p.id === id)).toEqual({ id, name: 'Rohan K', avoids: [] });
  });

  it('rejects an empty or duplicate name', () => {
    expect(() => savePerson(db, { name: ' ', avoids: [] })).toThrow(/name/i);
    expect(() => savePerson(db, { name: 'aryan', avoids: [] })).toThrow(/already/i);
  });

  it('removing a person removes them from groups', () => {
    deletePerson(db, 4);
    expect(listGroups(db)[0].memberIds).toEqual([1, 2, 3]);
  });
});

describe('groups', () => {
  it('creates a group from ticked people and edits its members', () => {
    const id = saveGroup(db, { name: 'Goa trip', memberIds: [1, 2] });
    expect(listGroups(db).find((g) => g.id === id)).toEqual({ id, name: 'Goa trip', memberIds: [1, 2] });
    saveGroup(db, { id, name: 'Goa trip', memberIds: [1, 3, 4] });
    expect(listGroups(db).find((g) => g.id === id)?.memberIds).toEqual([1, 3, 4]);
  });

  it('needs a unique name and at least two people', () => {
    expect(() => saveGroup(db, { name: '', memberIds: [1, 2] })).toThrow(/name/i);
    expect(() => saveGroup(db, { name: 'padma house', memberIds: [1, 2] })).toThrow(/already/i);
    expect(() => saveGroup(db, { name: 'Solo', memberIds: [1] })).toThrow(/two/i);
  });

  it('a failed edit leaves the group as it was', () => {
    expect(() => saveGroup(db, { id: 1, name: 'Padma House', memberIds: [1, 99] })).toThrow();
    expect(listGroups(db)[0].memberIds).toEqual([1, 2, 3, 4]);
  });

  it('deletes a group but keeps its people', () => {
    deleteGroup(db, 1);
    expect(listGroups(db)).toEqual([]);
    expect(listPeople(db)).toHaveLength(4);
  });
});

describe('known items (corrections fed back to the model)', () => {
  it('adds an item, and saving the same name again changes its category', () => {
    const id = saveKnownItem(db, { name: ' Traditional  Tiramisu ', category: 'eggs' });
    saveKnownItem(db, { name: 'traditional tiramisu', category: 'desserts' });
    expect(listKnownItems(db)).toEqual([{ id, name: 'Traditional Tiramisu', category: 'desserts' }]);
  });

  it('needs a name and a known category', () => {
    expect(() => saveKnownItem(db, { name: '', category: 'desserts' })).toThrow(/name/i);
    expect(() => saveKnownItem(db, { name: 'X', category: 'nope' })).toThrow(/category/i);
  });

  it('can be edited by id and removed', () => {
    const id = saveKnownItem(db, { name: 'Amul Kool', category: 'soft-drinks' });
    saveKnownItem(db, { id, name: 'Amul Kool Kesar', category: 'milk' });
    expect(listKnownItems(db)).toEqual([{ id, name: 'Amul Kool Kesar', category: 'milk' }]);
    deleteKnownItem(db, id);
    expect(listKnownItems(db)).toEqual([]);
  });

  it('overrides the model category for an exact name match (case and spacing ignored)', () => {
    const known = [{ id: 1, name: 'Traditional Tiramisu', category: 'desserts' }];
    const items = [
      { name: 'TRADITIONAL  tiramisu', quantity: 1, price: 358, category: 'eggs' },
      { name: 'Apple Crumble', quantity: 1, price: 348, category: 'desserts' },
    ];
    expect(applyKnownItems(items, known).map((i) => i.category)).toEqual(['desserts', 'desserts']);
  });
});

describe('categories added in the app', () => {
  const added = () => listCategories(db).filter((c) => c.custom);

  it('lists the built-in categories first, then added ones', () => {
    const id = saveCategory(db, { name: ' Pet food ', section: 'Pets' });
    expect(id).toBe('my-pet-food');
    const all = listCategories(db);
    expect(all[0].id).toBe('milk');
    expect(all.at(-1)).toEqual({ id: 'my-pet-food', name: 'Pet food', section: 'Pets', custom: true });
  });

  it('can join an existing section', () => {
    saveCategory(db, { name: 'Kombucha', section: 'Drinks' });
    expect(added()).toEqual([{ id: 'my-kombucha', name: 'Kombucha', section: 'Drinks', custom: true }]);
  });

  it('needs a name, a section, and a name not already used', () => {
    expect(() => saveCategory(db, { name: ' ', section: 'Pets' })).toThrow(/name/i);
    expect(() => saveCategory(db, { name: 'Pet food', section: ' ' })).toThrow(/section/i);
    expect(() => saveCategory(db, { name: 'chicken', section: 'Pets' })).toThrow(/already/i);
    saveCategory(db, { name: 'Pet food', section: 'Pets' });
    expect(() => saveCategory(db, { name: 'PET FOOD', section: 'Pets' })).toThrow(/already/i);
  });

  it('keeps ids unique even when names make the same id', () => {
    saveCategory(db, { name: 'Pet food', section: 'Pets' });
    expect(saveCategory(db, { name: 'Pet-food!', section: 'Pets' })).toBe('my-pet-food-2');
  });

  it('edits an added category but not a built-in one', () => {
    const id = saveCategory(db, { name: 'Pet food', section: 'Pets' });
    saveCategory(db, { id, name: 'Pet food & treats', section: 'Pets' });
    expect(added()).toEqual([{ id, name: 'Pet food & treats', section: 'Pets', custom: true }]);
    expect(() => saveCategory(db, { id: 'milk', name: 'Milk', section: 'Drinks' })).toThrow(/built-in/i);
    expect(() => deleteCategory(db, 'milk')).toThrow(/built-in/i);
  });

  it('people and items can use it, and it survives reading back', () => {
    const id = saveCategory(db, { name: 'Pet food', section: 'Pets' });
    savePerson(db, { id: 4, name: 'Swati', avoids: ['milk', 'eggs', id] });
    expect(listPeople(db).find((p) => p.id === 4)?.avoids).toEqual(['milk', 'eggs', id]);
    saveKnownItem(db, { name: 'Pedigree', category: id });
    expect(listKnownItems(db)[0].category).toBe(id);
  });

  it('removing it takes it off people and drops items saved under it', () => {
    const id = saveCategory(db, { name: 'Pet food', section: 'Pets' });
    savePerson(db, { id: 4, name: 'Swati', avoids: ['milk', id, 'eggs'] });
    saveKnownItem(db, { name: 'Pedigree', category: id });
    saveKnownItem(db, { name: 'Tiramisu', category: 'desserts' });
    deleteCategory(db, id);
    expect(added()).toEqual([]);
    expect(listPeople(db).find((p) => p.id === 4)?.avoids).toEqual(['milk', 'eggs']);
    expect(listKnownItems(db).map((i) => i.name)).toEqual(['Tiramisu']);
  });
});
