// Spending categories: the built-in ones plus those the owner adds (all count as spending).
import { SPEND_CATEGORIES, type SpendCategory } from '../finance/spendCategories';
import type { Db } from './db';

/** Everyday built-ins, then the owner's own, then the ones that aren't spending (investments, own accounts). */
export function listSpendCategories(db: Db): SpendCategory[] {
  const own = db
    .all<{ id: string; name: string }>('SELECT id, name FROM spend_categories ORDER BY added_at')
    .map((c) => ({ id: c.id, name: c.name, spend: true }));
  return [...SPEND_CATEGORIES.filter((c) => c.spend), ...own, ...SPEND_CATEGORIES.filter((c) => !c.spend)];
}

/** Adds the owner's category; returns its id. */
export function addSpendCategory(db: Db, name: string, now: number): string {
  const clean = name.trim().replace(/\s+/g, ' ');
  if (!clean) throw new Error('Enter a name');
  const same = listSpendCategories(db).find((c) => c.name.toLowerCase() === clean.toLowerCase() || c.id === clean.toLowerCase());
  if (same) throw new Error(`You already have "${same.name}"`);
  const id = `own-${now}`;
  db.run('INSERT INTO spend_categories (id, name, added_at) VALUES (?, ?, ?)', [id, clean, now]);
  return id;
}
