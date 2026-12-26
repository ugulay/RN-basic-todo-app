import en from '../src/translations/en.json';
import tr from '../src/translations/tr.json';
import { BADGES } from '../src/achievements';

const fs = require('fs');
const path = require('path');
declare const __dirname: string;

const vars = (s: string) => (s.match(/%\{\w+\}/g) ?? []).sort();

test('en and tr have identical keys and placeholders', () => {
  expect(Object.keys(tr).sort()).toEqual(Object.keys(en).sort());
  for (const k of Object.keys(en) as (keyof typeof en)[]) {
    expect([k, vars(tr[k])]).toEqual([k, vars(en[k])]);
  }
});

test('every literal key used in the source exists', () => {
  const used = new Set<string>(BADGES.map(b => `badge_${b.id}`));
  const walk = (dir: string) =>
    fs
      .readdirSync(dir, { withFileTypes: true })
      .forEach((e: { name: string; isDirectory(): boolean }) => {
        const p = path.join(dir, e.name);
        if (e.isDirectory()) {
          walk(p);
        } else if (/\.tsx?$/.test(e.name)) {
          for (const m of fs
            .readFileSync(p, 'utf8')
            .matchAll(/\bt\('([a-z0-9_]+)'/g)) {
            used.add(m[1]);
          }
        }
      });
  walk(path.join(__dirname, '../src'));
  expect([...used].filter(k => !(k in en))).toEqual([]);
});
