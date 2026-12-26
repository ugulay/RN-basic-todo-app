const TITLE_MAX = 120;

export type ParsedRecord =
  | {
      ok: true;
      id: string;
      text: string;
      title: string;
      note: string;
      done: boolean;
      important: boolean;
      at: number;
    }
  | {
      ok: false;
      key: string;
      raw: string | null;
      reason: 'not_string' | 'not_json' | 'no_text';
    };

function shorten(line: string): string {
  // Array.from walks code points, so an emoji is never cut in half. The slice
  // keeps this cheap for megabyte-long lines (a code point is at most 2 units).
  const points = Array.from(line.slice(0, (TITLE_MAX + 1) * 2));
  return points.length > TITLE_MAX
    ? points.slice(0, TITLE_MAX).join('') + '…'
    : line;
}

/**
 * Splits a 3.x task text into title and note without losing a character:
 * either note is empty and title is the text, or title + '\n' + note is the
 * text, or note is the whole text and title is only a label.
 */
export function splitLegacyText(text: string): { title: string; note: string } {
  const newline = text.indexOf('\n');
  const first = newline === -1 ? text : text.slice(0, newline);
  const rest = newline === -1 ? '' : text.slice(newline + 1);
  const firstFits = shorten(first) === first && !text.includes('\r');

  if (firstFits && newline === -1) {
    return { title: text, note: '' };
  }
  if (firstFits && first.trim() !== '' && rest !== '') {
    return { title: first, note: rest };
  }
  const label = /\S[^\r\n]*/.exec(text)?.[0] ?? '';
  return { title: shorten(label.trimEnd()), note: text };
}

export function parseLegacyRecord(
  key: string,
  raw: string | undefined,
  now: number,
): ParsedRecord {
  if (raw === undefined) {
    return { ok: false, key, raw: null, reason: 'not_string' };
  }
  let value: any;
  try {
    value = JSON.parse(raw);
  } catch {
    return { ok: false, key, raw, reason: 'not_json' };
  }
  if (typeof value?.text !== 'string') {
    return { ok: false, key, raw, reason: 'no_text' };
  }
  const at = typeof value.date === 'string' ? Date.parse(value.date) : NaN;
  return {
    ok: true,
    id: key,
    text: value.text,
    ...splitLegacyText(value.text),
    done: value.done === true,
    important: value.isImportant === true,
    at: Number.isFinite(at) ? at : now,
  };
}
