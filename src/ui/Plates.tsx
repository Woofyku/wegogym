import { useState } from 'react';
import { BARS, defaultBar, plateLoad } from '../domain/plates';
import type { Exercise } from '../domain/types';
import { Sheet } from './components';
import { parseWeightInput } from './lib/inputs';
import { useStore } from './store';

/** Poids de la barre pour cet exo (choix retenu par type de barre) ; null si l'exo n'utilise pas de barre. */
export function useBar(ex: Exercise): number | null {
  const { data } = useStore();
  const usual = defaultBar(ex.equipment);
  return usual === null ? null : (data.settings.bars[ex.equipment!] ?? usual);
}

/** « 20 + 10 per side » ; null si rien à dire (poids vide, plus léger que la barre). */
export function platesText(kg: number | null, bar: number | null): string | null {
  const l = kg === null || bar === null ? null : plateLoad(kg, bar);
  if (!l) return null;
  return l.side.length === 0 ? 'Bar only' : `${l.side.join(' + ')} per side`;
}

/** Disques à mettre de chaque côté : on tape le total, le dessin suit. */
export function PlatesSheet({ ex, initial, onClose, onUse }: { ex: Exercise; initial: string; onClose: () => void; onUse: (kg: string) => void }) {
  const { data, saveSettings } = useStore();
  const bar = useBar(ex) ?? 20;
  const [text, setText] = useState(initial);
  const kg = parseWeightInput(text);
  const load = kg == null ? null : plateLoad(kg, bar);
  return (
    <Sheet title="Plates" onClose={onClose}>
      <label className="field"><span>Total weight (kg)</span><input className="input num" inputMode="decimal" value={text} onChange={(e) => setText(e.target.value)} /></label>
      <div className="field"><span>Bar</span>
        <div className="chips" role="group" aria-label="Bar weight">
          {BARS.map((b) => <button key={b} type="button" className={`chip${b === bar ? ' on' : ' outline'}`} aria-pressed={b === bar} onClick={() => void saveSettings({ bars: { ...data.settings.bars, [ex.equipment ?? 'barbell']: b } })}>{b === 0 ? 'No bar' : `${b} kg`}</button>)}
        </div>
      </div>
      {load ? (
        <>
          <div className="barbell" role="img" aria-label={load.side.length === 0 ? 'Empty bar' : `Each side: ${load.side.join(', ')} kilograms`}>
            <span className="shaft" /><span className="stop" />
            {load.side.map((p, i) => <span key={i} className={`plate${p < 5 ? ' small' : ''}`} style={{ height: 40 + Math.min(p, 20) * 3.6, width: p >= 10 ? 28 : p >= 5 ? 24 : 30 }}>{p}</span>)}
            <span className="shaft" style={{ flex: '0 1 24px' }} />
          </div>
          <div className="plate-sum">{platesText(kg!, bar)}</div>
          {load.missing > 0 && <p className="muted" style={{ margin: 0, textAlign: 'center' }}>That makes {load.total} kg: {load.missing} kg short.</p>}
          <button type="button" className="btn primary big" onClick={() => onUse(String(load.total))}>Use {load.total} kg</button>
        </>
      ) : (
        <p className="muted" style={{ margin: 0, textAlign: 'center' }}>{kg == null ? 'Type the total weight.' : `The bar alone weighs ${bar} kg.`}</p>
      )}
    </Sheet>
  );
}
