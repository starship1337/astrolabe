/** The lazy built-in element list: one entry per built-in manifest, each loading its own type. */
import type { MessageCatalog } from '@astrolabe/core';
import { describe, expect, it } from 'vitest';
import { builtInDefinitions } from './definitions.js';
import { builtInElements } from './elements.js';
import { builtInManifests } from './manifests.js';

/** Messages by locale. */
function byLocale(catalogs: readonly MessageCatalog[]): Record<string, Record<string, string>> {
  const out: Record<string, Record<string, string>> = {};
  for (const catalog of catalogs) out[catalog.locale] = { ...out[catalog.locale], ...catalog.messages };
  return out;
}

const studentKeys = (messages: Record<string, string> = {}) =>
  Object.fromEntries(Object.entries(messages).filter(([key]) => key.startsWith('ui.')));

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

    // A ui.* key among the authoring strings would show students its key; any other key in the student file would
    // only weigh down the element chunk.
    it(`${entry.tag} carries the student strings of its type: every ui.* key and no other`, async () => {
      const registration = await entry.load();
      const all = byLocale(builtInDefinitions.find((d) => d.manifest.tag === entry.tag)?.messages ?? []);
      const own = byLocale(registration.messages);
      for (const locale of ['en', 'pl']) expect(own[locale], locale).toEqual(studentKeys(all[locale]));
    });
  }
});
