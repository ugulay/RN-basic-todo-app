import { addDays, lastSevenDays } from '../src/domain/day';
import { groupTasks } from '../src/domain/sections';
import type { TaskListItem } from '../src/db/tasksRepo';

const item = (id: string, o: Partial<TaskListItem> = {}): TaskListItem => ({
  id,
  title: id,
  notePreview: '',
  done: false,
  important: false,
  dueDay: null,
  createdAt: 0,
  updatedAt: 0,
  completedAt: null,
  subtaskDone: 0,
  subtaskTotal: 0,
  attachmentCount: 0,
  firstAttachment: null,
  ...o,
});
const TODAY = '2026-12-26';

test('addDays crosses months, years and leap days', () => {
  expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  expect(addDays('2028-03-01', -1)).toBe('2028-02-29');
});

test('lastSevenDays ends today', () => {
  const days = lastSevenDays('2027-01-02');
  expect(days).toHaveLength(7);
  expect(days[0]).toBe('2026-12-27');
  expect(days[6]).toBe('2027-01-02');
});

test('sections appear in order and empty ones are left out', () => {
  const groups = groupTasks(
    [
      item('done', { done: true, dueDay: TODAY }),
      item('none'),
      item('later', { dueDay: '2026-12-27' }),
      item('late', { dueDay: '2026-12-25' }),
    ],
    TODAY,
  );
  expect(groups.map(g => [g.key, g.tasks.map(t => t.id)])).toEqual([
    ['overdue', ['late']],
    ['upcoming', ['later']],
    ['undated', ['none']],
    ['done', ['done']],
  ]);
});

test('important first, then due day, then newest', () => {
  const [g] = groupTasks(
    [
      item('old', { dueDay: '2027-01-01', createdAt: 1 }),
      item('new', { dueDay: '2027-01-01', createdAt: 2 }),
      item('soon', { dueDay: '2026-12-28' }),
      item('star', { dueDay: '2027-02-01', important: true }),
    ],
    TODAY,
  );
  expect(g.tasks.map(t => t.id)).toEqual(['star', 'soon', 'new', 'old']);
});

test('completed: latest completion first, unknown completion last by update time', () => {
  const [g] = groupTasks(
    [
      item('u1', { done: true, updatedAt: 5 }),
      item('u2', { done: true, updatedAt: 9 }),
      item('c1', { done: true, completedAt: 1 }),
      item('c2', { done: true, completedAt: 2 }),
    ],
    TODAY,
  );
  expect(g.tasks.map(t => t.id)).toEqual(['c2', 'c1', 'u2', 'u1']);
});
