import { describe, expect, it } from 'vitest';
import { backupDue, unsavedWorkouts } from '../../src/domain/backup-reminder';
import { mkSession } from '../helpers/factories';

const app = (n: number, from = 1) => Array.from({ length: n }, (_, i) => mkSession(`s${from + i}`, `2026-03-0${from + i}`, [], { source: 'app', endedAt: `2026-03-0${from + i}T10:00:00.000Z` }));
const never = { lastAt: null, snoozedAt: null };

describe('rappel de sauvegarde', () => {
  it('à partir de 3 séances faites dans l’appli ; carnets importés et séance en cours ne comptent pas', () => {
    expect(backupDue(app(2), never, '2026-03-09T10:00:00.000Z')).toBe(0);
    expect(backupDue(app(3), never, '2026-03-09T10:00:00.000Z')).toBe(3);
    expect(unsavedWorkouts([mkSession('i', '2026-01-01', [], { source: 'import' }), mkSession('a', '2026-01-01', [], { source: 'app', endedAt: null })], null)).toBe(0);
  });
  it('« Later » : silence pendant 7 jours', () => {
    const b = { lastAt: null, snoozedAt: '2026-03-05T20:00:00.000Z' };
    expect(backupDue(app(4), b, '2026-03-11T10:00:00.000Z')).toBe(0);
    expect(backupDue(app(4), b, '2026-03-12T10:00:00.000Z')).toBe(4);
  });
  it('après une sauvegarde : au moins 14 jours ET 3 nouvelles séances', () => {
    const b = { lastAt: '2026-03-02T12:00:00.000Z', snoozedAt: null };
    expect(backupDue(app(6), b, '2026-03-10T10:00:00.000Z')).toBe(0);
    expect(backupDue(app(6), b, '2026-03-16T10:00:00.000Z')).toBe(4);
    expect(backupDue(app(4), b, '2026-04-16T10:00:00.000Z')).toBe(0);
  });
});
