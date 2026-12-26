/** Folds case, Turkish dotted/dotless i and accents so 'ısı' finds 'ISI'. */
export function normalizeSearch(s: string): string {
  return s
    .replace(/[İIı]/g, 'i')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}
