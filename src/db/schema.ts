import type { Db } from './types';

const V1 = [
  `CREATE TABLE tasks (
    id TEXT PRIMARY KEY NOT NULL,
    title TEXT NOT NULL,
    note TEXT NOT NULL DEFAULT '',
    search_text TEXT NOT NULL,
    done INTEGER NOT NULL DEFAULT 0,
    important INTEGER NOT NULL DEFAULT 0,
    due_day TEXT,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    completed_at INTEGER,
    deleted_at INTEGER
  )`,
  `CREATE TABLE subtasks (
    id TEXT PRIMARY KEY NOT NULL,
    task_id TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    done INTEGER NOT NULL DEFAULT 0,
    position INTEGER NOT NULL DEFAULT 0
  )`,
  `CREATE TABLE attachments (
    id TEXT PRIMARY KEY NOT NULL,
    task_id TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
    file_name TEXT NOT NULL,
    width INTEGER NOT NULL DEFAULT 0,
    height INTEGER NOT NULL DEFAULT 0,
    position INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL
  )`,
  'CREATE TABLE legacy_unreadable (key TEXT PRIMARY KEY NOT NULL, raw TEXT, reason TEXT NOT NULL)',
  'CREATE TABLE meta (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL)',
  'CREATE INDEX idx_tasks_list ON tasks (deleted_at, done, due_day)',
  'CREATE INDEX idx_subtasks_task ON subtasks (task_id)',
  'CREATE INDEX idx_attachments_task ON attachments (task_id)',
];

export async function applySchema(db: Db): Promise<void> {
  const [row] = await db.execute('PRAGMA user_version');
  if (Number(row.user_version) >= 1) {
    return;
  }
  await db.transaction(async tx => {
    for (const sql of V1) {
      await tx.execute(sql);
    }
    await tx.execute('PRAGMA user_version = 1');
  });
}
