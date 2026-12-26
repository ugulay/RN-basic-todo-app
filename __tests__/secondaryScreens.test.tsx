import { Alert, Share } from 'react-native';
import { act, fireEvent, waitFor } from '@testing-library/react-native';
import { PROGRESS_KEY, DEFAULT_PROGRESS } from '../src/progress.types';
import { getProgress, storage, todayKey } from '../src/progress';
import { renderApp } from './helpers/renderApp';

afterEach(() => jest.restoreAllMocks());

test('search finds by note and filters combine', async () => {
  const { view } = await renderApp(async r => {
    const a = await r.create('alışveriş', null);
    await r.saveText(a, { title: 'alışveriş', note: 'çiçek toprağı' });
    await r.create('çiçek sula', null);
    await r.setImportant(a, true);
  });
  fireEvent.press(view.getByLabelText('Search'));
  fireEvent.changeText(
    await view.findByPlaceholderText('Search titles, notes and steps'),
    'cicek',
  );
  await waitFor(() =>
    expect(view.getAllByTestId('search-row')).toHaveLength(2),
  );
  fireEvent.press(view.getByRole('button', { name: 'Important' }));
  await waitFor(() =>
    expect(view.getAllByTestId('search-row')).toHaveLength(1),
  );
});

test('an older search result never replaces a newer one', async () => {
  const { view, repo } = await renderApp(async r => {
    await r.create('elma', null);
    await r.create('armut', null);
  });
  fireEvent.press(view.getByLabelText('Search'));
  const input = await view.findByPlaceholderText(
    'Search titles, notes and steps',
  );
  const real = repo.search;
  let releaseOld = () => {};
  jest.spyOn(repo, 'search').mockImplementation(async (q, f) => {
    if (q === 'elma') {
      await new Promise<void>(res => {
        releaseOld = res;
      });
    }
    return real(q, f);
  });
  fireEvent.changeText(input, 'elma');
  await act(async () => {});
  fireEvent.changeText(input, 'armut');
  await waitFor(() =>
    expect(view.getAllByTestId('search-row')).toHaveLength(1),
  );
  await act(async () => releaseOld());
  await act(async () => {});
  expect(view.getByTestId('search-row')).toHaveTextContent(/armut/);
});

const openMenu = (view: any, item: string) => {
  fireEvent.press(view.getByLabelText('More options'));
  fireEvent.press(view.getByText(item));
};

test('trash restores, and deletes forever only after confirming', async () => {
  const { view, repo } = await renderApp(async r => {
    await r.trash([
      await r.create('geri gelecek', null),
      await r.create('gidecek', null),
    ]);
  });
  openMenu(view, 'Deleted');
  await view.findByText('gidecek');
  await act(async () =>
    fireEvent.press(view.getByLabelText('Restore: geri gelecek')),
  );
  await waitFor(async () =>
    expect((await repo.list()).map(x => x.title)).toEqual(['geri gelecek']),
  );
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  fireEvent.press(view.getByLabelText('Delete forever: gidecek'));
  expect(await repo.listTrash()).toHaveLength(1);
  const confirm = alert.mock.calls[0][2]!.find(b => b.style === 'destructive')!;
  await act(async () => confirm.onPress!());
  await waitFor(async () => expect(await repo.listTrash()).toEqual([]));
});

test('unreadable records show and share their raw text', async () => {
  const { view } = await renderApp(async (_r, db) => {
    await db.execute(
      `INSERT INTO legacy_unreadable VALUES ('k', ?, 'not_json')`,
      [JSON.stringify('{"yarım')],
    );
  });
  await act(async () => {});
  openMenu(view, 'Unreadable records');
  await view.findByText('{"yarım');
  const share = jest
    .spyOn(Share, 'share')
    .mockResolvedValue({ action: 'sharedAction' } as any);
  fireEvent.press(view.getByText('Share'));
  expect(share).toHaveBeenCalledWith({ message: '{"yarım' });
});

test('progress names badges and changing the goal keeps past full days', async () => {
  const { view } = await renderApp();
  act(() =>
    storage.set(
      PROGRESS_KEY,
      JSON.stringify({
        ...DEFAULT_PROGRESS,
        days: { '2026-01-01': { completed: 3, goalMet: true } },
      }),
    ),
  );
  fireEvent.press(view.getByLabelText('Progress'));
  expect(await view.findByText('Perfect Day')).toBeTruthy();
  await act(async () => fireEvent.press(view.getByLabelText('Increase')));
  expect(getProgress()).toMatchObject({
    dailyGoal: 4,
    days: { '2026-01-01': { goalMet: true } },
  });
  expect(todayKey()).toMatch(/^\d{4}-/);
});
