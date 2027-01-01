/** L'appel à Claude, réseau simulé : ce qui part, et ce qu'on fait de chaque réponse. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { analyzeMeal, checkKey, looksLikeKey } from '../../src/data/claude';
import { findProduct, productPhoto } from '../../src/data/openfoodfacts';
import { HTML, JPEG, b64 } from '../helpers/images';

const KEY = `sk-ant-${'k'.repeat(30)}`;
const GOOD = { is_food: true, short_name: 'Skyr', foods: [{ name: 'skyr', is_fruit_or_vegetable: false, grams: 150, per_100g: { kcal: 60, protein: 10, carbs: 4, fat: 0.2 } }], contains: { protein: true, vegetables: false, carbs: false, drink: false }, protein_sources: ['dairy'], cooking: [], size: 'light', origin: null, question: null };
const message = (o: object) => ({ id: 'msg_1', type: 'message', role: 'assistant', model: 'claude-sonnet-5-6', stop_reason: 'end_turn', stop_sequence: null, usage: { input_tokens: 1, output_tokens: 1 }, content: [{ type: 'text', text: JSON.stringify(GOOD) }], ...o });
const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'x-should-retry': 'false' } });
const net = (r: () => Response | Promise<Response>) => {
  const spy = vi.fn(async (_url: unknown, _init?: RequestInit) => r());
  vi.stubGlobal('fetch', spy);
  return spy;
};
const run = (photo = JPEG) => analyzeMeal({ key: KEY, model: 'claude-sonnet-5-6', photo, lang: 'fr', usual: ['Skyr'] });
afterEach(() => vi.unstubAllGlobals());

describe('analyse d’une photo', () => {
  it('n’envoie que la photo et la consigne, à Anthropic, avec la clé en en-tête', async () => {
    const spy = net(() => reply(200, message({})));
    expect(await run()).toMatchObject({ ok: true, value: { tags: ['protein'], detail: { sources: ['dairy'], size: 'light' } } });
    expect(spy).toHaveBeenCalledTimes(1);
    const [url, init] = spy.mock.calls[0]!;
    expect(String(url)).toBe('https://api.anthropic.com/v1/messages');
    expect(new Headers(init!.headers).get('authorization')).toBe(`Bearer ${KEY}`);
    const body = JSON.parse(String(init!.body));
    expect(body.model).toBe('claude-sonnet-5-6');
    expect(body.messages).toHaveLength(1);
    expect(body.messages[0].content[0].source).toEqual({ type: 'base64', media_type: 'image/jpeg', data: b64(JPEG) });
    expect(Object.keys(body).sort()).toEqual(['max_tokens', 'messages', 'model', 'output_config', 'system']);
    expect(String(init!.body)).not.toContain(KEY);
  });
  it.each([
    [401, { type: 'error', error: { type: 'authentication_error', message: 'x' } }, 'key'],
    [403, { type: 'error', error: { type: 'permission_error', message: 'x' } }, 'key'],
    [402, { type: 'error', error: { type: 'billing_error', message: 'x' } }, 'credit'],
    [429, { type: 'error', error: { type: 'rate_limit_error', message: 'x' } }, 'busy'],
    [529, { type: 'error', error: { type: 'overloaded_error', message: 'x' } }, 'busy'],
    [400, { type: 'error', error: { type: 'invalid_request_error', message: 'x' } }, 'failed'],
    [200, message({ stop_reason: 'refusal', content: [] }), 'failed'],
    [200, message({ stop_reason: 'schema_enforcement_failed', content: [{ type: 'text', text: '{"is_f' }] }), 'failed'],
    [200, message({ content: [{ type: 'text', text: '{"is_food":"oui"}' }] }), 'failed'],
    [200, message({ content: [{ type: 'text', text: JSON.stringify({ ...GOOD, is_food: false }) }] }), 'no-food'],
  ])('réponse %i → %#', async (status, body, why) => {
    net(() => reply(status, body));
    const r = await run();
    expect(r).toMatchObject({ ok: false, why });
    expect(JSON.stringify(r)).not.toContain(KEY);
  });
  it('la demande respecte ce que l’API accepte : objets fermés, tout obligatoire, aucun mot-clé de taille', async () => {
    const spy = net(() => reply(200, message({})));
    await run();
    const { format, effort } = JSON.parse(String(spy.mock.calls[0]![1]!.body)).output_config;
    expect([format.type, effort]).toEqual(['json_schema', 'low']);
    const seen: string[] = [];
    const walk = (x: unknown): void => {
      if (Array.isArray(x)) return x.forEach(walk);
      if (typeof x !== 'object' || x === null) return;
      const o = x as Record<string, unknown>;
      if (o.type === 'object') {
        expect(o.additionalProperties).toBe(false);
        expect(o.required).toEqual(Object.keys(o.properties as object));
        Object.values(o.properties as object).forEach(walk);
      }
      seen.push(...Object.keys(o));
      walk([o.items, o.anyOf, o.$defs && Object.values(o.$defs as object)]);
    };
    walk(format.schema);
    expect([...new Set(seen)].filter((k) => !['type', 'properties', 'required', 'additionalProperties', 'items', 'anyOf', 'enum', '$schema', '$defs', '$ref', 'description'].includes(k))).toEqual([]);
  });
  it('refus inattendu : la raison du service est montrée', async () => {
    net(() => reply(400, { type: 'error', error: { type: 'invalid_request_error', message: 'bad schema' } }));
    expect(await run()).toMatchObject({ ok: false, why: 'failed', detail: expect.stringContaining('bad schema') });
  });
  it('sans réseau ; et un fichier qui n’est pas une image ne part jamais', async () => {
    net(() => Promise.reject(new TypeError('Failed to fetch')));
    expect(await run()).toEqual({ ok: false, why: 'offline' });
    const spy = net(() => reply(200, message({})));
    expect(await run(HTML)).toEqual({ ok: false, why: 'failed' });
    expect(spy).not.toHaveBeenCalled();
  });
  it('vérifier la clé ne dépense rien', async () => {
    const spy = net(() => reply(200, { id: 'claude-sonnet-5-6', type: 'model' }));
    expect(await checkKey(KEY, 'claude-sonnet-5-6')).toEqual({ ok: true, value: true });
    expect(String(spy.mock.calls[0]![0])).toBe('https://api.anthropic.com/v1/models/claude-sonnet-5-6');
    expect([KEY, 'sk-ant-court', 'AIzaSyxxxxxxxxxxxxxxxxxxxxxxx', `${KEY}\nX: y`].map(looksLikeKey)).toEqual([true, false, false, false]);
  });
});

describe('Open Food Facts', () => {
  const CODE = '3017620422003';
  it('n’envoie que le numéro, sans cookie ni adresse de provenance', async () => {
    const spy = net(() => reply(200, { product: { product_name: 'Skyr' } }));
    expect(await findProduct(CODE, 'fr')).toMatchObject({ ok: true, found: { product: { name: 'Skyr', barcode: CODE } } });
    const [url, init] = spy.mock.calls[0]!;
    expect(String(url)).toMatch(/^https:\/\/world\.openfoodfacts\.org\/api\/v2\/product\/3017620422003\.json\?fields=[\w,]+$/);
    expect(init).toMatchObject({ credentials: 'omit', referrerPolicy: 'no-referrer' });
  });
  it('inconnu, panne, page d’erreur, hors ligne', async () => {
    const why = async (r: () => Response | Promise<Response>) => (net(r), findProduct(CODE, 'fr'));
    expect(await why(() => reply(404, {}))).toEqual({ ok: false, why: 'unknown' });
    expect(await why(() => reply(200, { status: 0 }))).toEqual({ ok: false, why: 'unknown' });
    expect(await why(() => reply(503, {}))).toEqual({ ok: false, why: 'offline' });
    expect(await why(() => new Response('<html>'))).toEqual({ ok: false, why: 'offline' });
    expect(await why(() => Promise.reject(new TypeError('x')))).toEqual({ ok: false, why: 'offline' });
  });
  it('une photo d’un autre serveur n’est jamais demandée', async () => {
    const spy = net(() => new Response('x'));
    expect(await productPhoto('https://evil.example/a.jpg')).toBeNull();
    expect(spy).not.toHaveBeenCalled();
  });
});
