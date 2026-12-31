import { describe, expect, it } from 'vitest';
import { ExerciseSchema, SessionSchema } from '../../src/data/backup';
import { LIBRARY } from '../../src/domain/library';
import { COMMON_TARGETS, isKnown, matchNames, newLyftaExercise, planLyfta, readLyftaApi, readLyftaCsv, readLyftaUnit } from '../../src/domain/lyfta';
import { PULL, PUSH, SUMMARY, page } from '../helpers/lyfta';

const nameOf = (id: string | null | undefined) => LIBRARY.find((e) => e.id === id)?.name ?? null;
const plan = (workouts: ReturnType<typeof readLyftaApi>, unit: 'kg' | 'lbs' = 'kg') =>
  planLyfta(workouts, matchNames(workouts.flatMap((w) => w.exercises.map((e) => e.name)), LIBRARY), LIBRARY, { unit, gym: 'basic-fit' });

describe('Lyfta : lecture de l’API', () => {
  it('une séance complète : ordre des séries, types, date, durée, série non faite écartée', () => {
    const { sessions, exercises } = plan(readLyftaApi([page([PUSH])], [SUMMARY]));
    const s = sessions[0]!;
    expect(s).toMatchObject({ id: 'lyfta-5001', title: 'Push day', date: '2025-07-15', source: 'app', gym: 'basic-fit' });
    expect(Date.parse(s.endedAt!) - Date.parse(s.startedAt!)).toBe(66 * 60_000);
    expect(nameOf(s.exercises[0]!.exerciseId)).toBe('Bench press');
    expect(s.exercises[0]!.sets.map((x) => [x.kind, x.weight, x.reps, x.drop])).toEqual([['warmup', 40, 12, false], ['work', 90.5, 5, false], ['work', 80, 6, true]]);
    expect(s.exercises[1]!.sets).toMatchObject([{ weight: 30, reps: 8, repsMax: 10, tags: ['max'] }]);
    expect(exercises.map((e) => e.name)).toContain('Lever Zercher Thing');
    for (const x of sessions) expect(SessionSchema.parse(x)).toEqual(x);
    for (const e of exercises) expect(ExerciseSchema.parse(e)).toEqual(e);
  });
  it('sans durée connue : pas d’heure de départ, donc pas de « 0 min », mais une séance finie', () => {
    const s = plan(readLyftaApi([page([PULL])])).sessions[0]!;
    expect(s.startedAt).toBeNull();
    expect(s.endedAt).toBe('2025-07-17T17:05:00.000Z');
    expect(s.exercises[0]!.sets).toMatchObject([{ weight: null, reps: 9 }]);
    expect(s.exercises[1]!.sets).toMatchObject([{ weight: null, reps: null, note: '1:00', seconds: 60 }]);
  });
  it('tout marqué échauffement : ce sont des séries normales', () => {
    const all = { ...PUSH, exercises: [{ ...PUSH.exercises[0]!, sets: PUSH.exercises[0]!.sets.map((x) => ({ ...(x as object), set_type_id: '1' })) }] };
    expect(plan(readLyftaApi([page([all])])).sessions[0]!.exercises[0]!.sets.every((x) => x.kind === 'work')).toBe(true);
  });
  it('en livres : converties en kilos ; l’unité se lit', () => {
    expect(plan(readLyftaApi([page([PUSH])]), 'lbs').sessions[0]!.exercises[0]!.sets[2]!.weight).toBe(36.3);
    expect([{ weight_unit: 'lbs' }, { weight_unit: 'KG' }, {}, null].map(readLyftaUnit)).toEqual(['lbs', 'kg', null, null]);
  });
  it('une réponse abîmée ou hostile ne casse rien et n’écrit rien d’invalide', () => {
    for (const x of [null, 1, 'x', [], {}, { workouts: 'x' }, { workouts: [null, 3, {}] }]) expect(readLyftaApi([x], [x])).toEqual([]);
    const evil = { ...PUSH, id: '../<b>', title: 'x' };
    expect(readLyftaApi([page([evil])])).toEqual([]);
    const odd = { ...PUSH, title: `a\u202Eb\u0000${'z'.repeat(500)}`, exercises: [{ excercise_name: '日本', sets: [{ id: 1, weight: '1e9', reps: '99999' }, { id: 2, weight: '-5', reps: '10' }] }, { excercise_name: '한국', sets: [{ id: 1, weight: '5', reps: '5' }] }] };
    const { sessions, exercises } = plan(readLyftaApi([page([odd])]));
    expect(sessions).toHaveLength(1);
    expect(SessionSchema.parse(sessions[0])).toEqual(sessions[0]);
    expect(new Set(exercises.map((e) => e.id)).size).toBe(2);
    for (const e of exercises) ExerciseSchema.parse(e);
  });
  it('relire deux fois : déjà connu, aussi quand le fichier redonne la même séance', () => {
    const [w] = readLyftaApi([page([PUSH])]);
    const { sessions } = plan([w!]);
    expect(isKnown(w!, [])).toBe(false);
    expect(isKnown(w!, sessions)).toBe(true);
    expect(isKnown({ ...w!, id: 'lyfta-csv-1' }, sessions)).toBe(true);
    expect(isKnown({ ...w!, id: 'lyfta-5009', title: 'Other' }, sessions)).toBe(false);
  });
});

