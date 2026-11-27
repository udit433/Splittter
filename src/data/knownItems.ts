// Items the owner has classified by hand. They override the model and are sent to it as examples.
import { parseCategory } from '../items/categories.ts';
import { listCategories } from './categories.ts';
import type { Db } from './db.ts';

export type KnownItem = { id: number; name: string; category: string };

const tidy = (name: string) => name.trim().replace(/\s+/g, ' ');
const key = (name: string) => tidy(name).toLowerCase();

export function listKnownItems(db: Db): KnownItem[] {
  return db.all<KnownItem>('SELECT id, name, category FROM known_items ORDER BY name COLLATE NOCASE');
}

/** Adds or updates (by id, else by same name) an item's category; returns its id. */
export function saveKnownItem(db: Db, item: { id?: number; name: string; category: string }): number {
  const name = tidy(item.name);
  if (!name) throw new Error('Enter the item name');
  const category = parseCategory(listCategories(db), item.category);
  if (!category) throw new Error('Pick a category');
  const sameName = db.all<{ id: number }>('SELECT id FROM known_items WHERE key = ?', [key(name)])[0];
  if (item.id !== undefined) {
    if (sameName && sameName.id !== item.id) throw new Error(`${name} is already in the list`);
    db.run('UPDATE known_items SET name = ?, key = ?, category = ? WHERE id = ?', [name, key(name), category, item.id]);
    return item.id;
  }
  if (sameName) {
    db.run('UPDATE known_items SET category = ? WHERE id = ?', [category, sameName.id]);
    return sameName.id;
  }
  return db.run('INSERT INTO known_items (name, key, category) VALUES (?, ?, ?)', [name, key(name), category]).lastInsertRowId;
}

export function deleteKnownItem(db: Db, id: number) {
  db.run('DELETE FROM known_items WHERE id = ?', [id]);
}

/** Known items win over the model: same name (ignoring case and spacing) → the saved category. */
export function applyKnownItems<T extends { name: string; category: string | null }>(items: T[], known: readonly KnownItem[]): T[] {
  const byKey = new Map(known.map((k) => [key(k.name), k.category]));
  return items.map((i) => ({ ...i, category: byKey.get(key(i.name)) ?? i.category }));
}
