import { t } from '../../i18n';
import { carryOverNotes, startSession } from '../../domain/session-builder';
import { onlySlots } from '../../domain/short-session';
import type { Playlist } from '../../domain/types';
import { go } from '../router';
import { useStore } from '../store';
import { nowISO, todayISO, uid } from './time';

/** Démarre une séance (`past` : jour d'une séance oubliée, à remplir après coup) à partir d'une playlist (son identifiant, ou une liste composée sur le moment), ou revient à celle déjà en cours. false si la playlist est vide. */
export function useStartWorkout(): (from: string | Playlist, replace?: boolean, slotIds?: readonly string[], past?: string) => Promise<boolean> {
  const { data, history, active, gym, local, commitSession, toast } = useStore();
  return async (from, replace = false, slotIds, past) => {
    if (active && past) {
      toast(t('Finish or cancel the workout in progress first.'), true);
      return false;
    }
    if (active) {
      go('workout', active.id);
      return true;
    }
    const whole = typeof from === 'string' ? data.playlists.find((p) => p.id === from) : from;
    if (!whole) return false;
    const playlist = slotIds ? onlySlots(whole, slotIds) : whole; // séance courte
    const made = startSession({ playlist, exercises: local.exercises, history: local.sessions, date: past ?? todayISO(), id: uid('ses'), now: past ? null : nowISO(), gym: gym.id });
    const s = whole === from ? { ...made, playlistId: null } : made; // composée à la main : elle n'appartient à aucune playlist
    if (s.exercises.length === 0) {
      toast(t('This playlist has no exercises yet.'), true);
      return false;
    }
    // la note « à revoir » de la dernière fois est reprise sur l'exo concerné
    const carry = carryOverNotes(history, playlist.id, s.exercises.map((e) => e.exerciseId));
    const full = { ...s, exercises: s.exercises.map((e) => ({ ...e, nextTime: carry.exercises[e.exerciseId] ?? null })) };
    await commitSession(full);
    if (replace) window.location.replace(`#/workout/${encodeURIComponent(full.id)}`);
    else go('workout', full.id);
    return true;
  };
}
