import { createTasksRepo } from '../src/db/tasksRepo';
import { applySchema } from '../src/db/schema';
import { nodeDb } from './helpers/nodeDb';

const DAY = 86400000;
async function setup() {
  const db = nodeDb();
  await applySchema(db);
  let clock = 1000;
  let n = 0;
  const repo = createTasksRepo(db, {
    now: () => clock,
    newId: () => `id${++n}`,
  });
  return {
    db,
    repo,
    tick: (ms: number) => {
      clock += ms;
    },
  };
}

test('create then list returns the task with its counters', async () => {
  const { repo } = await setup();
  const id = await repo.create('Süt al', '2026-12-26');
  const step = await repo.addSubtask(id, 'market');
  await repo.addSubtask(id, 'eve dön');
  await repo.updateSubtask(step, { done: true });
  await repo.addAttachment(id, {
    id: 'a1',
    fileName: 'a1.jpg',
    width: 3,
    height: 4,
  });
  expect(await repo.list()).toEqual([
    {
      id,
      title: 'Süt al',
      notePreview: '',
      done: false,
      important: false,
      dueDay: '2026-12-26',
      createdAt: 1000,
      updatedAt: 1000,
      completedAt: null,
      subtaskDone: 1,
      subtaskTotal: 2,
      attachmentCount: 1,
      firstAttachment: 'a1.jpg',
    },
  ]);
});

test('list never carries the full note', async () => {
  const { repo } = await setup();
  const id = await repo.create('t', null);
  await repo.saveText(id, { title: 't', note: 'n'.repeat(1_000_000) });
  expect((await repo.list())[0].notePreview.length).toBeLessThanOrEqual(200);
});

test('saveText round-trips 1 MB of mixed Turkish and emoji', async () => {
  const { repo } = await setup();
  const id = await repo.create('t', null);
  const note = 'ğış 😀\n'.repeat(120_000);
  await repo.saveText(id, { title: 'Başlık', note });
  const saved = await repo.get(id);
  expect(saved?.title).toBe('Başlık');
  expect(saved?.note === note).toBe(true);
});

test('saveText removes NUL and keeps the rest', async () => {
  const { repo } = await setup();
  const id = await repo.create('a\u0000b', null);
  expect((await repo.get(id))?.title).toBe('ab');
  await repo.saveText(id, { title: 'x\u0000y', note: 'önce\u0000sonra' });
  expect(await repo.get(id)).toMatchObject({ title: 'xy', note: 'öncesonra' });
});

test('setDone reports only real changes and tracks completion time', async () => {
  const { repo, tick } = await setup();
  const id = await repo.create('t', null);
  tick(5);
  expect(await repo.setDone(id, true)).toEqual({ important: false });
  expect(await repo.setDone(id, true)).toBeNull();
  expect((await repo.get(id))?.completedAt).toBe(1005);
  expect(await repo.setDone(id, false)).toEqual({ important: false });
  expect((await repo.get(id))?.completedAt).toBeNull();
});

test('important and due day can be set and cleared', async () => {
  const { repo } = await setup();
  const id = await repo.create('t', null);
  await repo.setImportant(id, true);
  await repo.setDueDay(id, '2027-01-01');
  expect(await repo.get(id)).toMatchObject({
    important: true,
    dueDay: '2027-01-01',
  });
  await repo.setDueDay(id, null);
  expect((await repo.get(id))?.dueDay).toBeNull();
});

test('trashed tasks appear only in the trash until restored', async () => {
  const { repo } = await setup();
  const id = await repo.create('çöp', null);
  await repo.trash([id]);
  expect(await repo.list()).toEqual([]);
  expect(await repo.search('cop', {})).toEqual([]);
  expect((await repo.listTrash()).map(t => t.id)).toEqual([id]);
  await repo.restore([id]);
  expect((await repo.list()).map(t => t.id)).toEqual([id]);
  expect(await repo.listTrash()).toEqual([]);
});

test('trash expires at 30 days, not at 29', async () => {
  const { repo, tick } = await setup();
  const id = await repo.create('t', null);
  await repo.trash([id]);
  tick(29 * DAY);
  expect(await repo.expiredTrash()).toEqual([]);
  tick(DAY);
  expect(await repo.expiredTrash()).toEqual([id]);
});

test('purge returns the files and removes everything', async () => {
  const { repo } = await setup();
  const id = await repo.create('t', null);
  await repo.addAttachment(id, {
    id: 'a',
    fileName: 'a.jpg',
    width: 1,
    height: 1,
  });
  expect(await repo.purge([id])).toEqual({ files: ['a.jpg'] });
  expect(await repo.get(id)).toBeNull();
  expect(await repo.allAttachmentFiles()).toEqual([]);
});

test('search folds Turkish case and accents and treats wildcards literally', async () => {
  const { repo } = await setup();
  await repo.create('ISI ölç', null);
  await repo.create('Çiçek sula', null);
  await repo.create('100% yap', null);
  await repo.create('100 lira', null);
  const titles = async (q: string) =>
    (await repo.search(q, {})).map(t => t.title);
  expect(await titles('ısı')).toEqual(['ISI ölç']);
  expect(await titles('cicek')).toEqual(['Çiçek sula']);
  expect(await titles('100%')).toEqual(['100% yap']);
  expect(await titles('_')).toEqual([]);
});

test('search follows edits in note and steps', async () => {
  const { repo } = await setup();
  const id = await repo.create('t', null);
  await repo.saveText(id, { title: 't', note: 'gizli kelime' });
  const step = await repo.addSubtask(id, 'zımpara');
  expect(await repo.search('kelime', {})).toHaveLength(1);
  expect(await repo.search('zimpara', {})).toHaveLength(1);
  await repo.updateSubtask(step, { title: 'boya' });
  expect(await repo.search('zimpara', {})).toHaveLength(0);
  await repo.deleteSubtask(step);
  expect(await repo.search('boya', {})).toHaveLength(0);
});

test('search filters combine', async () => {
  const { repo } = await setup();
  const a = await repo.create('a', null);
  const b = await repo.create('b', null);
  await repo.setImportant(a, true);
  await repo.setImportant(b, true);
  await repo.addAttachment(b, {
    id: 'x',
    fileName: 'x.jpg',
    width: 1,
    height: 1,
  });
  expect(
    (await repo.search('', { important: true, withImages: true })).map(
      t => t.id,
    ),
  ).toEqual([b]);
  await repo.setDone(b, true);
  expect((await repo.search('', { done: true })).map(t => t.id)).toEqual([b]);
});

test('attachments keep their order and deleting one returns its file', async () => {
  const { repo } = await setup();
  const id = await repo.create('t', null);
  await repo.addAttachment(id, {
    id: 'z',
    fileName: 'z.jpg',
    width: 1,
    height: 1,
  });
  await repo.addAttachment(id, {
    id: 'a',
    fileName: 'a.jpg',
    width: 1,
    height: 1,
  });
  expect((await repo.get(id))?.attachments.map(a => a.id)).toEqual(['z', 'a']);
  expect(await repo.deleteAttachment('z')).toBe('z.jpg');
  expect(await repo.deleteAttachment('z')).toBeNull();
});

test('listUnreadable decodes the stored raw value', async () => {
  const { db, repo } = await setup();
  await db.execute(
    `INSERT INTO legacy_unreadable VALUES ('k', ?, 'not_json')`,
    [JSON.stringify('{a\u0000')],
  );
  expect(await repo.listUnreadable()).toEqual([
    { key: 'k', raw: '{a\u0000', reason: 'not_json' },
  ]);
});
