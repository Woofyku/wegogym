import type { ImportInput } from './domain/import/importer';

// Les carnets de l'utilisateur sont embarqués dans l'appli (dépôt public, choix assumé) :
// importés une seule fois au premier lancement, sans rien à choisir.
const files = import.meta.glob('../fixtures/notes/*.txt', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

export const SEED_NOTEBOOKS: ImportInput[] = Object.entries(files)
  .map(([path, text]) => ({ name: path.replace(/^.*\//, '').replace(/\.txt$/, ''), text }))
  .sort((a, b) => a.name.localeCompare(b.name));
