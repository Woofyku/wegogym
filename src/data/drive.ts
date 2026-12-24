/** Seul endroit qui parle à Google Drive. Tout reste dans le dossier privé de l'appli (`appDataFolder`), avec un accès d'une heure. */
import { BACKUP_MAX_BYTES } from './backup';
import { readCopies, type DriveCopy } from '../domain/cloud';

const API = 'https://www.googleapis.com';
const SPACE = 'appDataFolder';

/** login : accès expiré ou retiré ; full : Drive plein ; setup : l'API Drive n'est pas activée côté Google. */
export type DriveFailure = 'offline' | 'login' | 'full' | 'setup' | 'failed';
export type DriveResult<T> = { ok: true; value: T } | { ok: false; why: DriveFailure; /** Code de Google, pour comprendre une panne. */ detail: string };

async function refusal(r: Response): Promise<{ ok: false; why: DriveFailure; detail: string }> {
  const text = await r.text().catch(() => '');
  const reason = /"reason":\s*"(\w{1,60})"/.exec(text)?.[1] ?? '';
  const why = (): DriveFailure => {
    if (r.status === 401) return 'login';
    if (r.status !== 403) return 'failed';
    if (/storageQuotaExceeded/.test(text)) return 'full';
    if (/accessNotConfigured|SERVICE_DISABLED/.test(text)) return 'setup';
    return /insufficientPermissions|insufficientScopes|ACCESS_TOKEN_SCOPE_INSUFFICIENT/i.test(text) ? 'login' : 'failed';
  };
  return { ok: false, why: why(), detail: `${r.status} ${reason}`.trim() };
}

async function call<T>(token: string, url: string, init: RequestInit, read: (r: Response) => Promise<T | null> | T | null, timeout = 20_000): Promise<DriveResult<T>> {
  try {
    const r = await fetch(url, { ...init, headers: { ...(init.headers as Record<string, string> | undefined), Authorization: `Bearer ${token}` }, credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(timeout) });
    if (!r.ok) return await refusal(r);
    const value = await read(r);
    return value === null ? { ok: false, why: 'failed', detail: 'answer' } : { ok: true, value };
  } catch (e) {
    return { ok: false, why: 'offline', detail: e instanceof Error ? e.name : '' };
  }
}

/** Adresse du compte, pour l'afficher et ne pas le redemander. */
export async function driveEmail(token: string): Promise<string | null> {
  const r = await call(token, `${API}/drive/v3/about?fields=user(emailAddress)`, {}, async (x) => ((await x.json()) as { user?: { emailAddress?: unknown } }).user?.emailAddress ?? null);
  return r.ok && typeof r.value === 'string' && r.value.length <= 254 ? r.value : null;
}

export const listCopies = (token: string): Promise<DriveResult<DriveCopy[]>> =>
  call(token, `${API}/drive/v3/files?spaces=${SPACE}&orderBy=createdTime%20desc&pageSize=50&fields=files(id,createdTime,appProperties)`, { cache: 'no-store' }, async (r) => readCopies(await r.json()));

/** L'adresse d'envoi donnée par Google ; si le navigateur la cache, on la refait avec le numéro d'envoi. */
function sessionUrl(r: Response): string | null {
  const given = r.headers.get('location');
  const id = r.headers.get('x-guploader-uploadid');
  if (given) return given.startsWith(`${API}/upload/drive/v3/files?`) ? given : null;
  return id ? `${API}/upload/drive/v3/files?uploadType=resumable&upload_id=${encodeURIComponent(id)}` : null;
}

/** Envoi en deux temps (le seul prévu par Google au-dessus de 5 Mo). Le fichier n'existe dans le Drive qu'une fois reçu en entier. */
export async function uploadCopy(token: string, json: string, about: { name: string; workouts: number; device: string }): Promise<DriveResult<string>> {
  const meta = { name: about.name, parents: [SPACE], mimeType: 'application/json', appProperties: { workouts: String(about.workouts), device: about.device } };
  const open = await call(token, `${API}/upload/drive/v3/files?uploadType=resumable&fields=id`, { method: 'POST', headers: { 'Content-Type': 'application/json; charset=UTF-8', 'X-Upload-Content-Type': 'application/json' }, body: JSON.stringify(meta) }, sessionUrl);
  if (!open.ok) return open;
  return call(token, open.value, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: json }, async (r) => {
    const id = ((await r.json()) as { id?: unknown }).id;
    return typeof id === 'string' && /^[\w-]{1,200}$/.test(id) ? id : null;
  }, 300_000);
}

export const downloadCopy = (token: string, id: string): Promise<DriveResult<string>> =>
  call(token, `${API}/drive/v3/files/${encodeURIComponent(id)}?alt=media`, { cache: 'no-store' }, async (r) => {
    const blob = await r.blob();
    return blob.size <= BACKUP_MAX_BYTES ? blob.text() : null;
  }, 300_000);

export const deleteCopy = (token: string, id: string): Promise<DriveResult<true>> => call(token, `${API}/drive/v3/files/${encodeURIComponent(id)}`, { method: 'DELETE' }, () => true as const);
