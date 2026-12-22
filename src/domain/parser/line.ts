/**
 * Parseur d'une ligne d'exercice du carnet.
 *
 * Principes :
 *  - jamais d'exception, jamais de donnée perdue (`raw` + `notes` conservent tout) ;
 *  - tout ce qui est ambigu est signalé dans `warnings` et passe en statut "review".
 *
 * Voir docs/SPEC.md §3 pour la grammaire complète.
 */
import type { ParsedExercise, SetEntry, SetKind, SetTag } from '../types';

/* ------------------------------------------------------------------ */
/* Normalisation                                                       */
/* ------------------------------------------------------------------ */

export function normalizeText(s: string): string {
  return s
    .replace(/[\u00a0\u2007\u2009\u202f\u200b\ufeff]/g, ' ')
    .replace(/[\u2010-\u2015\u2212]/g, '-')
    // 1) compacter les espaces AVANT toute regex avec "\s*" (sinon quadratique sur de longs blancs)
    .replace(/[ \t\r\n]+/g, ' ')
    .replace(/ ?(?:->|→) ?/g, ' > ')
    .replace(/ {2,}/g, ' ')
    .trim();
}

const strip = (s: string): string =>
  s
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase();

/* ------------------------------------------------------------------ */
/* Découpage de lignes collées                                         */
/* ------------------------------------------------------------------ */

/**
 * "A : … - B : …" → ["A : …", "B : …"].
 * Ne coupe que si le fragment suivant ressemble à un nom d'exo suivi de ":".
 */
export function splitGluedExercises(line: string): string[] {
  const t = normalizeText(line);
  const parts = t.split(/\s-\s+(?=[\p{L}][^:()\d]{1,50}:)/u);
  if (parts.length < 2) return [t];
  const first = parts[0] ?? '';
  if (!first.includes(':')) return [t];
  return parts.map((p) => p.trim()).filter(Boolean);
}

/* ------------------------------------------------------------------ */
/* Mots-clés                                                           */
/* ------------------------------------------------------------------ */

const TAG1: Record<string, SetTag> = {
  slow: 'slow',
  tempo: 'tempo',
  temp: 'tempo',
  max: 'max',
  squeeze: 'squeeze',
  unilateral: 'unilateral',
  unilaterale: 'unilateral',
  myo: 'myo',
  myoreps: 'myo',
  'myo-reps': 'myo',
  explosif: 'explosive',
  explosive: 'explosive',
  aide: 'assisted',
  excentrique: 'eccentric',
  iso: 'iso',
};

/** Mots-outils : seuls, ils ne justifient pas une note quand un tag a été reconnu. */
const STOP = new Set(['les', 'le', 'la', 'en', 'de', 'du', 'des', 'au', 'aux', 'et', 'a']);

const WARM1 = new Set(['warmup', 'warming', 'echauffement', 'chauffe']);

interface Classified {
  tags: SetTag[];
  warm: boolean;
  note: string | null;
}

/** Classe une suite de mots en tags / chauffe / note libre. */
export function classifyWords(words: string[]): Classified {
  const tags: SetTag[] = [];
  const rest: string[] = [];
  let warm = false;
  const add = (t: SetTag) => {
    if (!tags.includes(t)) tags.push(t);
  };
  for (let i = 0; i < words.length; i++) {
    const orig = words[i] ?? '';
    const w = strip(orig).replace(/[.,;]+$/, '');
    const next = words[i + 1];
    const w2 = next !== undefined ? `${w} ${strip(next)}` : '';
    if (w2 === 'very slow') {
      add('very_slow');
      i++;
    } else if (w2 === 'a monter') {
      add('to_increase');
      i++;
    } else if (w2 === 'avec aide') {
      add('assisted');
      i++;
    } else if (w2 === 'warm up') {
      warm = true;
      i++;
    } else if (WARM1.has(w)) {
      warm = true;
    } else if (TAG1[w]) {
      add(TAG1[w] as SetTag);
    } else if (w === 'kg' || w === '') {
      // unité ou résidu : ignoré
    } else {
      rest.push(orig);
    }
  }
  const onlyFiller = rest.every((w) => STOP.has(strip(w)) || /^\d+$/.test(w));
  const dropNote = (tags.length > 0 || warm) && onlyFiller;
  return { tags, warm, note: rest.length && !dropNote ? rest.join(' ') : null };
}

