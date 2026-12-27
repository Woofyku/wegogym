import { describe, expect, it } from 'vitest';
import { HOME_BLOCKS, isDefaultLayout, moveBlock, readLayout, toggleBlock } from '../../src/domain/home-layout';

describe('accueil à la main', () => {
  it('sans choix, ou avec un choix illisible : l’ordre d’origine, tout visible', () => {
    for (const x of [null, undefined, 'x', 3, [], { order: 'x', hidden: 4 }]) expect(readLayout(x)).toEqual({ order: [...HOME_BLOCKS], hidden: [] });
  });
  it('déplacer, masquer, réafficher ; survit à une relecture', () => {
    const start = readLayout(null);
    const moved = moveBlock(start, 'meals', 0);
    expect(moved.order.slice(0, 2)).toEqual(['meals', 'week']);
    expect(moveBlock(moved, 'meals', 99).order.at(-1)).toBe('meals');
    const hidden = toggleBlock(moved, 'goals');
    expect(readLayout(JSON.parse(JSON.stringify(hidden)))).toEqual(hidden);
    expect(toggleBlock(hidden, 'goals').hidden).toEqual([]);
    expect([isDefaultLayout(start), isDefaultLayout(moved), isDefaultLayout(toggleBlock(start, 'run'))]).toEqual([true, false, false]);
  });
  it('bloc inconnu ou en double ignoré ; bloc ajouté par une mise à jour rangé après son voisin', () => {
    const l = readLayout({ order: ['last', 'ghost', 'first', 'week', 'week', 'rank'], hidden: ['ghost', 'last', 'first'] });
    expect([...l.order].sort()).toEqual([...HOME_BLOCKS].sort());
    expect(l.order.indexOf('stuck')).toBe(l.order.indexOf('rank') + 1);
    expect(l.order[0]).toBe('last');
    expect(l.hidden).toEqual(['last']);
  });
});
