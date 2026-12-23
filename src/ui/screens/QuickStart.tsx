import { useEffect, useRef } from 'react';
import { homeSummary } from '../../domain/insights';
import { useStartWorkout } from '../lib/start';
import { todayISO } from '../lib/time';
import { useStore } from '../store';

/** Raccourci « Start workout » de l'icône : reprend la séance en cours, sinon lance la prochaine prévue, sinon laisse choisir. */
export function QuickStart() {
  const { data, history, active } = useStore();
  const start = useStartWorkout();
  const once = useRef(false);
  useEffect(() => {
    if (once.current) return;
    once.current = true;
    if (active) return window.location.replace(`#/workout/${encodeURIComponent(active.id)}`);
    const next = homeSummary({ plan: data.plan, sessions: history, exercises: data.exercises, playlists: data.playlists, runs: data.runs, today: todayISO() }).next;
    void (async () => {
      if (!next || !(await start(next.playlistId, true))) window.location.replace('#/playlists');
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return <div className="loading">WE GO GYM</div>;
}
