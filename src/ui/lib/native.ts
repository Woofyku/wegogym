/**
 * Le lien avec l'appli Android : elle affiche ce site, et reçoit par un port privé de quoi remplir ses widgets.
 * Dans un navigateur, rien de tout ça ne se passe.
 */
import type { WidgetState } from '../../domain/widget';

export const ANDROID_APP = 'wf.woofyku.wegogym';
const HELLO = 'wegogym:widgets';
/** Les couleurs du moment : les widgets prennent celles de l'appli. */
const COLORS = { bg: '--bg', card: '--card', ink: '--ink', soft: '--soft', line: '--line', accent: '--play', done: '--done', on: '--on' } as const;

let port: MessagePort | null = null;
let last: string | null = null;

/** Chrome donne cette origine aux messages d'une appli dont le lien avec le site est vérifié. Aucune page web ne peut la prendre. */
const fromApp = (origin: string): boolean => origin.startsWith('android-app://') && origin.endsWith(`/${ANDROID_APP}`);

/** À appeler avant le premier affichage : l'appli Android peut saluer très tôt. */
export function listenToApp(): void {
  window.addEventListener('message', (e) => {
    if (e.data !== HELLO || !fromApp(e.origin) || !e.ports[0]) return;
    port = e.ports[0];
    port.start();
    if (last) port.postMessage(last);
  });
}

/** Ouvert dans l'appli Android, et pas dans le navigateur. */
export const inApp = (): boolean => port !== null || document.referrer.startsWith(`android-app://${ANDROID_APP}`);

export function tellWidgets(state: WidgetState): void {
  const css = getComputedStyle(document.documentElement);
  const colors = Object.fromEntries(Object.entries(COLORS).map(([k, v]) => [k, css.getPropertyValue(v).trim()]));
  const text = JSON.stringify({ ...state, colors });
  if (text === last) return;
  last = text;
  port?.postMessage(text);
}
