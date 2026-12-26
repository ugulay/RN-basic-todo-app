import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { render } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { applySchema } from '../../src/db/schema';
import { createTasksRepo, type TasksRepo } from '../../src/db/tasksRepo';
import { RootStack } from '../../src/navigation';
import { storage } from '../../src/progress';
import { TasksProvider } from '../../src/state/TasksProvider';
import { ThemeProvider } from '../../src/theme/ThemeProvider';
import { nodeDb } from './nodeDb';

/** Renders the real screens over a real (in-memory) database. */
export async function renderApp(
  seed?: (repo: TasksRepo, db: ReturnType<typeof nodeDb>) => Promise<void>,
) {
  storage.clearAll();
  const db = nodeDb();
  await applySchema(db);
  const repo = createTasksRepo(db);
  await seed?.(repo, db);
  const legacy = {
    keys: () => [],
    getString: () => undefined,
    delete: jest.fn(),
  };
  const view = render(
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 400, height: 800 },
        insets: { top: 0, left: 0, right: 0, bottom: 0 },
      }}
    >
      <ThemeProvider>
        <TasksProvider repo={repo} legacy={legacy}>
          <NavigationContainer>
            <RootStack />
          </NavigationContainer>
        </TasksProvider>
      </ThemeProvider>
    </SafeAreaProvider>,
  );
  await view.findByLabelText('Search');
  return { view, repo, db, legacy };
}
