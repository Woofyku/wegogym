// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { freshRepo, mount } from '../helpers/ui';
import type { Session, SessionExercise } from '../../src/domain/types';

const exo = (exerciseId: string): SessionExercise => ({ exerciseId, setup: null, sets: [], notes: [], supersetWithPrevious: false, alternativeOfPrevious: false, slotId: null, options: [], nextTime: null });
const live: Session = { id: 's', title: 'Back', date: '2026-06-05', playlistId: null, source: 'app', importIndex: null, exercises: [exo('lib-lat-pulldown')], notes: [], nextTime: null, startedAt: '2026-06-05T17:00:00.000Z', endedAt: null };
const open = async () => {
  const repo = freshRepo();
  await repo.ensureLibrary();
  await repo.saveSession(live);
  const user = userEvent.setup();
  mount(repo, '#/workout/s');
  await screen.findByRole('heading', { name: 'Lat pulldown' });
  const muscle = new Map((await repo.listExercises()).map((e) => [e.name, e.muscle]));
  const box = () => within(screen.getByRole('dialog'));
  const rows = () => [...screen.getByRole('dialog').querySelectorAll('.results .name')].map((x) => x.textContent!);
  const muscles = () => new Set(rows().map((n) => muscle.get(n)));
  return { user, box, rows, muscles };
};

describe('choisir un exo : filtres par muscle', () => {
  vi.setConfig({ testTimeout: 15000 });
  it('ajouter : tout au départ, sans ouvrir le clavier ; groupe, puis muscle, puis recherche dedans', async () => {
    const { user, box, rows, muscles } = await open();
    await user.click(screen.getByRole('button', { name: 'Add an exercise' }));
    expect(box().getByRole('searchbox')).not.toHaveFocus();
    expect(box().getByRole('button', { name: 'All' })).toHaveAttribute('aria-pressed', 'true');
    expect(rows().length).toBeGreaterThan(190); // aucun exo caché en bas de liste
    expect(rows()).not.toContain('Lat pulldown'); // déjà dans la séance
    await user.click(box().getByRole('button', { name: 'Legs' }));
    expect(muscles()).toContain('hamstrings');
    expect(muscles()).not.toContain('chest');
    await user.click(box().getByRole('button', { name: 'Hamstrings' }));
    expect([...muscles()]).toEqual(['hamstrings']);
    await user.type(box().getByRole('searchbox'), 'bench press'); // filtre choisi : il reste
    expect(rows()).toEqual([]);
    await user.click(box().getByRole('button', { name: 'All' }));
    expect(rows()).toContain('Bench press');
  });
  it('alternative : s’ouvre sur le groupe de l’exo ; taper un nom cherche partout', async () => {
    const { user, box, rows, muscles } = await open();
    await user.click(screen.getByRole('button', { name: 'Replace' }));
    await user.click(box().getByRole('button', { name: 'Add an alternative' }));
    expect(box().getByRole('button', { name: 'Back' })).toHaveAttribute('aria-pressed', 'true');
    expect(muscles()).toContain('lats');
    expect(muscles()).not.toContain('biceps');
    await user.type(box().getByRole('searchbox'), 'zottman');
    expect(rows()).toEqual(['Zottman curl']);
  });
});
