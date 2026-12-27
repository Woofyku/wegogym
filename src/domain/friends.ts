/** Amis : la carte qu'on s'échange par lien, le classement, les séances faites à plusieurs. Fonctions pures. */
import { compareSessions, setVolume, weekStartOf } from './stats';
import { muscleSteps, RANK_GROUPS, stepOf, type Rank, type RankMuscle, type Scale } from './rank';
import { sessionRecap } from './insights';
import { cleanLine, type ProfileDetails } from './profile';
import type { Exercise, Partner, Session, SetEntry, SharedSession } from './types';

export type { SharedSession };

export const NAME_MAX = 30;
export const PARTNERS_MAX = 9;
export const FRIENDS_MAX = 200;
/** Exos montrés dans une séance partagée. */
export const SHARED_LIFTS = 6;
/** Plus que ça en une séance, c'est une faute de frappe. */
export const VOLUME_MAX = 200_000;

/** Moi. Mes amis ne voient que le pseudo et les grades (voir `myCard`). */
export interface Profile extends ProfileDetails {
  /** Au hasard, une fois pour toutes : reconnaît la même personne d'un lien à l'autre. */
  id: string;
  /** Vide tant qu'il n'a pas été demandé. */
  name: string;
  /** Barème des grades ; null = pas encore choisi. */
  scale: Scale | null;
  /** Mot de passe tiré au hasard pour le serveur d'amis ; absent tant qu'on ne s'en sert pas. */
  secret?: string;
}

/** Ce qui voyage dans un lien. Jamais le poids du corps : les grades par muscle ne sont donnés qu'à la marche près. */
export interface Card {
  id: string;
  name: string;
  /** Horodatage ISO de l'envoi. */
  at: string;
  /** Score global, à la demi-marche près ; null sans grade. */
  score: number | null;
  /** Marche de chaque groupe, dans l'ordre de RANK_GROUPS. */
  steps: (number | null)[];
  week: { start: string; sessions: number; volume: number };
  session: SharedSession | null;
  /** Sa clé sur le serveur d'amis : la connaître permet de devenir son ami. Absente d'un lien sans serveur. */
  key?: string;
}
/** Un ami enregistré. */
export type Friend = Card;

/** Un prénom ou un pseudo à l'écran : espaces repliés, sans caractère invisible qui retourne le texte, longueur bornée ; vide si rien d'utilisable. */
export const cleanName = (s: string): string => cleanLine(s, NAME_MAX);

const best = (sets: readonly SetEntry[]): SetEntry | null =>
  sets.filter((x) => x.kind === 'work' && (x.weight !== null || x.reps !== null)).reduce<SetEntry | null>((b, x) => (!b || (x.weight ?? 0) > (b.weight ?? 0) || ((x.weight ?? 0) === (b.weight ?? 0) && (x.reps ?? 0) > (b.reps ?? 0)) ? x : b), null);

export function sharedSession(s: Session, exercises: readonly Exercise[], most = SHARED_LIFTS): SharedSession {
  const r = sessionRecap(s, exercises, []);
  const names = new Map(exercises.map((e) => [e.id, e.name]));
  return {
    title: s.title,
    date: s.date,
    // une séance oubliée ouverte pendant des jours n'a pas de durée
    minutes: r.durationMin !== null && r.durationMin <= 1440 ? r.durationMin : null,
    sets: r.workSets,
    volume: Math.min(VOLUME_MAX, Math.round(r.volume)),
    with: (s.partners ?? []).map((p) => p.name),
    lifts: s.exercises.flatMap((e) => { const b = best(e.sets); return b ? [{ name: names.get(e.exerciseId) ?? '', reps: b.reps, weight: b.weight }] : []; }).filter((l) => l.name !== '').slice(0, most),
  };
}

/** Le poids total soulevé dans une séance, en kilos. */
export const volumeOf = (s: Session): number => s.exercises.reduce((n, e) => n + e.sets.reduce((m, x) => m + setVolume(x), 0), 0);

/** À la demi-marche en dessous : un score exact, avec les charges, laisserait retrouver le poids du corps. */
const coarse = (score: number): number => Math.ceil((Math.floor(score * 6 + 1e-6) / 6) * 1000 - 1e-6) / 1000;

/** Ma carte du moment. `session` : celle que je partage ; sinon, la dernière datée. */
export function myCard(i: { profile: Profile; rank: Rank | null; history: readonly Session[]; exercises: readonly Exercise[]; today: string; now: string; session?: Session }): Card {
  const start = weekStartOf(i.today);
  const week = i.history.filter((s) => s.date !== null && s.date >= start && s.date <= i.today);
  const last = i.session ?? [...i.history].filter((s) => s.date !== null && s.date <= i.today).sort(compareSessions).at(-1);
  return {
    id: i.profile.id,
    name: i.profile.name,
    at: i.now,
    score: i.rank ? coarse(i.rank.score) : null,
    steps: RANK_GROUPS.map((g) => { const b = i.rank?.groups.find((x) => x.group === g)?.best; return b ? stepOf(b.score) : null; }),
    week: { start, sessions: Math.min(50, week.length), volume: Math.min(10 * VOLUME_MAX, Math.round(week.reduce((n, s) => n + volumeOf(s), 0))) },
    session: last ? sharedSession(last, i.exercises) : null,
  };
}