describe('Lyfta : fichier CSV', () => {
  const HEAD = 'Title,Date,Duration,Exercise,Weight,Reps,Set Type';
  it('une ligne par série, regroupées par séance et par exo', () => {
    const r = readLyftaCsv(`${HEAD}\n"Push, heavy",2025-07-15 06:42:09,01:06:25,Barbell Bench Press,40,12,Warmup\n"Push, heavy",2025-07-15 06:42:09,01:06:25,Barbell Bench Press,90,5,Normal\n"Push, heavy",2025-07-15 06:42:09,01:06:25,Push Up,,20,\nLegs,2025-07-16 06:00:00,,Barbell Squat,100,5,Failure`);
    if (!r.ok) throw new Error(r.error);
    expect(r.workouts.map((w) => [w.title, w.minutes, w.exercises.map((e) => e.sets.length)])).toEqual([['Push, heavy', 66, [2, 1]], ['Legs', null, [1]]]);
    expect(plan(r.workouts).sessions.map((s) => s.date)).toEqual(['2025-07-15', '2025-07-16']);
  });
  it('autres titres, point-virgule, livres et dates 07/15/2025', () => {
    const r = readLyftaCsv('Reps;Weight (lbs);Exercise Name;Workout Name;Start Time;End Time\n5;225;Deadlift;Pull;07/03/2025 18:00;07/03/2025 19:00\n5;135;Deadlift;Pull;07/15/2025 6:30 PM;07/15/2025 7:15 PM');
    if (!r.ok) throw new Error(r.error);
    expect(r.unit).toBe('lbs');
    expect(plan(r.workouts, 'lbs').sessions.map((s) => [s.date, s.exercises[0]!.sets[0]!.weight])).toEqual([['2025-07-03', 102.1], ['2025-07-15', 61.2]]);
    expect(r.workouts.map((w) => w.minutes)).toEqual([60, 45]);
  });
  it('un autre fichier est refusé avec un message', () => {
    for (const x of ['', 'a,b\n1,2', '{"a":1}', HEAD, `${HEAD}\nx,hier,,Bench,1,1,`]) expect(readLyftaCsv(x)).toMatchObject({ ok: false });
  });
});

describe('Lyfta : noms d’exos', () => {
  it('reconnaît le même exo sous un nom Lyfta', () => {
    const cases: [string, string][] = [
      ['Bench Press', 'Bench press'], ['Barbell Bench Press', 'Bench press'], ['Bench Press (Barbell)', 'Bench press'], ['Dumbbell Bench Press', 'Dumbbell bench press'],
      ['Barbell Incline Bench Press', 'Incline bench press'], ['Cable Lat Pulldown (male)', 'Lat pulldown'], ['Lever Seated Leg Extension', 'Leg extension'], ['Pull Up (Weighted)', 'Pull-up'],
      ['Push-Up', 'Push-up'], ['Barbell Deadlift', 'Deadlift'], ['Smith Incline Bench Press', 'Smith machine incline bench press'], ['Cable Seated Row', 'Seated row'],
      ['Cable Pushdown', 'Straight bar pushdown'], ['Triceps Rope Pushdown', 'Rope pushdown'], ['Lever Seated Fly', 'Butterfly'], ['Dumbbell Incline Bench Press', 'Incline dumbbell press'], ['Sled 45 Leg Press (male)', 'Leg press'],
    ];
    const got = matchNames(cases.map(([n]) => n), LIBRARY);
    expect(cases.map(([n]) => [n, nameOf(got.get(n))])).toEqual(cases);
  });
  it('la table des noms courants ne vise que des exos de l’appli', () => {
    expect(nameOf(matchNames(['Chest Dip'], LIBRARY).get('Chest Dip'))).toBe('Dips');
    expect(COMMON_TARGETS.filter((id) => !LIBRARY.some((e) => e.id === id))).toEqual([]);
  });
  it('dans le doute, ne choisit pas : autre matériel ou mouvement inconnu', () => {
    const names = ['Bench Press (Cable)', 'Kettlebell Swing Thing', 'Band Bench Press', 'Resistance Band Deadlift', 'Lever', ''];
    expect([...matchNames(names, LIBRARY).values()]).toEqual(names.map(() => null));
  });
  it('un nom corrigé à la main est retenu pour la fois suivante', () => {
    const [w] = readLyftaApi([page([PUSH])]);
    const bench = LIBRARY.find((e) => e.name === 'Chest press machine')!;
    const p = planLyfta([w!], new Map([['Lever Zercher Thing', bench.id], ['Barbell Bench Press', LIBRARY[0]!.id]]), LIBRARY, { unit: 'kg', gym: 'basic-fit' });
    const saved = p.exercises.find((e) => e.id === bench.id)!;
    expect(saved.aliases).toContain('Lever Zercher Thing');
    expect(matchNames(['Lever Zercher Thing'], LIBRARY.map((e) => (e.id === saved.id ? saved : e))).get('Lever Zercher Thing')).toBe(bench.id);
  });
  it('deux noms pour un même exo dans une séance : une seule ligne, toutes les séries', () => {
    const [w] = readLyftaApi([page([PUSH])]);
    const p = planLyfta([w!], new Map([['Lever Zercher Thing', LIBRARY[0]!.id], ['Barbell Bench Press', LIBRARY[0]!.id]]), LIBRARY, { unit: 'kg', gym: 'basic-fit' });
    expect(p.sessions[0]!.exercises.map((e) => e.sets.length)).toEqual([4]);
  });
  it('un exo créé garde le même identifiant à chaque import', () => {
    expect(newLyftaExercise('Cable Zottman Twist').id).toBe(newLyftaExercise('Cable Zottman Twist').id);
    expect(newLyftaExercise('Cable Zottman Twist')).toMatchObject({ equipment: 'cable', custom: true });
  });
});
