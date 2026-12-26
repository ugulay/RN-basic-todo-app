export type SaveState = 'saved' | 'saving' | 'failed';

/**
 * Saves the latest value a moment after typing stops. Saves never overlap: a
 * change made while one is running is written right after it, so the last
 * value always wins. A failed value is kept until a later flush succeeds.
 */
export function createAutosaver<T>(
  save: (value: T) => Promise<void>,
  onState: (s: SaveState) => void,
  delayMs = 500,
) {
  let pending: { value: T } | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let running: Promise<void> | null = null;
  let state: SaveState = 'saved';

  const setState = (s: SaveState) => {
    if (s !== state) {
      state = s;
      onState(s);
    }
  };

  const cancelTimer = () => {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
  };

  const drain = async () => {
    while (pending) {
      const current = pending;
      pending = null;
      setState('saving');
      try {
        await save(current.value);
      } catch {
        pending ??= current;
        setState('failed');
        return;
      }
    }
    setState('saved');
  };

  const flush = async (): Promise<void> => {
    cancelTimer();
    if (running) {
      await running;
    }
    if (pending && !running) {
      running = drain().finally(() => {
        running = null;
      });
    }
    if (running) {
      await running;
    }
  };

  return {
    update(value: T) {
      pending = { value };
      setState('saving');
      cancelTimer();
      timer = setTimeout(flush, delayMs);
    },
    flush,
    /** True when everything typed so far is stored. */
    isClean: () => !pending && !running,
  };
}
