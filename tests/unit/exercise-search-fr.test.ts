import { describe, expect, it } from 'vitest';
import { searchExercises } from '../../src/domain/exercise-search';
import { LIBRARY } from '../../src/domain/library';
import { FRENCH_TERMS } from '../../src/domain/search-terms.fr';

const names = (q: string): string[] => searchExercises(LIBRARY, q).map((e) => e.name);

describe('chercher en français dans la bibliothèque aux noms anglais', () => {
  it.each([
    ['développé couché', 'Bench press'],
    ['developpe couche halteres', 'Dumbbell bench press'],
    ['développé décliné', 'Decline bench press'],
    ['écarté à la poulie', 'Cable fly'],
    ['pompes', 'Push-up'],
    ['tractions', 'Pull-up'],
    ['tirage vertical', 'Lat pulldown'],
    ['tirage horizontal', 'Seated row'],
    ['tirage bras tendus', 'Straight arm pulldown'],
    ['soulevé de terre', 'Deadlift'],
    ['soulevé de terre roumain', 'Romanian deadlift'],
    ['développé militaire', 'Overhead press'],
    ['élévations latérales', 'Lateral raise'],
    ['élévation latérale machine', 'Lateral raise machine'],
    ['tirage visage', 'Face pull'],
    ['oiseau', 'Bent-over reverse fly'],
    ['curl marteau', 'Hammer curl'],
    ['curl concentré', 'Concentration curl'],
    ['barre au front', 'Skull crusher'],
    ['extension triceps corde', 'Rope pushdown'],
    ['presse à cuisses', 'Leg press'],
    ['extension de jambes', 'Leg extension'],
    ['leg curl allongé', 'Lying leg curl'],
    ['squat bulgare', 'Bulgarian split squat'],
    ['fentes', 'Walking lunge'],
    ['machine adducteurs', 'Hip adduction'],
    ['abduction hanches', 'Hip abduction'],
    ['relevé de bassin barre', 'Barbell hip thrust'],
    ['mollets assis', 'Seated calf raise'],
    ['mollets debout', 'Standing calf raise'],
    ['planche', 'Plank'],
    ['gainage', 'Plank'],
    ['rameur', 'Rowing machine'],
    ['vélo', 'Stationary bike'],
  ])('« %s » donne %s en premier', (q, name) => {
    expect(names(q)[0]).toBe(name);
  });

  it('un muscle et un matériel suffisent', () => {
    expect(names('pecs haltères')).toContain('Dumbbell fly');
    expect(names('épaules poulie')).toContain('Face pull');
    expect(names('fessiers').length).toBeGreaterThan(8);
    expect(names('dos')).toContain('T-bar row');
  });

  it('une faute de frappe ne vide pas la liste', () => {
    expect(names('devellopé couché')).toContain('Bench press');
    expect(names('soulever de terre')).toContain('Deadlift');
    expect(names('molets')).toContain('Seated calf raise');
  });

  it('un appareil aux anciens alias profite aussi des nouveaux noms', () => {
    const old = LIBRARY.map((e) => ({ ...e, aliases: [] }));
    expect(searchExercises(old, 'fentes marchées')[0]!.name).toBe('Walking lunge');
  });

  it('l’anglais ne change pas : le nom d’abord', () => {
    for (const e of LIBRARY) expect(names(e.name)[0], e.name).toBe(e.name);
    expect(names('press')[0]).toMatch(/press/i);
    expect(names('zzzzz')).toEqual([]);
  });

  it('chaque nom français vise un exo qui existe et le retrouve', () => {
    const known = new Set(LIBRARY.map((e) => e.name));
    for (const [name, terms] of Object.entries(FRENCH_TERMS)) {
      expect(known.has(name), name).toBe(true);
      for (const term of terms.split(',')) expect(names(term.trim()).slice(0, 3), term).toContain(name);
    }
  });
});
