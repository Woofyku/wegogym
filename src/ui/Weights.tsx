import { dec, t } from '../i18n';
import { useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode, type RefObject } from 'react';
import { formatWeight } from '../domain/format';
import { BARS, PLATES, plateLoad } from '../domain/plates';
import { ADD_ON, ADD_ONS_MAX, nearestStep, splitStack, stackKg } from '../domain/weights';
import { Sheet } from './components';
import { Digits } from './Digits';
import { Icon } from './icons';
import { MAX_REPS, repsMode, toRepsMode, turnReps, type Reps } from './lib/inputs';

/** Un cran de roulette, en pixels sous le doigt. */
const NOTCH = 40;

const click = (): void => void navigator.vibrate?.(5);

/** Fait défiler des valeurs du doigt, de haut en bas ou de côté : un cran tous les 40 px, et l'élan continue un peu quand on lâche. */
function useDrag(index: number, count: number, onIndex: (i: number) => void, axis: 'clientX' | 'clientY' = 'clientY') {
  const [shift, setShift] = useState(0);
  const drag = useRef<{ id: number; y: number; from: number; at: number; moved: boolean; trail: [number, number][] } | null>(null);
  const set = (i: number): number => {
    const next = Math.min(count - 1, Math.max(0, i));
    if (next !== index) {
      click();
      onIndex(next);
    }
    return next;
  };
  return {
    shift,
    dragging: drag.current?.moved ?? false,
    handlers: {
      onPointerDown: (e: PointerEvent<HTMLElement>) => {
        drag.current = { id: e.pointerId, y: e[axis], from: index, at: index, moved: false, trail: [[e.timeStamp, e[axis]]] };
      },
      onPointerMove: (e: PointerEvent<HTMLElement>) => {
        const d = drag.current;
        if (!d || d.id !== e.pointerId) return;
        const dy = d.y - e[axis];
        if (!d.moved && Math.abs(dy) < 8) return;
        if (!d.moved) {
          d.from = d.at = index; // le doigt a pu prendre l'autre bout d'une fourchette en se posant
          e.currentTarget.setPointerCapture(e.pointerId);
        }
        d.moved = true;
        d.trail = [...d.trail.slice(-5), [e.timeStamp, e[axis]]];
        d.at = set(d.from + Math.round(dy / NOTCH));
        const rest = dy - (d.at - d.from) * NOTCH;
        setShift(Math.max(-NOTCH / 2, Math.min(NOTCH / 2, rest)));
      },
      onPointerUp: () => {
        const d = drag.current;
        drag.current = null;
        setShift(0);
        if (!d?.moved) return;
        const [t0, y0] = d.trail[0]!;
        const [t1, y1] = d.trail.at(-1)!;
        const speed = t1 > t0 ? (y0 - y1) / (t1 - t0) : 0;
        if (Math.abs(speed) > 0.5) set(d.at + Math.round(speed * 2.2));
      },
      onPointerCancel: () => {
        drag.current = null;
        setShift(0);
      },
    },
  };
}

const arrows = (index: number, count: number, onIndex: (i: number) => void) => (e: KeyboardEvent) => {
  const to = { ArrowUp: index + 1, ArrowRight: index + 1, ArrowDown: index - 1, ArrowLeft: index - 1, PageUp: index + 5, PageDown: index - 5, Home: 0, End: count - 1 }[e.key];
  if (to === undefined) return;
  e.preventDefault();
  onIndex(Math.min(count - 1, Math.max(0, to)));
};

const MODES = { exact: 'Exact reps', about: 'About this many reps', range: 'Range of reps' } as const;

/**
 * Les reps : le nombre au milieu, ses voisins au-dessus et en dessous, et trois touches pour « 10 », « ~10 » ou « 10–12 ».
 * Dans une fourchette, la roue tourne le bout souligné ; toucher l'autre bout le prend. Toucher le nombre ouvre le clavier.
 */
