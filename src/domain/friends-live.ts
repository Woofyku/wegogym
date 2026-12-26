/** Amis en direct : ce que mon téléphone dépose sur le serveur d'amis, et ce qu'il fait de ce que les autres y ont mis. Fonctions pures. */
import { FRIENDS_MAX, PARTNERS_MAX, receive, setPartners, sharedSession, type Card, type Friend, type SharedSession } from './friends';
import { addDays } from './planning';
import { compareSessions } from './stats';
import type { Exercise, Session } from './types';

/** Une séance plus vieille n'est plus envoyée : l'ami l'a déjà rangée dans la sienne. */
export const LOG_DAYS = 45;
export const LOG_MAX = 40;
export const LOG_LIFTS = 20;

export interface LogEntry extends SharedSession {
  date: string;
  startedAt: string | null;
  endedAt: string | null;
  /** Identifiants des amis présents. Jamais leur clé : elle vaut une invitation. */
  tags: string[];
}

export interface LiveFriend {
  key: string;
  /** Version de ce qu'il a déposé, donnée par le serveur (millisecondes). */
  at: number;
  card: Card;
  log: LogEntry[];
}

/** Mes séances récentes, telles que mes amis les verront. */
export function myLog(history: readonly Session[], exercises: readonly Exercise[], today: string): LogEntry[] {
  const from = addDays(today, -LOG_DAYS);
  return history
    .filter((s): s is Session & { date: string } => s.date !== null && s.date >= from && s.date <= today)
    .sort(compareSessions)
    .slice(-LOG_MAX)
    .map((s) => ({
      ...sharedSession(s, exercises, LOG_LIFTS),
      date: s.date,
      startedAt: s.startedAt,
      endedAt: s.endedAt,
      tags: (s.partners ?? []).flatMap((p) => (p.friendId === undefined ? [] : [p.friendId])),
    }));
}

type Timed = Pick<Session, 'date' | 'startedAt' | 'endedAt'>;

/** Millisecondes passées ensemble ; 0 si les heures manquent ou ne se croisent pas. */
function overlap(a: Timed, b: Timed): number {
  const [a0, a1, b0, b1] = [a.startedAt, a.endedAt, b.startedAt, b.endedAt].map((x) => Date.parse(x ?? ''));
  const t = Math.min(a1!, b1!) - Math.max(a0!, b0!);
  return t > 0 ? t : 0;
}

/** Du même jour, celle qui chevauche le plus ; à égalité, la dernière. */
function match<T extends Timed>(one: Timed, list: readonly T[]): T | null {
  let found: T | null = null;
  for (const x of list) if (one.date !== null && x.date === one.date && (!found || overlap(one, x) >= overlap(one, found))) found = x;
  return found;
}

export interface Merged {
  /** Fiches à enregistrer. */
  friends: Friend[];
  /** Ceux qui viennent d'arriver, invités par mon lien. */
  added: Friend[];
  /** Séances complétées. */
  sessions: Session[];
  /** Amis qui m'ont mis dans leur séance, ajoutés à la mienne. */
  joined: string[];
}

/**
 * Range ce qui arrive du serveur : fiches à jour, stats de chaque ami dans les séances faites avec lui,
 * et l'ami qui m'a mis dans sa séance rejoint la mienne du même jour, sauf si je l'en ai retiré.
 */
export function mergeLive(i: { meId: string; friends: readonly Friend[]; history: readonly Session[]; live: readonly LiveFriend[]; now: string }): Merged {
  const out: Merged = { friends: [], added: [], sessions: [], joined: [] };
  const friends = [...i.friends];
  const sessions = new Map([...i.history].filter((s) => s.date !== null).sort(compareSessions).map((s) => [s.id, s]));
  const arrived = new Set(i.live.map((f) => f.key));
  const save = (s: Session): void => {
    sessions.set(s.id, s);
    const at = out.sessions.findIndex((x) => x.id === s.id);
    if (at < 0) out.sessions.push(s);
    else out.sessions[at] = s;
  };

  for (const f of i.live) {
    if (f.card.id === i.meId) continue;
    const byKey = friends.findIndex((x) => x.key === f.key);
    const byId = friends.findIndex((x) => x.id === f.card.id);
    // même personne, nouvelle clé (téléphone changé) ; jamais à la place d'un ami encore là
    if (byKey < 0 && byId >= 0 && friends[byId]!.key !== undefined && arrived.has(friends[byId]!.key!)) continue;
    const at = byKey >= 0 ? byKey : byId;
    const known = friends[at];
    if (!known && friends.length >= FRIENDS_MAX) continue;
    // les séances le connaissent sous son premier identifiant
    const card: Friend = { ...receive(known, f.card, i.now), id: known?.id ?? f.card.id, key: f.key };
    if (!known) {
      friends.push(card);
      out.friends.push(card);
      out.added.push(card);
    } else if (JSON.stringify(known) !== JSON.stringify(card)) {
      friends[at] = card;
      out.friends.push(card);
    }

    const mine = [...sessions.values()];
    for (const s of mine) {
      const partner = s.partners?.find((p) => p.friendId === card.id);
      const entry = partner && match(s, f.log);
      if (!partner || !entry) continue;
      const { startedAt: _, endedAt: __, tags: ___, ...workout } = entry;
      if (JSON.stringify(partner.workout) === JSON.stringify(workout) && partner.name === card.name) continue;
      save(setPartners(s, s.partners!.map((p) => (p === partner ? { ...p, name: card.name, volume: workout.volume > 0 ? workout.volume : null, workout } : p))));
    }
    for (const entry of f.log) {
      if (!entry.tags.includes(i.meId)) continue;
      const s = match(entry, [...sessions.values()]);
      if (!s || s.partners?.some((p) => p.friendId === card.id) || s.without?.includes(card.id) || (s.partners?.length ?? 0) >= PARTNERS_MAX) continue;
      const { startedAt: _, endedAt: __, tags: ___, ...workout } = entry;
      // déjà noté à la main par son prénom : c'est lui
      const others = (s.partners ?? []).filter((p) => p.friendId !== undefined || p.name.toLowerCase() !== card.name.toLowerCase());
      save(setPartners(s, [...others, { name: card.name, friendId: card.id, volume: workout.volume > 0 ? workout.volume : null, workout }]));
      if (others.length === (s.partners?.length ?? 0)) out.joined.push(card.name);
    }
  }
  return out;
}

/** Les exos que j'ai faits et qu'au moins un des autres a faits aussi : ma meilleure série, et la leur. */
export function commonLifts(mine: SharedSession, others: readonly (SharedSession | undefined)[]): { name: string; sets: (SharedSession['lifts'][number] | null)[] }[] {
  const find = (s: SharedSession | undefined, name: string) => s?.lifts.find((l) => l.name.toLowerCase() === name.toLowerCase()) ?? null;
  return mine.lifts.map((l) => ({ name: l.name, sets: [l, ...others.map((o) => find(o, l.name))] })).filter((r) => r.sets.slice(1).some((x) => x !== null));
}
