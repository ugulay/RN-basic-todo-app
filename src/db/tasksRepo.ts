import uuid from 'react-native-uuid';
import { normalizeSearch } from '../domain/searchText';
import type { Db, Row, SqlValue, Tx } from './types';

export const TRASH_DAYS = 30;

export interface TaskListItem {
  id: string;
  title: string;
  notePreview: string;
  done: boolean;
  important: boolean;
  dueDay: string | null;
  createdAt: number;
  updatedAt: number;
  completedAt: number | null;
  subtaskDone: number;
  subtaskTotal: number;
  attachmentCount: number;
  firstAttachment: string | null;
}

export interface Subtask {
  id: string;
  title: string;
  done: boolean;
}

export interface Attachment {
  id: string;
  fileName: string;
  width: number;
  height: number;
}

export interface TaskDetail extends TaskListItem {
  note: string;
  subtasks: Subtask[];
  attachments: Attachment[];
}

export interface SearchFilters {
  important?: boolean;
  withImages?: boolean;
  done?: boolean;
}

export interface UnreadableRecord {
  key: string;
  raw: string | null;
  reason: string;
}

export type TasksRepo = ReturnType<typeof createTasksRepo>;

// The list deliberately reads only the start of each note.
const LIST_COLUMNS = `t.id, t.title, substr(t.note, 1, 200) AS note_preview, t.done, t.important,
  t.due_day, t.created_at, t.updated_at, t.completed_at,
  (SELECT count(*) FROM subtasks s WHERE s.task_id = t.id) AS sub_total,
  (SELECT count(*) FROM subtasks s WHERE s.task_id = t.id AND s.done = 1) AS sub_done,
  (SELECT count(*) FROM attachments a WHERE a.task_id = t.id) AS att_count,
  (SELECT a.file_name FROM attachments a WHERE a.task_id = t.id
     ORDER BY a.position LIMIT 1) AS att_first`;

const toItem = (r: Row): TaskListItem => ({
  id: String(r.id),
  title: String(r.title),
  notePreview: String(r.note_preview),
  done: r.done === 1,
  important: r.important === 1,
  dueDay: r.due_day as string | null,
  createdAt: Number(r.created_at),
  updatedAt: Number(r.updated_at),
  completedAt: r.completed_at as number | null,
  subtaskDone: Number(r.sub_done),
  subtaskTotal: Number(r.sub_total),
  attachmentCount: Number(r.att_count),
  firstAttachment: r.att_first as string | null,
});

/** SQLite ends text at NUL, which would silently drop everything after it. */
const clean = (s: string) => s.split('\0').join('');

const marks = (ids: string[]) => ids.map(() => '?').join(', ');

const CHUNK = 500;
const chunks = (ids: string[]) =>
  Array.from({ length: Math.ceil(ids.length / CHUNK) }, (_, i) =>
    ids.slice(i * CHUNK, (i + 1) * CHUNK),
  );