/** Une carte reçue remplace celle qu'on a, sauf si elle est plus vieille. Une date dans le futur devient maintenant. */
export function receive(known: Friend | undefined, card: Card, now: string): Friend {
  const at = card.at > now ? now : card.at;
  const key = card.key ?? known?.key;
  return { ...(known && known.at > at ? known : { ...card, at }), ...(key !== undefined && { key }) };
}

/* -------------------------------------------------------------- classement */

export type Board = RankMuscle | 'week';

/** Les cartes de la plus forte à la moins forte, sur un muscle ou sur la semaine. À badge égal, le score d'ensemble départage. La semaine d'une vieille carte ne compte plus. */
export function leaderboard(cards: readonly Card[], by: Board, weekStart: string): Card[] {
  const value = (c: Card): number => (by === 'week' ? (c.week.start === weekStart ? c.week.volume : -1) : (muscleSteps(c.steps)[by] ?? -1) * 10 + (c.score ?? 0));
  return [...cards].sort((a, b) => value(b) - value(a) || a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
}

/* ------------------------------------------------------ séances à plusieurs */

/** Le poids de tout le monde ; `total` est null tant qu'il en manque un. */
export function together(s: Session): { mine: number; total: number | null } {
  const mine = Math.round(volumeOf(s));
  const others = (s.partners ?? []).map((p) => p.volume);
  return { mine, total: others.some((v) => v === null) ? null : others.reduce<number>((n, v) => n + v!, mine) };
}

/** Remplace la liste des autres ; vide, la séance redevient en solo. Doublons et noms vides retirés. `removed` : amis enlevés à la main. */
export function setPartners(s: Session, partners: readonly Partner[], removed: readonly string[] = []): Session {
  const seen = new Set<string>();
  const list = partners.flatMap((p): Partner[] => {
    const name = cleanName(p.name);
    const key = p.friendId ?? name.toLowerCase();
    if (name === '' || seen.has(key)) return [];
    seen.add(key);
    const volume = p.volume !== null && Number.isFinite(p.volume) && p.volume > 0 ? Math.min(VOLUME_MAX, Math.round(p.volume)) : null;
    return [{ name, ...(p.friendId !== undefined && { friendId: p.friendId }), volume, ...(p.workout && { workout: p.workout }) }];
  }).slice(0, PARTNERS_MAX);
  const { partners: _, without: before, ...alone } = s;
  const without = [...new Set([...(before ?? []), ...removed])].filter((x) => !seen.has(x)).slice(-FRIENDS_MAX);
  return { ...alone, ...(list.length > 0 && { partners: list }), ...(without.length > 0 && { without }) };
}

/** Cet ami était là : l'ajoute, ou complète son poids. */
export function addFriendTo(s: Session, card: Card): Session {
  const others = s.partners ?? [];
  const workout = card.session && s.date !== null && card.session.date === s.date ? card.session : null;
  const volume = workout && workout.volume > 0 ? workout.volume : null;
  const at = others.findIndex((p) => p.friendId === card.id || (p.friendId === undefined && cleanName(p.name).toLowerCase() === cleanName(card.name).toLowerCase()));
  const next: Partner = { name: card.name, friendId: card.id, volume: volume ?? others[at]?.volume ?? null, ...((workout ?? others[at]?.workout) && { workout: workout ?? others[at]!.workout! }) };
  return setPartners(s, at < 0 ? [...others, next] : others.map((p, i) => (i === at ? next : p)));
}

/** Séances faites avec cet ami, et le poids soulevé à deux quand il est connu. */
export function withFriend(friendId: string, history: readonly Session[]): { sessions: number; volume: number } {
  const out = { sessions: 0, volume: 0 };
  for (const s of history) {
    const p = s.partners?.find((x) => x.friendId === friendId);
    if (!p) continue;
    out.sessions++;
    if (p.volume !== null) out.volume += Math.round(volumeOf(s)) + p.volume;
  }
  return out;
}

/** Noms déjà utilisés hors amis, du plus récent au plus ancien. */
export function knownPartners(history: readonly Session[]): string[] {
  const names = new Map<string, string>();
  for (const s of [...history].sort(compareSessions).reverse()) for (const p of s.partners ?? []) if (p.friendId === undefined && !names.has(p.name.toLowerCase())) names.set(p.name.toLowerCase(), p.name);
  return [...names.values()];
}
