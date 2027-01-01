// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { WidgetState } from '../../src/domain/widget';

const STATE = { v: 1, lang: 'en', today: '2026-03-04', active: null, next: [], week: { start: '2026-03-02', days: [], done: 0, goal: 0 }, food: { kcal: 12, protein: 1, kcalGoal: null, proteinGoal: null } } satisfies WidgetState;
const APP = `android-app://${location.host}/wf.woofyku.wegogym`;
const fakePort = () => ({ close: vi.fn(), postMessage: vi.fn(), onmessage: null }) as unknown as MessagePort;
const hello = (origin: string, port: MessagePort, data = '') => {
  const e = new MessageEvent('message', { data, origin });
  Object.defineProperty(e, 'ports', { value: [port] });
  window.dispatchEvent(e);
};

describe('lien avec l’appli Android', () => {
  beforeEach(() => vi.resetModules());
  it('l’appli salue avant ou après les données : elle les reçoit, une seule fois chacune', async () => {
    const n = await import('../../src/ui/lib/native');
    n.listenToApp();
    n.tellWidgets(STATE);
    const port = fakePort();
    hello(APP, port);
    expect(n.inApp()).toBe(true);
    n.tellWidgets(STATE);
    n.tellWidgets({ ...STATE, today: '2026-03-05' });
    const sent = vi.mocked(port.postMessage).mock.calls.map(([x]) => JSON.parse(x as unknown as string));
    expect(sent.map((x) => x.today)).toEqual(['2026-03-04', '2026-03-05']);
    // un salut de l'appli redemande l'état ; une page rechargée donne un nouveau port
    port.onmessage!(new MessageEvent('message', { data: 'wegogym:widgets' }));
    expect(vi.mocked(port.postMessage)).toHaveBeenCalledTimes(3);
    const next = fakePort();
    hello(APP, next);
    expect(port.close).toHaveBeenCalled();
    expect(vi.mocked(next.postMessage)).toHaveBeenCalledTimes(1);
    expect(Object.keys(sent[0].colors)).toEqual(['bg', 'card', 'ink', 'soft', 'line', 'accent', 'done', 'on']);
  });
  it('Chrome récent : l’origine ne porte plus le nom de l’appli', async () => {
    const n = await import('../../src/ui/lib/native');
    n.listenToApp();
    n.tellWidgets(STATE);
    const port = fakePort();
    hello(`android-app://${location.host}`, port);
    expect(n.inApp()).toBe(true);
    expect(port.postMessage).toHaveBeenCalled();
  });
  it('les couleurs partent toujours en six chiffres, même abrégées par la mise en ligne', async () => {
    const n = await import('../../src/ui/lib/native');
    document.documentElement.style.setProperty('--ink', '#1a2');
    document.documentElement.style.setProperty('--card', ' #fbf8f1');
    n.listenToApp();
    n.tellWidgets(STATE);
    const port = fakePort();
    hello(APP, port);
    expect(JSON.parse(vi.mocked(port.postMessage).mock.calls.at(-1)![0] as unknown as string).colors).toMatchObject({ ink: '#11aa22', card: '#fbf8f1' });
    document.documentElement.removeAttribute('style');
  });
  it.each([
    ['une page web', 'https://evil.example'],
    ['une page qui imite le nom', 'https://evil.example/wf.woofyku.wegogym'],
    ['une appli liée à un autre site', 'android-app://evil.example'],
    ['une autre appli', `android-app://${location.host}/com.evil`],
  ])('%s n’obtient rien', async (_, origin) => {
    const n = await import('../../src/ui/lib/native');
    n.listenToApp();
    n.tellWidgets(STATE);
    const port = fakePort();
    hello(origin, port, 'wegogym:widgets');
    expect(port.postMessage).not.toHaveBeenCalled();
    expect(n.inApp()).toBe(false);
  });
});
