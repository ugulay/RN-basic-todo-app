import { open } from '@op-engineering/op-sqlite';
import { createDb } from './createDb';
import { applySchema } from './schema';
import type { Db, Row } from './types';

export async function openDb(): Promise<Db> {
  const raw = open({ name: 'basicnotes.sqlite' });
  const db = createDb(async (sql, params) => {
    const result = await raw.execute(sql, params);
    return (result.rows ?? []) as Row[];
  });
  await db.execute('PRAGMA journal_mode = WAL');
  await db.execute('PRAGMA foreign_keys = ON');
  await applySchema(db);
  return db;
}
