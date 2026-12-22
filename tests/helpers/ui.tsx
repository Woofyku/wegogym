import 'fake-indexeddb/auto';
import { render } from '@testing-library/react';
import { WegogymDB } from '../../src/data/db';
import { createRepo, type Repo } from '../../src/data/repo';
import { importDocuments } from '../../src/domain/import/importer';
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
  await repo.applyImport(importDocuments(allFixtures()));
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
