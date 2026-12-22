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
  setWeekDays,
  setWeeklyRuns,
  trainingDays,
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

describe('jours d’entraînement par semaine', () => {
  const MON2 = '2026-03-23'; // lundi suivant
  it('par défaut : aucun jour choisi (null) ; chaque semaine peut avoir les siens', () => {
    const p = base();
    expect(p.defaultDays).toBeNull();
    expect(trainingDays(p, MON)).toBeNull();
    const a = setWeekDays(p, MON, [3, 0, 5, 0], false);
    expect(a).toMatchObject({ ok: true });
    if (!a.ok) return;
    expect(trainingDays(a.plan, MON)).toEqual([0, 3, 5]); // triés, sans doublon
    expect(trainingDays(a.plan, MON2)).toBeNull(); // pas forcément les mêmes d'une semaine à l'autre
    expect(p.weekDays).toEqual({}); // plan d'origine intact
  });
  it('« chaque semaine » : devient le défaut et remplace le choix de cette semaine', () => {
    let p = (setWeekDays(base(), MON, [1], false) as { plan: ReturnType<typeof base> }).plan;
    p = (setWeekDays(p, MON, [0, 2, 4], true) as { plan: ReturnType<typeof base> }).plan;
    expect(p.defaultDays).toEqual([0, 2, 4]);
    expect(p.weekDays[MON]).toBeUndefined();
    expect(trainingDays(p, MON2)).toEqual([0, 2, 4]);
    // une semaine précise peut ensuite s'écarter du défaut
    const q = (setWeekDays(p, MON2, [1, 3], false) as { plan: ReturnType<typeof base> }).plan;
    expect(trainingDays(q, MON2)).toEqual([1, 3]);
    expect(trainingDays(q, '2026-03-30')).toEqual([0, 2, 4]);
  });
  it('semaine de repos : [] ; « chaque semaine » avec [] retire le défaut', () => {
    const p = (setWeekDays(base(), MON, [], false) as { plan: ReturnType<typeof base> }).plan;
    expect(trainingDays(p, MON)).toEqual([]);
    const d = (setWeekDays(p, MON, [2], true) as { plan: ReturnType<typeof base> }).plan;
    expect((setWeekDays(d, MON, [], true) as { plan: ReturnType<typeof base> }).plan.defaultDays).toBeNull();
  });
  it('refuse un jour hors 0-6, un non-entier, une date qui n’est pas un lundi', () => {
    for (const days of [[7], [-1], [1.5], [Number.NaN]]) expect(setWeekDays(base(), MON, days, false)).toMatchObject({ ok: false });
    expect(setWeekDays(base(), '2026-03-18', [1], false)).toMatchObject({ ok: false });
    expect(setWeekDays(base(), 'demain', [1], false)).toMatchObject({ ok: false });
  });
  it('les jours sont conservés par toutes les opérations sur le plan', () => {
    let p = (setWeekDays(base(), MON, [0, 3], true) as { plan: ReturnType<typeof base> }).plan;
    p = (setWeekDays(p, MON2, [1], false) as { plan: ReturnType<typeof base> }).plan;
    p = setTemplateDay(p, 3, ['pl-arms']);
    const m = moveSession(p, WED, THU, 'pl-push');
    if (!m.ok) throw new Error('move');
    for (const q of [m.plan, clearOverride(m.plan, WED), sanitizePlan(m.plan, ['pl-back'])]) {
      expect(q.defaultDays).toEqual([0, 3]);
      expect(q.weekDays[MON2]).toEqual([1]);
    }
    expect(pruneOverrides(m.plan, '2026-03-19').weekDays[MON2]).toEqual([1]);
  });
  it('pruneOverrides retire les semaines entièrement passées', () => {
    const p = (setWeekDays((setWeekDays(base(), '2026-03-02', [1], false) as { plan: ReturnType<typeof base> }).plan, MON2, [2], false) as { plan: ReturnType<typeof base> }).plan;
    expect(Object.keys(pruneOverrides(p, '2026-03-16').weekDays)).toEqual([MON2]);
  });
  it('quotaProgress : cible = jours choisis cette semaine ; sinon séances prévues ; rien = null', () => {
    const sessions = [mkSession('s1', MON, ['e'], { playlistId: 'pl-back' }), mkSession('s2', THU, ['e'], { playlistId: 'pl-x' })];
    expect(quotaProgress(base(), sessions, MON)).toEqual({ target: 3, done: 2, remaining: 1, pct: 66.7, reached: false, source: 'plan' });
    const chosen = (setWeekDays(base(), MON, [0, 3, 4, 5], false) as { plan: ReturnType<typeof base> }).plan;
    expect(quotaProgress(chosen, sessions, MON)).toEqual({ target: 4, done: 2, remaining: 2, pct: 50, reached: false, source: 'days' });
    expect(quotaProgress(chosen, sessions, MON2)).toMatchObject({ source: 'plan' }); // autre semaine : pas de jours choisis
    expect(quotaProgress(emptyPlan(), sessions, MON)).toBeNull();
    const rest = (setWeekDays(emptyPlan(), MON, [], false) as { plan: ReturnType<typeof base> }).plan;
    expect(quotaProgress(rest, sessions, MON)).toBeNull(); // semaine de repos volontaire
  });
  it('quotaProgress : dépassé = 100 % max ; séances sans date ou d’une autre semaine ignorées', () => {
    const sessions = [
      mkSession('a', MON, ['e']), mkSession('b', WED, ['e']), mkSession('c', THU, ['e']),
      mkSession('old', null, ['e']), mkSession('prev', '2026-03-10', ['e']),
    ];
    const p = (setWeekDays(emptyPlan(), MON, [0, 2], false) as { plan: ReturnType<typeof base> }).plan;
    expect(quotaProgress(p, sessions, MON)).toMatchObject({ target: 2, done: 3, remaining: 0, pct: 100, reached: true });
  });
});

describe('objectif de courses par semaine', () => {
  it('définit, modifie et retire (entier de 1 à 7)', () => {
    const p = base();
    expect(p.weeklyRuns).toBeNull();
    const q = setWeeklyRuns(p, 2);
    expect(q).toMatchObject({ ok: true, plan: { weeklyRuns: 2 } });
    expect(p.weeklyRuns).toBeNull();
    if (!q.ok) return;
    expect(setWeeklyRuns(q.plan, null)).toMatchObject({ ok: true, plan: { weeklyRuns: null } });
    for (const v of [0, -1, 8, 1.5, Number.NaN]) expect(setWeeklyRuns(p, v)).toMatchObject({ ok: false });
  });
  it('conservé par les opérations sur le plan', () => {
    const p = (setWeeklyRuns(base(), 2) as { plan: ReturnType<typeof base> }).plan;
    expect(setTemplateDay(p, 1, ['pl-back']).weeklyRuns).toBe(2);
    expect(clearOverride(p, WED).weeklyRuns).toBe(2);
    expect(sanitizePlan(p, []).weeklyRuns).toBe(2);
    expect(pruneOverrides(p, '2026-03-19').weeklyRuns).toBe(2);
    expect((setWeekDays(p, MON, [1], false) as { plan: ReturnType<typeof base> }).plan.weeklyRuns).toBe(2);
  });
});
