import { todayKey } from '../progress';

export function dayToDate(day: string): Date {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d);
}

/** Calendar arithmetic on local 'YYYY-MM-DD' keys (safe across DST). */
export function addDays(day: string, n: number): string {
  const [y, m, d] = day.split('-').map(Number);
  return todayKey(new Date(y, m - 1, d + n));
}

export function lastSevenDays(today: string): string[] {
  return Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
}
