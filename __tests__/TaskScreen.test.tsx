import { Alert, AppState } from 'react-native';
import { act, fireEvent, waitFor } from '@testing-library/react-native';
import { launchImageLibrary } from 'react-native-image-picker';
import { getProgress, todayKey } from '../src/progress';
import type { TasksRepo } from '../src/db/tasksRepo';
import { renderApp } from './helpers/renderApp';

const files: Map<string, unknown> =
  require('@dr.pogodin/react-native-fs').__files;

async function openTask(seed?: (repo: TasksRepo, id: string) => Promise<void>) {
  let id = '';
  const app = await renderApp(async repo => {
    id = await repo.create('fayans', null);
    await seed?.(repo, id);
  });
  fireEvent.press(app.view.getByText('fayans'));
  await app.view.findByLabelText('Title');
  return { ...app, id };
}

afterEach(() => jest.restoreAllMocks());

test('leaving right after typing keeps the last text', async () => {
  const { view, repo, id } = await openTask();
  fireEvent.changeText(view.getByLabelText('Title'), 'fayans seç');
  fireEvent.changeText(view.getByLabelText('Add a note'), 'duvar 2,40\nzemin');
  await act(async () => fireEvent.press(view.getByLabelText('Back')));
  await view.findByText('fayans seç');
  expect(await repo.get(id)).toMatchObject({
    title: 'fayans seç',
    note: 'duvar 2,40\nzemin',
  });
});

test('going to the background saves', async () => {
  const listeners: ((s: string) => void)[] = [];
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_e, cb: any) => {
    listeners.push(cb);
    return { remove: () => {} } as any;
  });
  const { view, repo, id } = await openTask();
  fireEvent.changeText(view.getByLabelText('Add a note'), 'arka plan');
  await act(async () => listeners.forEach(l => l('background')));
  await waitFor(async () =>
    expect((await repo.get(id))?.note).toBe('arka plan'),
  );
});

test('a save that fails asks before the text is dropped', async () => {
  const { view, repo } = await openTask();
  jest.spyOn(repo, 'saveText').mockRejectedValue(new Error('disk full'));
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  fireEvent.changeText(view.getByLabelText('Add a note'), 'kaybolmasın');
  await act(async () => fireEvent.press(view.getByLabelText('Back')));
  await waitFor(() => expect(alert).toHaveBeenCalled());
  expect(view.getByLabelText('Title')).toBeTruthy();
  expect(view.getByText('Not saved')).toBeTruthy();
});

test('a half-typed step is kept when leaving', async () => {
  const { view, repo, id } = await openTask();
  fireEvent.changeText(view.getByLabelText('Add a step'), 'numune iste');
  await act(async () => fireEvent.press(view.getByLabelText('Back')));
  await waitFor(async () =>
    expect((await repo.get(id))?.subtasks.map(s => s.title)).toEqual([
      'numune iste',
    ]),
  );
});

test('finishing every step does not complete the task', async () => {
  const { view, repo, id } = await openTask(async (r, tid) => {
    await r.addSubtask(tid, 'ölç');
  });
  await act(async () => fireEvent.press(view.getByLabelText('Mark done: ölç')));
  await waitFor(async () => expect((await repo.get(id))?.subtaskDone).toBe(1));
  expect((await repo.get(id))?.done).toBe(false);
});

test('editing a step title is saved', async () => {
  const { view, repo, id } = await openTask(async (r, tid) => {
    await r.addSubtask(tid, 'ölç');
  });
  fireEvent.changeText(view.getByDisplayValue('ölç'), 'iki kez ölç');
  await act(async () => fireEvent.press(view.getByLabelText('Back')));
  await waitFor(async () =>
    expect((await repo.get(id))?.subtasks[0].title).toBe('iki kez ölç'),
  );
});

test('photos can be added and a failed one is reported', async () => {
  const { view, repo, id } = await openTask();
  files.set('/cache/a.jpg', { mtime: new Date() });
  (launchImageLibrary as jest.Mock).mockResolvedValueOnce({
    assets: [
      { uri: 'file:///cache/a.jpg', width: 4, height: 3 },
      { uri: 'file:///cache/gone.jpg' },
    ],
  });
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  await act(async () =>
    fireEvent.press(view.getByLabelText('Add from photos')),
  );
  await waitFor(() =>
    expect(view.getAllByLabelText('Open photo')).toHaveLength(1),
  );
  expect((await repo.get(id))?.attachments).toHaveLength(1);
  expect(alert.mock.calls[0][0]).toBe('Photo not added');
});

