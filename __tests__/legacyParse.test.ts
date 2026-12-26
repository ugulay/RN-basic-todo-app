import { parseLegacyRecord, splitLegacyText } from '../src/legacy/parseRecord';

const NOW = 1_800_000_000_000;
const rebuilds = (text: string) => {
  const { title, note } = splitLegacyText(text);
  return (
    note === text ||
    (note === '' && title === text) ||
    `${title}\n${note}` === text
  );
};

test('a short single line becomes the title', () => {
  expect(splitLegacyText('Süt al')).toEqual({ title: 'Süt al', note: '' });
});

test('first line becomes the title and the rest the note', () => {
  expect(splitLegacyText('Market\nsüt\n\nekmek')).toEqual({
    title: 'Market',
    note: 'süt\n\nekmek',
  });
});

test('a long line is kept whole in the note with a shortened title', () => {
  const long = 'a'.repeat(121);
  const { title, note } = splitLegacyText(long);
  expect(note).toBe(long);
  expect(title).toBe('a'.repeat(120) + '…');
  expect(splitLegacyText('a'.repeat(120))).toEqual({
    title: 'a'.repeat(120),
    note: '',
  });
});

test('shortening never cuts an emoji in half', () => {
  const { title } = splitLegacyText('😀'.repeat(200));
  expect(title).toBe('😀'.repeat(120) + '…');
});

test('leading blank line, CRLF and trailing newline keep the whole text in the note', () => {
  expect(splitLegacyText('\nikinci')).toEqual({
    title: 'ikinci',
    note: '\nikinci',
  });
  expect(splitLegacyText('a\r\nb')).toEqual({ title: 'a', note: 'a\r\nb' });
  expect(splitLegacyText('tek\n')).toEqual({ title: 'tek', note: 'tek\n' });
});

test.each([
  ['emoji sequence', 'Aile 👨‍👩‍👧‍👦\nnot'],
  ['Turkish letters', 'İIıi ĞÜŞÇÖ'],
  ['blank', '   '],
  ['newlines only', '\n\n'],
  ['trailing newline', 'a\nb\n'],
  ['1 MB', 'ğ😀 satır\n'.repeat(100000)],
])('the original text can always be rebuilt: %s', (_name, text) => {
  expect(rebuilds(text)).toBe(true);
});

const rec = (o: object) => JSON.stringify(o);

test('reads a 3.x record and trusts the storage key over the inner id', () => {
  expect(
    parseLegacyRecord(
      'key-1',
      rec({
        id: 'other',
        text: 'Süt al',
        date: '2026-01-02T03:04:05.000Z',
        done: true,
        isImportant: true,
      }),
      NOW,
    ),
  ).toEqual({
    ok: true,
    id: 'key-1',
    text: 'Süt al',
    title: 'Süt al',
    note: '',
    done: true,
    important: true,
    at: Date.parse('2026-01-02T03:04:05.000Z'),
  });
});

test('missing or odd fields fall back safely', () => {
  expect(
    parseLegacyRecord(
      'k',
      rec({ text: 'a', date: 'bozuk', done: 'true' }),
      NOW,
    ),
  ).toMatchObject({
    ok: true,
    done: false,
    important: false,
    at: NOW,
  });
});

test.each([
  ['{bozuk', 'not_json'],
  ['{"a":1}', 'no_text'],
  ['null', 'no_text'],
  ['[]', 'no_text'],
  ['{"text":5}', 'no_text'],
])('unreadable %s is reported as %s with its raw value', (raw, reason) => {
  expect(parseLegacyRecord('k', raw, NOW)).toEqual({
    ok: false,
    key: 'k',
    raw,
    reason,
  });
});

test('a value that is not a string is reported without raw', () => {
  expect(parseLegacyRecord('k', undefined, NOW)).toEqual({
    ok: false,
    key: 'k',
    raw: null,
    reason: 'not_string',
  });
});
