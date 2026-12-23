import { t, type Key } from '../i18n';
import { useState } from 'react';
import { COOKINGS, COOKING_LABEL, FOODS_MAX, FOOD_MAX, ORIGINS, ORIGIN_LABEL, SIZES, SIZE_LABEL, SOURCES, SOURCE_LABEL } from '../domain/meals';
import type { Food, MealDetail, Product } from '../domain/types';
import { Icon } from './icons';

export const NO_DETAIL: MealDetail = { foods: [], sources: [], cooking: [], size: null, origin: null };

function Choices<T extends string>({ title, all, label, on, onPick }: { title: string; all: readonly T[]; label: Record<T, Key>; on: (x: T) => boolean; onPick: (x: T) => void }) {
  return (
    <div className="stack" style={{ gap: 6 }}>
      <span className="sub-label">{title}</span>
      <div className="chips" role="group" aria-label={title}>
        {all.map((x) => <button key={x} type="button" className={`chip tall ${on(x) ? 'on' : 'outline'}`} aria-pressed={on(x)} onClick={() => onPick(x)}>{t(label[x])}</button>)}
      </div>
    </div>
  );
}

const flip = <T,>(list: T[], x: T): T[] => (list.includes(x) ? list.filter((y) => y !== x) : [...list, x]);

export const detailSummary = (d: MealDetail): string => [...d.sources.map((x) => t(SOURCE_LABEL[x])), ...d.cooking.map((x) => t(COOKING_LABEL[x])), ...(d.size ? [t(SIZE_LABEL[d.size])] : []), ...(d.origin ? [t(ORIGIN_LABEL[d.origin])] : [])].join(' · ');

/** Aliments en puces (toucher = retirer), le reste replié. */
export function DetailEditor({ value, onChange }: { value: MealDetail; onChange: (d: MealDetail) => void }) {
  const [text, setText] = useState('');
  const add = () => {
    const name = text.trim();
    if (!name) return;
    onChange({ ...value, foods: [...value.foods.filter((f) => f.name.toLowerCase() !== name.toLowerCase()), { name, produce: false }] });
    setText('');
  };
  const summary = detailSummary(value);
  return (
    <>
      {value.foods.length > 0 && (
        <div className="chips" role="group" aria-label={t('Foods')}>
          {value.foods.map((f: Food) => <button key={f.name} type="button" className="chip outline tall" aria-label={t('Remove {0}', f.name)} onClick={() => onChange({ ...value, foods: value.foods.filter((x) => x !== f) })}>{f.name} <Icon name="close" size={13} stroke={2.4} /></button>)}
        </div>
      )}
      <details className="more">
        <summary><b>{t('Details')}</b>{summary && <span className="muted small">{summary}</span>}<Icon name="chevron" size={18} /></summary>
        <div className="stack">
          {value.foods.length < FOODS_MAX && (
            <form className="row" onSubmit={(e) => { e.preventDefault(); add(); }}>
              <input className="input" style={{ flex: 1, minWidth: 0 }} placeholder={t('Add a food')} aria-label={t('Add a food')} value={text} maxLength={FOOD_MAX} onChange={(e) => setText(e.target.value)} />
              <button type="submit" className="icon-btn" aria-label={t('Add this food')} disabled={!text.trim()}><Icon name="plus" size={20} /></button>
            </form>
          )}
          <Choices title={t('Protein source')} all={SOURCES} label={SOURCE_LABEL} on={(x) => value.sources.includes(x)} onPick={(x) => onChange({ ...value, sources: flip(value.sources, x) })} />
          <Choices title={t('Cooking')} all={COOKINGS} label={COOKING_LABEL} on={(x) => value.cooking.includes(x)} onPick={(x) => onChange({ ...value, cooking: flip(value.cooking, x) })} />
          <Choices title={t('Meal size')} all={SIZES} label={SIZE_LABEL} on={(x) => value.size === x} onPick={(x) => onChange({ ...value, size: value.size === x ? null : x })} />
          <Choices title={t('Origin')} all={ORIGINS} label={ORIGIN_LABEL} on={(x) => value.origin === x} onPick={(x) => onChange({ ...value, origin: value.origin === x ? null : x })} />
        </div>
      </details>
    </>
  );
}

/** Fiche d'un produit scanné. */
export function ProductCard({ product: p }: { product: Product }) {
  return (
    <section className="card stack" style={{ gap: 8 }} aria-label={p.name}>
      <span><b>{p.name}</b>{p.brand && <span className="muted"> · {p.brand}</span>}</span>
      {(p.nutriScore || p.nova) && (
        <span className="row small" style={{ gap: 16 }}>
          {p.nutriScore && <span>Nutri-Score <b>{p.nutriScore.toUpperCase()}</b></span>}
          {p.nova && <span>{t('Processing')} <b>{p.nova}</b>/4</span>}
        </span>
      )}
      <span className="muted small">{t('Source: {0}', 'Open Food Facts')}</span>
      {p.ingredients && <details className="more flat"><summary><span>{t('Ingredients')}</span><Icon name="chevron" size={18} /></summary><p className="small" style={{ margin: 0 }}>{p.ingredients}</p></details>}
    </section>
  );
}
