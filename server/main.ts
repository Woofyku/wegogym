/** Démarrage : `node main.ts` (Node 24, ou 22.18 et plus). Réglages par variables d'environnement. */
import { createFriendsServer } from './friends.ts';

const { DATA = './friends.db', ORIGIN = 'https://gym.woofyku.wf', SITE = '', PORT = '8787', HOST = '0.0.0.0', PEOPLE_MAX = '500' } = process.env;

const server = createFriendsServer({ file: DATA, origin: ORIGIN, site: SITE, peopleMax: Number(PEOPLE_MAX) || 500 });
server.listen(Number(PORT), HOST, () => {
  const at = server.address();
  process.stdout.write(`Friends server on ${HOST}:${typeof at === 'object' ? at?.port : PORT} for ${ORIGIN}\n`);
});

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    server.close(() => process.exit(0));
    server.closeAllConnections();
  });
}
