// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { WidgetState } from '../../src/domain/widget';

const STATE = { v: 1, lang: 'en', today: '2026-03-04', active: null, next: [], week: { start: '2026-03-02', days: [], done: 0, goal: 0 }, food: { kcal: 12, protein: 1, kcalGoal: null, proteinGoal: null } } satisfies WidgetState;
const fakePort = () => ({ start: vi.fn(), postMessage: vi.fn() }) as unknown as MessagePort;
const hello = (origin: string, port: MessagePort, data = 'wegogym:widgets') => {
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
    hello('android-app://gym.woofyku.wf/wf.woofyku.wegogym', port);
    expect(n.inApp()).toBe(true);
    n.tellWidgets(STATE);
    n.tellWidgets({ ...STATE, today: '2026-03-05' });
    const sent = vi.mocked(port.postMessage).mock.calls.map(([x]) => JSON.parse(x as unknown as string));
    expect(sent.map((x) => x.today)).toEqual(['2026-03-04', '2026-03-05']);
    expect(Object.keys(sent[0].colors)).toEqual(['bg', 'card', 'ink', 'soft', 'line', 'accent', 'done', 'on']);
  });
  it.each([
    ['une page web', 'https://evil.example', 'wegogym:widgets'],
    ['une page qui imite le nom', 'https://evil.example/wf.woofyku.wegogym', 'wegogym:widgets'],
    ['une autre appli', 'android-app://gym.woofyku.wf/com.evil', 'wegogym:widgets'],
    ['un autre message', 'android-app://gym.woofyku.wf/wf.woofyku.wegogym', 'coucou'],
  ])('%s n’obtient rien', async (_, origin, data) => {
    const n = await import('../../src/ui/lib/native');
    n.listenToApp();
    n.tellWidgets(STATE);
    const port = fakePort();
    hello(origin, port, data);
    expect(port.postMessage).not.toHaveBeenCalled();
    expect(n.inApp()).toBe(false);
  });
});
