/**
 * Le lien avec l'appli Android : elle affiche ce site, et reçoit par un port privé de quoi remplir ses widgets.
 * Dans un navigateur, rien de tout ça ne se passe.
 */
import type { WidgetState } from '../../domain/widget';

export const ANDROID_APP = 'wf.woofyku.wegogym';
/** Les couleurs du moment : les widgets prennent celles de l'appli. */
const COLORS = { bg: '--bg', card: '--card', ink: '--ink', soft: '--soft', line: '--line', accent: '--play', done: '--done', on: '--on' } as const;

let port: MessagePort | null = null;
let last: string | null = null;

/** Chrome donne cette origine aux messages d'une appli dont le lien avec ce site est vérifié : aucune page web ne peut la prendre. Les Chrome récents n'y mettent plus le nom de l'appli. */
const fromApp = (origin: string): boolean => [`android-app://${location.host}`, `android-app://${location.host}/${ANDROID_APP}`].includes(origin);

const send = () => { if (last) port?.postMessage(last); };

/** À appeler avant le premier affichage. Chrome donne d'abord le port, avec un message vide ; l'appli parle ensuite par ce port, et chaque salut demande l'état du moment. */
export function listenToApp(): void {
  window.addEventListener('message', (e) => {
    if (!fromApp(e.origin) || !e.ports[0]) return;
    port?.close();
    port = e.ports[0];
    port.onmessage = send; // démarre aussi le port
    send();
  });
}

/** Ouvert dans l'appli Android, et pas dans le navigateur. */
export const inApp = (): boolean => port !== null || document.referrer.startsWith(`android-app://${ANDROID_APP}`);

/** La mise en ligne abrège « #111111 » en « #111 » ; les widgets ne lisent que la forme longue. */
const longHex = (c: string): string => c.trim().replace(/^#(.)(.)(.)$/, '#$1$1$2$2$3$3');

export function tellWidgets(state: WidgetState): void {
  const css = getComputedStyle(document.documentElement);
  const colors = Object.fromEntries(Object.entries(COLORS).map(([k, v]) => [k, longHex(css.getPropertyValue(v))]));
  const text = JSON.stringify({ ...state, colors });
  if (text === last) return;
  last = text;
  send();
}
