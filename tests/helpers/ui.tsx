import 'fake-indexeddb/auto';
import { render, screen } from '@testing-library/react';
import type { UserEvent } from '@testing-library/user-event';
import { WegogymDB } from '../../src/data/db';
import { createRepo, type Repo } from '../../src/data/repo';
import { importNotebooks } from '../../src/domain/import/cleanup';
import { App } from '../../src/ui/App';
import { StoreProvider } from '../../src/ui/store';
import { allFixtures } from './fixtures';
import { freshDbName } from './factories';

export function freshRepo(): Repo {
  return createRepo(new WegogymDB(freshDbName()));
}

/** Dépôt rempli avec les 7 carnets de l'utilisateur (fixtures). */
export async function seededRepo(): Promise<Repo> {
  const repo = freshRepo();
  await repo.ensureLibrary();
  await repo.applyImport(importNotebooks(allFixtures()));
  return repo;
}

export function mount(repo: Repo, hash = '') {
  window.location.hash = hash;
  return render(
    <StoreProvider repo={repo}>
      <App />
    </StoreProvider>,
  );
}

/** Tape reps et poids au clavier de la séance, sans valider. */
export async function typeSet(user: UserEvent, reps: string, kg?: string): Promise<void> {
  if (!screen.queryByRole('textbox', { name: 'Reps' })) await user.click((await screen.findAllByRole('spinbutton', { name: /^Reps/ })).at(-1)!);
  const fill = async (name: string, text: string) => {
    const field = await screen.findByRole('textbox', { name });
    await user.clear(field);
    await user.type(field, text);
  };
  await fill('Reps', reps);
  if (kg !== undefined) await fill('Weight in kilograms', kg);
}

/** Note la série en cours. */
export async function logSet(user: UserEvent, reps: string, kg?: string): Promise<void> {
  await typeSet(user, reps, kg);
  await user.click(screen.getByRole('button', { name: /^(Log|Save) / }));
}

/** Les séries affichées en haut du plan de travail, dans l'ordre. */
export const setChips = (): string[] => [...screen.getByRole('group', { name: 'Sets' }).querySelectorAll('.set-chip:not(.more, .warm)')].map((c) => c.getAttribute('aria-label') ?? '');
