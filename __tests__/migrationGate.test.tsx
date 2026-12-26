import React from 'react';
import { Alert, Share, Text } from 'react-native';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { MigrationGate } from '../src/state/MigrationGate';
import { useTasks } from '../src/state/TasksProvider';
import { storage } from '../src/progress';
import { ThemeProvider } from '../src/theme/ThemeProvider';

const legacyTask = (text: string) =>
  JSON.stringify({
    id: 'x',
    text,
    date: '2026-01-02T03:04:05.000Z',
    done: false,
    isImportant: false,
  });

const List = () => (
  <Text>{`list:${useTasks()
    .tasks.map(t => t.title)
    .join(',')}`}</Text>
);
const open = require('@op-engineering/op-sqlite').open as jest.Mock;
const ui = () =>
  render(
    <ThemeProvider>
      <MigrationGate>
        <List />
      </MigrationGate>
    </ThemeProvider>,
  );

beforeEach(() => {
  storage.clearAll();
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

beforeEach(() => {
  // Failures are provoked on purpose here.
  jest.spyOn(console, 'warn').mockImplementation(() => {});
});

test('shows no list until old tasks are in place', async () => {
  storage.set('k1', legacyTask('eski görev'));
  const view = ui();
  expect(view.queryByText(/^list:/)).toBeNull();
  expect(await view.findByText('list:eski görev')).toBeTruthy();
  expect(storage.getString('k1')).toBe(legacyTask('eski görev'));
});

test('a failed migration offers retry and sharing, never an empty list', async () => {
  storage.set('k1', legacyTask('eski görev'));
  const share = jest
    .spyOn(Share, 'share')
    .mockResolvedValue({ action: 'sharedAction' } as any);
  open.mockImplementationOnce(() => {
    throw new Error('disk full');
  });
  const view = ui();
  await view.findByText('Your tasks are safe, but the update could not finish');
  expect(view.queryByText(/^list:/)).toBeNull();
  fireEvent.press(view.getByText('Share my tasks'));
  expect(share.mock.calls[0][0]).toMatchObject({
    message: expect.stringContaining('eski görev'),
  });
  fireEvent.press(view.getByText('Try again'));
  expect(await view.findByText('list:eski görev')).toBeTruthy();
});

test('unreadable records are announced once', async () => {
  storage.set('bad', '{bozuk');
  const first = ui();
  await first.findByText('list:');
  await waitFor(() => expect(Alert.alert).toHaveBeenCalledTimes(1));
  first.unmount();
  await ui().findByText('list:');
  expect(Alert.alert).toHaveBeenCalledTimes(1);
});

test('a cleanup problem does not block the app', async () => {
  const RNFS = require('@dr.pogodin/react-native-fs');
  RNFS.readDir.mockRejectedValueOnce(new Error('io'));
  expect(await ui().findByText('list:')).toBeTruthy();
});
