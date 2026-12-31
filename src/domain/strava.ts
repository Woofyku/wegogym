/**
 * Archive Strava (« activities.csv ») : retrouver les courses et les ajouter sans doublon.
 * Les titres des colonnes sont dans la langue du compte, mais leur ordre ne change pas : on lit par position,
 * et par titre quand on le reconnaît. Fichier non fiable : tout est borné, jamais d'exception.
 */
import { cleanName, isRunType, stepsPerMin } from './gpx';
import { newRun } from './runs';
import type { Run, RunDetail } from './types';

export interface ImportedRun extends Run {
  detail: RunDetail;
  /** Fichier de l'activité dans l'archive (trace), s'il y en a un. */
  file: string | null;
  /** Chaussures choisies sur Strava. */
  gear: string | null;
}
export type ActivitiesResult = { ok: true; runs: ImportedRun[]; others: number } | { ok: false; error: string };

const MAX_ROWS = 50_000;

/** CSV avec guillemets, séparateurs et retours à la ligne dans les champs. */
export function parseCsv(text: string, sep = ','): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  const src = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < src.length && rows.length <= MAX_ROWS; i++) {
    const c = src[i]!;
    if (quoted) {
      if (c !== '"') field += c;
      else if (src[i + 1] === '"') field += src[++i];
      else quoted = false;
    } else if (c === '"') quoted = true;
    else if (c === sep) {
      row.push(field);
      field = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && src[i + 1] === '\n') i++;
      row.push(field);
      if (row.length > 1 || row[0]) rows.push(row);
      row = [];
      field = '';
    } else field += c;
  }
  if (field || row.length) rows.push([...row, field]);
  return rows;
}

/** Position (à partir de 0) et titres connus de chaque colonne utile. */
const COLUMNS = {
  id: [0, 'activity id', "id de l'activité"],
  date: [1, 'activity date', "date de l'activité"],
  name: [2, 'activity name', "nom de l'activité"],
  type: [3, 'activity type', "type d'activité"],
  km: [6, '', ''], // deux colonnes « Distance » : la première en km, la seconde en mètres
  gear: [11, 'activity gear', "matériel utilisé pour l'activité"],
  file: [12, 'filename', 'nom du fichier'],
  elapsed: [15, '', ''],
  moving: [16, 'moving time', 'durée de déplacement'],
  metres: [17, '', ''],
  up: [20, 'elevation gain', 'dénivelé positif'],
  cadence: [29, 'average cadence', 'cadence moyenne'],
  maxHr: [30, '', ''],
  avgHr: [31, 'average heart rate', 'fréquence cardiaque moyenne'],
  calories: [34, 'calories', 'calories'],
} as const;
type Column = keyof typeof COLUMNS;

const MONTHS: Record<string, number> = {
  jan: 1, janv: 1, feb: 2, fev: 2, fevr: 2, mar: 3, mars: 3, apr: 4, avr: 4, may: 5, mai: 5, jun: 6, juin: 6, jul: 7, juil: 7,
  aug: 8, aou: 8, aout: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12,
};

/** « Apr 3, 2026, 7:15:00 AM » ou « 18 mai 2026, 05:35:05 » : l'archive est en temps universel. */
export function stravaDate(text: string): Date | null {
  const s = text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const m = /(?:([a-z]+)\.? (\d{1,2})|(\d{1,2})(?:er)? ([a-z]+)\.?),? (\d{4}),?\D+?(\d{1,2}):(\d{2})(?::(\d{2}))?(?:\s*([ap])\.?m)?/.exec(s.replace(/\s+/g, ' '));
  if (!m) return null;
  const month = MONTHS[(m[1] ?? m[4])!] ?? MONTHS[(m[1] ?? m[4])!.slice(0, 3)];
  const day = Number(m[2] ?? m[3]);
  if (!month) return null;
  const h = m[9] ? (Number(m[6]) % 12) + (m[9] === 'p' ? 12 : 0) : Number(m[6]);
  const d = new Date(Date.UTC(Number(m[5]), month - 1, day, h, Number(m[7]), Number(m[8] ?? 0)));
  return Number.isNaN(d.getTime()) || d.getUTCDate() !== day ? null : d;
}

const p2 = (n: number): string => String(n).padStart(2, '0');
/** Jour de la course là où est le téléphone. */
export const localDay = (d: Date): string => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
const num = (s: string | undefined): number | null => {
  const n = Number((s ?? '').trim().replace(',', '.'));
  return s?.trim() && Number.isFinite(n) && n > 0 ? n : null;
};
const within = (n: number | null, lo: number, hi: number): number | null => (n !== null && n >= lo && n <= hi ? Math.round(n) : null);