export function createTasksRepo(
  db: Db,
  { now, newId }: { now(): number; newId(): string } = {
    now: Date.now,
    newId: () => String(uuid.v4()),
  },
) {
  const refreshSearch = async (tx: Tx, taskId: string) => {
    const [task] = await tx.execute(
      'SELECT title, note FROM tasks WHERE id = ?',
      [taskId],
    );
    if (!task) {
      return;
    }
    const subs = await tx.execute(
      'SELECT title FROM subtasks WHERE task_id = ? ORDER BY position',
      [taskId],
    );
    const text = [task.title, task.note, ...subs.map(s => s.title)].join('\n');
    await tx.execute('UPDATE tasks SET search_text = ? WHERE id = ?', [
      normalizeSearch(text),
      taskId,
    ]);
  };

  const select = async (
    where: string,
    order: string,
    params: SqlValue[] = [],
  ) =>
    (
      await db.execute(
        `SELECT ${LIST_COLUMNS} FROM tasks t WHERE ${where} ORDER BY ${order}`,
        params,
      )
    ).map(toItem);

  const nextPosition = (table: 'subtasks' | 'attachments') =>
    `(SELECT coalesce(max(position), -1) + 1 FROM ${table} WHERE task_id = ?)`;

  return {
    list: () => select('t.deleted_at IS NULL', 't.created_at DESC'),

    async get(id: string): Promise<TaskDetail | null> {
      const [row] = await db.execute(
        `SELECT ${LIST_COLUMNS}, t.note FROM tasks t WHERE t.id = ?`,
        [id],
      );
      if (!row) {
        return null;
      }
      const subs = await db.execute(
        'SELECT id, title, done FROM subtasks WHERE task_id = ? ORDER BY position',
        [id],
      );
      const atts = await db.execute(
        'SELECT id, file_name, width, height FROM attachments WHERE task_id = ? ORDER BY position',
        [id],
      );
      return {
        ...toItem(row),
        note: String(row.note),
        subtasks: subs.map(s => ({
          id: String(s.id),
          title: String(s.title),
          done: s.done === 1,
        })),
        attachments: atts.map(a => ({
          id: String(a.id),
          fileName: String(a.file_name),
          width: Number(a.width),
          height: Number(a.height),
        })),
      };
    },

    async create(title: string, dueDay: string | null): Promise<string> {
      const id = newId();
      const at = now();
      const text = clean(title);
      await db.execute(
        `INSERT INTO tasks (id, title, search_text, due_day, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [id, text, normalizeSearch(text), dueDay, at, at],
      );
      return id;
    },

    saveText: (id: string, text: { title: string; note: string }) =>
      db.transaction(async tx => {
        await tx.execute(
          'UPDATE tasks SET title = ?, note = ?, updated_at = ? WHERE id = ?',
          [clean(text.title), clean(text.note), now(), id],
        );
        await refreshSearch(tx, id);
      }),

    /** True only when the stored state actually changed. */
    /** The stored task when its state changed, null when it already was so. */
    async setDone(
      id: string,
      done: boolean,
    ): Promise<{ important: boolean } | null> {
      const changed = await db.execute(
        `UPDATE tasks SET done = ?, completed_at = ?, updated_at = ?
         WHERE id = ? AND done <> ? RETURNING important`,
        [done ? 1 : 0, done ? now() : null, now(), id, done ? 1 : 0],
      );
      return changed[0] ? { important: !!changed[0].important } : null;
    },

    async setImportant(id: string, important: boolean): Promise<void> {
      await db.execute('UPDATE tasks SET important = ? WHERE id = ?', [
        important ? 1 : 0,
        id,
      ]);
    },

    async setDueDay(id: string, day: string | null): Promise<void> {
      await db.execute('UPDATE tasks SET due_day = ? WHERE id = ?', [day, id]);
    },

    async addSubtask(taskId: string, title: string): Promise<string> {
      const id = newId();
      await db.transaction(async tx => {
        await tx.execute(
          `INSERT INTO subtasks (id, task_id, title, position)
           VALUES (?, ?, ?, ${nextPosition('subtasks')})`,
          [id, taskId, clean(title), taskId],
        );
        await refreshSearch(tx, taskId);
      });
      return id;
    },

    updateSubtask: (id: string, change: { title?: string; done?: boolean }) =>
      db.transaction(async tx => {
        const [row] = await tx.execute(
          'SELECT task_id FROM subtasks WHERE id = ?',
          [id],
        );
        if (!row) {
          return;
        }
        if (change.done !== undefined) {
          await tx.execute('UPDATE subtasks SET done = ? WHERE id = ?', [
            change.done ? 1 : 0,
            id,
          ]);
        }
        if (change.title !== undefined) {
          await tx.execute('UPDATE subtasks SET title = ? WHERE id = ?', [
            clean(change.title),
            id,
          ]);
          await refreshSearch(tx, String(row.task_id));
        }
      }),

    deleteSubtask: (id: string) =>
      db.transaction(async tx => {
        const [row] = await tx.execute(
          'SELECT task_id FROM subtasks WHERE id = ?',
          [id],
        );
        if (row) {
          await tx.execute('DELETE FROM subtasks WHERE id = ?', [id]);
          await refreshSearch(tx, String(row.task_id));
        }
      }),

    async addAttachment(taskId: string, a: Attachment): Promise<void> {
      await db.execute(
        `INSERT INTO attachments (id, task_id, file_name, width, height, position, created_at)
         VALUES (?, ?, ?, ?, ?, ${nextPosition('attachments')}, ?)`,
        [a.id, taskId, a.fileName, a.width, a.height, taskId, now()],
      );
    },

    /** Returns the file name to remove, or null when it was already gone. */
    async deleteAttachment(id: string): Promise<string | null> {
      const [row] = await db.execute(
        'DELETE FROM attachments WHERE id = ? RETURNING file_name',
        [id],
      );
      return row ? String(row.file_name) : null;
    },

    async allAttachmentFiles(): Promise<string[]> {
      return (await db.execute('SELECT file_name FROM attachments')).map(r =>
        String(r.file_name),
      );
    },

    trash: (ids: string[]) =>
      db.transaction(async tx => {
        for (const part of chunks(ids)) {
          await tx.execute(
            `UPDATE tasks SET deleted_at = ? WHERE deleted_at IS NULL AND id IN (${marks(
              part,
            )})`,
            [now(), ...part],
          );
        }
      }),

    restore: (ids: string[]) =>
      db.transaction(async tx => {
        for (const part of chunks(ids)) {
          await tx.execute(
            `UPDATE tasks SET deleted_at = NULL WHERE id IN (${marks(part)})`,
            part,
          );
        }
      }),

    listTrash: () => select('t.deleted_at IS NOT NULL', 't.deleted_at DESC'),

    async purge(ids: string[]): Promise<{ files: string[] }> {
      const files: string[] = [];
      await db.transaction(async tx => {
        for (const part of chunks(ids)) {
          const rows = await tx.execute(
            `SELECT file_name FROM attachments WHERE task_id IN (${marks(
              part,
            )})`,
            part,
          );
          files.push(...rows.map(r => String(r.file_name)));
          await tx.execute(
            `DELETE FROM tasks WHERE id IN (${marks(part)})`,
            part,
          );
        }
      });
      return { files };
    },

    async expiredTrash(): Promise<string[]> {
      const cutoff = now() - TRASH_DAYS * 86400000;
      const rows = await db.execute(
        'SELECT id FROM tasks WHERE deleted_at IS NOT NULL AND deleted_at <= ?',
        [cutoff],
      );
      return rows.map(r => String(r.id));
    },

    search(query: string, f: SearchFilters): Promise<TaskListItem[]> {
      const where = ['t.deleted_at IS NULL'];
      const params: SqlValue[] = [];
      const q = normalizeSearch(clean(query).trim());
      if (q) {
        where.push(`t.search_text LIKE ? ESCAPE '\\'`);
        params.push(`%${q.replace(/[\\%_]/g, '\\$&')}%`);
      }
      if (f.important) {
        where.push('t.important = 1');
      }
      if (f.done) {
        where.push('t.done = 1');
      }
      if (f.withImages) {
        where.push(
          'EXISTS (SELECT 1 FROM attachments a WHERE a.task_id = t.id)',
        );
      }
      return select(
        where.join(' AND '),
        't.done, t.important DESC, t.created_at DESC',
        params,
      );
    },

    async listUnreadable(): Promise<UnreadableRecord[]> {
      const rows = await db.execute(
        'SELECT key, raw, reason FROM legacy_unreadable ORDER BY key',
      );
      return rows.map(r => ({
        key: String(r.key),
        raw: r.raw === null ? null : JSON.parse(String(r.raw)),
        reason: String(r.reason),
      }));
    },
  };
}
