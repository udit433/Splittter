import { parseCategories } from '../items/categories';
import { listCategories } from './categories';
import type { Db } from './db';

export type Person = { id: number; name: string; avoids: string[] }; // category ids they don't have

export function listPeople(db: Db): Person[] {
  const cats = listCategories(db);
  return db
    .all<{ id: number; name: string; avoids: string }>('SELECT id, name, avoids FROM people ORDER BY name COLLATE NOCASE')
    .map((r) => ({ id: r.id, name: r.name, avoids: parseCategories(cats, r.avoids.split(',')) }));
}

/** Adds (no id) or updates a person; returns the id. */
export function savePerson(db: Db, p: { id?: number; name: string; avoids: string[] }): number {
  const name = p.name.trim();
  if (!name) throw new Error('Enter a name');
  const clash = db.all<{ id: number }>('SELECT id FROM people WHERE name = ? COLLATE NOCASE', [name]);
  if (clash.some((r) => r.id !== p.id)) throw new Error(`${name} is already added`);
  const avoids = parseCategories(listCategories(db), p.avoids).join(',');
  if (p.id === undefined) return db.run('INSERT INTO people (name, avoids) VALUES (?, ?)', [name, avoids]).lastInsertRowId;
  db.run('UPDATE people SET name = ?, avoids = ? WHERE id = ?', [name, avoids, p.id]);
  return p.id;
}

export function deletePerson(db: Db, id: number) {
  db.run('DELETE FROM people WHERE id = ?', [id]); // group memberships go with it (ON DELETE CASCADE)
}
