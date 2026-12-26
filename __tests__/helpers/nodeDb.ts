import { createDb } from '../../src/db/createDb';
import type { Db, Row } from '../../src/db/types';

const { DatabaseSync } = require('node:sqlite');

/** Real SQLite (in memory) behind the app's own Db wrapper. */
export function nodeDb(): Db {
  const raw = new DatabaseSync(':memory:');
  raw.exec('PRAGMA foreign_keys = ON');
  return createDb(
    async (sql, params = []) => raw.prepare(sql).all(...params) as Row[],
  );
}
