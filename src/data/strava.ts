/** Lit les courses d'une archive Strava (.zip), d'un fichier .gpx ou d'un « activities.csv ». Tout se passe sur le téléphone. */
import { parseGpx } from '../domain/gpx';
import { fillDetail, localDay, readActivities, type ImportedRun } from '../domain/strava';
import { newRun } from '../domain/runs';
import { inflate, openZip } from './zip';

export type RunFilesResult = { ok: true; runs: ImportedRun[] } | { ok: false; error: string };

const CSV_MAX = 40 * 1024 * 1024;
const GPX_MAX = 40 * 1024 * 1024;
/** Traces lues dans une archive, des plus récentes aux plus anciennes : au-delà, la course reste, sans ses temps par km. */
export const TRACKS_MAX = 400;
const text = (b: Uint8Array): string => new TextDecoder().decode(b);
const fail = (error: string): RunFilesResult => ({ ok: false, error });

function fromGpx(xml: string): RunFilesResult {
  const g = parseGpx(xml);
  if (!g) return fail('No run could be read in this file.');
  if (!g.isRun) return fail('This activity is not a run.');
  const start = new Date(g.detail.startedAt!);
  const r = newRun(`gpx-${Math.round(start.getTime() / 1000)}`, localDay(start), g);
  return r.ok ? { ok: true, runs: [{ ...r.run, detail: g.detail, file: null, gear: null }] } : r;
}

async function fromArchive(file: Blob): Promise<RunFilesResult> {
  const zip = await openZip(file);
  const csv = zip?.names.find((n) => /(^|\/)activities\.csv$/.test(n));
  if (!zip || !csv) return fail('This file is not a Strava archive.');
  const raw = await zip.read(csv, CSV_MAX);
  if (raw === 'too-large') return fail('This archive is too large.');
  if (!raw) return fail('This archive is damaged. Download it again.');
  const r = readActivities(text(raw));
  if (!r.ok) return r;
  const root = csv.slice(0, -'activities.csv'.length);
  const tracks = r.runs.filter((x) => /\.gpx(\.gz)?$/i.test(x.file ?? '')).sort((a, b) => b.date.localeCompare(a.date)).slice(0, TRACKS_MAX);
  for (const x of tracks) {
    let bytes = await zip.read(root + x.file!, GPX_MAX);
    if (bytes && bytes !== 'too-large' && /\.gz$/i.test(x.file!)) bytes = await inflate(bytes, 'gzip', GPX_MAX).catch(() => null);
    const g = bytes && bytes !== 'too-large' ? parseGpx(text(bytes)) : null;
    if (g) x.detail = fillDetail(x.detail, g.detail); // les chiffres de Strava passent avant ceux recalculés
  }
  return { ok: true, runs: r.runs };
}

export async function readRunFile(file: File): Promise<RunFilesResult> {
  try {
    const head = new Uint8Array(await file.slice(0, 4).arrayBuffer());
    if (head[0] === 0x50 && head[1] === 0x4b) return await fromArchive(file);
    if (file.size > GPX_MAX) return fail('This archive is too large.');
    const s = await file.text();
    return /<gpx[\s>]/.test(s.slice(0, 5000)) ? fromGpx(s) : readActivities(s);
  } catch {
    return fail('This file could not be read.');
  }
}
