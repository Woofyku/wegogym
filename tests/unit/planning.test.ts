import { describe, it, expect } from 'vitest';
import {
  clearOverride,
  emptyPlan,
  moveSession,
  nextPlanned,
  plannedFor,
  pruneOverrides,
  quotaProgress,
  sanitizePlan,
  setWeeklyQuota,
  setTemplateDay,
  weekPlan,
  weekProgress,
} from '../../src/domain/planning';
import { mkSession } from '../helpers/factories';

// semaine du lundi 2026-03-16 au dimanche 2026-03-22
const MON = '2026-03-16';
const WED = '2026-03-18';
const THU = '2026-03-19';
const SAT = '2026-03-21';

const base = () => {
  let p = emptyPlan();
  p = setTemplateDay(p, 0, ['pl-back']); // lundi
  p = setTemplateDay(p, 2, ['pl-push']); // mercredi
  p = setTemplateDay(p, 4, ['pl-legs']); // vendredi
  return p;
};

describe('plan hebdomadaire — gabarit', () => {
  it('un plan vide a 7 jours sans séance', () => {
    const p = emptyPlan();
    expect(p.template).toHaveLength(7);
    expect(p.template.every((d) => d.length === 0)).toBe(true);
    expect(p.overrides).toEqual({});
  });

  it('setTemplateDay ne modifie pas le plan d’origine et dédoublonne', () => {
    const p = emptyPlan();
    const q = setTemplateDay(p, 1, ['a', 'a', 'b']);
    expect(p.template[1]).toEqual([]);
    expect(q.template[1]).toEqual(['a', 'b']);
  });

  it('refuse un jour hors 0..6', () => {
    expect(() => setTemplateDay(emptyPlan(), 7, ['a'])).toThrow();
    expect(() => setTemplateDay(emptyPlan(), -1, ['a'])).toThrow();
  });

  it('plannedFor suit le jour de la semaine (lundi = 0)', () => {
    const p = base();
    expect(plannedFor(p, MON)).toEqual(['pl-back']);
    expect(plannedFor(p, '2026-03-17')).toEqual([]);
    expect(plannedFor(p, WED)).toEqual(['pl-push']);
    expect(plannedFor(p, '2026-03-20')).toEqual(['pl-legs']);
    expect(plannedFor(p, '2026-03-22')).toEqual([]); // dimanche
  });
});

describe('plan hebdomadaire — ajuster une semaine', () => {
  it('moveSession déplace la séance d’un jour à un autre sans toucher au gabarit', () => {
    const p = base();
    const r = moveSession(p, WED, THU, 'pl-push');
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(plannedFor(r.plan, WED)).toEqual([]);
    expect(plannedFor(r.plan, THU)).toEqual(['pl-push']);
    expect(r.plan.template).toEqual(p.template); // gabarit intact
    expect(plannedFor(p, WED)).toEqual(['pl-push']); // plan d'origine intact
    // la semaine suivante retrouve le gabarit
    expect(plannedFor(r.plan, '2026-03-25')).toEqual(['pl-push']);
    expect(plannedFor(r.plan, '2026-03-26')).toEqual([]);
  });

  it('moveSession ajoute à un jour déjà occupé sans écraser', () => {
    const r = moveSession(base(), WED, '2026-03-20', 'pl-push');
    if (!r.ok) throw new Error('move');
    expect(plannedFor(r.plan, '2026-03-20')).toEqual(['pl-legs', 'pl-push']);
  });

  it('moveSession refuse si la séance n’est pas prévue ce jour-là', () => {
    expect(moveSession(base(), THU, SAT, 'pl-push')).toMatchObject({ ok: false });
  });

  it('moveSession vers le même jour ne change rien', () => {
    const r = moveSession(base(), WED, WED, 'pl-push');
    expect(r).toMatchObject({ ok: true });
    if (r.ok) expect(r.plan).toEqual(base());
  });

  it('clearOverride revient au gabarit pour ce jour', () => {
    const r = moveSession(base(), WED, THU, 'pl-push');
    if (!r.ok) throw new Error('move');
    const q = clearOverride(clearOverride(r.plan, WED), THU);
    expect(q).toEqual(base());
  });

  it('un jour de repos choisi explicitement reste vide même si le gabarit prévoit une séance', () => {
    const r = moveSession(base(), MON, '2026-03-17', 'pl-back');
    if (!r.ok) throw new Error('move');
    expect(plannedFor(r.plan, MON)).toEqual([]);
  });

  it('pruneOverrides supprime les ajustements antérieurs à une date', () => {
    const r = moveSession(base(), WED, THU, 'pl-push');
    if (!r.ok) throw new Error('move');
    expect(Object.keys(pruneOverrides(r.plan, '2026-03-19').overrides)).toEqual([THU]);
    expect(pruneOverrides(r.plan, '2026-01-01').overrides).toEqual(r.plan.overrides);
  });

  it('weekPlan : 7 jours dans l’ordre, avec le marqueur d’ajustement', () => {
    const r = moveSession(base(), WED, THU, 'pl-push');
    if (!r.ok) throw new Error('move');
    const w = weekPlan(r.plan, MON);
    expect(w.map((d) => d.date)).toEqual([
      '2026-03-16', '2026-03-17', '2026-03-18', '2026-03-19', '2026-03-20', '2026-03-21', '2026-03-22',
    ]);
    expect(w.map((d) => d.weekday)).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(w[2]).toMatchObject({ playlistIds: [], overridden: true });
    expect(w[3]).toMatchObject({ playlistIds: ['pl-push'], overridden: true });
    expect(w[0]).toMatchObject({ playlistIds: ['pl-back'], overridden: false });
  });

  it('weekPlan refuse une date qui n’est pas un lundi', () => {
    expect(() => weekPlan(base(), WED)).toThrow();
  });
});