export function RepsWheel({ value: r, onChange, onType }: { value: Reps; onChange: (r: Reps) => void; onType: () => void }) {
  const [end, setEnd] = useState<'from' | 'to'>('to');
  const taken = useRef(true); // le doigt s'est-il posé sur le bout déjà pris ?
  const mode = repsMode(r);
  const range = mode === 'range';
  const value = (range && end === 'to' ? r.repsMax : r.reps) ?? 0;
  const turn = (n: number): void => onChange(turnReps(r, end, n));
  const { shift, dragging, handlers } = useDrag(value, MAX_REPS + 1, turn);
  const spin = (n: number | null, name: string, side: 'from' | 'to') => {
    const cur = !range || side === end;
    return (
      <b role="spinbutton" tabIndex={0} className={range && cur ? 'cur' : undefined} aria-label={name} aria-valuenow={n ?? 0} aria-valuemin={0} aria-valuemax={MAX_REPS} aria-valuetext={`${mode === 'about' ? '~' : ''}${n ?? '–'}`}
        onPointerDown={() => { taken.current = cur; setEnd(side); }}
        onFocus={() => setEnd(side)}
        onKeyDown={(e) => (e.key === 'Enter' ? onType() : arrows(n ?? 0, MAX_REPS + 1, (v) => onChange(turnReps(r, side, v)))(e))}
        onClick={() => { if (taken.current) onType(); taken.current = true; }}
      ><Digits text={`${n ?? '–'}`} name={side} /></b>
    );
  };
  const digits = `${r.reps ?? '–'}${r.repsMax ?? ''}`.length;
  return (
    <div className="reps-side">
      <div className={`wheel reps-wheel ${mode}${range ? ` ${end}` : ''}${digits > (range ? 4 : 2) ? ' long' : ''}${dragging ? ' held' : ''}`} {...handlers}>
        <div className="reel" style={{ transform: `translateY(${-shift}px)` }}>
          <button type="button" className="beside" tabIndex={-1} aria-hidden="true" onClick={() => turn(value - 1)}>{value > 0 ? value - 1 : ''}</button>
          <div className="big">
            {r.approx && <span aria-hidden="true">~</span>}
            {spin(r.reps, range ? t('Reps, from') : t('Reps'), range ? 'from' : 'to')}
            {range && <><span aria-hidden="true">–</span>{spin(r.repsMax, t('Reps, to'), 'to')}</>}
          </div>
          <button type="button" className="beside" tabIndex={-1} aria-hidden="true" onClick={() => turn(value + 1)}>{value < MAX_REPS ? value + 1 : ''}</button>
        </div>
      </div>
      <div className="reps-mode" role="group" aria-label={t('How to count reps')}>
        {(['exact', 'about', 'range'] as const).map((m) => (
          <button key={m} type="button" aria-label={t(MODES[m])} aria-pressed={mode === m} onClick={() => { click(); setEnd('to'); onChange(toRepsMode(r, m)); }}>
            <span>{m === 'exact' ? r.reps ?? 10 : m === 'about' ? '~' : '–'}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

/** Où se pose la plaque à `d` rangs de celle qu'on a choisie. */
const plateAt = (d: number): number => (d === 0 ? -26 : d < 0 ? -26 + 31 * d : 29 + 31 * (d - 1));

/** La pile de plaques : la goupille reste au milieu, la pile monte ou descend. `addOns` : les cylindres de 2,3 kg qu'on pose dessus. */
export function StackWheel({ steps, value, goal, addOns = false, onChange, onType }: { steps: readonly number[]; value: number | null; goal: number | null; addOns?: boolean; onChange: (kg: number) => void; onType: () => void }) {
  const split = addOns && value !== null ? splitStack(steps, value) : null;
  const near = split?.plate ?? nearestStep(steps, value ?? steps[0]!)!;
  const index = steps.indexOf(near);
  const on = split?.addOns ?? 0;
  const pick = (i: number): void => onChange(stackKg(steps[i]!, on));
  const put = (n: number) => (): void => { click(); onChange(stackKg(near, n)); };
  const { shift, dragging, handlers } = useDrag(index, steps.length, pick);
  const shown = value === null ? '–' : dec(value); // rien n'est choisi tant qu'on n'a pas touché
  return (
    <div className={`wheel stack-wheel${addOns ? ' topped' : ''}${dragging ? ' held' : ''}`} {...handlers}>
      <div className="reel">
        {steps.map((kg, i) => {
          const d = i - index;
          if (Math.abs(d) > 4) return null;
          const style: CSSProperties = { transform: `translateY(${plateAt(d) - shift}px)` };
          const cls = `slab${d > 0 ? ' pale' : ''}${goal !== null && Math.abs(kg - goal) < 0.05 ? ' goal' : ''}`;
          if (d !== 0) return <button key={kg} type="button" className={cls} style={style} tabIndex={-1} aria-hidden="true" onClick={() => { click(); pick(i); }}>{dec(kg)}</button>;
          return (
            <div key={kg} className={`${cls} cur${value === null ? ' pale' : ''}`} style={style} role="spinbutton" tabIndex={0} aria-label={t('Weight in kilograms')} aria-valuenow={value ?? 0} aria-valuetext={shown} aria-valuemin={value === null ? 0 : steps[0]} aria-valuemax={stackKg(steps.at(-1)!, addOns ? ADD_ONS_MAX : 0)} onKeyDown={(e) => (e.key === 'Enter' ? onType() : arrows(value === null ? -1 : index, steps.length, pick)(e))} onClick={onType}>
              <b className={shown.length > 3 ? 'long' : ''}><Digits text={shown} name="kg" /></b><small>{t('kg')}</small>
            </div>
          );
        })}
      </div>
      {value !== null && <span className="pin" aria-hidden="true" />}
      {addOns && (
        <div className="add-ons">
          {Array.from({ length: ADD_ONS_MAX }, (_, i) => (
            <button key={i} type="button" className={i < on ? 'on' : ''} aria-pressed={i < on} aria-label={t('{0} kg cylinder, number {1}', ADD_ON, i + 1)} onClick={put(i < on ? on - 1 : on + 1)}>
              <span>{i < on ? '' : '+'}{dec(ADD_ON)}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

interface Notched { steps: readonly number[]; value: number | null; goal: number | null; onChange: (kg: number) => void; onType: () => void }

/** Ce que partagent le râtelier et le cadran : le poids en grand à droite des reps, et un objet qu'on fait glisser de côté dessous. */
function useNotched({ steps, value, onChange, onType }: Notched) {
  const near = nearestStep(steps, value ?? steps[0]!)!;
  const index = steps.indexOf(near);
  const pick = (i: number): void => onChange(steps[i]!);
  const { shift, dragging, handlers } = useDrag(index, steps.length, pick, 'clientX');
  const shown = value === null ? '–' : dec(value); // rien n'est choisi tant qu'on n'a pas touché
  const total = (
    <div className="total-kg" role="spinbutton" tabIndex={0} aria-label={t('Weight in kilograms')} aria-valuenow={value ?? 0} aria-valuetext={shown} aria-valuemin={value === null ? 0 : steps[0]} aria-valuemax={steps.at(-1)} onKeyDown={(e) => (e.key === 'Enter' ? onType() : arrows(value === null ? -1 : index, steps.length, pick)(e))} onClick={onType}>
      <b className={shown.length > 3 ? 'long' : ''}><Digits text={shown} name="kg" /></b><small>{t('kg')}</small>
    </div>
  );
  const around = steps.map((kg, i) => ({ kg, i, d: i - index })).filter((s) => Math.abs(s.d) <= 4);
  const tap = (i: number) => (): void => { click(); pick(i); };
  return { index, turn: shift / NOTCH, dragging, handlers, total, around, tap };
}

const isGoal = (kg: number, goal: number | null): boolean => goal !== null && Math.abs(kg - goal) < 0.05;

/** Où est l'haltère à `x` rangs de celui qu'on a choisi : ses voisins s'écartent, il est plus gros. */
const rackAt = (x: number): number => 68 * x + 14 * Math.max(-1, Math.min(1, x));

/** Le râtelier d'haltères, vus en bout : celui qu'on prend grossit et prend l'accent, ses voisins restent sur le rail. */
export function RackWheel(p: Notched) {
  const { turn, dragging, handlers, total, around, tap } = useNotched(p);
  return (
    <>
      {total}
      <div className={`rack${dragging ? ' held' : ''}`} {...handlers}>
        <span className="rail" aria-hidden="true" />
        <div className="reel">
          {around.filter((s) => Math.abs(s.d) <= 3).map(({ kg, i, d }) => (
            <button key={kg} type="button" tabIndex={-1} aria-hidden="true" className={`dumbbell${d === 0 && p.value !== null ? ' cur' : ''}${isGoal(kg, p.goal) ? ' goal' : ''}`} style={{ transform: `translateX(${rackAt(d - turn)}px)` }} onClick={d === 0 && p.value !== null ? p.onType : tap(i)}>
              {dec(kg)}
            </button>
          ))}
        </div>
      </div>
    </>
  );
}

/** Rayon du cadran, et l'angle d'un cran. */
const [R, CRAN] = [236, 15];
const tick = (deg: number, long: number): string => {
  const at = (r: number): string => `${(r * Math.sin((deg * Math.PI) / 180)).toFixed(1)} ${(-r * Math.cos((deg * Math.PI) / 180)).toFixed(1)}`;
  return `M ${at(R - 6)} L ${at(R - 6 - long)}`;
};
const BETWEEN = [3, 6, 9, 12].map((deg) => tick(deg, 14)).join(' ');

/** Le cadran d'une machine : il tourne sous l'aiguille. Un grand trait par poids ; les traits noirs, c'est ce qu'on soulève. */
export function DialWheel(p: Notched) {
  const { index, turn, dragging, handlers, total, around, tap } = useNotched(p);
  return (
    <>
      {total}
      <div className={`dial${dragging ? ' held' : ''}`} {...handlers}>
        <span className="face" aria-hidden="true" />
        <div className="reel">
          {around.map(({ kg, i, d }) => (
            <button key={kg} type="button" tabIndex={-1} aria-hidden="true" className={`cran${d === 0 && p.value !== null ? ' cur' : ''}${isGoal(kg, p.goal) ? ' goal' : ''}`} style={{ transform: `rotate(${(d - turn) * CRAN}deg)` }} onClick={d === 0 && p.value !== null ? p.onType : tap(i)}>
              <svg viewBox="-34 -236 68 40" aria-hidden="true"><path className={`big${i < index ? ' on' : ''}`} d={tick(0, 28)} />{i < p.steps.length - 1 && <path className={i < index ? 'on' : ''} d={BETWEEN} />}</svg>
              <b>{dec(kg)}</b>
            </button>
          ))}
        </div>
        <svg className="pawl" viewBox="0 0 22 50" aria-hidden="true"><path d="M11 50 L2 12 a9 9 0 0 1 18 0 Z" /></svg>
      </div>
    </>
  );
}

/** Poids libre : on touche pour taper ; dessous, les derniers poids notés ici. */
export function FreeWeight({ value, plates, used, goal, empty, onChange, onType }: { value: number | null; /** Une poulie : les derniers poids sont des plaques. */ plates: boolean; used: readonly number[]; goal: number | null; /** Ce qu'on montre quand il n'y a pas de poids. */ empty: string; onChange: (kg: number) => void; onType: () => void }) {
  return (
    <div className="free-weight">
      <button type="button" className="typed" onClick={onType} aria-label={value === null ? t('Type the weight') : t('Weight: {0} kilograms. Type another', value)}>
        {value === null ? <span className="none">{empty}</span> : <><b className={dec(value).length > 4 ? 'long' : ''}><Digits text={dec(value)} name="kg" /></b><small>{t('kg')}</small></>}
      </button>
      {used.length > 0 && <div className="used">{used.map((kg) => <button key={kg} type="button" className={plates ? 'slab pale' : 'kilo'} onClick={() => { click(); onChange(kg); }} aria-label={t('{0} kilograms', kg)}>{dec(kg)}</button>)}</div>}
      {goal !== null && <span className="goal-note"><Icon name="target" size={16} />{formatWeight(goal)} {t('kg')}</span>}
    </div>
  );
}

const discSize = (p: number): CSSProperties => ({ height: 40 + Math.min(p, 20) * 3.4, width: p >= 10 ? 20 : p >= 5 ? 16 : 13 });

/** La barre et ses disques, les deux côtés d'un coup : on touche un disque de la rangée pour l'ajouter, un disque de la barre pour le retirer. */
export function BarLoader({ total, bar, sled, goal, onChange, onType, onBar }: { total: number | null; bar: number; /** Une machine à disques : un chariot sur ses rails à la place de la barre. */ sled: boolean; goal: number | null; onChange: (kg: number) => void; onType: () => void; onBar: () => void }) {
  const kg = total ?? bar;
  const side = plateLoad(Math.max(kg, 0.001), bar)?.side ?? [];
  const add = (p: number): void => { click(); onChange(Math.round((Math.max(kg, bar) + 2 * p) * 100) / 100); };
  const drop = (p: number): void => { click(); onChange(Math.round((kg - 2 * p) * 100) / 100); };
  const discs = (out: boolean): ReactNode =>
    (out ? [...side].reverse() : side).map((p, i) => <button key={i} type="button" className="disc" style={discSize(p)} tabIndex={out ? -1 : 0} aria-hidden={out || undefined} aria-label={out ? undefined : t('Remove {0} kg on each side', p)} onClick={() => drop(p)}>{p >= 10 ? dec(p) : ''}</button>);
  return (
    <div className={`bar-loader${sled ? ' sled' : ''}`}>
      <div className="bar" role="group" aria-label={side.length ? t('Each side: {0} kilograms', side.map(dec).join(' + ')) : t('Empty bar')}>
        <span className="shaft" aria-hidden="true" />
        <div className="arm left"><i className="collar" />{discs(true)}<i className="stop" /></div>
        <button type="button" className="bar-kg" onClick={onBar} aria-label={bar === 0 ? t('No bar. Change') : t('Bar: {0} kilograms. Change', bar)}>{bar > 0 ? t('{0} kg', bar) : sled ? t('Machine|gear') : t('No bar')}</button>
        <div className="arm"><i className="stop" />{discs(false)}<i className="collar" /></div>
      </div>
      <div className="tray" role="group" aria-label={t('Add on each side')}>
        {PLATES.map((p) => <button key={p} type="button" onClick={() => add(p)} aria-label={t('Add {0} kg on each side', p)}><b>{dec(p)}</b></button>)}
      </div>
      <button type="button" className="total-kg" onClick={onType} aria-label={total === null ? t('Type the weight') : t('Total: {0} kilograms. Type another', kg)}><b className={dec(kg).length > 3 ? 'long' : ''}><Digits text={total === null ? '–' : dec(kg)} name="kg" /></b><small>{t('kg')}</small>{goal !== null && <span className="goal-note"><Icon name="target" size={16} />{formatWeight(goal)}</span>}</button>
    </div>
  );
}

export function BarSheet({ bar, onPick, onClose }: { bar: number; onPick: (kg: number) => void; onClose: () => void }) {
  return (
    <Sheet title={t('Bar weight')} onClose={onClose}>
      <div className="stack">
        {BARS.map((b) => <button key={b} type="button" className={`opt${b === bar ? ' on' : ''}`} aria-pressed={b === bar} onClick={() => onPick(b)}>{b === 0 ? t('No bar') : t('{0} kg', b)}</button>)}
      </div>
    </Sheet>
  );
}

/**
 * Le clavier de la séance : deux champs, des touches larges. Les champs sont de vrais champs (un clavier d'ordinateur
 * y écrit), mais ils n'ouvrent pas le clavier du téléphone. La première touche remplace ce qui était écrit.
 */
export function Keypad({ reps, weight, field, onReps, onWeight, onField, onDone }: { reps: string; weight: string; field: 'reps' | 'weight'; onReps: (s: string) => void; onWeight: (s: string) => void; onField: (f: 'reps' | 'weight') => void; onDone: () => void }) {
  const fresh = useRef(true);
  const inputs = { reps: useRef<HTMLInputElement>(null), weight: useRef<HTMLInputElement>(null) };
  const value = field === 'reps' ? reps : weight;
  const set = field === 'reps' ? onReps : onWeight;
  const point = field === 'reps' ? '-' : ',';
  const press = (k: string): void => {
    const base = !fresh.current ? value : value.startsWith('~') ? '~' : ''; // « environ » reste, le nombre se retape
    fresh.current = false;
    const next = k === 'erase' ? value.slice(0, -1) : base + k;
    if (next.length <= 6 && !(k === point && (!/\d$/.test(base) || base.includes(point)))) set(next);
  };
  const box = (name: 'reps' | 'weight', text: string, on: (s: string) => void, label: string, unit: string, ref: RefObject<HTMLInputElement | null>) => (
    <label className={`key-field${field === name ? ' on' : ''}`}>
      <input
        ref={ref}
        inputMode="none"
        autoComplete="off"
        autoFocus={field === name}
        aria-label={label}
        style={{ width: `${Math.max(1, text.length) + 0.3}ch` }}
        value={text}
        onFocus={(e) => { if (field !== name) { fresh.current = true; onField(name); } e.target.select(); }}
        onChange={(e) => { fresh.current = false; on(e.target.value); }}
        onKeyDown={(e) => e.key === 'Enter' && onDone()}
      />
      <small>{unit}</small>
    </label>
  );
  return (
    <div className="keypad">
      <div className="key-fields">
        {box('reps', reps, onReps, t('Reps'), t('reps'), inputs.reps)}
        {box('weight', weight, onWeight, t('Weight in kilograms'), t('kg'), inputs.weight)}
      </div>
      <div className="keys" onPointerDown={(e) => e.preventDefault()}>
        {['1', '2', '3', '4', '5', '6', '7', '8', '9', point, '0'].map((k) => <button key={k} type="button" onClick={() => press(k)}>{k === '-' ? '–' : k === ',' ? dec('.') : k}</button>)}
        <button type="button" onClick={() => press('erase')} aria-label={t('Erase')}><Icon name="erase" size={26} /></button>
      </div>
    </div>
  );
}
