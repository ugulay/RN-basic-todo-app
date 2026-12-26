import React from 'react';
import { AppState } from 'react-native';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { TasksProvider, useTasks } from '../src/state/TasksProvider';
import { applySchema } from '../src/db/schema';
import { createTasksRepo } from '../src/db/tasksRepo';
import { getProgress, storage } from '../src/progress';
import { nodeDb } from './helpers/nodeDb';

const RNFS = require('@dr.pogodin/react-native-fs');

async function setup(titles: string[] = ['a']) {
  storage.clearAll();
  const db = nodeDb();
  await applySchema(db);
  const repo = createTasksRepo(db);
  const ids: string[] = [];
  for (const t of titles) {
    ids.push(await repo.create(t, null));
  }
  const legacy = {
    keys: () => [],
    getString: () => undefined,
    delete: jest.fn(),
  };
  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <TasksProvider repo={repo} legacy={legacy}>
      {children}
    </TasksProvider>
  );
  const hook = renderHook(() => useTasks(), { wrapper });
  await waitFor(() =>
    expect(hook.result.current?.tasks).toHaveLength(titles.length),
  );
  return { repo, ids, legacy, hook };
}

afterEach(() => jest.useRealTimers());

test('two rapid completions award XP once', async () => {
  const { ids, hook } = await setup();
  await act(async () => {
    await Promise.all([
      hook.result.current.toggleDone(ids[0], true),
      hook.result.current.toggleDone(ids[0], true),
    ]);
  });
  expect(getProgress()).toMatchObject({ totalCompleted: 1, totalXP: 10 });
  expect(hook.result.current.tasks[0].done).toBe(true);
});

test('bulk completion counts only tasks that changed', async () => {
  const { ids, hook } = await setup(['a', 'b']);
  await act(() => hook.result.current.toggleDone(ids[0], true));
  await act(() => hook.result.current.setDoneMany(ids, true));
  expect(getProgress().totalCompleted).toBe(2);
});

test('trash offers undo and does not change XP', async () => {
  const { ids, hook } = await setup();
  await act(() => hook.result.current.toggleDone(ids[0], true));
  const before = getProgress().totalXP;
  await act(() => hook.result.current.trash(ids));
  expect(hook.result.current.tasks).toEqual([]);
  expect(hook.result.current.undoIds).toEqual(ids);
  await act(() => hook.result.current.restore(ids));
  expect(hook.result.current.tasks).toHaveLength(1);
  expect(hook.result.current.undoIds).toBeNull();
  expect(getProgress().totalXP).toBe(before);
});

test('purge removes rows, then the legacy copy, then files', async () => {
  const { repo, ids, legacy, hook } = await setup();
  await repo.addAttachment(ids[0], {
    id: 'f',
    fileName: 'f.jpg',
    width: 1,
    height: 1,
  });
  RNFS.__files.set('/docs/attachments/f.jpg', { mtime: new Date() });
  legacy.delete.mockImplementation(() => {
    expect(RNFS.__files.has('/docs/attachments/f.jpg')).toBe(true);
  });
  await act(() => hook.result.current.purge(ids));
  expect(await repo.get(ids[0])).toBeNull();
  expect(legacy.delete).toHaveBeenCalledWith(ids[0]);
  expect(RNFS.__files.has('/docs/attachments/f.jpg')).toBe(false);
});

test('today updates when the app returns to the foreground on a new day', async () => {
  const listeners: ((s: string) => void)[] = [];
  const spy = jest
    .spyOn(AppState, 'addEventListener')
    .mockImplementation((_e, cb: any) => {
      listeners.push(cb);
      return { remove: () => {} } as any;
    });
  const { hook } = await setup();
  const before = hook.result.current.today;
  const real = Date.now();
  jest.useFakeTimers({
    now: real + 86400000,
    doNotFake: ['setTimeout', 'setImmediate', 'nextTick', 'queueMicrotask'],
  });
  await act(async () => listeners.forEach(l => l('active')));
  expect(hook.result.current.today > before).toBe(true);
  spy.mockRestore();
});
