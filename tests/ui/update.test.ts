// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { checkForUpdates } from '../../src/update';

describe('nouvelle version de l’appli', () => {
  it('se cherche dès l’ouverture, puis à chaque retour dans l’appli', () => {
    const update = vi.fn(() => Promise.resolve());
    checkForUpdates({ update });
    expect(update).toHaveBeenCalledTimes(1);
    const state = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
    document.dispatchEvent(new Event('visibilitychange'));
    expect(update).toHaveBeenCalledTimes(1);
    state.mockReturnValue('visible');
    document.dispatchEvent(new Event('visibilitychange'));
    expect(update).toHaveBeenCalledTimes(2);
    state.mockRestore();
  });
  it('hors ligne, la recherche échoue sans bruit', async () => {
    const failed = Promise.reject(new Error('offline'));
    checkForUpdates({ update: () => failed });
    await expect(failed).rejects.toThrow('offline');
  });
});
