/**
 * Serveur d'amis : garde la carte et les dernières séances de chacun, et ne les donne qu'à ses amis.
 * Aucun compte ni adresse : chaque téléphone tire un secret au hasard, et son identité ici est l'empreinte de ce secret (sa « clé »).
 * La clé voyage dans le lien d'invitation : la connaître, c'est être invité. Rien d'autre que Node, pas de paquet à installer.
 */
import { createHash } from 'node:crypto';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import { relayLyfta } from './lyfta.ts';
import { openSite } from './site.ts';

export const BODY_MAX = 128 * 1024;
export const FRIENDS_MAX = 200;
export const LOG_MAX = 60;
/** Demandes par minute et par adresse. */
export const RATE_MAX = 120;

export interface Options {
  /** Fichier de la base ; « :memory: » pour les tests. */
  file: string;
  /** Seul site autorisé à appeler ce serveur depuis un navigateur. */
  origin: string;
  /** Dossier de l'appli construite, servie à la même adresse. */
  site?: string;
  /** Nombre de personnes au plus : le serveur est à toi, pas au monde entier. */
  peopleMax?: number;
  rateMax?: number;
  /** Adresse de Lyfta ; une autre pour les tests. */
  lyfta?: string;
  now?: () => number;
}

type Json = Record<string, unknown>;
const isObject = (x: unknown): x is Json => typeof x === 'object' && x !== null && !Array.isArray(x);
const TOKEN = /^[A-Za-z0-9_-]{43}$/;
const isKey = (x: unknown): x is string => typeof x === 'string' && TOKEN.test(x);

export const keyOf = (secret: string): string => createHash('sha256').update(secret).digest('base64url');

/** Une demande refusée, avec son code HTTP. */
class Refused extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export interface Reply {
  friends: { key: string; at: number; card?: unknown; log?: unknown }[];
}

