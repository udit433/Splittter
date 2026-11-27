// On-device storage. The small Db interface keeps the SQL testable (tests run it on Node's SQLite).
import type { SQLiteDatabase } from 'expo-sqlite';

type Param = string | number | null;
export type Db = {
  exec(sql: string): void;
  run(sql: string, params?: Param[]): { lastInsertRowId: number };
  all<T>(sql: string, params?: Param[]): T[];
  transaction(fn: () => void): void;
};

export function fromExpo(db: SQLiteDatabase): Db {
  return {
    exec: (sql) => db.execSync(sql),
    run: (sql, params = []) => db.runSync(sql, params),
    all: <T,>(sql: string, params: Param[] = []) => db.getAllSync<T>(sql, params),
    transaction: (fn) => db.withTransactionSync(fn),
  };
}

const VERSION = 3;

/** Creates/upgrades the schema (PRAGMA user_version tracks it). Version 1 seeds the flat; 2 adds categories; 3 payments and splits. */
export function migrate(db: Db) {
  db.exec('PRAGMA foreign_keys = ON'); // off by default and per connection
  const version = db.all<{ user_version: number }>('PRAGMA user_version')[0]?.user_version ?? 0;
  if (version >= VERSION) return;
  db.transaction(() => {
    if (version < 1) {
      db.exec(`
        CREATE TABLE people (
          id INTEGER PRIMARY KEY,
          name TEXT NOT NULL UNIQUE COLLATE NOCASE,
          avoids TEXT NOT NULL DEFAULT ''          -- comma-separated category ids (src/items/categories.ts)
        );
        CREATE TABLE known_items (
          id INTEGER PRIMARY KEY,
          name TEXT NOT NULL,
          key TEXT NOT NULL UNIQUE,                -- lower-cased name with single spaces, for matching
          category TEXT NOT NULL
        );
        CREATE TABLE groups (
          id INTEGER PRIMARY KEY,
          name TEXT NOT NULL UNIQUE COLLATE NOCASE
        );
        CREATE TABLE group_members (
          group_id INTEGER NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
          person_id INTEGER NOT NULL REFERENCES people(id) ON DELETE CASCADE,
          PRIMARY KEY (group_id, person_id)
        );
        INSERT INTO people (id, name, avoids) VALUES
          (1, 'Me', ''), (2, 'Aryan', ''),
          (3, 'Avantika', 'chicken,mutton,fish,pork,beef,other-meat'),
          (4, 'Swati', 'milk,eggs');
        INSERT INTO groups (id, name) VALUES (1, 'Padma House');
        INSERT INTO group_members (group_id, person_id) VALUES (1, 1), (1, 2), (1, 3), (1, 4);
      `);
    }
    if (version < 2) {
      db.exec(`
        CREATE TABLE categories (                  -- added in the app; built-ins live in src/items/categories.ts
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          section TEXT NOT NULL
        );
      `);
    }
    if (version < 3) {
      db.exec(`
        CREATE TABLE payments (                    -- from bank debit SMS (src/data/payments.ts)
          id TEXT PRIMARY KEY,                     -- the SMS file name saved by modules/bank-sms
          received_at INTEGER NOT NULL,
          source TEXT NOT NULL,
          amount REAL NOT NULL,
          date TEXT NOT NULL,
          merchant_raw TEXT NOT NULL,
          merchant TEXT,                           -- app id when the payee is a known app
          status TEXT NOT NULL DEFAULT 'new',      -- new | split | ignored
          draft TEXT                               -- JSON: items read from the cart or a bill photo
        );
        CREATE TABLE periods (                     -- a closed summary ("Settle now")
          id INTEGER PRIMARY KEY,
          started_at INTEGER NOT NULL,
          closed_at INTEGER NOT NULL
        );
        CREATE TABLE splits (
          payment_id TEXT PRIMARY KEY REFERENCES payments(id) ON DELETE CASCADE,
          group_name TEXT,
          items TEXT NOT NULL,                     -- JSON [{name, quantity, price, category}]
          saved_at INTEGER NOT NULL,
          period_id INTEGER REFERENCES periods(id) -- null = still in the current summary
        );
        CREATE TABLE split_shares (
          payment_id TEXT NOT NULL REFERENCES splits(payment_id) ON DELETE CASCADE,
          person_id INTEGER,                       -- no foreign key: the name is kept if the person is deleted
          name TEXT NOT NULL,
          amount REAL NOT NULL,
          PRIMARY KEY (payment_id, name)
        );
      `);
    }
    db.exec(`PRAGMA user_version = ${VERSION}`);
  });
}
