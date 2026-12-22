import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const DIR = join(__dirname, '..', '..', 'fixtures', 'notes');

export const fixtureNames = (): string[] =>
  readdirSync(DIR)
    .filter((f) => f.endsWith('.txt'))
    .map((f) => f.replace(/\.txt$/, ''))
    .sort();

export const readFixture = (name: string): string => readFileSync(join(DIR, `${name}.txt`), 'utf8');

export const allFixtures = () => fixtureNames().map((name) => ({ name, text: readFixture(name) }));
