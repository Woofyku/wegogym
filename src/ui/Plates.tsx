import { dec, t } from '../i18n';
import { useState } from 'react';
import { BARS, defaultBar, plateLoad } from '../domain/plates';
import type { Exercise } from '../domain/types';
import { Sheet } from './components';
import { parseWeightInput } from './lib/inputs';
import { useStore } from './store';

/** Poids de la barre pour cet exo (choix retenu par type de barre) ; null si l'exo n'utilise pas de barre. */
export function useBar(ex: Exercise): number | null {
  return barOf(ex, useStore().data.settings.bars);
}

export function barOf(ex: Exercise, bars: Record<string, number>): number | null {
  const usual = defaultBar(ex.equipment);
  return usual === null ? null : (bars[ex.equipment!] ?? usual);
}

/** « 20 + 10 per side » ; null si rien à dire (poids vide, plus léger que la barre). */
export function platesText(kg: number | null, bar: number | null): string | null {
  const l = kg === null || bar === null ? null : plateLoad(kg, bar);
  if (!l) return null;
  return l.side.length === 0 ? t('Bar only') : t('{0} per side', l.side.map(dec).join(' + '));
}

/** Disques à mettre de chaque côté : on tape le total, le dessin suit. */
export function PlatesSheet({ ex, initial, onClose, onUse }: { ex: Exercise; initial: string; onClose: () => void; onUse: (kg: string) => void }) {
  const { data, saveSettings } = useStore();
  const bar = useBar(ex) ?? 20;
  const [text, setText] = useState(initial);
  const kg = parseWeightInput(text);
  const load = kg == null ? null : plateLoad(kg, bar);
  return (
    <Sheet title={t('Plates')} onClose={onClose}>
      <label className="field"><span>{t('Total weight (kg)')}</span><input className="input num" inputMode="decimal" value={text} onChange={(e) => setText(e.target.value)} /></label>
      <div className="field"><span>{t('Bar')}</span>
        <div className="chips" role="group" aria-label={t('Bar weight')}>
          {BARS.map((b) => <button key={b} type="button" className={`chip${b === bar ? ' on' : ' outline'}`} aria-pressed={b === bar} onClick={() => void saveSettings({ bars: { ...data.settings.bars, [ex.equipment ?? 'barbell']: b } })}>{b === 0 ? t('No bar') : t('{0} kg', b)}</button>)}
        </div>
      </div>
      {load ? (
        <>
          <div className="barbell" role="img" aria-label={load.side.length === 0 ? t('Empty bar') : t('Each side: {0} kilograms', load.side.map(dec).join(' + '))}>
            <span className="shaft" /><span className="stop" />
            {load.side.map((p, i) => <span key={i} className={`plate${p < 5 ? ' small' : ''}`} style={{ height: 40 + Math.min(p, 20) * 3.6, width: p >= 10 ? 28 : p >= 5 ? 24 : 30 }}>{dec(p)}</span>)}
            <span className="shaft" style={{ flex: '0 1 24px' }} />
          </div>
          <div className="plate-sum">{platesText(kg!, bar)}</div>
          {load.missing > 0 && <p className="muted" style={{ margin: 0, textAlign: 'center' }}>{t('That makes {0} kg: {1} kg short.', load.total, load.missing)}</p>}
          <button type="button" className="btn primary big" onClick={() => onUse(dec(load.total))}>{t('Use')} {dec(load.total)} {t('kg')}</button>
        </>
      ) : (
        <p className="muted" style={{ margin: 0, textAlign: 'center' }}>{kg == null ? t('Type the total weight.') : t('The bar alone weighs {0} kg.', bar)}</p>
      )}
    </Sheet>
  );
}
