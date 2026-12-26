import { normalizeSearch } from '../src/domain/searchText';

test.each([
  ['ISI', 'isi'],
  ['ısı', 'isi'],
  ['İSTANBUL', 'istanbul'],
  ['Çiçek', 'cicek'],
  ['ĞÜŞÖ', 'guso'],
  ['café', 'cafe'],
])('%s → %s', (input, expected) => {
  expect(normalizeSearch(input)).toBe(expected);
});
