import { t, type Key } from '../../i18n';
import { BOTTOMS, EXTRAS, FABRIC_COLOR, FABRICS, HATS, HEADS, hex, isPlain, PLAIN, randomOutfit, SHOES, SKIN_COLOR, SKINS, toggleExtra, TOPS, type Extra, type Fabric, type Outfit, type SkinTone } from '../../domain/outfit';
import { BackButton } from '../components';
import { Icon } from '../icons';
import { Mannequin } from '../Model3D';
import { href } from '../router';
import { useStore } from '../store';

const HEAD = { horse: 'Horse', black: 'Black horse', white: 'White horse', golden: 'Golden horse', zebra: 'Zebra', unicorn: 'Unicorn', sealion: 'Sea lion', crowbar: 'Crowbar', chicken: 'Chicken', human: 'Human' } as const satisfies Record<Outfit['head'], Key>;
const SKIN = { stone: 'Stone', light: 'Light|skin', tan: 'Tan', brown: 'Brown', dark: 'Dark|skin', gold: 'Gold', green: 'Green' } as const satisfies Record<SkinTone, Key>;
const TOP = { none: 'None|wear', tank: 'Tank top', tee: 'T-shirt', long: 'Long sleeves' } as const satisfies Record<Outfit['top'], Key>;
const BOTTOM = { none: 'None|wear', shorts: 'Shorts', joggers: 'Joggers' } as const satisfies Record<Outfit['bottom'], Key>;
const SHOE = { none: 'None|wear', low: 'Trainers', high: 'High-tops' } as const satisfies Record<Outfit['shoes'], Key>;
const HAT = { none: 'None|wear', cap: 'Cap', headband: 'Headband', crown: 'Crown' } as const satisfies Record<Outfit['hat'], Key>;
const EXTRA = { glasses: 'Sunglasses', chain: 'Gold chain', belt: 'Lifting belt', wrists: 'Wristbands', gloves: 'Gloves', knees: 'Knee sleeves' } as const satisfies Record<Extra, Key>;
const FABRIC = { black: 'Black', white: 'White', grey: 'Grey', navy: 'Navy', blue: 'Blue', green: 'Green', yellow: 'Yellow', orange: 'Orange', red: 'Red', pink: 'Pink' } as const satisfies Record<Fabric, Key>;

function Choice<T extends string>({ title, all, value, names, onPick, children }: { title: string; all: readonly T[]; value: T; names: Record<T, Key>; onPick: (x: T) => void; children?: React.ReactNode }) {
  return (
    <section className="wear-row">
      <b>{title}</b>
      <div className="chips" role="group" aria-label={title}>
        {all.map((x) => <button key={x} type="button" className={`chip tall${value === x ? ' on' : ' outline'}`} aria-pressed={value === x} onClick={() => onPick(x)}>{t(names[x])}</button>)}
      </div>
      {children}
    </section>
  );
}

function Swatches<T extends string>({ title, all, value, names, colors, onPick }: { title: string; all: readonly T[]; value: T; names: Record<T, Key>; colors: Record<T, number>; onPick: (x: T) => void }) {
  return (
    <div className="swatches" role="group" aria-label={title}>
      {all.map((x) => <button key={x} type="button" aria-label={t(names[x])} aria-pressed={value === x} onClick={() => onPick(x)}><i style={{ background: hex(colors[x]) }} /></button>)}
    </div>
  );
}

/** Habiller le mannequin : chaque choix est enregistré et vaut pour tous les exos. */
export function OutfitEdit() {
  const { data, saveSettings } = useStore();
  const o = data.settings.outfit;
  const set = (patch: Partial<Outfit>) => void saveSettings({ outfit: { ...o, ...patch } });
  const fabric = (title: string, value: Fabric, onPick: (x: Fabric) => void) => <Swatches title={title} all={FABRICS} value={value} names={FABRIC} colors={FABRIC_COLOR} onPick={onPick} />;
  return (
    <div className="screen no-nav">
      <header className="top"><div className="topbar"><BackButton to={href('settings')} /><h1>{t('My character')}</h1><span style={{ width: 44 }} /></div></header>
      <Mannequin outfit={o} />
      <div className="row wear-actions">
        <button type="button" className="btn" onClick={() => void saveSettings({ outfit: randomOutfit(Math.random) })}><Icon name="dice" size={18} /> {t('Surprise me')}</button>
        <button type="button" className="btn" disabled={isPlain(o)} onClick={() => void saveSettings({ outfit: PLAIN })}><Icon name="again" size={18} /> {t('Start over')}</button>
      </div>
      <div className="card flush divided">
        <Choice title={t('Head')} all={HEADS} value={o.head} names={HEAD} onPick={(head) => set({ head })} />
        <section className="wear-row"><b>{t('Skin')}</b><Swatches title={t('Skin')} all={SKINS} value={o.skin} names={SKIN} colors={SKIN_COLOR} onPick={(skin) => set({ skin })} /></section>
        <Choice title={t('Top')} all={TOPS} value={o.top} names={TOP} onPick={(top) => set({ top })}>
          {o.top !== 'none' && fabric(t('Top color'), o.topColor, (topColor) => set({ topColor }))}
        </Choice>
        <Choice title={t('Bottoms')} all={BOTTOMS} value={o.bottom} names={BOTTOM} onPick={(bottom) => set({ bottom })}>
          {o.bottom !== 'none' && fabric(t('Bottoms color'), o.bottomColor, (bottomColor) => set({ bottomColor }))}
        </Choice>
        <Choice title={t('Shoes')} all={SHOES} value={o.shoes} names={SHOE} onPick={(shoes) => set({ shoes })}>
          {o.shoes !== 'none' && fabric(t('Shoes color'), o.shoesColor, (shoesColor) => set({ shoesColor }))}
        </Choice>
        <Choice title={t('Headwear')} all={HATS} value={o.hat} names={HAT} onPick={(hat) => set({ hat })}>
          {(o.hat === 'cap' || o.hat === 'headband') && fabric(t('Headwear color'), o.hatColor, (hatColor) => set({ hatColor }))}
        </Choice>
        <section className="wear-row">
          <b>{t('Accessories')}</b>
          <div className="chips" role="group" aria-label={t('Accessories')}>
            {EXTRAS.map((e) => <button key={e} type="button" className={`chip tall${o.extras.includes(e) ? ' on' : ' outline'}`} aria-pressed={o.extras.includes(e)} onClick={() => void saveSettings({ outfit: toggleExtra(o, e) })}>{t(EXTRA[e])}</button>)}
          </div>
        </section>
      </div>
    </div>
  );
}
