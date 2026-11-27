import type { Db } from './db';

export type Group = { id: number; name: string; memberIds: number[] };

export function listGroups(db: Db): Group[] {
  const members = db.all<{ group_id: number; person_id: number }>(
    'SELECT group_id, person_id FROM group_members ORDER BY person_id'
  );
  return db
    .all<{ id: number; name: string }>('SELECT id, name FROM groups ORDER BY name COLLATE NOCASE')
    .map((g) => ({ ...g, memberIds: members.filter((m) => m.group_id === g.id).map((m) => m.person_id) }));
}

/** Adds (no id) or updates a group and replaces its members; returns the id. */
export function saveGroup(db: Db, g: { id?: number; name: string; memberIds: number[] }): number {
  const name = g.name.trim();
  if (!name) throw new Error('Enter a group name');
  if (new Set(g.memberIds).size < 2) throw new Error('Pick at least two people');
  const clash = db.all<{ id: number }>('SELECT id FROM groups WHERE name = ? COLLATE NOCASE', [name]);
  if (clash.some((r) => r.id !== g.id)) throw new Error(`${name} already exists`);
  let id = g.id;
  db.transaction(() => {
    if (id === undefined) id = db.run('INSERT INTO groups (name) VALUES (?)', [name]).lastInsertRowId;
    else db.run('UPDATE groups SET name = ? WHERE id = ?', [name, id]);
    db.run('DELETE FROM group_members WHERE group_id = ?', [id]);
    for (const personId of new Set(g.memberIds)) {
      db.run('INSERT INTO group_members (group_id, person_id) VALUES (?, ?)', [id, personId]);
    }
  });
  return id!;
}

export function deleteGroup(db: Db, id: number) {
  db.run('DELETE FROM groups WHERE id = ?', [id]); // memberships go with it (ON DELETE CASCADE)
}
