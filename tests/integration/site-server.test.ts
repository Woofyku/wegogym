// @vitest-environment node
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { request, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createFriendsServer } from '../../server/friends';

let root = '';
let server: Server;
let port = 0;
beforeEach(async () => {
  root = mkdtempSync(join(tmpdir(), 'site-'));
  const site = join(root, 'site');
  mkdirSync(join(site, 'assets'), { recursive: true });
  writeFileSync(join(root, 'friends.db.txt'), 'secret');
  writeFileSync(join(site, 'index.html'), '<!doctype html><title>WE GO GYM</title>');
  writeFileSync(join(site, 'sw.js'), 'self');
  writeFileSync(join(site, 'manifest.webmanifest'), '{}');
  mkdirSync(join(site, '.well-known'));
  writeFileSync(join(site, '.well-known', 'assetlinks.json'), '[]');
  writeFileSync(join(site, 'wegogym.apk'), 'PK');
  writeFileSync(join(site, 'assets', 'index-abc.js'), 'let a');
  server = createFriendsServer({ file: ':memory:', origin: 'https://gym.example', site, rateMax: 3 });
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  port = (server.address() as AddressInfo).port;
});
afterEach(async () => {
  await new Promise<void>((done) => { server.close(() => done()); server.closeAllConnections(); });
  rmSync(root, { recursive: true });
});

/** Le chemin part tel quel : fetch simplifierait les « .. » avant de l'envoyer. */
const ask = (path: string, { method = 'GET', headers = {} }: { method?: string; headers?: Record<string, string> } = {}) =>
  new Promise<{ status: number; headers: Record<string, string>; body: string }>((ok, no) => {
    const r = request({ port, path, method, headers, host: '127.0.0.1' }, (res) => {
      let body = '';
      res.on('data', (d) => { body += String(d); }).on('end', () => ok({ status: res.statusCode!, headers: res.headers as Record<string, string>, body }));
    });
    r.on('error', no).end();
  });

describe('l’appli servie par le serveur d’amis', () => {
  it('l’accueil, les fichiers et leur type', async () => {
    for (const path of ['/', '/index.html', '/?x=1']) expect(await ask(path)).toMatchObject({ status: 200, body: expect.stringContaining('WE GO GYM'), headers: { 'content-type': 'text/html; charset=utf-8', 'x-content-type-options': 'nosniff', 'content-security-policy': "frame-ancestors 'none'" } });
    expect((await ask('/assets/index-abc.js')).headers['content-type']).toContain('text/javascript');
    expect((await ask('/manifest.webmanifest')).headers['content-type']).toContain('application/manifest+json');
    // Android vérifie le lien avec l'appli à cette adresse, et refuse un autre type
    expect(await ask('/.well-known/assetlinks.json')).toMatchObject({ status: 200, headers: { 'content-type': 'application/json; charset=utf-8' } });
    expect((await ask('/wegogym.apk')).headers['content-type']).toBe('application/vnd.android.package-archive');
    expect(await ask('/', { method: 'HEAD' })).toMatchObject({ status: 200, body: '' });
  });
  it('une mise à jour arrive : la page et le service worker sont revérifiés, seuls les fichiers au nom daté sont gardés', async () => {
    for (const path of ['/', '/sw.js', '/manifest.webmanifest']) expect((await ask(path)).headers['cache-control']).toContain('no-cache');
    expect((await ask('/assets/index-abc.js')).headers['cache-control']).toContain('immutable');
    const { etag } = (await ask('/sw.js')).headers;
    for (const known of [etag!, `W/${etag}`, `"x", ${etag}`]) expect(await ask('/sw.js', { headers: { 'If-None-Match': known } })).toMatchObject({ status: 304, body: '' });
    expect((await ask('/sw.js', { headers: { 'If-None-Match': '"x"' } })).status).toBe(200);
  });
  it('rien ne sort du dossier', async () => {
    for (const path of ['/../friends.db.txt', '/%2e%2e/friends.db.txt', '/assets/../../friends.db.txt', '//index.html', '/assets', '/assets/', '/..\\friends.db.txt', '/__proto__']) {
      const r = await ask(path);
      expect(r.status, path).toBe(404);
      expect(r.body).not.toContain('secret');
    }
  });
  it('le serveur d’amis reste là, et charger l’appli ne compte pas dans sa limite', async () => {
    for (let i = 0; i < 20; i++) expect((await ask('/')).status).toBe(200);
    expect((await ask('/health')).body).toBe('{"ok":true}');
    expect((await ask('/v1/sync', { method: 'POST' })).status).toBe(401);
    expect((await ask('/', { method: 'POST' })).status).toBe(404);
  });
  it('un dossier sans appli : le serveur refuse de démarrer', () => {
    expect(() => createFriendsServer({ file: ':memory:', origin: 'https://gym.example', site: join(root, 'site', 'assets') })).toThrow('index.html');
  });
  it('les carnets entrent dans l’image : la construction les lit', () => {
    expect(readFileSync('.dockerignore', 'utf8')).not.toMatch(/^(fixtures|src|public|server)/m);
  });
});
