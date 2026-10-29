/** The lazy built-in element list: one entry per built-in manifest, each loading its own type. */
import { describe, expect, it } from 'vitest';
import { builtInElements } from './elements.js';
import { builtInManifests } from './manifests.js';

describe('builtInElements', () => {
  it('has one entry per built-in manifest, in the same order', () => {
    expect(builtInElements.map((entry) => entry.tag)).toEqual(builtInManifests.map((m) => m.tag));
  });

  for (const entry of builtInElements) {
    it(`${entry.tag} loads its own element, manifest and catalogs, and defines nothing`, async () => {
      const registration = await entry.load();
      expect(registration.manifest).toBe(builtInManifests.find((m) => m.tag === entry.tag));
      expect(typeof registration.element).toBe('function');
      expect(registration.messages.map((catalog) => catalog.locale).sort()).toEqual(['en', 'pl']);
      expect(registration.messages.every((c) => c.namespace === registration.manifest.messages)).toBe(true);
      expect(customElements.get(entry.tag)).toBeUndefined();
    });
  }
});
