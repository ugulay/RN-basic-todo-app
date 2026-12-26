import type { TaskListItem } from '../db/tasksRepo';
import { language, t } from '../i18n';
import { addDays, dayToDate } from './day';

const locale = language === 'tr' ? 'tr-TR' : 'en-US';

export function formatDay(day: string, today: string): string {
  if (day === today) {
    return t('today');
  }
  if (day === addDays(today, 1)) {
    return t('tomorrow');
  }
  if (day === addDays(today, -1)) {
    return t('yesterday');
  }
  const sameYear = day.slice(0, 4) === today.slice(0, 4);
  return dayToDate(day).toLocaleDateString(locale, {
    day: 'numeric',
    month: 'short',
    ...(sameYear ? {} : { year: 'numeric' }),
  });
}

export const formatLongDay = (day: string) =>
  dayToDate(day).toLocaleDateString(locale, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });

export const taskTitle = (title: string) => title.trim() || t('untitled');

export function taskSummary(
  task: TaskListItem,
  today: string,
  withToday = false,
): string {
  const parts: string[] = [];
  if (task.dueDay && (withToday || task.dueDay !== today)) {
    parts.push(formatDay(task.dueDay, today));
  }
  if (task.subtaskTotal > 0) {
    parts.push(
      t('steps_count', { done: task.subtaskDone, total: task.subtaskTotal }),
    );
  }
  if (task.attachmentCount === 1) {
    parts.push(t('images_one'));
  } else if (task.attachmentCount > 1) {
    parts.push(t('images_count', { n: task.attachmentCount }));
  }
  const note = task.notePreview.replace(/\s+/g, ' ').trim();
  if (note) {
    parts.push(note);
  }
  return parts.join(', ');
}
