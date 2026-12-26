import type { TaskListItem } from '../db/tasksRepo';

export type SectionKey = 'overdue' | 'today' | 'upcoming' | 'undated' | 'done';

export interface TaskGroup {
  key: SectionKey;
  tasks: TaskListItem[];
}

const ORDER: SectionKey[] = ['overdue', 'today', 'upcoming', 'undated', 'done'];

function sectionOf(t: TaskListItem, today: string): SectionKey {
  if (t.done) {
    return 'done';
  }
  if (!t.dueDay) {
    return 'undated';
  }
  if (t.dueDay === today) {
    return 'today';
  }
  return t.dueDay < today ? 'overdue' : 'upcoming';
}

const byOpen = (a: TaskListItem, b: TaskListItem) =>
  Number(b.important) - Number(a.important) ||
  (a.dueDay ?? '').localeCompare(b.dueDay ?? '') ||
  b.createdAt - a.createdAt;

const byDone = (a: TaskListItem, b: TaskListItem) =>
  (b.completedAt ?? -1) - (a.completedAt ?? -1) || b.updatedAt - a.updatedAt;

export function groupTasks(tasks: TaskListItem[], today: string): TaskGroup[] {
  return ORDER.map(key => ({
    key,
    tasks: tasks
      .filter(t => sectionOf(t, today) === key)
      .sort(key === 'done' ? byDone : byOpen),
  })).filter(g => g.tasks.length > 0);
}
