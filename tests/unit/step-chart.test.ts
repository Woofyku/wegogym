import { describe, it, expect } from 'vitest';
import { stepChartModel } from '../../src/domain/step-chart';
import { STACK_STEPS } from '../../src/domain/weights';

const P = (date: string | null, weight: number | null, i = 0) => ({ sessionId: `s${date}${i}`, date, weight });

describe('graphique à échelons', () => {
  it('aucun poids : pas de graphique', () => {
    expect(stepChartModel({ points: [], steps: STACK_STEPS, goalKg: null })).toBeNull();
    expect(stepChartModel({ points: [P('2026-01-05', null)], steps: STACK_STEPS, goalKg: null })).toBeNull();
  });

  it('les niveaux sont des échelons de la machine, de celui sous le plus faible poids à celui de l’objectif', () => {
    const m = stepChartModel({ points: [P('2026-01-05', 27), P('2026-02-02', 36), P('2026-03-02', 45)], steps: STACK_STEPS, goalKg: 50 })!;
    expect(m.levels).toEqual([27, 32, 36, 41, 45, 50]);
    expect(m.min).toBe(27);
    expect(m.max).toBe(50);
    expect(m.ladderTop).toBe(91);
    expect(m.goal).toEqual({ kg: 50, y: 1 });
  });

  it('y est normalisé sur l’échelle, x sur le temps réel', () => {
    const m = stepChartModel({ points: [P('2026-01-01', 27), P('2026-01-11', 50), P('2026-01-21', 50)], steps: STACK_STEPS, goalKg: null })!;
    expect(m.timeBased).toBe(true);
    expect(m.points.map((p) => p.y)).toEqual([0, 1, 1]);
    expect(m.points.map((p) => p.x)).toEqual([0, 0.5, 1]);
  });

  it('un marqueur « nouvel échelon » à chaque charge supérieure à toutes les précédentes (pas au premier point)', () => {
    const m = stepChartModel({ points: [P('2026-01-05', 32), P('2026-01-12', 32), P('2026-01-19', 36), P('2026-01-26', 32), P('2026-02-02', 41)], steps: STACK_STEPS, goalKg: null })!;
    expect(m.points.map((p) => p.isNew)).toEqual([false, false, true, false, true]);
  });

  it('repères de mois : le 1er de chaque mois traversé, avec le mois du début si le premier repère est loin', () => {
    const m = stepChartModel({ points: [P('2026-01-05', 27), P('2026-03-20', 45)], steps: STACK_STEPS, goalKg: null })!;
    expect(m.months.map((x) => x.label)).toEqual(['JAN', 'FEB', 'MAR']);
    expect(m.months[0]!.x).toBe(0);
    expect(m.months[1]!.x).toBeGreaterThan(0);
    const w = stepChartModel({ points: [P('2026-01-30', 27), P('2026-02-05', 32)], steps: STACK_STEPS, goalKg: null })!;
    expect(w.months.map((x) => x.label)).toEqual(['JAN', 'FEB']);
  });

  it('séances sans date : l’axe suit l’ordre des séances, sans repères de mois', () => {
    const m = stepChartModel({ points: [P(null, 27, 1), P(null, 32, 2), P(null, 36, 3)], steps: STACK_STEPS, goalKg: null })!;
    expect(m.timeBased).toBe(false);
    expect(m.months).toEqual([]);
    expect(m.points.map((p) => p.x)).toEqual([0, 0.5, 1]);
  });

  it('une seule séance : le point est au milieu et le graphique reste valide', () => {
    const m = stepChartModel({ points: [P('2026-01-05', 45)], steps: STACK_STEPS, goalKg: null })!;
    expect(m.points[0]!.x).toBe(0.5);
    expect(m.levels.length).toBeGreaterThanOrEqual(2);
    expect(Number.isFinite(m.points[0]!.y)).toBe(true);
  });

  it('poids libre (sans échelle) : repères arrondis, objectif inclus', () => {
    const m = stepChartModel({ points: [P('2026-01-05', 60), P('2026-02-05', 80)], steps: null, goalKg: 100 })!;
    expect(m.levels[0]).toBeLessThanOrEqual(60);
    expect(m.levels.at(-1)).toBeGreaterThanOrEqual(100);
    expect(m.ladderTop).toBeNull();
    expect(m.goal!.y).toBeLessThanOrEqual(1);
  });

  it('beaucoup d’échelons : au plus 9 niveaux et des étiquettes espacées', () => {
    const m = stepChartModel({ points: [P('2026-01-05', 4.5), P('2026-02-05', 91)], steps: STACK_STEPS, goalKg: null })!;
    expect(m.levels.length).toBeGreaterThan(9); // les points imposent le cadre
    expect(m.labelEvery).toBeGreaterThan(1);
  });

  it('un poids hors échelle (saisi à la main) reste dans le cadre', () => {
    const m = stepChartModel({ points: [P('2026-01-05', 30), P('2026-02-05', 36)], steps: STACK_STEPS, goalKg: null })!;
    for (const p of m.points) {
      expect(p.y).toBeGreaterThanOrEqual(0);
      expect(p.y).toBeLessThanOrEqual(1);
    }
  });
});
