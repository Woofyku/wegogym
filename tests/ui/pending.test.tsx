// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Session } from '../../src/domain/types';
import { dropHeld, holdSession, restoreHeld } from '../../src/ui/lib/pending';

const KEY = 'wegogym-pending';
const session = (note: string) => ({ id: 's', note }) as unknown as Session;

describe('copie de secours de la séance en cours d’écriture', () => {
  beforeEach(() => localStorage.clear());

  it('gardée aussitôt, effacée une fois écrite, jamais à la place d’une plus récente', () => {
    const first = holdSession(session('1'));
    const second = holdSession(session('2'));
    first();
    expect(JSON.parse(localStorage.getItem(KEY)!)).toEqual(session('2'));
    second();
    expect(localStorage.getItem(KEY)).toBeNull();
  });

  it('reprise au démarrage, une seule fois', async () => {
    holdSession(session('1'));
    const save = vi.fn(async (_: Session) => {});
    await restoreHeld(save);
    await restoreHeld(save);
    expect(save.mock.calls).toEqual([[session('1')]]);
  });

  it('abîmée ou refusée par la base : oubliée, l’appli démarre', async () => {
    localStorage.setItem(KEY, '{');
    const save = vi.fn(async () => { throw new Error('non'); });
    await restoreHeld(save);
    expect(save).not.toHaveBeenCalled();
    holdSession(session('1'));
    await restoreHeld(save);
    expect(save).toHaveBeenCalledOnce();
    expect(localStorage.getItem(KEY)).toBeNull();
  });

  it('séance annulée : elle ne revient pas ; stockage plein : rien ne casse', async () => {
    holdSession(session('1'));
    dropHeld();
    const save = vi.fn(async () => {});
    await restoreHeld(save);
    expect(save).not.toHaveBeenCalled();
    const full = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new DOMException('plein', 'QuotaExceededError'); });
    expect(() => holdSession(session('1'))()).not.toThrow();
    full.mockRestore();
  });
});
