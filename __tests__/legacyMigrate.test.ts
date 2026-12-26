import {
  legacyAsText,
  runLegacyMigration,
  type LegacySource,
} from '../src/legacy/migrate';
import { applySchema } from '../src/db/schema';
import type { Db } from '../src/db/types';
import { nodeDb } from './helpers/nodeDb';

const NOW = 1_800_000_000_000;
const task = (text: string, extra: object = {}) =>
  JSON.stringify({
    id: 'x',
    text,
    date: '2026-01-02T03:04:05.000Z',
    done: false,
    isImportant: false,
    ...extra,
  });

const sourceOf = (data: Record<string, string>) => {
  const map = new Map(Object.entries(data));
  const src: LegacySource = {
    keys: () => [...map.keys()],
    getString: k => map.get(k),
    delete: k => {
      map.delete(k);
    },
  };
  return { src, map };
};
const freshDb = async () => {
  const db = nodeDb();
  await applySchema(db);
  return db;
};
const count = async (db: Db, table: string) =>
  Number((await db.execute(`SELECT count(*) n FROM ${table}`))[0].n);

test('migrates every task and leaves the source untouched', async () => {
  const data = {
    a: task('Süt al'),
    b: task('Market\nsüt 🥛', { done: true, isImportant: true }),
    c: task('ğ😀'.repeat(200000)),
  };
  const { src, map } = sourceOf(data);
  const db = await freshDb();
  expect(await runLegacyMigration(db, src, NOW)).toEqual({
    status: 'done',
    migrated: 3,
    unreadable: 0,
  });
  expect(Object.fromEntries(map)).toEqual(data);
  const at = Date.parse('2026-01-02T03:04:05.000Z');
  expect(
    (await db.execute(`SELECT * FROM tasks WHERE id = 'b'`))[0],
  ).toMatchObject({
    title: 'Market',
    note: 'süt 🥛',
    done: 1,
    important: 1,
    created_at: at,
    updated_at: at,
    completed_at: null,
    due_day: null,
    deleted_at: null,
  });
  expect(
    (await db.execute(`SELECT note FROM tasks WHERE id = 'c'`))[0].note,
  ).toBe('ğ😀'.repeat(200000));
});

test('one broken record does not affect the others', async () => {
  const { src } = sourceOf({ a: task('iyi'), b: '{bozuk', c: task('iyi 2') });
  const db = await freshDb();
  expect(await runLegacyMigration(db, src, NOW)).toMatchObject({
    migrated: 2,
    unreadable: 1,
  });
  const [row] = await db.execute('SELECT * FROM legacy_unreadable');
  expect(row).toMatchObject({ key: 'b', reason: 'not_json' });
  expect(JSON.parse(String(row.raw))).toBe('{bozuk');
});

test('skips RESERVED_KEYS and reminder-* keys', async () => {
  const { src } = sourceOf({
    progress: '{"totalXP":5}',
    'settings.theme': 'dark',
    'notice.unreadable': '1',
    'reminder-a': '{"at":1}',
    a: task('tek'),
  });
  const db = await freshDb();
  expect(await runLegacyMigration(db, src, NOW)).toMatchObject({
    migrated: 1,
    unreadable: 0,
  });
});

test('text SQLite cannot reproduce is set aside with its raw JSON', async () => {
  const raw = task('a\u0000b');
  const { src } = sourceOf({ bad: raw, good: task('iyi') });
  const db = await freshDb();
  expect(await runLegacyMigration(db, src, NOW)).toMatchObject({
    migrated: 1,
    unreadable: 1,
  });
  const [row] = await db.execute('SELECT * FROM legacy_unreadable');
  expect(row).toMatchObject({ key: 'bad', reason: 'mismatch' });
  expect(JSON.parse(JSON.parse(String(row.raw))).text).toBe('a\u0000b');
  expect(await db.execute('SELECT id FROM tasks')).toEqual([{ id: 'good' }]);
});

test('an error midway leaves nothing behind and the next run succeeds', async () => {
  const { src } = sourceOf({ a: task('1'), b: task('2'), c: task('3') });
  const db = await freshDb();
  let writes = 0;
  const failing: Db = {
    execute: db.execute,
    transaction: fn =>
      db.transaction(tx =>
        fn({
          execute: (sql, params) => {
            if (/^\s*INSERT/i.test(sql) && ++writes === 3) {
              throw new Error('disk full');
            }
            return tx.execute(sql, params);
          },
        }),
      ),
  };
  await expect(runLegacyMigration(failing, src, NOW)).rejects.toThrow(
    'disk full',
  );
  expect(await count(db, 'tasks')).toBe(0);
  expect(await count(db, 'meta')).toBe(0);
  expect(await runLegacyMigration(db, src, NOW)).toMatchObject({
    status: 'done',
    migrated: 3,
  });
});

test('second run returns already_done and does not resurrect a deleted task', async () => {
  const { src } = sourceOf({ a: task('1'), b: task('2') });
  const db = await freshDb();
  await runLegacyMigration(db, src, NOW);
  await db.execute(`DELETE FROM tasks WHERE id = 'a'`);
  expect((await runLegacyMigration(db, src, NOW)).status).toBe('already_done');
  expect(await db.execute('SELECT id FROM tasks')).toEqual([{ id: 'b' }]);
});

test('an empty source completes with zero', async () => {
  expect(
    await runLegacyMigration(await freshDb(), sourceOf({}).src, NOW),
  ).toEqual({
    status: 'done',
    migrated: 0,
    unreadable: 0,
  });
});

test('legacyAsText includes every task and broken records verbatim', () => {
  const { src } = sourceOf({ a: task('Süt\nal'), b: '{bozuk', progress: '{}' });
  const text = legacyAsText(src);
  expect(text).toContain('Süt\nal');
  expect(text).toContain('{bozuk');
  expect(text).not.toContain('progress');
});
