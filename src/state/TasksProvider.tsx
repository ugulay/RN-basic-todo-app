import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { AppState } from 'react-native';
import { removeFiles } from '../attachments/files';
import type { TaskListItem, TasksRepo } from '../db/tasksRepo';
import type { LegacySource } from '../legacy/migrate';
import { recordCompletion, todayKey } from '../progress';

interface TasksState {
  tasks: TaskListItem[];
  today: string;
  repo: TasksRepo;
  undoIds: string[] | null;
  dismissUndo(): void;
  reload(): Promise<void>;
  toggleDone(id: string, done: boolean): Promise<void>;
  setDoneMany(ids: string[], done: boolean): Promise<void>;
  trash(ids: string[]): Promise<void>;
  restore(ids: string[]): Promise<void>;
  purge(ids: string[]): Promise<void>;
}

const TasksContext = createContext<TasksState | null>(null);

/** Permanent delete: rows first, then the 3.x copy, then the image files. */
export async function purgeTasks(
  repo: TasksRepo,
  legacy: LegacySource,
  ids: string[],
) {
  const { files } = await repo.purge(ids);
  ids.forEach(id => legacy.delete(id));
  await removeFiles(files);
}

export function TasksProvider({
  repo,
  legacy,
  children,
}: {
  repo: TasksRepo;
  legacy: LegacySource;
  children: React.ReactNode;
}) {
  const [tasks, setTasks] = useState<TaskListItem[] | null>(null);
  const [today, setToday] = useState(() => todayKey());
  const [undoIds, setUndoIds] = useState<string[] | null>(null);
  const reloads = useRef(0);

  const reload = useCallback(async () => {
    const mine = ++reloads.current;
    const next = await repo.list();
    // A slower, older read must not replace a newer one.
    if (mine === reloads.current) {
      setTasks(next);
    }
  }, [repo]);

  useEffect(() => {
    reload();
  }, [reload]);

  useEffect(() => {
    const refreshDay = () => setToday(todayKey());
    const sub = AppState.addEventListener('change', s => {
      if (s === 'active') {
        refreshDay();
      }
    });
    const timer = setInterval(refreshDay, 60000);
    return () => {
      sub.remove();
      clearInterval(timer);
    };
  }, []);

  const value = useMemo<TasksState | null>(() => {
    if (!tasks) {
      return null;
    }
    const setDoneMany = async (ids: string[], done: boolean) => {
      for (const id of ids) {
        if (await repo.setDone(id, done)) {
          const important = tasks.find(x => x.id === id)?.important ?? false;
          recordCompletion(done ? 1 : -1, { important });
        }
      }
      await reload();
    };
    return {
      tasks,
      today,
      repo,
      undoIds,
      dismissUndo: () => setUndoIds(null),
      reload,
      setDoneMany,
      toggleDone: (id, done) => setDoneMany([id], done),
      trash: async ids => {
        await repo.trash(ids);
        await reload();
        setUndoIds(ids);
      },
      restore: async ids => {
        await repo.restore(ids);
        await reload();
        setUndoIds(null);
      },
      purge: async ids => {
        await purgeTasks(repo, legacy, ids);
        await reload();
      },
    };
  }, [tasks, today, undoIds, repo, legacy, reload]);

  return (
    value && (
      <TasksContext.Provider value={value}>{children}</TasksContext.Provider>
    )
  );
}

export function useTasks(): TasksState {
  const state = useContext(TasksContext);
  if (!state) {
    throw new Error('useTasks needs TasksProvider');
  }
  return state;
}
