// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { act, render, waitFor } from '@testing-library/react';
import { expect, it } from 'vitest';
import { StoreProvider, useStore, type Store } from '../../src/ui/store';
import { mkSession } from '../helpers/factories';
import { freshRepo } from '../helpers/ui';

it('une relecture en cours ne recouvre pas une modification faite entre-temps', async () => {
  const repo = freshRepo();
  await repo.ensureLibrary();
  await repo.saveSession({ ...mkSession('s', '2026-06-09', ['lib-bench-press']), title: 'Avant', endedAt: '2026-06-09T11:00:00.000Z' });
  let store!: Store;
  const Probe = () => { store = useStore(); return null; };
  let release: (() => void) | null = null;
  const list = repo.listSessions;
  render(<StoreProvider repo={repo}><Probe /></StoreProvider>);
  await waitFor(() => expect(store.history).toHaveLength(1));
  // la base répond, puis traîne avant que l'écran ne reçoive la réponse
  repo.listSessions = async () => {
    const read = await list();
    if (!release) await new Promise<void>((go) => { release = go; });
    return read;
  };
  await act(async () => {
    const reading = store.reload();
    await waitFor(() => expect(release).not.toBeNull());
    await store.commitSession({ ...store.history[0]!, title: 'Après' });
    release!();
    await reading;
  });
  expect(store.history[0]!.title).toBe('Après');
  expect((await repo.getSession('s'))!.title).toBe('Après');
});