export function openStore({ file, peopleMax = 500, now = Date.now }: Pick<Options, 'file' | 'peopleMax' | 'now'>) {
  const db = new DatabaseSync(file);
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA synchronous = NORMAL;
    CREATE TABLE IF NOT EXISTS person (key TEXT PRIMARY KEY, data TEXT NOT NULL, at INTEGER NOT NULL) WITHOUT ROWID;
    -- « a » accepte « b » (1) ou l'a retiré (0) ; on est amis quand les deux acceptent
    CREATE TABLE IF NOT EXISTS link (a TEXT NOT NULL, b TEXT NOT NULL, ok INTEGER NOT NULL, PRIMARY KEY (a, b)) WITHOUT ROWID;
    CREATE INDEX IF NOT EXISTS link_b ON link (b);
  `);
  const person = db.prepare('SELECT data, at FROM person WHERE key = ?');
  const people = db.prepare('SELECT count(*) AS n FROM person');
  const write = db.prepare('INSERT INTO person (key, data, at) VALUES (?, ?, ?) ON CONFLICT (key) DO UPDATE SET data = excluded.data, at = excluded.at');
  const say = db.prepare('INSERT INTO link (a, b, ok) VALUES (?, ?, ?) ON CONFLICT (a, b) DO UPDATE SET ok = excluded.ok');
  const invited = db.prepare('INSERT INTO link (a, b, ok) SELECT ?1, ?2, 1 WHERE (SELECT count(*) FROM link WHERE a = ?1 AND ok = 1) < ?3 ON CONFLICT (a, b) DO NOTHING');
  const friends = db.prepare('SELECT p.key, p.data, p.at FROM link mine JOIN link theirs ON theirs.a = mine.b AND theirs.b = mine.a AND theirs.ok = 1 JOIN person p ON p.key = mine.b WHERE mine.a = ? AND mine.ok = 1 ORDER BY p.key');
  const forget = [db.prepare('DELETE FROM person WHERE key = ?'), db.prepare('DELETE FROM link WHERE a = ?'), db.prepare('DELETE FROM link WHERE b = ?')];

  function atomic<T>(work: () => T): T {
    db.exec('BEGIN IMMEDIATE');
    try {
      const out = work();
      db.exec('COMMIT');
      return out;
    } catch (e) {
      db.exec('ROLLBACK');
      throw e;
    }
  }

  return {
    /** Dépose ma carte et mes séances, dit qui sont mes amis, et rapporte les leurs (sans répéter ce que j'ai déjà). */
    sync(me: string, body: unknown): Reply {
      if (!isObject(body) || !isObject(body.card) || !Array.isArray(body.log) || body.log.length > LOG_MAX || !body.log.every(isObject)) throw new Refused(400, 'card or log');
      const known = body.friends;
      const drop = body.drop;
      if (!isObject(known) || !Array.isArray(drop) || Object.keys(known).length > FRIENDS_MAX || drop.length > FRIENDS_MAX || !drop.every(isKey) || !Object.keys(known).every(isKey)) throw new Refused(400, 'friends');
      const data = JSON.stringify({ card: body.card, log: body.log });
      return atomic(() => {
        const before = person.get(me) as { data: string; at: number } | undefined;
        if (!before && (people.get() as { n: number }).n >= peopleMax) throw new Refused(507, 'full');
        // la date ne bouge que si quelque chose a changé : les amis ne rechargent rien pour rien
        if (before?.data !== data) write.run(me, data, Math.max(now(), (before?.at ?? 0) + 1));
        for (const k of Object.keys(known)) {
          if (k === me || drop.includes(k)) continue;
          say.run(me, k, 1);
          // il m'a donné son lien : il m'accepte, sauf s'il m'a retiré depuis
          invited.run(k, me, FRIENDS_MAX);
        }
        for (const k of drop) if (k !== me) say.run(me, k, 0);
        return {
          friends: (friends.all(me) as { key: string; data: string; at: number }[]).map((f) => (known[f.key] === f.at ? { key: f.key, at: f.at } : { key: f.key, at: f.at, ...(JSON.parse(f.data) as { card: unknown; log: unknown }) })),
        };
      });
    },
    /** Efface tout ce que le serveur sait de moi. */
    leave(me: string): void {
      atomic(() => forget.forEach((q) => q.run(me)));
    },
    close: (): void => db.close(),
  };
}

async function readBody(req: IncomingMessage): Promise<unknown> {
  const parts: Buffer[] = [];
  let size = 0;
  for await (const part of req as AsyncIterable<Buffer>) {
    size += part.length;
    if (size > BODY_MAX) throw new Refused(413, 'too large');
    parts.push(part);
  }
  try {
    return JSON.parse(Buffer.concat(parts).toString('utf8'));
  } catch {
    throw new Refused(400, 'not JSON');
  }
}

/** L'adresse du téléphone : derrière un relais local (Caddy, nginx), c'est la dernière que lui a notée. */
function addressOf(req: IncomingMessage): string {
  const direct = (req.socket.remoteAddress ?? '').replace(/^::ffff:/, '');
  const near = /^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|::1$|f[cd])/.test(direct);
  const forwarded = String(req.headers['x-forwarded-for'] ?? '').split(',').at(-1)!.trim();
  return near && forwarded !== '' ? forwarded : direct;
}

export function createFriendsServer(options: Options): Server {
  const site = options.site ? openSite(options.site) : null;
  const store = openStore(options);
  const now = options.now ?? Date.now;
  const seen = new Map<string, number>();
  let minute = 0;

  const tooMany = (who: string): boolean => {
    const m = Math.floor(now() / 60_000);
    if (m !== minute) {
      minute = m;
      seen.clear();
    }
    const n = (seen.get(who) ?? 0) + 1;
    seen.set(who, n);
    return n > (options.rateMax ?? RATE_MAX);
  };

  async function handle(req: IncomingMessage): Promise<unknown> {
    const path = (req.url ?? '').split('?')[0];
    if (req.method === 'GET' && path === '/health') return { ok: true };
    if (path !== '/v1/sync' && path !== '/v1/leave' && path !== '/v1/lyfta') throw new Refused(404, 'not found');
    if (req.method !== 'POST') throw new Refused(405, 'method');
    if (tooMany(addressOf(req))) throw new Refused(429, 'slow down');
    if (path === '/v1/lyfta') {
      const r = await relayLyfta(req.headers.authorization, await readBody(req), options.lyfta);
      if (r.status !== 200) throw new Refused(r.status, r.body.error);
      return r.body;
    }
    const secret = /^Bearer ([A-Za-z0-9_-]{43})$/.exec(req.headers.authorization ?? '')?.[1];
    if (!secret) throw new Refused(401, 'secret');
    const me = keyOf(secret);
    if (path === '/v1/sync') return store.sync(me, await readBody(req));
    store.leave(me);
    return { ok: true };
  }

  const answer = (res: ServerResponse, status: number, body?: unknown): void => {
    res.writeHead(status, {
      'Access-Control-Allow-Origin': options.origin,
      Vary: 'Origin',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      ...(body !== undefined && { 'Content-Type': 'application/json; charset=utf-8' }),
    });
    res.end(body === undefined ? undefined : JSON.stringify(body));
  };

  const server = createServer({ requestTimeout: 15_000, headersTimeout: 10_000 }, (req, res) => {
    if (site?.(req, res, (req.url ?? '').split('?')[0]!)) return;
    if (req.method === 'OPTIONS') {
      res.setHeader('Access-Control-Allow-Methods', 'POST');
      res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
      res.setHeader('Access-Control-Max-Age', '86400');
      answer(res, 204);
      return;
    }
    handle(req).then(
      (body) => answer(res, 200, body),
      (e: unknown) => {
        // le téléphone a raccroché au milieu de son envoi : personne à qui répondre
        if (!(e instanceof Refused) && req.destroyed && !req.complete) return;
        const status = e instanceof Refused ? e.status : 500;
        if (status === 500) process.stderr.write(`${e instanceof Error ? e.stack : String(e)}\n`);
        // un envoi trop gros n'est pas lu jusqu'au bout : on raccroche
        if (status === 413) res.setHeader('Connection', 'close');
        answer(res, status, { error: e instanceof Refused ? e.message : 'server' });
      },
    );
  });
  server.on('close', () => store.close());
  return server;
}
