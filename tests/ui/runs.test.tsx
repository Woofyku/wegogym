// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Repo } from '../../src/data/repo';
import { addDays } from '../../src/domain/planning';
import { setLang } from '../../src/i18n';
import { todayISO } from '../../src/ui/lib/time';
import { mkSession, mkSet } from '../helpers/factories';
import { gpx, HEAD_FR, stravaCsv } from '../helpers/strava';
import { freshRepo, mount } from '../helpers/ui';
import { makeZip } from '../helpers/zip';

beforeEach(() => {
  localStorage.clear();
  setLang('en');
});
const empty = async (): Promise<Repo> => {
  const repo = freshRepo();
  await repo.ensureLibrary();
  return repo;
};

describe('courses', () => {
  it('allure, évolution et records ; une course se corrige et se supprime', async () => {
    const user = userEvent.setup();
    const repo = await empty();
    const today = todayISO();
    await repo.saveRun({ id: 'a', date: addDays(today, -40), distanceKm: 5, durationMin: 30, note: null });
    await repo.saveRun({ id: 'b', date: addDays(today, -3), distanceKm: 10, durationMin: 55, note: null });
    mount(repo, '#/runs');
    expect(await screen.findByText('30 s faster', { exact: false })).toBeInTheDocument();
    const records = screen.getByRole('region', { name: 'Records' });
    expect(within(records).getByText('5:30')).toBeInTheDocument();
    await user.click(within(records).getByRole('button', { name: /longest run/i }));
    await user.click(screen.getByRole('button', { name: 'Edit' }));
    const km = screen.getByLabelText('Distance in kilometres');
    await user.clear(km);
    await user.type(km, '11');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(async () => expect((await repo.listRuns())[0]).toMatchObject({ id: 'b', distanceKm: 11 }));
    await user.click(await screen.findByRole('button', { name: /longest run/i }));
    await user.click(screen.getByRole('button', { name: 'Delete this run' }));
    await user.click(screen.getByRole('button', { name: 'Delete' }));
    await waitFor(async () => expect(await repo.listRuns()).toHaveLength(1));
  });
  it('archive Strava : on voit ce qui sera ajouté, rien n’est enregistré avant de valider', async () => {
    const user = userEvent.setup();
    const repo = await empty();
    await repo.saveRun({ id: 'mine', date: '2026-12-06', distanceKm: 5, durationMin: null, note: null });
    mount(repo, '#/runs');
    await user.click(await screen.findByRole('button', { name: 'Import from Strava' }));
    const base = { type: 'Course à pied', metres: 5000, moving: 1500, avgHr: 150, gear: 'Pegasus' };
    const csv = stravaCsv(HEAD_FR, [{ ...base, id: '1', date: '6 déc. 2026, 10:00:00', file: 'activities/1.gpx' }, { ...base, id: '2', date: '8 déc. 2026, 10:00:00', name: 'Footing' }]);
    // jsdom ne sait pas décompresser : zip sans compression ici, compressé dans les tests unitaires et e2e
    const zip = new File([makeZip({ 'activities.csv': csv, 'activities/1.gpx': gpx(Array(12).fill(3)) }, 0)], 'export.zip');
    await user.upload(screen.getByLabelText('Strava file'), new File(['x'], 'photo.txt'));
    expect(await screen.findByRole('alert')).toHaveTextContent('not a Strava archive');
    await user.upload(screen.getByLabelText('Strava file'), zip);
    expect(await screen.findByText('Runs completed with more details')).toBeInTheDocument();
    expect(await repo.listRuns()).toHaveLength(1);
    await user.click(screen.getByRole('button', { name: 'Import' }));
    await waitFor(async () => expect(await repo.listRuns()).toHaveLength(2));
    const [pair] = await repo.listShoes();
    expect(pair).toMatchObject({ name: 'Pegasus' });
    expect((await repo.listRuns()).every((r) => r.shoeId === pair!.id)).toBe(true);
    expect((await repo.listRuns()).find((r) => r.id === 'mine')).toMatchObject({ distanceKm: 5, durationMin: 25, detail: { avgHr: 150, splits: [333, 333] } });
    await user.click(await screen.findByRole('button', { name: /footing/i }));
    expect(within(screen.getByRole('dialog')).getByText('150 bpm')).toBeInTheDocument();
  });
});

