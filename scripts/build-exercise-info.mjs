#!/usr/bin/env node
/**
 * Génère src/domain/library-info.data.ts à partir de free-exercise-db
 * (données texte dans le domaine public, Unlicense).
 *
 * Dans exercise-map.json, un exo sans équivalent (ou mal décrit) porte son propre texte à la place du nom :
 * `{ steps, secondary, level, mechanic }`, où `secondary` peut être le nom d'un exo de la base, dont on reprend les muscles.
 *
 * Usage : node scripts/build-exercise-info.mjs <exercises.json>
 *
 * IMPORTANT : on n'embarque QUE le texte (description, muscles, niveau).
 * Les images de cette base n'ont pas de licence claire : elles ne sont pas reprises.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const src = process.argv[2];
if (!src) {
  console.error('usage: node scripts/build-exercise-info.mjs <exercises.json>');
  process.exit(1);
}
const db = JSON.parse(readFileSync(src, 'utf8'));
const map = JSON.parse(readFileSync(join(here, 'exercise-map.json'), 'utf8'));
const lib = readFileSync(join(here, '..', 'src/domain/library.ts'), 'utf8');

// nom de bibliothèque -> muscle principal (colonne 2 des lignes ROWS)
const primary = {};
for (const m of lib.matchAll(/^\s*\['([^']+)', '(\w+)', '(\w+)'/gm)) primary[m[1]] = m[2];

const byName = new Map(db.map((e) => [e.name.toLowerCase(), e]));
const MUSCLE = {
  abdominals: 'abs', abductors: 'abductors', adductors: 'adductors', biceps: 'biceps', calves: 'calves',
  chest: 'chest', forearms: 'forearms', glutes: 'glutes', hamstrings: 'hamstrings', lats: 'lats',
  'lower back': 'lower_back', 'middle back': 'upper_back', quadriceps: 'quads', traps: 'traps', triceps: 'triceps',
};
const shoulder = (main) =>
  ['lats', 'upper_back', 'traps'].includes(main) ? 'rear_delts' : ['chest', 'triceps'].includes(main) ? 'front_delts' : null;

const clean = (s) => s.replace(/[<>]/g, '').replace(/\s+/g, ' ').trim();
const out = {};
const missing = [];
const secondary = (e, main) => {
  const sec = [];
  for (const raw of [...e.primaryMuscles, ...e.secondaryMuscles]) {
    const mm = raw === 'shoulders' ? shoulder(main) : MUSCLE[raw];
    if (mm && mm !== main && !sec.includes(mm)) sec.push(mm);
  }
  return sec;
};
for (const [name, entry] of Object.entries(map)) {
  const main = primary[name];
  if (typeof entry === 'object') {
    const like = typeof entry.secondary === 'string' ? byName.get(entry.secondary.toLowerCase()) : null;
    if (!main || (typeof entry.secondary === 'string' && !like)) { missing.push(name); continue; }
    out[name] = { ...entry, secondary: like ? secondary(like, main) : entry.secondary };
    continue;
  }
  const e = byName.get(entry.toLowerCase());
  if (!e || !main) { missing.push(name); continue; }
  out[name] = {
    steps: e.instructions.map(clean).filter(Boolean),
    secondary: secondary(e, main),
    level: e.level ?? null,
    mechanic: e.mechanic ?? null,
  };
}
if (missing.length) { console.error('sans correspondance :', missing.join(', ')); process.exit(2); }

const body = JSON.stringify(out, null, 1);
writeFileSync(
  join(here, '..', 'src/domain/library-info.data.ts'),
  `/**
 * GÉNÉRÉ par scripts/build-exercise-info.mjs — ne pas modifier à la main.
 * Source : free-exercise-db (https://github.com/yuhonas/free-exercise-db), données texte
 * dans le domaine public (Unlicense). Les images de cette base ne sont PAS reprises.
 */
import type { Muscle } from './types';

export interface ExerciseInfoData {
  /** Étapes d'exécution (anglais). */
  steps: string[];
  /** Muscles secondaires. */
  secondary: Muscle[];
  level: 'beginner' | 'intermediate' | 'expert' | null;
  mechanic: 'compound' | 'isolation' | null;
}

export const INFO_BY_NAME: Record<string, ExerciseInfoData> = ${body};
`,
);
console.log(Object.keys(out).length, 'exercices décrits');
