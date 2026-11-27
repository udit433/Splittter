import { DatabaseSync } from 'node:sqlite';
import type { Db } from '../../src/data/db';

// The app uses expo-sqlite; tests run the same SQL on Node's built-in SQLite.
export function testDb(): Db {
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
