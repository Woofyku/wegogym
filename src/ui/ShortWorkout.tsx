import { t, tn } from '../i18n';
import { useMemo, useState } from 'react';
import { SHORT_MINUTES, shortSession } from '../domain/short-session';
import type { Playlist } from '../domain/types';
import { Sheet } from './components';
import { Icon } from './icons';
import { useStartWorkout } from './lib/start';
import { useStore } from './store';

/** « J'ai 30 min » : les exos les plus importants sont cochés, on ajuste si on veut. */
export function ShortWorkoutSheet({ playlist, onClose }: { playlist: Playlist; onClose: () => void }) {
  const { data, history } = useStore();
  const start = useStartWorkout();
  const [minutes, setMinutes] = useState(30);
  const [own, setOwn] = useState<Record<string, boolean>>({});
  const items = useMemo(() => shortSession({ playlist, exercises: data.exercises, history, minutes }), [playlist, data.exercises, history, minutes]);
  const chosen = items.filter((i) => own[i.slotId] ?? i.keep);
  const total = Math.round(chosen.reduce((n, i) => n + i.minutes, 0));
  return (
    <Sheet title={t('Short workout')} onClose={onClose} focusField={false}>
      <div className="chips" role="group" aria-label={t('Time available')}>
        {SHORT_MINUTES.map((m) => <button key={m} type="button" className={`chip${m === minutes ? ' on' : ' outline'}`} aria-pressed={m === minutes} onClick={() => { setMinutes(m); setOwn({}); }}>{t('{0} min', m)}</button>)}
      </div>
      <div className="card flush divided">
        {items.map((i) => (
          <label key={i.slotId} className="check" style={{ padding: '10px 14px', minHeight: 48 }}>
            <input type="checkbox" checked={own[i.slotId] ?? i.keep} onChange={(e) => setOwn((o) => ({ ...o, [i.slotId]: e.target.checked }))} />
            <span style={{ flex: 1, minWidth: 0 }}>{data.exercises.find((e) => e.id === i.exerciseId)?.name}</span>
            <span className="muted small">{t('{0} min', Math.round(i.minutes))}</span>
          </label>
        ))}
      </div>
      <button type="button" className="btn primary big" disabled={chosen.length === 0} onClick={() => { onClose(); void start(playlist.id, false, chosen.map((i) => i.slotId)); }}>
        <Icon name="play" size={18} /> {t('Start|workout')} · {tn(chosen.length, '{0} exercise', '{0} exercises')} · {t('about {0} min', total)}
      </button>
    </Sheet>
  );
}
