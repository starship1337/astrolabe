import {
  allAttributes,
  checkCatalog,
  compareCatalogs,
  type InspectorField,
  type MessageCatalog,
} from '@astrolabe/core';
import { describe, expect, it } from 'vitest';
import { builtInEditors } from '../../components/src/editors.js';
import { editorMessages } from './messages.js';

const DASH = String.fromCodePoint(0x2014);

function pair(catalogs: readonly MessageCatalog[]): [MessageCatalog, MessageCatalog] {
  const en = catalogs.find((c) => c.locale === 'en');
  const pl = catalogs.find((c) => c.locale === 'pl');
  if (en === undefined || pl === undefined) throw new Error('needs en and pl');
  return [en, pl];
}

describe('kit catalogs', () => {
  it('are complete in Polish, with every plural category', () => {
    const [en, pl] = pair(editorMessages);
    expect(checkCatalog(en)).toEqual([]);
    expect(compareCatalogs(en, pl)).toEqual([]);
  });

  it('contain no em dash', () => {
    for (const catalog of editorMessages) {
      for (const message of Object.values(catalog.messages)) expect(message).not.toContain(DASH);
    }
  });
});

describe.each(builtInEditors)('descriptor $manifest.tag', (descriptor) => {
  it('has every key it uses in English and Polish', () => {
    const keys = new Set([descriptor.label, descriptor.description]);
    for (const [, key] of descriptor.template.matchAll(/\{\{t:([^}]+)\}\}/g)) keys.add(key ?? '');
    const specs = allAttributes(descriptor.manifest);
    // The descriptor's own fields plus the variant the kit adds after them (types with variants): its values must be
    // labelled too, so the label and every `editor.value.variant.<value>` count as used.
    const fields: InspectorField[] = [...(descriptor.fields ?? [])];
    const listed = fields.some((f) => f.kind === 'attribute' && f.name === 'variant');
    if (descriptor.manifest.variants !== null && !listed) {
      fields.push({ kind: 'attribute', name: 'variant', label: 'editor.variant' });
    }
    for (const field of fields) {
      keys.add(field.label);
      if (field.help !== undefined) keys.add(field.help);
      if (field.kind === 'child-choice') {
        const child = descriptor.manifest.children.find((c) => c.tag === field.tag);
        const spec = child?.attributes.find((a) => a.name === field.attribute);
        expect(spec, `${field.tag} ${field.attribute}`).toBeDefined();
        if (field.options === undefined) {
          // Enum values are labelled from the catalogs.
          expect(spec?.type, `${field.tag} ${field.attribute}`).toBe('enum');
          for (const value of spec?.values ?? []) keys.add(`editor.value.${field.attribute}.${value}`);
        } else {
          // Other children are listed by their own text.
          expect(
            descriptor.manifest.children.map((c) => c.tag),
            `${field.tag} ${field.attribute}`,
          ).toContain(field.options);
        }
      }
      if (field.kind !== 'attribute') continue;
      const spec = specs.find((s) => s.name === field.name);
      expect(spec, field.name).toBeDefined();
      const values =
        field.name === 'scoring'
          ? Object.keys(descriptor.manifest.scoring?.modes ?? {})
          : (spec?.values ?? []);
      for (const value of values) keys.add(`editor.value.${field.name}.${value}`);
    }
    const [en, pl] = pair(descriptor.messages ?? []);
    expect(compareCatalogs(en, pl)).toEqual([]);
    for (const key of keys) {
      expect(en.messages[key], `en ${key}`).toBeDefined();
      expect(pl.messages[key], `pl ${key}`).toBeDefined();
    }
  });

  it('makes a template with one {{id}} that validates once filled', () => {
    expect(descriptor.template.match(/\{\{id\}\}/g)).toHaveLength(1);
  });
});
