/** L'appli elle-même : ses fichiers, relevés une fois au démarrage. Seul un chemin de cette liste est servi, rien d'autre du disque. */
import { createHash } from 'node:crypto';
import { createReadStream, readdirSync, readFileSync, statSync } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { extname, join, relative, sep } from 'node:path';

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8', '.txt': 'text/plain; charset=utf-8', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.bin': 'application/octet-stream', '.apk': 'application/vnd.android.package-archive',
};

/** Le nom des fichiers d'« assets » change avec leur contenu : gardés un an. Le reste est revérifié à chaque fois, sinon une mise à jour n'arriverait pas (Cloudflare compris). */
const cacheOf = (path: string): string => (path.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache, no-transform');

export type Site = (req: IncomingMessage, res: ServerResponse, path: string) => boolean;

/** Rend de quoi servir le dossier ; faux quand le chemin n'est pas un fichier de l'appli. */
export function openSite(dir: string): Site {
  const files = new Map<string, { file: string; type: string; size: number; tag: string }>();
  for (const e of readdirSync(dir, { recursive: true, withFileTypes: true })) {
    if (!e.isFile()) continue;
    const file = join(e.parentPath, e.name);
    const path = `/${relative(dir, file).split(sep).join('/')}`;
    files.set(path, { file, type: TYPES[extname(e.name)] ?? 'application/octet-stream', size: statSync(file).size, tag: `"${createHash('sha256').update(readFileSync(file)).digest('base64url').slice(0, 22)}"` });
  }
  const home = files.get('/index.html');
  if (!home) throw new Error(`${dir}: index.html is missing`);
  files.set('/', home);

  return (req, res, path) => {
    const found = files.get(path);
    if (!found || (req.method !== 'GET' && req.method !== 'HEAD')) return false;
    const headers = {
      'Content-Type': found.type,
      'Cache-Control': cacheOf(path),
      ETag: found.tag,
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
      // le reste de la CSP est dans la page ; ceci ne marche qu'en en-tête
      'Content-Security-Policy': "frame-ancestors 'none'",
    };
    // Cloudflare affaiblit l'étiquette (« W/ ») quand il compresse
    const known = String(req.headers['if-none-match'] ?? '').split(',').some((t) => t.trim().replace(/^W\//, '') === found.tag);
    if (known) {
      res.writeHead(304, headers).end();
      return true;
    }
    res.writeHead(200, { ...headers, 'Content-Length': found.size });
    if (req.method === 'HEAD') res.end();
    else createReadStream(found.file).on('error', () => res.destroy()).pipe(res);
    return true;
  };
}
