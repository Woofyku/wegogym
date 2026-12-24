/** Faux Google Drive en mémoire : mêmes adresses et mêmes réponses que le vrai, pour les seuls appels de l'appli. */
export interface FakeFile { id: string; createdTime: string; appProperties: Record<string, string>; body: string }
export interface FakeDrive { files: FakeFile[]; calls: string[]; fail: { status: number; body: string } | null }

export const fakeDrive = (files: FakeFile[] = []): FakeDrive => ({ files, calls: [], fail: null });

type Reply = { status: number; json?: unknown; text?: string; headers?: Record<string, string> };
let seq = 0;
const pending = new Map<string, { appProperties: Record<string, string> }>();

export function answerDrive(d: FakeDrive, r: { method: string; url: string; auth: string | null; body: string | null }): Reply {
  const u = new URL(r.url);
  d.calls.push(`${r.method} ${u.pathname}`);
  if (u.origin !== 'https://www.googleapis.com') return { status: 599 };
  if (!r.auth?.startsWith('Bearer ya29.')) return { status: 401, json: { error: { status: 'UNAUTHENTICATED' } } };
  if (d.fail) return { status: d.fail.status, text: d.fail.body };
  if (u.pathname === '/drive/v3/about') return { status: 200, json: { user: { emailAddress: 'athlete@example.com' } } };
  if (u.pathname === '/upload/drive/v3/files' && r.method === 'POST') {
    const meta = JSON.parse(r.body ?? '{}') as { parents: string[]; appProperties: Record<string, string> };
    if (meta.parents[0] !== 'appDataFolder') return { status: 400 };
    const up = `up${++seq}`;
    pending.set(up, meta);
    return { status: 200, headers: { location: `https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&upload_id=${up}` } };
  }
  if (u.pathname === '/upload/drive/v3/files' && r.method === 'PUT') {
    const meta = pending.get(u.searchParams.get('upload_id') ?? '');
    if (!meta) return { status: 404 };
    const id = `file${++seq}`;
    d.files.push({ id, createdTime: new Date(Date.now() + seq).toISOString(), appProperties: meta.appProperties, body: r.body ?? '' });
    return { status: 200, json: { id } };
  }
  if (u.pathname === '/drive/v3/files') return u.searchParams.get('spaces') === 'appDataFolder' ? { status: 200, json: { files: d.files.map(({ body: _b, ...f }) => f) } } : { status: 400 };
  const id = u.pathname.split('/').pop();
  const file = d.files.find((f) => f.id === id);
  if (!file) return { status: 404 };
  if (r.method === 'DELETE') {
    d.files = d.files.filter((f) => f !== file);
    return { status: 204 };
  }
  return { status: 200, text: file.body };
}
