import type { ParsedDocument, SetEntry } from '../../src/domain/types';

const fmtSet = (s: SetEntry): string => {
  const w = s.weight === null ? '?' : `${s.weight}${'+'.repeat(s.plus)}`;
  const r =
    s.reps === null ? '' : `${s.approx ? '~' : ''}${s.reps}${s.repsMax ? `-${s.repsMax}` : ''}×`;
  const lead = s.kind === 'warmup' ? 'W' : s.drop ? '↳' : '•';
  const tags = s.tags.length ? `[${s.tags.join(',')}]` : '';
  const note = s.note ? `«${s.note}»` : '';
  return `${lead}${r}${w}${tags}${note}`;
};

/** Représentation texte stable et lisible d'un document analysé (pour les snapshots). */
export function dumpDocument(d: ParsedDocument): string {
  const out: string[] = [
    `# ${d.title}  (blocs ${d.blocks.length}, principes ${d.principles.length}, orphelines ${d.orphanLines.length})`,
  ];
  for (const b of d.blocks) {
    out.push(`## bloc ${b.date ?? 'sans date'}`);
    for (const e of b.exercises) {
      const flags = `${e.alternativeOfPrevious ? 'OU ' : ''}${e.supersetWithPrevious ? 'SS ' : ''}`;
      const setup = e.setup ? ` {${e.setup}}` : '';
      const where = `[${e.section ?? ''}/${e.subsection ?? ''}]`;
      const notes = e.notes.length ? `  NOTES:${JSON.stringify(e.notes)}` : '';
      const warn = e.warnings.length ? `  ⚠ ${e.warnings.join(' ; ')}` : '';
      out.push(
        `${e.status === 'ok' ? ' ' : '!'} L${e.line} ${flags}${e.name}${setup} ${where} :: ${e.sets.map(fmtSet).join('  ')}${notes}${warn}`,
      );
    }
  }
  for (const o of d.orphanLines) out.push(`ORPHELINE L${o.line}: ${o.text}`);
  for (const p of d.principles) out.push(`PRINCIPE: ${p}`);
  return `${out.join('\n')}\n`;
}
