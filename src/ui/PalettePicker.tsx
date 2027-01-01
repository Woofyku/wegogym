/** Choix de l'accent : sept tout prêts, ou sa propre teinte à la glissière. Le crème et l'encre ne bougent pas. Le choix s'applique aussitôt. */
import { t } from '../i18n';
import { useState, type CSSProperties } from 'react';
import { hueOf, lookOf, ownHue, PALETTES, toLch, type Palette, type PaletteName } from '../domain/palette';
import { useStore } from './store';

const NAME = { orange: 'Orange', ochre: 'Ochre', green: 'Green', turquoise: 'Turquoise', blue: 'Blue', violet: 'Violet', pink: 'Pink' } as const satisfies Record<PaletteName, string>;

/** La glissière montre les vraies couleurs de l'accent, telles que l'appli les rendra. */
let strip: string | null = null;
const track = (): string => (strip ??= `linear-gradient(90deg, ${Array.from({ length: 25 }, (_, i) => lookOf(ownHue(i * 15)).light.now).join(', ')})`);
const RAINBOW = `conic-gradient(${[25, 90, 150, 230, 320].map(ownHue).map((p, i) => `${lookOf(p).light.now} ${i * 20}% ${(i + 1) * 20}%`).join(', ')})`;

/** Un disque dans la couleur, telle qu'elle sera de jour ou de nuit : la feuille de styles choisit. */
function Preview({ p }: { p: Palette | null }) {
  if (!p) return <span className="look" style={{ background: RAINBOW }} aria-hidden="true" />;
  const { light, dark } = lookOf(p);
  return <span className="look" style={{ '--day': light.now, '--day-rim': light.rim, '--night': dark.now, '--night-rim': dark.rim } as CSSProperties} aria-hidden="true" />;
}

export function PalettePicker() {
  const { data, saveSettings } = useStore();
  const { palette } = data.settings;
  const hue = hueOf(palette);
  // la glissière suit le doigt sans attendre l'enregistrement ; sa place reste si on essaie une autre couleur entre-temps
  const [mine, setMine] = useState(hue);
  const pick = (p: Palette) => void saveSettings({ palette: p });
  // sa couleur part de celle qui est en place : rien ne saute, on glisse à partir de là
  const [, , start] = toLch(lookOf(palette).light.now);
  const slide = (to: number) => {
    setMine(to);
    pick(ownHue(to));
  };
  return (
    <>
      <div className="looks" role="group" aria-label={t('Colors')}>
        {PALETTES.map((p) => <button key={p} type="button" aria-pressed={palette === p} onClick={() => pick(p)}><Preview p={p} />{t(NAME[p])}</button>)}
        <button type="button" aria-pressed={hue !== null} onClick={() => slide(mine ?? Math.round(start))}><Preview p={hue === null ? null : palette} />{t('My color')}</button>
      </div>
      {hue !== null && <input type="range" className="hue" min={0} max={359} value={mine ?? hue} aria-label={t('My color')} style={{ background: track() }} onChange={(e) => slide(Number(e.target.value))} />}
    </>
  );
}
