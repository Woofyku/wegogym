/** Garde mes amis à jour tout seul : à l'ouverture, quand mes stats changent, et en arrivant sur un écran où on les voit. */
import { t } from '../i18n';
import { useCallback, useEffect, useMemo, useRef } from 'react';
import { friendsUrl, syncFriends, type Outgoing } from '../data/friends-server';
import { myCard } from '../domain/friends';
import { myLog, type LiveFriend } from '../domain/friends-live';
import { nowISO, todayISO } from './lib/time';
import { useRank } from './Rank';
import { useStore } from './store';

/** Le temps de finir une série de changements. */
const QUIET = 800;
/** Entre deux regards sur les amis, sans changement de mon côté. */
const LOOK = 20_000;
const SHOWS_FRIENDS = /^#\/(friends|history|friend)(\/|$)/;

export function FriendsSync(): null {
  const store = useStore();
  const { data, history } = store;
  const rank = useRank();
  const today = todayISO();
  const profile = data.profile;
  const secret = friendsUrl() !== null && profile?.name ? profile.secret : undefined;

  const mine = useMemo(() => {
    if (!secret) return null;
    const { at: _, ...card } = myCard({ profile: profile!, rank, history, exercises: data.exercises, today, now: nowISO() });
    return { card, log: myLog(history, data.exercises, today), keys: data.friends.flatMap((f) => f.key ?? []), drop: data.settings.friendsDropped };
  }, [secret, profile, rank, history, data.exercises, data.friends, data.settings.friendsDropped, today]);
  const signature = mine && JSON.stringify(mine);

  const now = useRef({ store, mine, secret });
  now.current = { store, mine, secret };
  /** Ce que le serveur m'a déjà donné, le temps que l'appli reste ouverte. */
  const cache = useRef(new Map<string, LiveFriend>());
  const state = useRef({ busy: false, again: false, lastAt: 0 });

  const run = useCallback(async () => {
    const s = state.current;
    if (s.busy) {
      s.again = true;
      return;
    }
    s.busy = true;
    try {
      do {
        s.again = false;
        const { mine: out, secret: mySecret } = now.current;
        if (!out || !mySecret) return;
        s.lastAt = Date.now();
        const friends: Outgoing['friends'] = {};
        for (const k of new Set([...out.keys, ...cache.current.keys()])) if (!out.drop.includes(k)) friends[k] = cache.current.get(k)?.at ?? 0;
        const reply = await syncFriends(mySecret, { card: out.card, log: out.log, friends, drop: out.drop });
        // on a arrêté ou changé de secret entre-temps : cette réponse ne compte plus
        if (!reply || now.current.secret !== mySecret) return;
        for (const f of reply.changed) cache.current.set(f.key, f);
        for (const k of [...cache.current.keys()]) if (!reply.keys.includes(k)) cache.current.delete(k);
        const { store: latest } = now.current;
        // retiré pendant l'aller-retour : il ne revient pas
        const dropped = latest.data.settings.friendsDropped;
        const { added, joined } = await latest.mergeFriends([...cache.current.values()].filter((f) => !dropped.includes(f.key)));
        if (out.drop.length > 0) await latest.saveSettings({ friendsDropped: dropped.filter((k) => !out.drop.includes(k)) });
        for (const name of added) latest.toast(t('{0} is in your friends', name));
        for (const name of new Set(joined)) latest.toast(t('{0} trained with you', name));
      } while (s.again);
    } finally {
      s.busy = false;
    }
  }, []);

  useEffect(() => {
    if (signature === null) {
      cache.current.clear();
      return;
    }
    const timer = setTimeout(() => void run(), QUIET);
    return () => clearTimeout(timer);
  }, [signature, run]);

  useEffect(() => {
    const look = () => {
      if (document.visibilityState === 'visible' && Date.now() - state.current.lastAt > LOOK) void run();
    };
    const arrive = () => SHOWS_FRIENDS.test(window.location.hash) && look();
    const back = () => void run();
    document.addEventListener('visibilitychange', look);
    window.addEventListener('hashchange', arrive);
    window.addEventListener('online', back);
    return () => {
      document.removeEventListener('visibilitychange', look);
      window.removeEventListener('hashchange', arrive);
      window.removeEventListener('online', back);
    };
  }, [run]);

  return null;
}
