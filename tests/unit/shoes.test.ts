import { describe, expect, it } from 'vitest';
import { linkShoes, saveShoe, shoeUse, usualShoe } from '../../src/domain/shoes';
import { mergeRuns, readActivities } from '../../src/domain/strava';
import { newRun, updateRun } from '../../src/domain/runs';
import type { Run, Shoe } from '../../src/domain/types';
import { HEAD_EN, HEAD_FR, stravaCsv } from '../helpers/strava';

const shoe = (id: string, o: Partial<Shoe> = {}): Shoe => ({ id, name: id, startKm: 0, maxKm: 700, retired: false, gear: null, ...o });
const run = (id: string, date: string, shoeId?: string, distanceKm: number | null = 5): Run => ({ id, date, distanceKm, durationMin: 30, note: null, ...(shoeId && { shoeId }) });

describe('chaussures', () => {
  it('kilomètres : ceux d’avant plus ceux des courses ; à changer à la limite', () => {
    const l = shoeUse([shoe('a', { startKm: 690.5 }), shoe('b'), shoe('old', { retired: true })], [run('1', '2026-12-01', 'a'), run('2', '2026-12-02', 'a'), run('3', '2026-12-03', 'b'), run('4', '2026-12-04'), run('5', '2026-12-05', 'old'), run('6', '2026-12-01', 'b', null)]);
    expect(l.map((u) => [u.shoe.id, u.km, u.runs, u.worn])).toEqual([['b', 5, 2, false], ['a', 700.5, 2, true], ['old', 5, 1, false]]);
  });
  it('paire proposée : la dernière portée encore en service, ou la seule', () => {
    const two = [shoe('a'), shoe('b')];
    expect(usualShoe(two, [run('1', '2026-12-01', 'b')])).toBe('b');
    expect(usualShoe(two, [])).toBeUndefined();
    expect(usualShoe([shoe('a')], [])).toBe('a');
    expect(usualShoe([shoe('a', { retired: true })], [run('1', '2026-12-01', 'a')])).toBeUndefined();
  });
  it('refuse un nom vide ou des kilomètres absurdes', () => {
    expect(saveShoe('s', { name: ' Pegasus ', startKm: null, maxKm: null })).toEqual({ ok: true, shoe: { id: 's', name: 'Pegasus', startKm: 0, maxKm: 700, retired: false, gear: null } });
    for (const o of [{ name: ' ' }, { name: 'x'.repeat(61) }, { name: 'a', startKm: -1 }, { name: 'a', startKm: NaN }, { name: 'a', maxKm: 10 }, { name: 'a', maxKm: 1e9 }]) expect(saveShoe('s', o)).toMatchObject({ ok: false });
  });
  it('corriger une course garde sa paire ; null l’enlève', () => {
    const r = newRun('r', '2026-12-01', { distanceKm: 5, shoeId: 'a' });
    if (!r.ok) throw new Error(r.error);
    expect(updateRun(r.run, { distanceKm: 6 })).toMatchObject({ run: { distanceKm: 6, shoeId: 'a' } });
    const none = updateRun(r.run, { shoeId: null });
    expect(none.ok && 'shoeId' in none.run).toBe(false);
  });
});

describe('chaussures venues de Strava', () => {
  const read = (head: string, gear?: string) => {
    const a = readActivities(stravaCsv(head, [{ id: '1', date: head === HEAD_FR ? '6 déc. 2026, 10:00:00' : 'Dec 6, 2026, 10:00:00 AM', type: head === HEAD_FR ? 'Course à pied' : 'Run', metres: 5000, moving: 1500, gear }]));
    if (!a.ok) throw new Error(a.error);
    return a.runs;
  };
  it('lues en français et en anglais ; paire inconnue créée une seule fois', () => {
    let n = 0;
    for (const h of [HEAD_FR, HEAD_EN]) expect(read(h, 'Nike Pegasus')[0]!.gear).toBe('Nike Pegasus');
    const twice = [...read(HEAD_FR, 'Nike Pegasus'), ...read(HEAD_FR, 'nike pegasus '), ...read(HEAD_FR)];
    const l = linkShoes(twice, [], () => `s${n++}`);
    expect(l.created).toEqual([shoe('s0', { name: 'Nike Pegasus', gear: 'Nike Pegasus' })]);
    expect(l.runs.map((r) => r.shoeId)).toEqual(['s0', 's0', undefined]);
  });
  it('reconnaît une paire renommée ou notée à la main', () => {
    const never = () => { throw new Error('créée en double'); };
    for (const s of [shoe('mine', { name: 'Peg', gear: 'Nike Pegasus' }), shoe('mine', { name: 'NIKE pegasus' })]) expect(linkShoes(read(HEAD_FR, 'Nike Pegasus'), [s], never).runs[0]!.shoeId).toBe('mine');
  });
  it('complète une course déjà importée sans changer la paire choisie ici', () => {
    const [r] = linkShoes(read(HEAD_FR, 'Peg'), [shoe('peg', { name: 'Peg' })], () => 'x').runs;
    const first = mergeRuns([], [r!]).save[0]!;
    expect(first).not.toHaveProperty('gear');
    const { shoeId: _s, ...bare } = first;
    expect(mergeRuns([bare], [r!])).toMatchObject({ completed: 1, save: [{ shoeId: 'peg' }] });
    expect(mergeRuns([{ ...first, shoeId: 'other' }], [r!])).toMatchObject({ same: 1, save: [] });
  });
});