/* ------------------------------------------------------------------ */
/* Tokenizer                                                           */
/* ------------------------------------------------------------------ */

interface NumTok {
  t: 'num';
  v: number;
  max: number | null;
  plus: number;
  approx: boolean;
  start: number;
  end: number;
}
interface XTok {
  t: 'x';
  start: number;
  end: number;
  attL: boolean;
  attR: boolean;
}
type Tok =
  | NumTok
  | XTok
  | { t: 'paren'; text: string }
  | { t: 'word'; text: string }
  | { t: 'pipe' }
  | { t: 'chain' }
  | { t: 'sep' }
  | { t: 'unk' };

const TOKEN_RE =
  /\(([^()]*)\)|(\|)|(>)|(--+|\/|:|\+|,|;)|(~?\s*\?+)|(\d+(?:[.,]\d+)?)s(?![\p{L}\d])|(~?)(\d+(?:[.,]\d+)?)(?:-(\d+(?:[.,]\d+)?))?(\++)?|([xX×])(?=[\d\s]|$)|([\p{L}][\p{L}'’.\-]*)|(\S)/gu;

const toNum = (s: string): number => Number(s.replace(',', '.'));
const rangeMax = (v: number, m: string | undefined): number | null => {
  if (m === undefined) return null;
  const n = toNum(m);
  return n === v ? null : n;
};

function tokenize(text: string, warnings: string[]): Tok[] {
  const toks: Tok[] = [];
  let strayParenWarned = false;
  for (const m of text.matchAll(TOKEN_RE)) {
    const start = m.index ?? 0;
    const end = start + m[0].length;
    if (m[1] !== undefined) toks.push({ t: 'paren', text: m[1] });
    else if (m[2] !== undefined) toks.push({ t: 'pipe' });
    else if (m[3] !== undefined) toks.push({ t: 'chain' });
    else if (m[4] !== undefined) toks.push({ t: 'sep' });
    else if (m[5] !== undefined) toks.push({ t: 'unk' });
    else if (m[6] !== undefined) toks.push({ t: 'word', text: `${m[6]}s` });
    else if (m[8] !== undefined) {
      const v = toNum(m[8]);
      toks.push({
        t: 'num',
        v,
        max: rangeMax(v, m[9]),
        plus: (m[10] ?? '').length,
        approx: m[7] === '~',
        start,
        end,
      });
    } else if (m[11] !== undefined) toks.push({ t: 'x', start, end, attL: false, attR: false });
    else if (m[12] !== undefined) toks.push({ t: 'word', text: m[12] });
    else if (m[13] === '(' || m[13] === ')') {
      if (!strayParenWarned) {
        strayParenWarned = true;
        warnings.push('Unclosed parenthesis');
      }
    }
    // autres caractères isolés (",", "-", "=", "*"…) : ignorés
  }
  // attachements x ↔ nombres (sans espace entre eux)
  toks.forEach((tk, i) => {
    if (tk.t !== 'x') return;
    const p = toks[i - 1];
    const n = toks[i + 1];
    tk.attL = p?.t === 'num' && p.end === tk.start;
    tk.attR = n?.t === 'num' && n.start === tk.end;
  });
  return toks;
}

/* ------------------------------------------------------------------ */
/* Parenthèses                                                         */
/* ------------------------------------------------------------------ */

interface Lead {
  v: number;
  max: number | null;
  plus: number;
  approx: boolean;
}
interface ParenInfo {
  lead: Lead | null;
  words: string[];
  chainWarn: boolean;
  text: string;
}

function parseParen(text: string): ParenInfo {
  const t = text.trim();
  if (/^~?\d+(?:[.,]\d+)?\+*\s*>\s*\d/.test(t)) {
    return { lead: null, words: [t], chainWarn: true, text: t };
  }
  const m = t.match(/^(~?)(\d+(?:[.,]\d+)?)(?:-(\d+(?:[.,]\d+)?))?(\++)?\s*(.*)$/u);
  if (m) {
    const v = toNum(m[2] ?? '0');
    return {
      lead: { v, max: rangeMax(v, m[3]), plus: (m[4] ?? '').length, approx: m[1] === '~' },
      words: (m[5] ?? '').split(/\s+/).filter(Boolean),
      chainWarn: false,
      text: t,
    };
  }
  return { lead: null, words: t.split(/\s+/).filter(Boolean), chainWarn: false, text: t };
}

/** "N x A (P)" : décide qui est poids, qui est reps (règles validées avec l'utilisateur). */
function resolveWR(
  A: Lead,
  P: Lead,
): { weight: number; plus: number; reps: number; repsMax: number | null; approx: boolean } {
  const W = (n: Lead) => ({ weight: n.v, plus: n.plus });
  const R = (n: Lead) => ({ reps: n.v, repsMax: n.max, approx: n.approx });
  if (P.plus > 0) return { ...W(P), ...R(A) };
  if (P.max !== null || P.approx) return { ...W(A), ...R(P) };
  if (A.max !== null || A.approx) return { ...W(P), ...R(A) };
  if (A.plus > 0 || !Number.isInteger(A.v)) return { ...W(A), ...R(P) };
  if (!Number.isInteger(P.v)) return { ...W(P), ...R(A) };
  if (A.v < P.v) return { ...W(P), ...R(A) }; // 12 (45) → 12 reps à 45
  return { ...W(A), ...R(P) }; // 40 (6) → 40 kg × 6 ; égalité : même valeur
}

/* ------------------------------------------------------------------ */
/* Séries                                                              */
/* ------------------------------------------------------------------ */

/** Valeurs lues pour une série ; `plus` (le « + » du carnet) n'est plus un champ : il est gardé tel quel dans la note de la série. */
type SetInit = Partial<SetEntry> & { plus?: number };

const blank = (): SetEntry => ({
  kind: 'work',
  weight: null,
  reps: null,
  repsMax: null,
  approx: false,
  drop: false,
  tags: [],
  note: null,
});

const isCount = (n: NumTok): boolean =>
  Number.isInteger(n.v) && n.max === null && n.plus === 0 && !n.approx;

const isWarmWord = (w: string): boolean => WARM1.has(strip(w));

function mergeNote(a: string | null, b: string | null): string | null {
  if (!b) return a;
  return a ? `${a} ${b}` : b;
}

interface SetsResult {
  sets: SetEntry[];
  notes: string[];
  warnings: string[];
}

function parseSets(rest: string, opts: { bodyweight: boolean }): SetsResult {
  const warnings: string[] = [];
  const notes: string[] = [];
  const hasPipe = rest.includes('|');
  const tokens = tokenize(rest, warnings);
  const at = (i: number): Tok | undefined => tokens[i];

  const sets: SetEntry[] = [];
  let group: SetEntry[] = [];
  let adj = false;
  let pending: string[] = [];
  let warmMode: 'none' | 'pending' | 'bare' = 'none';
  let chain = false;

  const lastKind = (): SetKind => sets[sets.length - 1]?.kind ?? 'work';

  function emit(count: number, init: SetInit, forceKind?: SetKind): SetEntry[] {
    const { plus = 0, ...rest } = init;
    const cls = classifyWords(pending);
    pending = [];
    const kind: SetKind =
      forceKind ?? (warmMode === 'pending' ? 'warmup' : chain ? lastKind() : 'work');
    const g: SetEntry[] = [];
    for (let k = 0; k < Math.max(1, count); k++) {
      const s: SetEntry = {
        ...blank(),
        ...rest,
        kind: cls.warm ? 'warmup' : kind,
        drop: chain,
        tags: [...cls.tags],
        note: mergeNote(cls.note, plus > 0 ? '+'.repeat(plus) : null),
      };
      sets.push(s);
      g.push(s);
    }
    chain = false;
    if (warmMode === 'pending') warmMode = 'none';
    group = g;
    adj = true;
    return g;
  }

  function boundary(): void {
    if (warmMode === 'pending') emit(1, {}, 'warmup');
    warmMode = 'none';
    adj = false;
    chain = false;
  }

  function applyToGroup(cls: Classified): void {
    for (const s of group) {
      for (const t of cls.tags) if (!s.tags.includes(t)) s.tags.push(t);
      if (cls.warm) s.kind = 'warmup';
      s.note = mergeNote(s.note, cls.note);
    }
  }

  function startWarm(): void {
    if (warmMode !== 'pending') warmMode = 'pending';
    adj = false;
  }

  function processWordRun(words: string[]): void {
    let buf: string[] = [];
    const flush = () => {
      if (buf.length === 0) return;
      if (adj && group.length > 0) applyToGroup(classifyWords(buf));
      else pending.push(...buf);
      buf = [];
    };
    for (let i = 0; i < words.length; i++) {
      const w = words[i] ?? '';
      const two = words[i + 1] !== undefined ? `${strip(w)} ${strip(words[i + 1] ?? '')}` : '';
      const isKw = two === 'warm up' || isWarmWord(w);
      if (isKw) {
        flush();
        if (adj && group.length > 0) {
          for (const s of group) s.kind = 'warmup'; // "1x 10 warm up" : suffixe
        } else {
          startWarm();
        }
        if (two === 'warm up') i++;
      } else {
        buf.push(w);
      }
    }
    flush();
  }

  function applyParen(p: ParenInfo, setReps: boolean): void {
    if (p.chainWarn) {
      warnings.push(`“(${p.text})”: chained weights, please check`);
      for (const s of group) s.note = mergeNote(s.note, p.text);
      return;
    }
    applyToGroup(classifyWords(p.words));
    if (setReps && p.lead) {
      for (const s of group) {
        if (s.reps === null) {
          s.reps = p.lead.v;
          s.repsMax = p.lead.max;
          s.approx = p.lead.approx;
        }
      }
    }
  }

  /** Reps nues juste après une série (« x20 10 », « x41 10-12 »). */
  function takeTrailingReps(k: number, g: SetEntry[]): number {
    const r = at(k);
    const af = at(k + 1);
    if (
      r?.t === 'num' &&
      r.plus === 0 &&
      af?.t !== 'x' &&
      af?.t !== 'paren' &&
      g.length > 0 &&
      g[0]?.weight != null &&
      g[0].reps === null
    ) {
      for (const s of g) {
        s.reps = r.v;
        s.repsMax = r.max;
        s.approx = r.approx;
      }
      return k + 1;
    }
    return k;
  }

  type NumKind = 'B' | 'C' | 'E' | 'bare';
  function classifyNum(i: number): NumKind {
    const tk = at(i);
    const nx = at(i + 1);
    if (tk?.t !== 'num') return 'bare';
    if (nx?.t === 'x' && nx.attL && isCount(tk)) return 'B';
    let j = i + 1;
    let nw = 0;
    while (at(j)?.t === 'word' && nw < 3) {
      const w = at(j);
      if (w?.t === 'word' && (isWarmWord(w.text) || strip(w.text) === 'kg')) break;
      j++;
      nw++;
    }
    const xt = at(j);
    const w = at(j + 1);
    if (xt?.t === 'x' && (!xt.attL || !isCount(tk)) && w?.t === 'num') return 'C';
    if (nx?.t === 'paren') {
      const p = parseParen(nx.text);
      if (p.lead && !p.chainWarn) return 'E';
    }
    return 'bare';
  }

  let i = 0;
  while (i < tokens.length) {
    const tk = tokens[i] as Tok;
    if (tk.t !== 'num' && warmMode === 'bare') warmMode = 'none';

    switch (tk.t) {
      case 'pipe':
      case 'sep': {
        boundary();
        i++;
        break;
      }

      case 'unk': {
        const x = at(i + 1);
        const n = at(i + 2);
        if (x?.t === 'x' && n?.t === 'num') {
          emit(1, { weight: n.v, plus: n.plus, approx: true });
          i += 3;
        } else {
          i++;
        }
        break;
      }

      case 'x': {
        let j = i + 1;
        if (at(j)?.t === 'x') j++; // "xX144"
        const n = at(j);
        if (n?.t === 'num') {
          const g = opts.bodyweight
            ? emit(1, { reps: n.v, repsMax: n.max, approx: n.approx })
            : emit(1, { weight: n.v, plus: n.plus });
          i = opts.bodyweight ? j + 1 : takeTrailingReps(j + 1, g);
        } else {
          i = j;
        }
        break;
      }

      case 'num': {
        const kind = classifyNum(i);
        if (kind !== 'bare' && warmMode === 'bare') warmMode = 'none';

        if (kind === 'B') {
          const N = tk.v;
          let j = i + 2;
          if (at(j)?.t === 'x') j++; // "1x X144", "1x x73+"
          const A = at(j);
          if (A?.t !== 'num') {
            // "1x chauffe", "1x" : compte seul
            const w0 = A?.t === 'word' ? A : undefined;
            if (w0) {
              const w1 = at(j + 1);
              if (isWarmWord(w0.text)) {
                warmMode = 'pending';
                j += 1;
              } else if (
                strip(w0.text) === 'warm' &&
                w1?.t === 'word' &&
                strip(w1.text) === 'up'
              ) {
                warmMode = 'pending';
                j += 2;
              }
            }
            if (N >= 5) emit(1, { reps: N });
            else emit(N, {});
            i = j;
            break;
          }
          let k = j + 1;
          // "2x 12x 59" / "2x 10 x15" : séries × reps × poids
          const x2 = at(k);
          const W = at(k + 1);
          if (x2?.t === 'x' && W?.t === 'num') {
            emit(N, {
              weight: W.v,
              plus: W.plus,
              reps: A.v,
              repsMax: A.max,
              approx: A.approx,
            });
            i = k + 2;
            break;
          }
          // parenthèse éventuelle (après quelques mots)
          let pi = k;
          let nw = 0;
          while (at(pi)?.t === 'word' && nw < 4) {
            pi++;
            nw++;
          }
          const pt = at(pi);
          const p = pt?.t === 'paren' ? parseParen(pt.text) : null;
          const Alead: Lead = { v: A.v, max: A.max, plus: A.plus, approx: A.approx };
          let init: SetInit;
          let count: number;
          if (p?.lead && !p.chainWarn) {
            if (N >= 5) {
              count = 1;
              init = { weight: A.v, plus: A.plus, reps: N };
            } else {
              count = N;
              const r = resolveWR(Alead, p.lead);
              init = {
                weight: r.weight,
                plus: r.plus,
                reps: r.reps,
                repsMax: r.repsMax,
                approx: r.approx,
              };
            }
          } else if (A.max !== null || A.approx) {
            count = N >= 5 ? 1 : N;
            init = { reps: A.v, repsMax: A.max, approx: A.approx };
          } else if (N >= 5) {
            count = 1;
            init = { weight: A.v, plus: A.plus, reps: N };
          } else {
            count = N;
            init = { weight: A.v, plus: A.plus };
          }
          const g = emit(count, init);
          if (!p && init.reps === undefined) k = takeTrailingReps(k, g);
          i = k;
          break;
        }

        if (kind === 'C') {
          let j = i + 1;
          const ws: string[] = [];
          while (at(j)?.t === 'word' && ws.length < 3) {
            const w = at(j);
            if (w?.t === 'word') ws.push(w.text);
            j++;
          }
          const xt = at(j) as XTok;
          const W = at(j + 1) as NumTok;
          if (!hasPipe && isCount(tk) && tk.v <= 4 && xt.attR) {
            warnings.push(`“${tk.v} x${W.v}”: ${tk.v} reps or ${tk.v} sets?`);
          }
          pending.push(...ws);
          emit(1, {
            reps: tk.v,
            repsMax: tk.max,
            approx: tk.approx,
            weight: W.v,
            plus: W.plus,
          });
          i = j + 2;
          break;
        }

        if (kind === 'E') {
          emit(1, { weight: tk.v, plus: tk.plus });
          const p = parseParen((at(i + 1) as { t: 'paren'; text: string }).text);
          if (p.lead) {
            const g = group[0];
            if (g) {
              g.reps = p.lead.v;
              g.repsMax = p.lead.max;
              g.approx = p.lead.approx;
            }
          }
          i++; // la parenthèse sera traitée par la boucle (tags/notes)
          break;
        }

        // nombre nu
        const nx = at(i + 1);
        const isKg = nx?.t === 'word' && strip(nx.text) === 'kg';
        if (warmMode === 'pending' || warmMode === 'bare') {
          emit(1, { weight: tk.v, plus: tk.plus }, 'warmup');
          warmMode = 'bare';
        } else if (chain) {
          emit(1, { weight: tk.v, plus: tk.plus });
        } else if (
          adj &&
          group.length > 0 &&
          (group[group.length - 1] as SetEntry).reps !== null &&
          (group[group.length - 1] as SetEntry).weight !== null
        ) {
          const prev = group[group.length - 1] as SetEntry;
          emit(1, {
            weight: tk.v,
            plus: tk.plus,
            reps: prev.reps,
            repsMax: prev.repsMax,
            approx: prev.approx,
          });
          warnings.push(`“${tk.v}”: same reps as the previous set (${prev.reps})?`);
        } else {
          emit(1, { weight: tk.v, plus: tk.plus });
          if (!isKg) warnings.push(`Lone number “${tk.v}”: assumed to be the weight`);
        }
        i += isKg ? 2 : 1;
        break;
      }

      case 'paren': {
        const p = parseParen(tk.text);
        if (adj && group.length > 0) applyParen(p, true);
        else notes.push(`(${p.text})`);
        i++;
        break;
      }

      case 'word': {
        const ws: string[] = [];
        let j = i;
        while (at(j)?.t === 'word') {
          const w = at(j);
          if (w?.t === 'word') ws.push(w.text);
          j++;
        }
        processWordRun(ws);
        i = j;
        break;
      }

      case 'chain': {
        if (warmMode === 'pending') {
          i++; // flèche décorative après "warm up"
          break;
        }
        let j = i + 1;
        const seg: Tok[] = [];
        let hasData = false;
        // arrêt dès qu'une donnée chiffrée apparaît : évite un parcours quadratique
        while (j < tokens.length && at(j)?.t !== 'pipe' && at(j)?.t !== 'sep') {
          const nt = tokens[j] as Tok;
          if (nt.t === 'num' || nt.t === 'x' || nt.t === 'unk') {
            hasData = true;
            break;
          }
          seg.push(nt);
          j++;
        }
        if (!hasData) {
          const text = seg
            .map((s) => (s.t === 'word' ? s.text : s.t === 'paren' ? `(${s.text})` : ''))
            .filter(Boolean)
            .join(' ');
          if (/^d[eé]gressi/i.test(strip(text))) {
            chain = true;
            emit(1, {});
            adj = false;
          } else if (text) {
            notes.push(text);
          }
          i = j;
        } else {
          chain = true;
          adj = false;
          i++;
        }
        break;
      }
    }
  }

  if (warmMode === 'pending') emit(1, {}, 'warmup');
  if (pending.length) {
    const cls = classifyWords(pending);
    if (group.length > 0 && cls.tags.length > 0) {
      const last = group;
      for (const st of last) for (const t of cls.tags) if (!st.tags.includes(t)) st.tags.push(t);
      if (cls.note) notes.push(cls.note);
    } else {
      notes.push(pending.join(' '));
    }
  }

  // "première série = chauffe" quand la ligne est au format pipe sans chauffe explicite
  if (hasPipe && sets.length > 0 && !sets.some((s) => s.kind === 'warmup')) {
    const first = sets[0];
    if (first) first.kind = 'warmup';
  }

  return { sets, notes, warnings };
}

/* ------------------------------------------------------------------ */
/* Ligne d'exercice                                                    */
/* ------------------------------------------------------------------ */

export function parseExerciseLine(raw: string, lineNo = 1): ParsedExercise | null {
  try {
    return parseExerciseLineUnsafe(raw, lineNo);
  } catch {
    const t = normalizeText(raw);
    if (!t) return null;
    return {
      name: t.slice(0, 60),
      setup: null,
      sets: [],
      notes: [],
      raw,
      line: lineNo,
      section: null,
      subsection: null,
      status: 'unparsed',
      warnings: ['Unreadable line'],
      alternativeOfPrevious: false,
      supersetWithPrevious: false,
      bodyweight: false,
    };
  }
}

function parseExerciseLineUnsafe(raw: string, lineNo: number): ParsedExercise | null {
  let t = normalizeText(raw);
  if (!t) return null;
  if (t.startsWith('=>')) return null;
  if (/^[-=_*\s]{3,}$/.test(t)) return null;
  if (/^-{2,}.*-{2,}$/.test(t)) return null;
  if (/^ou$/i.test(t)) return null;

  const warnings: string[] = [];
  let follows = false;

  t = t.replace(/^(?:[-•*]\s+)+/, '');
  if (t.startsWith('>')) {
    follows = true;
    t = t.replace(/^>\s*/, '');
  }
  if (/^\(.*\)$/.test(t) && (t.includes(':') || /\sx\d/i.test(t))) {
    t = t.slice(1, -1).trim();
    t = t.replace(/^(?:[-•*]\s+)+/, '');
    warnings.push('Line in parentheses (commented-out exercise?)');
  }

  let name: string;
  let rest: string;
  const idx = t.indexOf(':');
  if (idx >= 0) {
    name = t.slice(0, idx);
    rest = t.slice(idx + 1);
    if (!rest.trim()) return null; // en-tête ("Triceps intensive :")
  } else {
    const m = t.match(/^(.+?)\s+([xX]\d.*)$/);
    if (!m) return null;
    name = m[1] ?? '';
    rest = m[2] ?? '';
  }
  name = name.trim();
  if (!name) return null;

  let setup: string | null = null;
  const nm = name.match(/^(.*?)\s*\(([^()]*)\)\s*$/);
  if (nm && (nm[1] ?? '').trim()) {
    name = (nm[1] ?? '').trim();
    setup = (nm[2] ?? '').trim() || null;
  }
  name = name.replace(/\s+/g, ' ').replace(/[\s\-:]+$/, '');

  let supersetWithPrevious = follows;
  const sm = name.match(/^superset\b\s*(.*)$/i);
  if (sm) {
    supersetWithPrevious = true;
    name = (sm[1] ?? '').trim();
    if (!name) {
      name = 'Superset';
      warnings.push("Superset exercise name missing");
    }
  }

  let alternativeOfPrevious = false;
  if (/^alternative$/i.test(name)) {
    alternativeOfPrevious = true;
    const am = rest.match(/^\s*\(([^()]*)\)\s*:\s*(.*)$/);
    if (am) {
      setup = (am[1] ?? '').trim() || null;
      rest = am[2] ?? '';
    }
  }

  const bodyweight = /\bpdc\b|poids du corps|bodyweight/i.test(name);
  const res = parseSets(rest, { bodyweight });
  warnings.push(...res.warnings);
  if (res.sets.length === 0) warnings.push('No set recognised');

  return {
    name,
    setup,
    sets: res.sets,
    notes: res.notes,
    raw,
    line: lineNo,
    section: null,
    subsection: null,
    status: warnings.length ? 'review' : 'ok',
    warnings,
    alternativeOfPrevious,
    supersetWithPrevious,
    bodyweight,
  };
}
