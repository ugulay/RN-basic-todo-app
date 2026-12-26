import * as RNFS from '@dr.pogodin/react-native-fs';
import { launchCamera, launchImageLibrary } from 'react-native-image-picker';
import {
  attachmentUri,
  importImages,
  pickImages,
  removeFiles,
  sweepOrphans,
} from '../src/attachments/files';
import { applySchema } from '../src/db/schema';
import { createTasksRepo } from '../src/db/tasksRepo';
import { nodeDb } from './helpers/nodeDb';

const files: Map<string, { mtime: Date; size?: number }> = (RNFS as any)
  .__files;
const HOUR = 3600000;
const picked = (uri: string) => ({ uri, width: 10, height: 20 });

async function setup() {
  const db = nodeDb();
  await applySchema(db);
  const repo = createTasksRepo(db);
  return { repo, id: await repo.create('t', null) };
}

beforeEach(() => {
  files.clear();
  files.set('/cache/a.jpg', { mtime: new Date() });
});

test('importing copies the file and stores only its name', async () => {
  const { repo, id } = await setup();
  expect(await importImages(repo, id, [picked('file:///cache/a.jpg')])).toEqual(
    { added: 1, failed: 0 },
  );
  const [a] = (await repo.get(id))!.attachments;
  expect(a).toMatchObject({ width: 10, height: 20 });
  expect(a.fileName).toMatch(/^[\w-]+\.jpg$/);
  expect(files.has(`/docs/attachments/${a.fileName}`)).toBe(true);
  expect(attachmentUri(a.fileName)).toBe(
    `file:///docs/attachments/${a.fileName}`,
  );
});

test('a failed copy adds no row and does not stop the others', async () => {
  const { repo, id } = await setup();
  expect(
    await importImages(repo, id, [
      picked('file:///cache/gone.jpg'),
      picked('file:///cache/a.jpg'),
    ]),
  ).toEqual({ added: 1, failed: 1 });
  expect((await repo.get(id))!.attachments).toHaveLength(1);
});

test('a failed insert removes the copied file', async () => {
  const { repo } = await setup();
  expect(
    await importImages(repo, 'no-such-task', [picked('file:///cache/a.jpg')]),
  ).toEqual({
    added: 0,
    failed: 1,
  });
  expect([...files.keys()]).toEqual(['/cache/a.jpg']);
});

test('an empty or unreadable picture counts as failed', async () => {
  const { repo, id } = await setup();
  files.set('/cache/empty.jpg', { mtime: new Date(), size: 0 });
  expect(
    await importImages(repo, id, [
      picked('file:///cache/empty.jpg'),
      { uri: 'file:///cache/a.jpg', width: -1, height: -1 },
    ]),
  ).toEqual({ added: 0, failed: 2 });
  expect((await repo.get(id))!.attachments).toEqual([]);
  expect([...files.keys()].filter(k => k.startsWith('/docs'))).toEqual([]);
});

test('copies made by the picker are removed, other cache files are not', async () => {
  const { repo, id } = await setup();
  const temp = '/cache/rn_image_picker_lib_temp_1.jpg';
  files.set(temp, { mtime: new Date() });
  await importImages(repo, id, [picked(`file://${temp}`)]);
  expect((await repo.get(id))!.attachments).toHaveLength(1);
  expect(files.has(temp)).toBe(false);
  expect(files.has('/cache/a.jpg')).toBe(true);
});

test('sweep removes only old files that no task uses', async () => {
  const { repo, id } = await setup();
  const now = Date.now();
  const put = (n: string, ageHours: number) =>
    files.set(`/docs/attachments/${n}`, {
      mtime: new Date(now - ageHours * HOUR),
    });
  put('old.jpg', 25);
  put('recent.jpg', 23);
  put('used.jpg', 500);
  await repo.addAttachment(id, {
    id: 'u',
    fileName: 'used.jpg',
    width: 1,
    height: 1,
  });
  expect(await sweepOrphans(repo, now)).toBe(1);
  expect(files.has('/docs/attachments/old.jpg')).toBe(false);
  expect(files.has('/docs/attachments/recent.jpg')).toBe(true);
  expect(files.has('/docs/attachments/used.jpg')).toBe(true);
});

test('removing a missing file is not an error', async () => {
  await expect(removeFiles(['nope.jpg'])).resolves.toBeUndefined();
});

test('picker is limited to the remaining slots and cancel yields nothing', async () => {
  (launchImageLibrary as jest.Mock).mockResolvedValueOnce({
    assets: [
      { uri: 'file:///1', width: 1, height: 2 },
      { uri: 'file:///2' },
      { uri: 'file:///3' },
    ],
  });
  expect(await pickImages('library', 2)).toEqual([
    { uri: 'file:///1', width: 1, height: 2 },
    { uri: 'file:///2', width: 0, height: 0 },
  ]);
  expect((launchImageLibrary as jest.Mock).mock.calls[0][0]).toMatchObject({
    selectionLimit: 2,
    maxWidth: 2048,
    maxHeight: 2048,
    quality: 0.8,
  });
  expect(await pickImages('camera', 2)).toEqual([]);
  expect(await pickImages('library', 0)).toEqual([]);
});

test('a picker error is reported, not swallowed', async () => {
  (launchCamera as jest.Mock).mockResolvedValueOnce({
    errorCode: 'camera_unavailable',
  });
  await expect(pickImages('camera', 1)).rejects.toThrow('camera_unavailable');
});
