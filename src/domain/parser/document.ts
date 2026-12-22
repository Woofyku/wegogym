/**
 * Parseur d'un document complet du carnet (un .docx exporté en texte).
 * Découpe en blocs (jours potentiels), sections, alternatives "OU", principes.
 * Chaque ligne non vide est journalisée dans `lines` : rien n'est perdu.
 */
import type { LineKind, ParsedBlock, ParsedDocument, ParsedExercise } from '../types';
import { normalizeText, parseExerciseLine, splitGluedExercises } from './line';

/** Espaces insécables → espaces, sans toucher aux flèches ni aux symboles. */
const tidy = (s: string): string =>
  s
    .replace(/[\u00a0\u2007\u2009\u202f\u200b\ufeff]/g, ' ')
    .replace(/[ \t\r]+/g, ' ')
    .trim();

const DATE_RE = /^-{2,}\s*(\d{1,2})\/(\d{1,2})\/(\d{4})\s*-{2,}$/;
const SEP_RE = /^[-=_\s]{3,}$/;
const DASHED_HEADER_RE = /^[-=]{2,}\s*(.+?)\s*[-=]{2,}$/;
const COLON_HEADER_RE = /^(.{2,40}?)\s*:$/;
const CAPS_SECTION_RE = /^[\p{Lu}][\p{Lu}\s/&'’-]{1,40}$/u;

function toIsoDate(d: string, m: string, y: string): string | null {
  const day = Number(d);
  const month = Number(m);
  const year = Number(y);
  const dt = new Date(Date.UTC(year, month - 1, day));
  if (dt.getUTCFullYear() !== year || dt.getUTCMonth() !== month - 1 || dt.getUTCDate() !== day) {
    return null;
  }
  return `${y}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function parseDocument(text: string): ParsedDocument {
  const rawLines = text.split(/\r?\n/);
  const lines: ParsedDocument['lines'] = [];
  const principles: string[] = [];
  const orphanLines: ParsedDocument['orphanLines'] = [];

  let title = '';
  let titleDone = false;
  let section: string | null = null;
  let subsection: string | null = null;
  let altNext = false;
  let principlesMode = false;
  let lastEx: ParsedExercise | null = null;
  let prevKind: LineKind | null = null;

  const blocks: ParsedBlock[] = [];
  let block: ParsedBlock = { date: null, exercises: [] };
  blocks.push(block);

  const newBlock = (date: string | null): void => {
    if (block.exercises.length === 0) {
      block.date = date;
    } else {
      block = { date, exercises: [] };
      blocks.push(block);
    }
    lastEx = null;
    altNext = false;
  };

  rawLines.forEach((raw, idx) => {
    const lineNo = idx + 1;
    const clean = tidy(raw);
    if (!clean) return;
    const t = normalizeText(raw);
    const log = (kind: LineKind) => {
      lines.push({ line: lineNo, text: clean, kind });
      prevKind = kind;
    };

    if (!titleDone) {
      title = clean;
      titleDone = true;
      log('title');
      return;
    }

    if (clean.startsWith('=>')) {
      const body = clean.slice(2).trim();
      if (!principlesMode && lastEx && prevKind && ['exercise', 'continuation'].includes(prevKind)) {
        // "=> note" collé à l'exo précédent : note de cet exo
        lastEx.notes.push(body);
        log('continuation');
        return;
      }
      principlesMode = true;
      principles.push(body);
      log('principle');
      return;
    }
    if (principlesMode) {
      if (SEP_RE.test(t)) {
        log('separator');
      } else {
        principles.push(clean);
        log('principle');
      }
      return;
    }

    const dm = t.match(DATE_RE);
    if (dm) {
      const iso = toIsoDate(dm[1] ?? '', dm[2] ?? '', dm[3] ?? '');
      if (iso) {
        newBlock(iso);
        log('date');
      } else {
        log('separator'); // date impossible : traitée comme séparateur
      }
      return;
    }

    if (/^ou$/i.test(t)) {
      altNext = true;
      log('alt');
      return;
    }

    if (SEP_RE.test(t)) {
      if (block.exercises.length > 0 && block.date === null) newBlock(null);
      log('separator');
      return;
    }

    const dh = t.match(DASHED_HEADER_RE);
    if (dh && /\p{L}/u.test(dh[1] ?? '')) {
      subsection = (dh[1] ?? '').trim();
      altNext = false;
      log('subsection');
      return;
    }

    // ---- exercice(s) ----
    const parts = splitGluedExercises(raw);
    let parsed: (ParsedExercise | null)[] =
      parts.length > 1
        ? parts.map((p) => parseExerciseLine(p, lineNo))
        : [parseExerciseLine(raw, lineNo)];
    if (parsed.some((p) => p === null)) parsed = [parseExerciseLine(raw, lineNo)];

    if (parsed[0]) {
      for (const ex of parsed) {
        if (!ex) continue;
        ex.section = section;
        ex.subsection = subsection;
        if (altNext && lastEx) ex.alternativeOfPrevious = true;
        altNext = false;
        if (/^alternative$/i.test(ex.name)) {
          if (lastEx) {
            ex.name = lastEx.name;
            ex.alternativeOfPrevious = true;
            ex.warnings.push("Alternative: name taken from the previous exercise, please check");
          } else {
            ex.name = 'Alternative';
            ex.alternativeOfPrevious = false;
            ex.warnings.push('Alternative with no previous exercise');
          }
          ex.status = 'review';
        } else if (ex.alternativeOfPrevious && !lastEx) {
          ex.alternativeOfPrevious = false;
        }
        block.exercises.push(ex);
        lastEx = ex;
      }
      log('exercise');
      return;
    }

    // ---- en-têtes ----
    const ch = t.match(COLON_HEADER_RE);
    if (ch) {
      subsection = (ch[1] ?? '').trim();
      altNext = false;
      log('subsection');
      return;
    }
    if (!/\d/.test(t) && CAPS_SECTION_RE.test(t)) {
      section = t;
      subsection = null;
      newBlock(null);
      log('section');
      return;
    }

    // ---- texte libre ----
    if (lastEx) {
      lastEx.notes.push(clean);
      lastEx.warnings.push(`Continuation line attached: “${clean}”`);
      lastEx.status = 'review';
      log('continuation');
    } else {
      orphanLines.push({ line: lineNo, text: clean });
      log('orphan');
    }
  });

  return {
    title,
    lines,
    blocks: blocks.filter((b) => b.exercises.length > 0),
    principles,
    orphanLines,
  };
}
