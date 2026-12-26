import { act, fireEvent, waitFor, within } from '@testing-library/react-native';
import { addDays } from '../src/domain/day';
import { PROGRESS_KEY, DEFAULT_PROGRESS } from '../src/progress.types';
import { storage, todayKey } from '../src/progress';
import { renderApp } from './helpers/renderApp';

const today = todayKey();

test('tasks appear under their sections; completed starts closed with a count', async () => {
  const { view } = await renderApp(async repo => {
    await repo.create('tarihsiz iş', null);
    await repo.create('geciken iş', addDays(today, -1));
    const done = await repo.create('biten iş', null);
    await repo.setDone(done, true);
  });
  expect(view.getByText('No date')).toBeTruthy();
  expect(view.getByText('Overdue')).toBeTruthy();
  expect(view.queryByText('Upcoming')).toBeNull();
  expect(view.queryByText('biten iş')).toBeNull();
  const header = view.getByLabelText('Completed, 1');
  expect(header.props.accessibilityState).toMatchObject({ expanded: false });
  fireEvent.press(header);
  expect(view.getByText('biten iş')).toBeTruthy();
});

test('an empty app says how to start', async () => {
  const { view } = await renderApp();
  expect(view.getByText('Nothing to do yet')).toBeTruthy();
});

test('quick add saves, clears and stays open', async () => {
  const { view, repo } = await renderApp();
  fireEvent.press(view.getByLabelText('Add task'));
  fireEvent.changeText(
    view.getByPlaceholderText('What needs doing?'),
    '  süt al ',
  );
  fireEvent.press(view.getByTestId('due-today'));
  await act(async () => fireEvent.press(view.getByLabelText('Add')));
  await view.findByText('süt al');
  expect((await repo.list())[0]).toMatchObject({
    title: 'süt al',
    dueDay: today,
  });
  expect(view.getByPlaceholderText('What needs doing?').props.value).toBe('');
});

test('a blank quick add creates nothing', async () => {
  const { view, repo } = await renderApp();
  fireEvent.press(view.getByLabelText('Add task'));
  fireEvent.changeText(view.getByPlaceholderText('What needs doing?'), '   ');
  await act(async () => fireEvent.press(view.getByLabelText('Add')));
  expect(await repo.list()).toEqual([]);
});

test('two fast taps on add create one task', async () => {
  const { view, repo } = await renderApp();
  fireEvent.press(view.getByLabelText('Add task'));
  fireEvent.changeText(view.getByPlaceholderText('What needs doing?'), 'bir');
  await act(async () => {
    fireEvent.press(view.getByLabelText('Add'));
    fireEvent.press(view.getByLabelText('Add'));
  });
  await view.findByText('bir');
  expect(await repo.list()).toHaveLength(1);
});

test('closing quick add keeps the draft', async () => {
  const { view } = await renderApp();
  fireEvent.press(view.getByLabelText('Add task'));
  fireEvent.changeText(
    view.getByPlaceholderText('What needs doing?'),
    'yarım kal',
  );
  fireEvent.press(view.getByLabelText('Close'));
  expect(view.queryByPlaceholderText('What needs doing?')).toBeNull();
  fireEvent.press(view.getByLabelText('Add task'));
  expect(view.getByPlaceholderText('What needs doing?').props.value).toBe(
    'yarım kal',
  );
});

test('select all picks only visible tasks, delete can be undone', async () => {
  const { view, repo } = await renderApp(async r => {
    await r.create('görünen 1', null);
    await r.create('görünen 2', null);
    await r.setDone(await r.create('gizli', null), true);
  });
  fireEvent(view.getByText('görünen 1'), 'longPress');
  fireEvent.press(view.getByLabelText('Select all'));
  expect(view.getByText('2 selected')).toBeTruthy();
  await act(async () => fireEvent.press(view.getByLabelText('Delete')));
  await view.findByText('2 tasks deleted');
  expect((await repo.list()).map(x => x.title)).toEqual(['gizli']);
  await act(async () => fireEvent.press(view.getByText('Undo')));
  await waitFor(async () => expect(await repo.list()).toHaveLength(3));
});

test('week strip marks a day full only when the goal was met that day', async () => {
  const { view } = await renderApp();
  act(() =>
    storage.set(
      PROGRESS_KEY,
      JSON.stringify({
        ...DEFAULT_PROGRESS,
        dailyGoal: 2,
        days: {
          [addDays(today, -1)]: { completed: 5, goalMet: false },
          [addDays(today, -2)]: { completed: 1, goalMet: true },
        },
      }),
    ),
  );
  expect(
    within(view.getByTestId(`day-${addDays(today, -2)}`)).queryByTestId(
      'day-full',
    ),
  ).toBeTruthy();
  expect(
    within(view.getByTestId(`day-${addDays(today, -1)}`)).queryByTestId(
      'day-full',
    ),
  ).toBeNull();
});

test('unreadable records are reachable only when there are any', async () => {
  const none = await renderApp();
  fireEvent.press(none.view.getByLabelText('More options'));
  expect(none.view.queryByText('Unreadable records')).toBeNull();
  none.view.unmount();
  const some = await renderApp(async (_r, db) => {
    await db.execute(
      `INSERT INTO legacy_unreadable VALUES ('k', '"{x"', 'not_json')`,
    );
  });
  await waitFor(() => {
    fireEvent.press(some.view.getByLabelText('More options'));
    expect(some.view.getByText('Unreadable records')).toBeTruthy();
  });
});

test('completing a task moves it to completed and counts for today', async () => {
  const { view } = await renderApp(async r => {
    await r.create('koş', null);
  });
  await act(async () => fireEvent.press(view.getByLabelText('Mark done: koş')));
  await view.findByLabelText('Completed, 1');
  expect(view.getByText(/1\/3 today/)).toBeTruthy();
});

test('a half-typed task survives selecting', async () => {
  const { view } = await renderApp(async repo => {
    await repo.create('bir', null);
  });
  fireEvent.press(view.getByLabelText('Add task'));
  fireEvent.changeText(
    view.getByPlaceholderText('What needs doing?'),
    'yarım kalan',
  );
  fireEvent(view.getByText('bir'), 'longPress');
  expect(view.queryByPlaceholderText('What needs doing?')).toBeNull();
  fireEvent.press(view.getByLabelText('Cancel'));
  expect(view.getByPlaceholderText('What needs doing?').props.value).toBe(
    'yarım kalan',
  );
});

test('deleting with nothing selected does nothing', async () => {
  const { view, repo } = await renderApp(async r => {
    await r.create('bir', null);
  });
  fireEvent.press(view.getByLabelText('More options'));
  fireEvent.press(view.getByText('Select tasks'));
  await act(async () => fireEvent.press(view.getByLabelText('Delete')));
  expect(view.queryByText('Undo')).toBeNull();
  expect(await repo.list()).toHaveLength(1);
});

test('the count of the day starts again after midnight', async () => {
  const start = new Date(2026, 5, 10, 23, 0);
  jest.useFakeTimers({ now: start, doNotFake: ['setImmediate', 'nextTick'] });
  try {
    const { view } = await renderApp(async repo => {
      await repo.create('bir', null);
    });
    await act(async () =>
      fireEvent.press(view.getByLabelText('Mark done: bir')),
    );
    await waitFor(() => expect(view.getByText(/1\/3 today/)).toBeTruthy());
    jest.setSystemTime(new Date(2026, 5, 11, 8, 0));
    await act(async () => jest.advanceTimersByTime(61000));
    expect(view.getByText(/0\/3 today/)).toBeTruthy();
  } finally {
    jest.useRealTimers();
  }
});
