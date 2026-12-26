import type { Db } from '../db/types';
import { normalizeSearch } from '../domain/searchText';
import { parseLegacyRecord } from './parseRecord';

/** The key-value store used by BasicNotes 3.x and earlier. */
export interface LegacySource {
  keys(): string[];
  getString(key: string): string | undefined;
  delete(key: string): void;
}

/** Keys in the same store that are not tasks. */
export const RESERVED_KEYS = [
  'progress',
  'settings.theme',
  'notice.unreadable',
];

const taskKeys = (src: LegacySource) =>
  src
    .keys()
    .filter(k => !RESERVED_KEYS.includes(k) && !k.startsWith('reminder-'));

export interface MigrationResult {
  status: 'done' | 'already_done';
  migrated: number;
  unreadable: number;
}

/**
 * Copies every 3.x task into SQLite in one transaction and checks each one by
 * reading it back. The source is never modified. A single record that cannot
 * be read or reproduced is set aside in legacy_unreadable; anything else that
 * goes wrong rolls the whole copy back and rejects.
 */
export async function runLegacyMigration(
  db: Db,
  src: LegacySource,
  now: number,
): Promise<MigrationResult> {
  const done = await db.execute(
    `SELECT 1 FROM meta WHERE key = 'legacy_migration'`,
  );
  if (done.length > 0) {
    return { status: 'already_done', migrated: 0, unreadable: 0 };
  }

  const keys = taskKeys(src);
  let migrated = 0;
  let unreadable = 0;

  await db.transaction(async tx => {
    // Stored as JSON text: escapes keep characters SQLite cannot hold as-is.
    const setAside = async (
      key: string,
      raw: string | null,
      reason: string,
    ) => {
      await tx.execute(
        'INSERT OR REPLACE INTO legacy_unreadable (key, raw, reason) VALUES (?, ?, ?)',
        [key, raw === null ? null : JSON.stringify(raw), reason],
      );
      unreadable++;
    };

    for (const key of keys) {
      const raw = src.getString(key);
      const rec = parseLegacyRecord(key, raw, now);
      if (!rec.ok) {
        await setAside(rec.key, rec.raw, rec.reason);
        continue;
      }
      await tx.execute(
        `INSERT OR IGNORE INTO tasks
           (id, title, note, search_text, done, important, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          rec.id,
          rec.title,
          rec.note,
          normalizeSearch(rec.text),
          rec.done ? 1 : 0,
          rec.important ? 1 : 0,
          rec.at,
          rec.at,
        ],
      );
      const [saved] = await tx.execute(
        'SELECT title, note, done, important FROM tasks WHERE id = ?',
        [rec.id],
      );
      const same =
        saved?.title === rec.title &&
        saved.note === rec.note &&
        saved.done === (rec.done ? 1 : 0) &&
        saved.important === (rec.important ? 1 : 0);
      if (same) {
        migrated++;
      } else {
        await tx.execute('DELETE FROM tasks WHERE id = ?', [rec.id]);
        await setAside(key, raw ?? null, 'mismatch');
      }
    }

    const [{ n }] = await tx.execute(
      'SELECT (SELECT count(*) FROM tasks) + (SELECT count(*) FROM legacy_unreadable) AS n',
    );
    if (Number(n) !== keys.length) {
      throw new Error(`Migration count mismatch: ${n} of ${keys.length}`);
    }
    await tx.execute(
      `INSERT INTO meta (key, value) VALUES ('legacy_migration', 'done')`,
    );
  });

  return { status: 'done', migrated, unreadable };
}

/** Plain-text dump straight from the old store, for when migration fails. */
export function legacyAsText(src: LegacySource): string {
  return taskKeys(src)
    .map(key => {
      const raw = src.getString(key);
      const rec = parseLegacyRecord(key, raw, 0);
      if (rec.ok) {
        return `${rec.done ? '[x]' : '[ ]'} ${rec.text}`;
      }
      return rec.raw ?? key;
    })
    .join('\n\n');
}
