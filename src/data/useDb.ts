import { useSQLiteContext } from 'expo-sqlite';
import { useMemo } from 'react';
import { fromExpo, type Db } from './db';

/** The app database (opened and migrated by SQLiteProvider in src/app/_layout.tsx). */
export function useDb(): Db {
  const sqlite = useSQLiteContext();
  return useMemo(() => fromExpo(sqlite), [sqlite]);
}
