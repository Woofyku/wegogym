/** Accueil à la main : quels blocs, dans quel ordre. Fonctions pures. */
export const HOME_BLOCKS = ['week', 'consistency', 'rank', 'stuck', 'meals', 'run', 'body', 'muscles', 'balance', 'goals', 'last'] as const;
export type HomeBlock = (typeof HOME_BLOCKS)[number];
export const HOME_BLOCK_LABEL = {
  stuck: 'Stuck exercises',
  week: 'This week',
  consistency: 'Consistency',
  rank: 'My grades',
  meals: 'Meals',
  muscles: 'Muscles',
  balance: 'Push and pull',
  run: 'Running',
  goals: 'Goals',
  body: 'Body weight',
  last: 'Last workout',
} as const satisfies Record<HomeBlock, string>;

export interface HomeLayout {
  order: HomeBlock[];
  hidden: HomeBlock[];
}

const known = (x: unknown): HomeBlock[] => (Array.isArray(x) ? HOME_BLOCKS.filter((b) => x.includes(b)) : []);

/** Relit un choix enregistré : blocs inconnus ignorés, blocs nouveaux rangés à leur place d'origine. */
export function readLayout(x: unknown): HomeLayout {
  const o = (typeof x === 'object' && x !== null ? x : {}) as { order?: unknown; hidden?: unknown };
  const saved = Array.isArray(o.order) ? o.order : [];
  const order = known(saved).sort((a, b) => saved.indexOf(a) - saved.indexOf(b));
  HOME_BLOCKS.forEach((b, i) => {
    if (order.includes(b)) return;
    const before = i === 0 ? -1 : order.indexOf(HOME_BLOCKS[i - 1]!);
    order.splice(before + 1, 0, b);
  });
  return { order, hidden: known(o.hidden) };
}

export function moveBlock(l: HomeLayout, id: HomeBlock, to: number): HomeLayout {
  const order = l.order.filter((b) => b !== id);
  order.splice(Math.max(0, Math.min(order.length, to)), 0, id);
  return { ...l, order };
}

export const toggleBlock = (l: HomeLayout, id: HomeBlock): HomeLayout => ({ ...l, hidden: l.hidden.includes(id) ? l.hidden.filter((b) => b !== id) : [...l.hidden, id] });

export const isDefaultLayout = (l: HomeLayout): boolean => l.hidden.length === 0 && l.order.every((b, i) => b === HOME_BLOCKS[i]);
