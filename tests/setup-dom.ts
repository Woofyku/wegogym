// Chargé pour tous les tests ; ne fait rien dans l'environnement node (tests de domaine).
// Les tests de composants activent jsdom avec `// @vitest-environment jsdom`.
import { afterEach } from 'vitest';

if (typeof window !== 'undefined') {
  await import('@testing-library/jest-dom/vitest');
  const { cleanup, configure } = await import('@testing-library/react');
  afterEach(() => cleanup());
  // machines partagées (CI) et suite lancée en parallèle : 1 s par défaut est trop juste pour un premier rendu à froid
  configure({ asyncUtilTimeout: 5000 });

  // jsdom n'a pas ces API : valeurs neutres suffisantes pour les tests de composants
  if (!('scrollTo' in Element.prototype)) Object.defineProperty(Element.prototype, 'scrollTo', { value: () => {} });
  if (!('stream' in Blob.prototype)) {
    Object.defineProperty(Blob.prototype, 'stream', { value(this: Blob) {
      const read = () => this.arrayBuffer();
      return new ReadableStream({ async start(c) { c.enqueue(new Uint8Array(await read())); c.close(); } });
    } });
  }
  if (!window.matchMedia) {
    window.matchMedia = ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, onchange: null, dispatchEvent: () => false })) as typeof window.matchMedia;
  }
}
