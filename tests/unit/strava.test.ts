import { gzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { readRunFile } from '../../src/data/strava';
import { isRunType, parseGpx } from '../../src/domain/gpx';
import { mergeRuns, parseCsv, readActivities, stravaDate, type ImportedRun } from '../../src/domain/strava';
import type { Run } from '../../src/domain/types';
import { gpx, HEAD_EN, HEAD_FR, stravaCsv, type Activity } from '../helpers/strava';
import { makeZip } from '../helpers/zip';

const RUN: Activity = { id: '101', date: '6 déc. 2026, 09:00:00', name: 'Sortie, "facile"', type: 'Course à pied', km: '5,02', metres: 5020.4, moving: 1580, elapsed: 1700, up: 42.6, cadence: 84.2, maxHr: 178, avgHr: 156.4, calories: 401, file: 'activities/101.gpx.gz' };
const BIKE: Activity = { id: '102', date: '7 déc. 2026, 09:00:00', name: 'Vélo', type: 'Vélo', km: '20', metres: 20000, moving: 3600 };
const read = (csv: string): ImportedRun[] => {
  const r = readActivities(csv);
  if (!r.ok) throw new Error(r.error);
  return r.runs;
};
const mine = (o: Partial<Run> = {}): Run => ({ id: 'm1', date: '2026-12-06', distanceKm: 5, durationMin: 26, note: null, ...o });

describe('archive Strava', () => {
  it('CSV : virgules, guillemets et retours à la ligne dans un champ', () => {
    expect(parseCsv('\uFEFFa,b\r\n"x, y","il dit ""oui""\nligne 2"\r\n\r\n1,')).toEqual([['a', 'b'], ['x, y', 'il dit "oui"\nligne 2'], ['1', '']]);
  });
  it('dates en français et en anglais, en temps universel ; dates impossibles refusées', () => {
    const iso = (s: string) => stravaDate(s)?.toISOString() ?? null;
    expect(['18 mai 2026, 05:35:05', '1er févr. 2026 à 23:10:00', '3 août 2025, 7:05:09', '14 juil. 2024, 18:00:00'].map(iso)).toEqual(['2026-05-18T05:35:05.000Z', '2026-02-01T23:10:00.000Z', '2025-08-03T07:05:09.000Z', '2024-07-14T18:00:00.000Z']);
    expect(['Apr 3, 2026, 7:15:00 AM', 'Dec 12, 2026, 12:01:00\u202FPM', '3 Apr 2026, 19:15:00'].map(iso)).toEqual(['2026-04-03T07:15:00.000Z', '2026-12-12T12:01:00.000Z', '2026-04-03T19:15:00.000Z']);
    expect(['31 févr. 2026, 10:00:00', 'hier', '', '12 xyz 2026, 10:00:00'].map(iso)).toEqual([null, null, null, null]);
  });
  it('compte en français : seules les courses, avec leurs détails et le temps en mouvement', () => {
    const r = readActivities(stravaCsv(HEAD_FR, [RUN, BIKE]));
    expect(r).toMatchObject({ ok: true, others: 1 });
    expect(read(stravaCsv(HEAD_FR, [RUN, BIKE]))).toEqual([{
      id: 'strava-101', date: '2026-12-06', distanceKm: 5.02, durationMin: 26.33, note: null, file: 'activities/101.gpx.gz', gear: null,
      detail: { startedAt: '2026-12-06T09:00:00.000Z', name: 'Sortie, "facile"', elevationM: 43, avgHr: 156, maxHr: 178, cadence: 168, calories: 401, splits: [] },
    }]);
  });
  it('compte en anglais, et dans une langue inconnue (lecture par position)', () => {
    const en = read(stravaCsv(HEAD_EN, [{ ...RUN, date: 'Dec 6, 2026, 9:00:00 AM', type: 'Run' }]));
    expect(en[0]).toMatchObject({ distanceKm: 5.02, durationMin: 26.33, detail: { avgHr: 156, calories: 401 } });
    const other = HEAD_EN.split(',').map((_, i) => `列${i}`).join(',');
    expect(read(stravaCsv(other, [{ ...RUN, date: 'Dec 6, 2026, 9:00:00 AM', type: 'Trail Run' }]))[0]).toMatchObject({ distanceKm: 5.02, detail: { elevationM: 43 } });
  });
  it('types : course, trail, tapis oui ; vélo, marche, ski non', () => {
    expect(['Run', 'Trail Run', 'Virtual Run', 'Course à pied', 'Course virtuelle', 'running'].map(isRunType)).toEqual(Array(6).fill(true));
    expect(['Ride', 'Vélo', 'Walk', 'Marche', 'Ski de fond', 'Weight Training', 'Randonnée', 'Course en fauteuil'].map(isRunType)).toEqual(Array(8).fill(false));
  });
  it('fichier quelconque ou valeurs folles : refusé ou ignoré, jamais d’exception', () => {
    for (const s of ['', 'bonjour', 'a,b,c\n1,2,3', `${HEAD_FR}\n`, '{"a":1}']) expect(readActivities(s)).toMatchObject({ ok: false });
    expect(read(stravaCsv(HEAD_FR, [{ ...RUN, metres: 9e9 }, { ...RUN, id: '103', avgHr: 9999, up: -5 }]))).toMatchObject([{ id: 'strava-103', detail: { avgHr: null, elevationM: null } }]);
  });
});

describe('trace GPX', () => {
  it('distance, temps, temps par km, cœur, cadence et dénivelé', () => {
    const g = parseGpx(gpx([...Array(6).fill(10 / 3), ...Array(6).fill(2.5)], { hr: 150, climb: 40 }))!; // 6 min à 5:00/km puis 6 min à 6:40/km
    expect(g.distanceKm).toBeCloseTo(2.1, 1);
    expect(g.durationMin).toBeCloseTo(12, 1);
    expect(g.detail.splits).toHaveLength(2);
    expect(g.detail.splits[0]).toBeCloseTo(300, -0.5);
    expect(g.detail.splits[1]).toBeCloseTo(380, -0.5);
    expect(g.detail).toMatchObject({ startedAt: '2026-12-06T09:00:00.000Z', name: 'Course du matin', avgHr: 150, maxHr: 150, cadence: 168 });
    expect(g.detail.elevationM).toBeGreaterThan(36);
  });
  it('un arrêt au feu ne compte pas ; un saut du GPS non plus', () => {
    expect(parseGpx(gpx([3, 3, 0, 0, 3]))!.durationMin).toBeCloseTo(3, 1);
    const jump = gpx([3, 3, 3]).replace(/lat="45\.00[\d.]*"/, 'lat="46.5"');
    expect(parseGpx(jump)!.distanceKm).toBeLessThan(0.6);
  });
  it('un fichier abîmé, vide ou truffé de valeurs impossibles rend null', () => {
    for (const x of ['', '<gpx></gpx>', '<gpx><trkpt lat="999" lon="5"><time>2026-01-01T00:00:00Z</time></trkpt></gpx>', gpx([0, 0])]) expect(parseGpx(x)).toBeNull();
  });
  it('le trajet n’est jamais gardé', async () => {
    const r = await readRunFile(new File([gpx([3, 3, 3])], 'course.gpx'));
    expect(r.ok).toBe(true);
    expect(JSON.stringify(r)).not.toMatch(/lat|lon|45\.0/);
  });
});

describe('ajouter sans doublon', () => {
  const [r] = read(stravaCsv(HEAD_FR, [RUN]));
  it('nouvelle course ajoutée, deuxième import sans effet', () => {
    const first = mergeRuns([], [r!]);
    expect(first).toMatchObject({ added: 1, completed: 0, same: 0 });
    expect(first.save[0]).not.toHaveProperty('file');
    expect(mergeRuns(first.save, [r!])).toEqual({ save: [], added: 0, completed: 0, same: 1 });
  });
  it('course notée à la main le même jour : complétée avec les chiffres de Strava', () => {
    const p = mergeRuns([mine({ note: 'pluie' })], [r!]);
    expect(p).toMatchObject({ added: 0, completed: 1, save: [{ id: 'm1', distanceKm: 5.02, durationMin: 26.33, note: 'pluie', detail: { avgHr: 156 } }] });
    expect(mergeRuns(p.save, [r!]).same).toBe(1);
    expect(mergeRuns([mine({ distanceKm: null, durationMin: null })], [r!]).completed).toBe(1);
  });
  it('deux courses différentes le même jour restent deux courses', () => {
    expect(mergeRuns([mine({ distanceKm: 10 })], [r!]).added).toBe(1);
    const evening = { ...r!, id: 'strava-109', detail: { ...r!.detail, startedAt: '2026-12-06T18:00:00.000Z' } };
    expect(mergeRuns([], [r!, evening])).toMatchObject({ added: 2, save: [{}, {}] });
  });
  it('le GPX d’une course déjà importée ajoute ses temps par km, sans toucher à une distance corrigée', () => {
    const had: Run = { ...mergeRuns([], [r!]).save[0]!, distanceKm: 5.1 };
    const track: ImportedRun = { ...r!, id: 'gpx-1', distanceKm: 4.9, detail: { ...r!.detail, startedAt: '2026-12-06T09:00:30.000Z', splits: [310, 320] } };
    expect(mergeRuns([had], [track])).toMatchObject({ completed: 1, save: [{ id: 'strava-101', distanceKm: 5.1, detail: { splits: [310, 320] } }] });
  });
});

describe('lire le fichier choisi', () => {
  it('archive zip : la trace donne les temps par km, les chiffres de Strava restent', async () => {
    const track = gpx(Array(27).fill(3.2), { hr: 150 });
    const zip = makeZip({ 'export_1/activities.csv': stravaCsv(HEAD_FR, [{ ...RUN, file: 'activities/101.gpx' }, BIKE]), 'export_1/activities/101.gpx': track });
    const r = await readRunFile(new File([zip], 'export.zip'));
    expect(r).toMatchObject({ ok: true, runs: [{ distanceKm: 5.02, detail: { avgHr: 156 } }] });
    if (r.ok) expect(r.runs[0]!.detail.splits).toHaveLength(5);
  });
  it('trace .gpx.gz dans l’archive', async () => {
    const r = await readRunFile(new File([makeZip({ 'activities.csv': stravaCsv(HEAD_FR, [RUN]), 'activities/101.gpx.gz': new Uint8Array(gzipSync(gpx(Array(12).fill(3)))) })], 'e.zip'));
    expect(r.ok && r.runs[0]!.detail.splits.length).toBe(2);
  });
  it('mauvais fichiers : un message clair', async () => {
    const err = async (c: BlobPart, name = 'x') => { const r = await readRunFile(new File([c], name)); return r.ok ? 'ok' : r.error; };
    expect(await err('coucou')).toBe('This file is not a Strava archive.');
    expect(await err(makeZip({ 'photo.txt': 'x' }))).toBe('This file is not a Strava archive.');
    expect(await err(makeZip({ 'activities.csv': stravaCsv(HEAD_FR, [RUN]) }).slice(0, 200))).toBe('This file is not a Strava archive.');
    expect(await err(gpx([3, 3], { type: 'cycling' }))).toBe('This activity is not a run.');
    expect(await err('<gpx></gpx>')).toBe('No run could be read in this file.');
  });
});
