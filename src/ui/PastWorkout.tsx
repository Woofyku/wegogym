import { t } from '../i18n';
import { useState } from 'react';
import { addDays } from '../domain/planning';
import { Sheet } from './components';
import { Icon } from './icons';
import { useStartWorkout } from './lib/start';
import { todayISO } from './lib/time';
import { Plate } from './PlaylistTag';
import { useStore } from './store';

/** Séance oubliée : le jour, la playlist, puis on remplit les séries comme d'habitude. */
export function PastWorkoutSheet({ onClose }: { onClose: () => void }) {
  const { data, toast } = useStore();
  const start = useStartWorkout();
  const today = todayISO();
  const [date, setDate] = useState(addDays(today, -1));
  const pick = async (id: string) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date > today) return toast('Enter a real date.', true);
    if (await start(id, false, undefined, date)) onClose();
  };
  return (
    <Sheet title={t('Add a past workout')} onClose={onClose}>
      <label className="field"><span>{t('Date')}</span><input className="input" type="date" value={date} max={today} onChange={(e) => setDate(e.target.value)} /></label>
      <div className="stack">
        {data.playlists.map((p) => (
          <button key={p.id} type="button" className="opt" onClick={() => void pick(p.id)}>
            {p.color ? <Plate color={p.color} /> : <Icon name="plus" size={16} />} {p.name} <span className="muted small" style={{ marginLeft: 'auto' }}>{p.slots.length} {t('exercises')}</span>
          </button>
        ))}
      </div>
    </Sheet>
  );
}
