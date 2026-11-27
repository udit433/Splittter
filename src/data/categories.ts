// Categories the owner adds in the app, listed after the built-in ones.
import { CATEGORIES, slugify, type Category } from '../items/categories.ts';
import type { Db } from './db.ts';

export function listCategories(db: Db): Category[] {
  const added = db.all<{ id: string; name: string; section: string }>('SELECT id, name, section FROM categories ORDER BY rowid');
  return [...CATEGORIES, ...added.map((c) => ({ ...c, custom: true }))];
}

const builtIn = (id: string) => CATEGORIES.some((c) => c.id === id);
const tidy = (s: string) => s.trim().replace(/\s+/g, ' ');

/** Adds (no id) or renames/moves an added category; returns its id. */
export function saveCategory(db: Db, c: { id?: string; name: string; section: string }): string {
  const name = tidy(c.name);
  const section = tidy(c.section);
  if (!name) throw new Error('Enter a category name');
  if (!section) throw new Error('Pick or type a section');
  if (c.id !== undefined && builtIn(c.id)) throw new Error("Built-in categories can't be changed");
  const all = listCategories(db);
  if (all.some((x) => x.id !== c.id && x.name.toLowerCase() === name.toLowerCase())) throw new Error(`${name} already exists`);
  if (c.id !== undefined) {
    db.run('UPDATE categories SET name = ?, section = ? WHERE id = ?', [name, section, c.id]);
    return c.id;
  }
  // "my-" keeps added ids apart from built-in ones added to the code later.
  const base = `my-${slugify(name) || 'category'}`;
  let id = base;
  for (let n = 2; all.some((x) => x.id === id); n++) id = `${base}-${n}`;
  db.run('INSERT INTO categories (id, name, section) VALUES (?, ?, ?)', [id, name, section]);
  return id;
}

/** Removes an added category: it comes off everyone's "doesn't have" list, and items saved under it go back to the model. */
export function deleteCategory(db: Db, id: string) {
  if (builtIn(id)) throw new Error("Built-in categories can't be removed");
  db.transaction(() => {
    for (const p of db.all<{ id: number; avoids: string }>('SELECT id, avoids FROM people')) {
      const avoids = p.avoids.split(',').filter((x) => x && x !== id);
      db.run('UPDATE people SET avoids = ? WHERE id = ?', [avoids.join(','), p.id]);
    }
    db.run('DELETE FROM known_items WHERE category = ?', [id]);
    db.run('DELETE FROM categories WHERE id = ?', [id]);
  });
}
