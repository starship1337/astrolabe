import {
  allAttributes,
  checkCatalog,
  compareCatalogs,
  type InspectorField,
  type MessageCatalog,
} from '@astl/core';
import { describe, expect, it } from 'vitest';
import { builtInEditors } from '../../components/src/editors.js';
import { builtInMenuMessages } from '../../components/src/menu-messages.js';
import { testEditors } from '../../player/src/testing/components/index.js';
import formulaEn from './messages/formula-dialog/en.json' with { type: 'json' };
import formulaPl from './messages/formula-dialog/pl.json' with { type: 'json' };
import helpEn from './messages/help/en.json' with { type: 'json' };
import helpPl from './messages/help/pl.json' with { type: 'json' };
import rubricEn from './messages/rubric/en.json' with { type: 'json' };
import rubricPl from './messages/rubric/pl.json' with { type: 'json' };
import { EDITOR_NAMESPACE, editorMessages } from './messages.js';
import { styleMessages } from './style-messages.js';
import { pictureZonesEditor } from './testing/picture-fields.js';

const DASH = String.fromCodePoint(0x2014);

/** The catalogs a form of the kit brings with it (their modules draw, so the tests here take the files). */
const catalogs = (en: MessageCatalog['messages'], pl: MessageCatalog['messages']): MessageCatalog[] => [
  { namespace: EDITOR_NAMESPACE, locale: 'en', messages: en },
  { namespace: EDITOR_NAMESPACE, locale: 'pl', messages: pl },
];
const KIT: readonly (readonly [string, readonly MessageCatalog[]])[] = [
  ['the kit', editorMessages],
  ['the style form and rules', styleMessages],
  ['the help for students', catalogs(helpEn, helpPl)],
  ['the grading of an open answer', catalogs(rubricEn, rubricPl)],
  ['the formula dialog', catalogs(formulaEn, formulaPl)],
];

function pair(catalogs: readonly MessageCatalog[]): [MessageCatalog, MessageCatalog] {
  const en = catalogs.find((c) => c.locale === 'en');
  const pl = catalogs.find((c) => c.locale === 'pl');
  if (en === undefined || pl === undefined) throw new Error('needs en and pl');
  return [en, pl];
}

describe('kit catalogs', () => {
  it.each(KIT)('are complete in Polish, with every plural category: %s', (_, own) => {
    const [en, pl] = pair(own);
    expect(checkCatalog(en)).toEqual([]);
    expect(compareCatalogs(en, pl)).toEqual([]);
  });

  it('contain no em dash', () => {
    for (const catalog of KIT.flatMap(([, own]) => own)) {
      for (const message of Object.values(catalog.messages)) expect(message).not.toContain(DASH);
    }
  });
});

/** The child attributes each picture field writes (core `InspectorField`). */
/**
 * What picture fields write on a zone or a pin. A zone writes `shape` only where it takes other shapes than
 * rectangles (its `shape` enum), and then `r` for circles and `points` for polygons.
 */
const PICTURE_ATTRIBUTES = {
  'picture-regions': ['id', 'x', 'y', 'width', 'height', 'label'],
  'picture-points': ['id', 'x', 'y', 'label'],
};
const SHAPE_ATTRIBUTES: Readonly<Record<string, string>> = { circle: 'r', polygon: 'points' };

// The built-ins (with their named starters), and the test-only descriptors (picture fields).
describe.each([...builtInEditors, ...testEditors, pictureZonesEditor])(
  'descriptor $manifest.tag',
  (descriptor) => {
    const templates = [descriptor.template, ...(descriptor.templates ?? []).map((t) => t.template)];

    it('has every key it uses in English and Polish', () => {
      const keys = new Set([descriptor.label, descriptor.description]);
      for (const named of descriptor.templates ?? []) {
        keys.add(named.label);
        if (named.description !== undefined) keys.add(named.description);
      }
      for (const template of templates) {
        for (const [, key] of template.matchAll(/\{\{t:([^}]+)\}\}/g)) keys.add(key ?? '');
      }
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
        // The attribute that says when a field shows is one of the element's, with those values.
        const when = 'when' in field ? field.when : undefined;
        if (when !== undefined)
          expect(specs.find((s) => s.name === when.attribute)?.values, field.label).toEqual(
            expect.arrayContaining([...when.values]),
          );
        if (field.kind === 'child-table') {
          if (field.item !== undefined) keys.add(field.item);
          const child = descriptor.manifest.children.find((c) => c.tag === field.tag);
          for (const column of field.columns) {
            keys.add(column.label);
            const spec = child?.attributes.find((a) => a.name === column.attribute);
            expect(spec, `${field.tag} ${column.attribute}`).toBeDefined();
            if (spec?.type === 'enum')
              for (const value of spec.values ?? []) keys.add(`editor.value.${column.attribute}.${value}`);
          }
        }
        if (field.kind === 'child-choice') {
          if (field.none !== undefined) keys.add(field.none);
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
        if (field.kind === 'picture-regions' || field.kind === 'picture-points') {
          // The picture is a url attribute of the element; zones and pins are children with the attributes they write.
          expect(specs.find((s) => s.name === field.src)?.type, field.src).toBe('url');
          const child = descriptor.manifest.children.find((c) => c.tag === field.tag);
          const shapes = child?.attributes.find((a) => a.name === 'shape')?.values ?? [];
          const written = [
            ...PICTURE_ATTRIBUTES[field.kind],
            ...(shapes.length > 1 ? ['shape'] : []),
            ...shapes.flatMap((shape) =>
              SHAPE_ATTRIBUTES[shape] === undefined ? [] : [SHAPE_ATTRIBUTES[shape]],
            ),
          ];
          expect(
            child?.attributes.map((a) => a.name),
            field.tag,
          ).toEqual(expect.arrayContaining(written));
        }
        if (field.kind !== 'attribute') continue;
        const spec = specs.find((s) => s.name === field.name);
        expect(spec, field.name).toBeDefined();
        // Choices from another element: an attribute of this one names it; from its own children: a child tag of it.
        if (field.options?.from !== undefined) {
          expect(
            specs.map((s) => s.name),
            field.name,
          ).toContain(field.options.from);
        } else if (field.options !== undefined) {
          expect(
            descriptor.manifest.children.map((c) => c.tag),
            field.name,
          ).toContain(field.options.tag);
        }
        const values =
          field.name === 'scoring'
            ? Object.keys(descriptor.manifest.scoring?.modes ?? {})
            : (spec?.values ?? []);
        for (const value of values) keys.add(`editor.value.${field.name}.${value}`);
      }
      const [en, pl] = pair(descriptor.messages ?? []);
      expect(compareCatalogs(en, pl)).toEqual([]);
      // A built-in's menu lines are a catalog of their own (menu-messages.ts), complete in Polish too.
      const menus = builtInMenuMessages.filter((c) => c.namespace === descriptor.manifest.messages);
      const [menuEn, menuPl] = menus.length === 0 ? [] : pair(menus);
      if (menuEn !== undefined && menuPl !== undefined) expect(compareCatalogs(menuEn, menuPl)).toEqual([]);
      for (const key of keys) {
        expect(en.messages[key] ?? menuEn?.messages[key], `en ${key}`).toBeDefined();
        expect(pl.messages[key] ?? menuPl?.messages[key], `pl ${key}`).toBeDefined();
      }
    });

    it('makes templates, default and named, with exactly one {{id}} each', () => {
      for (const template of templates) expect(template.match(/\{\{id\}\}/g), template).toHaveLength(1);
    });
  },
);