describe('sanitizePlan — playlists supprimées', () => {
  it('retire du gabarit et des ajustements les playlists qui n’existent plus', () => {
    const r = moveSession(base(), WED, THU, 'pl-push');
    if (!r.ok) throw new Error('move');
    const clean = sanitizePlan(r.plan, ['pl-back', 'pl-legs']);
    expect(plannedFor(clean, THU)).toEqual([]);
    expect(plannedFor(clean, '2026-03-25')).toEqual([]);
    expect(plannedFor(clean, MON)).toEqual(['pl-back']);
    expect(plannedFor(r.plan, THU)).toEqual(['pl-push']); // original intact
  });
});

describe('prochaine séance prévue', () => {
  it('donne la prochaine séance à partir d’une date (aujourd’hui inclus)', () => {
    const p = base();
    expect(nextPlanned(p, MON, [])).toEqual({ date: MON, playlistId: 'pl-back' });
    expect(nextPlanned(p, '2026-03-17', [])).toEqual({ date: WED, playlistId: 'pl-push' });
    expect(nextPlanned(p, '2026-03-21', [])).toEqual({ date: '2026-03-23', playlistId: 'pl-back' });
  });

  it('saute ce qui est déjà fait', () => {
    const done = [mkSession('s1', MON, ['e'], { playlistId: 'pl-back' })];
    expect(nextPlanned(base(), MON, done)).toEqual({ date: WED, playlistId: 'pl-push' });
  });

  it('plan vide : null', () => {
    expect(nextPlanned(emptyPlan(), MON, [])).toBeNull();
  });
});

