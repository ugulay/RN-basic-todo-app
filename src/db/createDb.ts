import type { Db, Tx } from './types';

/**
 * Wraps a single SQLite connection. Everything runs through one queue, so a
 * statement issued while a transaction is open waits for it instead of
 * silently joining it (and being lost if it rolls back).
 */
export function createDb(run: Tx['execute']): Db {
  let tail: Promise<unknown> = Promise.resolve();
  const enqueue = <T>(job: () => Promise<T>): Promise<T> => {
    const result = tail.then(job, job);
    tail = result.catch(() => undefined);
    return result;
  };

  return {
    execute: (sql, params) => enqueue(() => run(sql, params)),
    transaction: fn =>
      enqueue(async () => {
        await run('BEGIN IMMEDIATE');
        try {
          await fn({ execute: run });
          await run('COMMIT');
        } catch (e) {
          // SQLite may already have rolled back (e.g. disk full).
          await run('ROLLBACK').catch(() => undefined);
          throw e;
        }
      }),
  };
}
