/** Choix du thème de couleurs : sept tout prêts, ou sa propre teinte à la glissière. Le choix s'applique aussitôt. */
import { t } from '../i18n';
import { useState } from 'react';
import { hueOf, lookOf, ownHue, PALETTES, toLch, type Palette, type PaletteName, type Shades } from '../domain/palette';
import { useStore } from './store';

const NAME = { midnight: 'Midnight', ocean: 'Ocean', lagoon: 'Lagoon', forest: 'Forest', ember: 'Ember', rose: 'Pink', graphite: 'Graphite' } as const satisfies Record<PaletteName, string>;

/** La glissière montre les vraies couleurs des boutons, telles que l'appli les rendra. */
let strip: string | null = null;
const track = (): string => (strip ??= `linear-gradient(90deg, ${Array.from({ length: 25 }, (_, i) => lookOf(ownHue(i * 15)).light.btn).join(', ')})`);
const RAINBOW = [25, 90, 150, 230, 320].map(ownHue);

/** L'accueil en tout petit : l'en-tête, son bouton, des barres dessous. */
function Preview({ s, slices }: { s: Shades; slices: string[] }) {
  return (
    <span className="look" style={{ background: s.bg }} aria-hidden="true">
      <span style={{ background: s.hero }}>{slices.map((c) => <i key={c} style={{ background: c }} />)}</span>
      <div>{[s.btn, s.btn, s.off].map((c, i) => <i key={i} style={{ background: c }} />)}</div>
    </span>
  );
}

export function PalettePicker() {
  const { data, saveSettings } = useStore();
  const { palette, theme } = data.settings;
  const hue = hueOf(palette);
  // la glissière suit le doigt sans attendre l'enregistrement ; sa place reste si on essaie un autre thème entre-temps
  const [mine, setMine] = useState(hue);
  const mode = theme === 'dark' || (theme === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches) ? 'dark' : 'light';
  const shades = (p: Palette): Shades => lookOf(p)[mode];
  const pick = (p: Palette) => void saveSettings({ palette: p });
  // sa couleur part de celle du thème en place : rien ne saute, on glisse à partir de là
  const [, vivid, start] = toLch(lookOf(palette).light.btn);
  const slide = (to: number) => {
    setMine(to);
    pick(ownHue(to));
  };
  return (
    <>
      <div className="looks" role="group" aria-label={t('Colors')}>
        {PALETTES.map((p) => <button key={p} type="button" aria-pressed={palette === p} onClick={() => pick(p)}><Preview s={shades(p)} slices={[shades(p).btn]} />{t(NAME[p])}</button>)}
        <button type="button" aria-pressed={hue !== null} onClick={() => slide(mine ?? Math.round(vivid < 0.02 ? 285 : start))}><Preview s={shades(hue === null ? 'graphite' : palette)} slices={hue === null ? RAINBOW.map((p) => shades(p).btn) : [shades(palette).btn]} />{t('My color')}</button>
      </div>
      {hue !== null && <input type="range" className="hue" min={0} max={359} value={mine ?? hue} aria-label={t('My color')} style={{ background: track() }} onChange={(e) => slide(Number(e.target.value))} />}
    </>
  );
}