describe('courses : forme, temps, régularité, jambes, chaussures', () => {
  const full = async () => {
    const repo = await empty();
    const today = todayISO();
    const d = (o: object) => ({ startedAt: null, name: null, elevationM: 5, avgHr: 150, maxHr: null, cadence: null, calories: null, splits: [330, 330, 330, 330, 330], ...o });
    for (let i = 0; i < 4; i++) {
      await repo.saveRun({ id: `legs${i}`, date: addDays(today, -4 - 8 * i), distanceKm: 5, durationMin: 30, note: null, detail: d({ splits: [340, 340, 360, 380, 380] }) });
      await repo.saveRun({ id: `ok${i}`, date: addDays(today, -1 - 8 * i), distanceKm: 5, durationMin: 27.5, note: null, detail: d({}) });
      await repo.saveSession(mkSession(`s${i}`, addDays(today, -5 - 8 * i), ['lib-leg-press', 'lib-leg-extension'], { endedAt: '2026-01-01T10:00:00.000Z' }));
    }
    return repo;
  };
  it('tout se lit sur l’écran Courses', async () => {
    const user = userEvent.setup();
    mount(await full(), '#/runs');
    const times = await screen.findByRole('region', { name: 'Estimated times' });
    expect(within(times).getByRole('button', { name: /^5 km.*27:30/ })).toBeInTheDocument();
    expect(within(times).getByRole('button', { name: /^10 km/ })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Even pace' })).toHaveTextContent(/4steady4started too fast0finished stronger/);
    expect(screen.getByRole('region', { name: 'The day after legs' })).toHaveTextContent(/6:00 instead of 5:30.*30 s slower/);
    await user.click(screen.getByRole('tab', { name: 'At 150 bpm' }));
    expect(screen.getByRole('tab', { name: 'At 150 bpm' })).toHaveAttribute('aria-selected', 'true');
    await user.click(screen.getAllByRole('button', { name: /6:00/ }).at(-1)!);
    const sheet = screen.getByRole('dialog');
    expect(sheet).toHaveTextContent('Started too fast: 40 s/km');
    expect(sheet).toHaveTextContent(/The day beforeLeg workout/);
  });
  it('une paire s’ajoute, se choisit seule pour la course suivante, compte ses km et se supprime', async () => {
    const user = userEvent.setup();
    const repo = await empty();
    mount(repo, '#/runs');
    await user.click(await screen.findByRole('button', { name: '+ Add a pair' }));
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Give this pair a name.')).toBeInTheDocument();
    await user.type(screen.getByLabelText('Name'), 'Pegasus');
    await user.type(screen.getByLabelText('Km already run'), '695');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    await user.click(await screen.findByRole('button', { name: 'Add' }));
    expect(screen.getByLabelText('Shoes', { selector: 'select' })).toHaveDisplayValue('Pegasus');
    await user.type(screen.getByLabelText('Distance in kilometres'), '6');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    const pair = await screen.findByRole('button', { name: /pegasus.*701 \/ 700 km.*time for a new pair/i });
    await user.click(pair);
    await user.click(screen.getByRole('button', { name: 'Delete this pair' }));
    expect(screen.getByText('1 run stays, without shoes.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Delete' }));
    await waitFor(async () => expect(await repo.listShoes()).toEqual([]));
    expect(await repo.listRuns()).toHaveLength(1);
  });
});

describe('machine prise', () => {
  const pick = async (sets: ReturnType<typeof mkSet>[]) => {
    const repo = await empty();
    await repo.saveSession(mkSession('old', '2026-12-01', ['lib-inclined-bench-press'], { endedAt: '2026-12-01T10:00:00.000Z' }));
    const s = mkSession('now', todayISO(), ['lib-bench-press'], { startedAt: new Date().toISOString() });
    s.exercises[0]!.sets = sets;
    await repo.saveSession(s);
    mount(repo, '#/workout/now');
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Replace' }));
    const same = screen.getByRole('region', { name: 'Same muscle' });
    expect(within(same).getAllByRole('button')).toHaveLength(3);
    expect(within(same).getByText('60')).toBeInTheDocument(); // dernier poids sur le développé incliné
    await user.click(within(same).getAllByRole('button')[0]!);
    return repo;
  };
  it('rien de noté : l’exo proposé prend la place', async () => {
    const repo = await pick([]);
    await waitFor(async () => expect((await repo.getSession('now'))?.exercises.map((e) => e.exerciseId)).toEqual(['lib-inclined-bench-press']));
  });
  it('séries déjà faites : elles restent, on continue sur l’exo suivant', async () => {
    const repo = await pick([mkSet({ weight: 40 })]);
    await waitFor(async () => expect((await repo.getSession('now'))?.exercises.map((e) => e.exerciseId)).toEqual(['lib-bench-press', 'lib-inclined-bench-press']));
    expect(await screen.findByRole('button', { name: /^exercise 2 of 2/i })).toBeInTheDocument();
  });
});

describe('calendrier de l’année', () => {
  it('chaque mois dit ses séances et ses courses, et mène à son bilan', async () => {
    const repo = await empty();
    const today = todayISO();
    const y = Number(today.slice(0, 4)) - 1;
    await repo.saveSession(mkSession('s', `${y}-03-02`, ['lib-bench-press'], { endedAt: `${y}-03-02T10:00:00.000Z` }));
    await repo.saveRun({ id: 'r', date: `${y}-03-04`, distanceKm: 5, durationMin: 30, note: null });
    mount(repo, '#/year');
    await userEvent.click(await screen.findByRole('link', { name: 'Previous year' }));
    const march = await screen.findByRole('link', { name: 'March: 1 session, 1 run' });
    expect(march).toHaveAttribute('href', `#/month/${y}-03`);
    expect(screen.queryByRole('link', { name: 'Previous year' })).toBeNull();
  });
});