export function readActivities(csv: string): ActivitiesResult {
  const bad = { ok: false, error: 'This file is not a Strava archive.' } as const;
  const [head, ...rows] = parseCsv(csv);
  if (!head || head.length < 7) return bad;
  const titles = head.map((h) => h.trim().toLowerCase().replace(/’/g, "'"));
  const at = Object.fromEntries(Object.entries(COLUMNS).map(([k, [pos, ...names]]) => {
    const i = titles.findIndex((h) => h !== '' && (names as string[]).includes(h));
    return [k, i >= 0 ? i : pos];
  })) as Record<Column, number>;
  const runs: ImportedRun[] = [];
  let others = 0;
  let dated = 0;
  for (const row of rows) {
    const get = (k: Column): string | undefined => row[at[k]];
    const start = stravaDate(get('date') ?? '');
    const id = (get('id') ?? '').trim();
    if (!start || !/^\d{1,20}$/.test(id)) continue;
    dated++;
    if (!isRunType(get('type') ?? '')) {
      others++;
      continue;
    }
    const m = num(get('metres'));
    const s = num(get('moving')) ?? num(get('elapsed')) ?? num(row[5]);
    const r = newRun(`strava-${id}`, localDay(start), { distanceKm: m !== null ? m / 1000 : num(get('km')), durationMin: s === null ? null : s / 60 });
    if (!r.ok) continue;
    runs.push({
      ...r.run,
      file: get('file')?.trim() || null,
      gear: cleanName(get('gear')),
      detail: {
        startedAt: start.toISOString(),
        name: cleanName(get('name')),
        elevationM: within(num(get('up')), 0, 20000),
        avgHr: within(num(get('avgHr')), 30, 250),
        maxHr: within(num(get('maxHr')) ?? num(row[7]), 30, 250),
        cadence: stepsPerMin(num(get('cadence'))),
        calories: within(num(get('calories')), 1, 20000),
        splits: [],
      },
    });
  }
  return dated === 0 ? bad : { ok: true, runs, others };
}

/** Garde ce qui est connu, complète ce qui manque. */
export function fillDetail(a: RunDetail | undefined, b: RunDetail): RunDetail {
  if (!a) return b;
  return {
    startedAt: a.startedAt ?? b.startedAt, name: a.name ?? b.name, elevationM: a.elevationM ?? b.elevationM, avgHr: a.avgHr ?? b.avgHr,
    maxHr: a.maxHr ?? b.maxHr, cadence: a.cadence ?? b.cadence, calories: a.calories ?? b.calories, splits: a.splits.length ? a.splits : b.splits,
  };
}

const SAME_START = 120_000;
function sameRun(mine: Run, r: ImportedRun): boolean {
  if (mine.id === r.id) return true;
  const a = mine.detail?.startedAt;
  if (a) return r.detail.startedAt !== null && Math.abs(Date.parse(a) - Date.parse(r.detail.startedAt)) <= SAME_START;
  if (mine.date !== r.date) return false;
  // notée à la main le même jour : la même course si la distance colle, ou si elle n'a pas été notée
  return mine.distanceKm === null || r.distanceKm === null || Math.abs(mine.distanceKm - r.distanceKm) <= 0.1 * r.distanceKm + 0.1;
}

export interface MergePlan {
  /** À enregistrer. */
  save: Run[];
  added: number;
  completed: number;
  same: number;
}

/** Ajoute les courses importées : une course déjà là est complétée, jamais doublée. */
export function mergeRuns(mine: readonly Run[], imported: readonly ImportedRun[]): MergePlan {
  const known: Run[] = [];
  // recherche directe, pour des milliers de courses : par identifiant, par jour et par heure de départ
  const byId = new Map<string, number>();
  const near = new Map<string, number[]>();
  const slot = (iso: string): number => Math.floor(Date.parse(iso) / SAME_START);
  const put = (r: Run): void => {
    const i = known.push(r) - 1;
    byId.set(r.id, i);
    const start = r.detail?.startedAt;
    for (const k of start ? [r.date, `@${slot(start)}`] : [r.date]) near.set(k, [...(near.get(k) ?? []), i]);
  };
  const find = (r: ImportedRun): number => {
    const own = byId.get(r.id);
    if (own !== undefined) return own;
    const start = r.detail.startedAt;
    const around = start ? [-1, 0, 1].map((n) => `@${slot(start) + n}`) : [];
    return [r.date, ...around].flatMap((k) => near.get(k) ?? []).find((i) => sameRun(known[i]!, r)) ?? -1;
  };
  mine.forEach(put);
  const save = new Map<string, Run>();
  const plan = { added: 0, completed: 0, same: 0 };
  for (const one of imported) {
    const { file: _file, gear: _gear, ...r } = one;
    const at = find(one);
    if (at < 0) {
      put(r);
      save.set(r.id, r);
      plan.added++;
      continue;
    }
    const old = known[at]!;
    // une course déjà importée garde ses chiffres, peut-être corrigés ; une course notée à la main prend ceux de Strava
    const next: Run = {
      ...old,
      distanceKm: old.detail ? (old.distanceKm ?? r.distanceKm) : (r.distanceKm ?? old.distanceKm),
      durationMin: old.detail ? (old.durationMin ?? r.durationMin) : (r.durationMin ?? old.durationMin),
      detail: fillDetail(old.detail, r.detail),
      ...(!old.shoeId && r.shoeId && { shoeId: r.shoeId }),
    };
    if (JSON.stringify(next) === JSON.stringify(old)) {
      plan.same++;
      continue;
    }
    known[at] = next;
    if (!save.has(old.id)) plan.completed++;
    save.set(old.id, next);
  }
  return { save: [...save.values()], ...plan };
}