test('photo buttons stop at 10', async () => {
  const { view } = await openTask(async (r, tid) => {
    for (let i = 0; i < 10; i++) {
      await r.addAttachment(tid, {
        id: `p${i}`,
        fileName: `p${i}.jpg`,
        width: 1,
        height: 1,
      });
    }
  });
  (launchImageLibrary as jest.Mock).mockClear();
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  await act(async () =>
    fireEvent.press(view.getByLabelText('Add from photos')),
  );
  expect(launchImageLibrary).not.toHaveBeenCalled();
  expect(alert.mock.calls[0]).toContain('A task can hold up to 10 photos.');
});

test('a photo whose file is gone shows a placeholder', async () => {
  const { view } = await openTask(async (r, tid) => {
    await r.addAttachment(tid, {
      id: 'x',
      fileName: 'x.jpg',
      width: 1,
      height: 1,
    });
  });
  fireEvent(view.getByTestId('photo-x'), 'error');
  expect(view.getByText('Photo not found')).toBeTruthy();
});

test('date can be set to today', async () => {
  const { view, repo, id } = await openTask();
  fireEvent.press(view.getByLabelText('Set date'));
  await act(async () => fireEvent.press(view.getByText('Today')));
  await waitFor(async () =>
    expect((await repo.get(id))?.dueDay).toBe(todayKey()),
  );
});

test('deleting returns home with undo', async () => {
  const { view, repo } = await openTask();
  await act(async () => fireEvent.press(view.getByLabelText('Delete')));
  await view.findByText('Task deleted');
  expect(await repo.list()).toEqual([]);
});

// Android copies `defaultValue` into the field whenever it or the text style
// changes. A change while typing drops letters; an old value loses text.
test('the value given to a field stays the same while typing, saving and starring', async () => {
  const { view, repo, id } = await openTask();
  const note = () => view.getByLabelText('Add a note');
  const given = note().props.defaultValue;
  fireEvent.changeText(note(), 'Hello');
  expect(note().props.defaultValue).toBe(given);
  await waitFor(async () => expect((await repo.get(id))?.note).toBe('Hello'));
  fireEvent.changeText(note(), 'Hello world');
  await act(async () => fireEvent.press(view.getByLabelText('Important')));
  await waitFor(async () => expect((await repo.get(id))?.important).toBe(true));
  await act(async () => {});
  expect(note().props.defaultValue).toBe(given);
});

test('a style change gives the field the text typed last', async () => {
  const { view } = await openTask(async (r, tid) => {
    await r.addSubtask(tid, 'ölç');
  });
  const field = () => view.getByLabelText('Step');
  fireEvent.changeText(field(), 'ölç ve yaz');
  expect(field().props.defaultValue).toBe('ölç');
  await act(async () => fireEvent.press(view.getByLabelText('Mark done: ölç')));
  await waitFor(() => expect(field().props.defaultValue).toBe('ölç ve yaz'));
});

test('starring and then completing gives and takes the same XP', async () => {
  const { view } = await openTask();
  await act(async () => fireEvent.press(view.getByLabelText('Important')));
  await act(async () =>
    fireEvent.press(view.getByLabelText('Mark done: fayans')),
  );
  await waitFor(() => expect(getProgress().totalXP).toBe(15));
  await act(async () =>
    fireEvent.press(view.getByLabelText('Mark done: fayans')),
  );
  await waitFor(() => expect(getProgress().totalXP).toBe(0));
});

test('the next step can be typed while the last one is being stored', async () => {
  const { view, repo, id } = await openTask();
  const add = repo.addSubtask;
  let release = () => {};
  jest.spyOn(repo, 'addSubtask').mockImplementation(async (t, title) => {
    await new Promise<void>(r => (release = r));
    return add(t, title);
  });
  const field = () => view.getByLabelText('Add a step');
  fireEvent.changeText(field(), 'süt');
  await act(async () => {
    fireEvent(field(), 'submitEditing');
  });
  fireEvent.changeText(field(), 'ekmek');
  await act(async () => release());
  await waitFor(async () =>
    expect((await repo.get(id))?.subtasks.map(s => s.title)).toEqual(['süt']),
  );
  expect(field().props.value).toBe('ekmek');
});

test('trying again after a failed step shows the step and Saved', async () => {
  const { view, repo } = await openTask();
  jest.spyOn(repo, 'addSubtask').mockRejectedValueOnce(new Error('disk full'));
  const field = () => view.getByLabelText('Add a step');
  fireEvent.changeText(field(), 'süt');
  await act(async () => fireEvent(field(), 'submitEditing'));
  expect(view.getByText('Not saved')).toBeTruthy();
  expect(field().props.value).toBe('süt');
  await act(async () => fireEvent.press(view.getByText('Try again')));
  await view.findByLabelText('Mark done: süt');
  expect(view.getByText('Saved')).toBeTruthy();
});
