import { createAutosaver, type SaveState } from '../src/domain/autosave';

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

const setup = (save: (v: string) => Promise<void>) => {
  const states: SaveState[] = [];
  return { states, saver: createAutosaver(save, s => states.push(s)) };
};

test('saves once, 500 ms after the last change', async () => {
  const save = jest.fn(async () => {});
  const { saver, states } = setup(save);
  saver.update('a');
  await jest.advanceTimersByTimeAsync(400);
  saver.update('ab');
  await jest.advanceTimersByTimeAsync(499);
  expect(save).not.toHaveBeenCalled();
  await jest.advanceTimersByTimeAsync(1);
  expect(save.mock.calls).toEqual([['ab']]);
  expect(states).toEqual(['saving', 'saved']);
});

test('flush saves immediately and does nothing when clean', async () => {
  const save = jest.fn(async () => {});
  const { saver } = setup(save);
  await saver.flush();
  saver.update('a');
  await saver.flush();
  await jest.advanceTimersByTimeAsync(1000);
  expect(save.mock.calls).toEqual([['a']]);
});

test('a change during a running save is saved afterwards and wins', async () => {
  let release = () => {};
  const saved: string[] = [];
  const { saver, states } = setup(async v => {
    if (v === 'first') {
      await new Promise<void>(r => {
        release = r;
      });
    }
    saved.push(v);
  });
  saver.update('first');
  const a = saver.flush();
  saver.update('second');
  const b = saver.flush();
  await Promise.resolve();
  release();
  await Promise.all([a, b]);
  expect(saved).toEqual(['first', 'second']);
  expect(states[states.length - 1]).toBe('saved');
});

test('a failed save says so, keeps the value and retries it', async () => {
  let ok = false;
  const save = jest.fn(async (_: string) => {
    if (!ok) {
      throw new Error('disk full');
    }
  });
  const { saver, states } = setup(save);
  saver.update('değerli');
  await saver.flush();
  expect(states).toEqual(['saving', 'failed']);
  ok = true;
  await saver.flush();
  expect(save).toHaveBeenLastCalledWith('değerli');
  expect(states).toEqual(['saving', 'failed', 'saving', 'saved']);
});
