import { applySchema } from '../src/db/schema';
import { nodeDb } from './helpers/nodeDb';

const addTask = (id: string): [string, string[]] => [
  `INSERT INTO tasks (id, title, search_text, created_at, updated_at) VALUES (?, 't', 't', 1, 1)`,
  [id],
];

test('applySchema creates all tables and sets user_version to 1', async () => {
  const db = nodeDb();
  await applySchema(db);
  const names = (
    await db.execute(
      `SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name`,
    )
  ).map(r => r.name);
  expect(names).toEqual([
    'attachments',
    'legacy_unreadable',
    'meta',
    'subtasks',
    'tasks',
  ]);
  expect((await db.execute('PRAGMA user_version'))[0].user_version).toBe(1);
});

test('applySchema twice keeps existing rows', async () => {
  const db = nodeDb();
  await applySchema(db);
  await db.execute(...addTask('a'));
  await applySchema(db);
  expect(await db.execute('SELECT id FROM tasks')).toHaveLength(1);
});

test('transaction rolls back every write when the callback throws', async () => {
  const db = nodeDb();
  await applySchema(db);
  await expect(
    db.transaction(async tx => {
      await tx.execute(...addTask('a'));
      throw new Error('boom');
    }),
  ).rejects.toThrow('boom');
  expect(await db.execute('SELECT id FROM tasks')).toHaveLength(0);
});

test('deleting a task cascades to subtasks and attachments', async () => {
  const db = nodeDb();
  await applySchema(db);
  await db.execute(...addTask('a'));
  await db.execute(
    `INSERT INTO subtasks (id, task_id, title) VALUES ('s', 'a', 'x')`,
  );
  await db.execute(
    `INSERT INTO attachments (id, task_id, file_name, created_at) VALUES ('i', 'a', 'i.jpg', 1)`,
  );
  await db.execute(`DELETE FROM tasks WHERE id = 'a'`);
  expect(await db.execute('SELECT id FROM subtasks')).toHaveLength(0);
  expect(await db.execute('SELECT id FROM attachments')).toHaveLength(0);
});

test('a write issued during a failing transaction is not lost with it', async () => {
  const db = nodeDb();
  await applySchema(db);
  let outside: Promise<unknown> = Promise.resolve();
  await db
    .transaction(async () => {
      outside = db.execute(...addTask('kept'));
      throw new Error('boom');
    })
    .catch(() => undefined);
  await outside;
  expect(await db.execute('SELECT id FROM tasks')).toEqual([{ id: 'kept' }]);
});