describe('suivi de la semaine', () => {
  const p = base();
  it('statuts : fait, manquée, aujourd’hui, à venir', () => {
    const sessions = [mkSession('s1', MON, ['e'], { playlistId: 'pl-back' })];
    const w = weekProgress(p, sessions, MON, WED);
    expect(w.days[0]!.planned).toEqual([{ playlistId: 'pl-back', status: 'done' }]);
    expect(w.days[2]!.planned).toEqual([{ playlistId: 'pl-push', status: 'today' }]);
    expect(w.days[4]!.planned).toEqual([{ playlistId: 'pl-legs', status: 'upcoming' }]);
    expect(w.plannedCount).toBe(3);
    expect(w.doneCount).toBe(1);
  });

  it('séance prévue passée et non faite = manquée', () => {
    const w = weekProgress(p, [], MON, THU);
    expect(w.days[0]!.planned[0]!.status).toBe('missed');
    expect(w.days[2]!.planned[0]!.status).toBe('missed');
  });

  it('une séance faite un autre jour compte pour la prévue de la semaine', () => {
    // pl-push prévue mercredi, faite jeudi
    const sessions = [mkSession('s1', THU, ['e'], { playlistId: 'pl-push' })];
    const w = weekProgress(p, sessions, MON, '2026-03-20');
    expect(w.days[2]!.planned[0]!.status).toBe('done');
    expect(w.extra).toEqual([]);
  });

  it('séance hors plan = « en plus »', () => {
    const sessions = [mkSession('s9', SAT, ['e'], { playlistId: 'pl-arms' })];
    const w = weekProgress(p, sessions, MON, SAT);
    expect(w.extra.map((s) => s.id)).toEqual(['s9']);
    expect(w.doneCount).toBe(0);
  });

  it('les séances sans date ou d’une autre semaine sont ignorées', () => {
    const sessions = [
      mkSession('old', null, ['e'], { playlistId: 'pl-back' }),
      mkSession('prev', '2026-03-10', ['e'], { playlistId: 'pl-back' }),
    ];
    const w = weekProgress(p, sessions, MON, WED);
    expect(w.doneCount).toBe(0);
    expect(w.extra).toEqual([]);
  });
});

describe('quota de séances par semaine', () => {
  it('définit, modifie et retire le quota (entier de 1 à 14)', () => {
    const p = base();
    expect(p.weeklyQuota).toBeNull();
    const q = setWeeklyQuota(p, 4);
    expect(q).toMatchObject({ ok: true, plan: { weeklyQuota: 4 } });
    expect(p.weeklyQuota).toBeNull(); // plan d'origine intact
    if (!q.ok) return;
    expect(setWeeklyQuota(q.plan, null)).toMatchObject({ ok: true, plan: { weeklyQuota: null } });
    for (const v of [0, -1, 15, 2.5, Number.NaN]) expect(setWeeklyQuota(p, v)).toMatchObject({ ok: false });
  });
  it('le quota est conservé par toutes les opérations sur le plan', () => {
    let p = (setWeeklyQuota(base(), 4) as { plan: ReturnType<typeof base> }).plan;
    p = setTemplateDay(p, 3, ['pl-arms']);
    const m = moveSession(p, WED, THU, 'pl-push');
    if (!m.ok) throw new Error('move');
    expect(m.plan.weeklyQuota).toBe(4);
    expect(clearOverride(m.plan, WED).weeklyQuota).toBe(4);
    expect(pruneOverrides(m.plan, '2026-03-19').weeklyQuota).toBe(4);
    expect(sanitizePlan(m.plan, ['pl-back']).weeklyQuota).toBe(4);
  });
  it('quotaProgress : quota choisi, sinon nombre de séances prévues cette semaine', () => {
    const sessions = [mkSession('s1', MON, ['e'], { playlistId: 'pl-back' }), mkSession('s2', THU, ['e'], { playlistId: 'pl-x' })];
    const fromPlan = quotaProgress(base(), sessions, MON);
    expect(fromPlan).toEqual({ target: 3, done: 2, remaining: 1, pct: 66.7, reached: false, source: 'plan' });
    const chosen = quotaProgress((setWeeklyQuota(base(), 2) as { plan: ReturnType<typeof base> }).plan, sessions, MON);
    expect(chosen).toEqual({ target: 2, done: 2, remaining: 0, pct: 100, reached: true, source: 'quota' });
  });
  it('quotaProgress : dépassé = 100 % max, séances sans date ou d’une autre semaine ignorées, aucun objectif = null', () => {
    const sessions = [
      mkSession('a', MON, ['e']), mkSession('b', WED, ['e']), mkSession('c', THU, ['e']), mkSession('d', SAT, ['e']),
      mkSession('old', null, ['e']), mkSession('prev', '2026-03-10', ['e']),
    ];
    const p = (setWeeklyQuota(emptyPlan(), 3) as { plan: ReturnType<typeof base> }).plan;
    expect(quotaProgress(p, sessions, MON)).toMatchObject({ done: 4, remaining: 0, pct: 100, reached: true });
    expect(quotaProgress(emptyPlan(), sessions, MON)).toBeNull();
  });
});
