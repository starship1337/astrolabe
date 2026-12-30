/**
 * Every conformance fixture through the authoring logic: templates, inspector models, updates, ids, outline,
 * descriptions and the preview's local grading.
 */

import {
  type ElementNode,
  type Engine,
  type InspectorField,
  isElement,
  type Node,
  PAGE_TAG,
  REFERENCE_TAG,
  textContent,
  tokensOf,
} from '@astl/core';
import { parseHtml } from '@astl/engine';
import { describe, expect, it } from 'vitest';
import { builtInEditors } from '../../components/src/editors.js';
import {
  CONFORMANCE_SALT,
  conformanceEngine,
  type Fixture,
  fixtures,
  resolveCase,
} from '../../components/src/testing/fixtures.js';
import { testEditors } from '../../player/src/testing/components/index.js';
import { builtInStyleTemplates } from '../../tokens/src/index.js';
import { createAuthoring } from './authoring.js';
import type { InspectorChange } from './edit.js';
import { deriveFields, type InspectorFieldModel } from './inspect.js';
import { applyEdits, scanElements, scanRanges, usedIds } from './scan.js';

const engine = conformanceEngine();
// Pinned to the fixture salt, so previews equal the goldens and grading refs resolve (the kit's own salt is random).
const pinned: Engine = { ...engine, compile: (source) => engine.compile(source, { salt: CONFORMANCE_SALT }) };
// The test-only components bring editors too (packages/player/src/testing/components/).
const descriptors = [...builtInEditors, ...testEditors];
const styleTemplates = builtInStyleTemplates;
const pl = createAuthoring({ engine: pinned, descriptors, locale: 'pl', styleTemplates });
const en = createAuthoring({ engine: pinned, descriptors, locale: 'en', styleTemplates });
const registered = new Set(engine.manifests.map((m) => m.tag));

function parsedComponents(nodes: readonly Node[], out: ElementNode[] = []): ElementNode[] {
  for (const node of nodes) {
    if (!isElement(node)) continue;
    if (registered.has(node.tag)) out.push(node);
    else parsedComponents(node.children, out);
  }
  return out;
}

const componentsOf = (fixture: Fixture) =>
  scanElements(fixture.source).filter((e) => registered.has(e.tag) && e.id !== null);

/** The parsed tree with sorted attributes: equal for sources that mean the same. */
/** Whether a parsed object is a node (an element has a tag, a text its value): else it is an element's attributes. */
const isNode = (value: object): boolean =>
  'type' in value &&
  ('tag' in value || (value.type === 'text' && 'value' in value && Object.keys(value).length === 2));

/** Parsed HTML as JSON with every element's attributes in one order: their order means nothing. */
const parse = (html: string) =>
  JSON.stringify(parseHtml(html), (_, value: unknown) =>
    value !== null && typeof value === 'object' && !Array.isArray(value) && !isNode(value)
      ? Object.fromEntries(Object.entries(value).sort(([a], [b]) => (a < b ? -1 : 1)))
      : value,
  );

/** The children with `tag` wherever they are in the element (a rich block's sit in its text), as inspectors list them. */
const childrenWith = (el: ElementNode, tag: string): ElementNode[] =>
  el.children.flatMap((n) => (!isElement(n) ? [] : n.tag === tag ? [n] : childrenWith(n, tag)));

/** An attribute as written on an element, or null when it is absent. */
const writtenOn = (el: ElementNode | undefined, name: string): string | null =>
  el !== undefined && Object.hasOwn(el.attrs, name) ? (el.attrs[name] ?? '') : null;

/** The change that writes back what the field already shows (absent stays absent). */
function sameChange(field: InspectorFieldModel, el: ElementNode): InspectorChange[] {
  const written = (name: string) => (Object.hasOwn(el.attrs, name) ? (el.attrs[name] ?? '') : null);
  switch (field.kind) {
    case 'text-list':
      return [{ kind: 'text-list', tag: field.tag, values: field.values }];
    case 'child-flag':
      return field.children.map((c) => ({
        kind: 'child-flag',
        tag: field.tag,
        attribute: field.attribute,
        index: c.index,
        value: c.checked,
      }));
    case 'child-text': {
      const kids = childrenWith(el, field.tag);
      return field.children.map((c) => ({
        kind: 'child-attributes',
        tag: field.tag,
        index: c.index,
        attributes: { [field.attribute]: writtenOn(kids[c.index], field.attribute) },
      }));
    }
    case 'child-choice': {
      const kids = childrenWith(el, field.tag);
      return field.children.map((c) => ({
        kind: 'child-choice',
        tag: field.tag,
        attribute: field.attribute,
        index: c.index,
        value: writtenOn(kids[c.index], field.attribute),
      }));
    }
    case 'child-table': {
      const kids = el.children.filter((c): c is ElementNode => isElement(c, field.tag));
      return field.rows.map((row) => ({
        kind: 'child-attributes',
        tag: field.tag,
        index: row.index,
        attributes: Object.fromEntries(
          field.columns.map((c) => [c.attribute, writtenOn(kids[row.index], c.attribute)]),
        ),
      }));
    }
    // A Check element's own field: no component has it.
    case 'check-targets':
      return [];
    // A badge's own text, a figure's drawing and the notes of music, written back as they are.
    case 'text':
    case 'drawing':
    case 'music':
      return [{ kind: 'text', value: field.value }];
    case 'attribute':
      return [
        {
          kind: 'attribute',
          name: field.name,
          value: field.control === 'checkbox' ? field.checked : written(field.name),
        },
      ];
    case 'picture-regions':
    case 'picture-points':
      return [{ kind: 'attribute', name: field.srcAttribute, value: written(field.srcAttribute) }];
  }
}

it('covers every fixture', () => {
  expect(fixtures.length).toBeGreaterThanOrEqual(32);
});

describe.each(fixtures)('$id', (fixture) => {
  const source = fixture.source;

  it('scans the components the HTML parser sees, in order', () => {
    const scanned = scanElements(source)
      .filter((e) => registered.has(e.tag))
      .map((e) => `${e.tag}#${e.id}`);
    expect(scanned).toEqual(parsedComponents(parseHtml(source)).map((e) => `${e.tag}#${e.attrs.id}`));
  });

  it('instantiates every template, default and named, with an id the source does not use', () => {
    const before = engine.validate(source).issues.filter((i) => i.code.startsWith('ID_'));
    for (const descriptor of descriptors) {
      const tag = descriptor.manifest.tag;
      for (const template of [undefined, ...(descriptor.templates ?? []).map((x) => x.id)]) {
        const at0 = `${tag} ${template ?? 'default'}`;
        const html = pl.instantiate(tag, source, template);
        const created = scanElements(html).find((e) => e.tag === tag);
        expect(created?.id, at0).toMatch(new RegExp(`^${descriptor.idPrefix}-\\d+$`));
        expect(usedIds(source).has(created?.id ?? ''), at0).toBe(false);
        // Placed where it is allowed, it brings no id problems.
        const at =
          descriptor.manifest.display === 'inline'
            ? source.indexOf('</p>')
            : source.lastIndexOf(source.includes('</astl-page>') ? '</astl-page>' : '</astl-doc>');
        if (at < 0) continue;
        const next = applyEdits(source, [{ start: at, end: at, text: html }]);
        expect(
          engine.validate(next).issues.filter((i) => i.code.startsWith('ID_')),
          at0,
        ).toEqual(before);
      }
    }
  });

  it('inspects every component with the values written in the source', () => {
    const parsed = parsedComponents(parseHtml(source));
    for (const [i, scanned] of componentsOf(fixture).entries()) {
      const html = source.slice(scanned.start, scanned.end);
      const el = parsed[i] as ElementNode;
      const model = pl.inspect(html);
      const descriptor = pl.descriptor(scanned.tag);
      expect(model?.id).toBe(scanned.id);
      const manifest = descriptor?.manifest;
      if (manifest === undefined) throw new Error(`${scanned.tag} has no descriptor`);
      // The descriptor's fields (those of the variant the element shows), then the variant (types with variants,
      // unless the descriptor lists it, shown now or not) and the look (templates are offered).
      const key = (f: { kind: string; name?: string; tag?: string }) =>
        f.kind === 'attribute' ? f.name : f.tag;
      const written = el.attrs.variant ?? '';
      const variant = manifest.variants?.values.includes(written) ? written : manifest.variants?.default;
      // A table for one of a type's ways of answering (`present`) shows only while the element has such children; a
      // field with `unless` hides while the element has that attribute (an opinion's correct options and points) or a
      // child of that tag (the right words of a passage in colours); a choice that may be `none`, without such children;
      // one with `when`, unless the element's attribute has one of those values (the sides of pins with a list, the
      // size of a square of letters in a line), or a list one of them in it (graphs of a board without axes). One with
      // `variants` shows in those alone.
      const shown = (f: InspectorField): boolean => {
        const has = (name: string) => Object.hasOwn(el.attrs, name) || childrenWith(el, name).length > 0;
        if ('variants' in f && f.variants !== undefined && !f.variants.includes(variant ?? '')) return false;
        if ('unless' in f && f.unless !== undefined && has(f.unless)) return false;
        if ('when' in f && f.when !== undefined) {
          const { attribute, values } = f.when;
          const spec = manifest.attributes.find((a) => a.name === attribute);
          const written = el.attrs[attribute] ?? String(spec?.default);
          const held = spec?.type === 'tokens' ? written.split(' ') : [written];
          if (!held.some((value) => values.includes(value))) return false;
        }
        if (f.kind === 'child-choice' && f.none !== undefined && f.options !== undefined)
          return has(f.options);
        if (f.kind !== 'child-table' || f.present === undefined) return true;
        const present = f.present;
        return childrenWith(el, f.tag).some((c) => present === true || Object.hasOwn(c.attrs, present));
      };
      const fields = descriptor?.fields ?? [];
      const listed = fields.filter(shown).map(key);
      expect(model?.fields.map(key)).toEqual([
        ...listed,
        ...(manifest.variants !== null && !fields.some((f) => key(f) === 'variant') ? ['variant'] : []),
        'style-template',
      ]);
      for (const field of model?.fields ?? []) {
        // A Check element's, a badge's, a figure's and music's own fields: no component has them.
        if (
          field.kind === 'check-targets' ||
          field.kind === 'text' ||
          field.kind === 'drawing' ||
          field.kind === 'music'
        )
          continue;
        const at = `${fixture.id} ${scanned.id} ${field.kind === 'attribute' ? field.name : field.tag}`;
        const kids = (tag: string) => childrenWith(el, tag);
        if (field.kind === 'text-list') {
          expect(field.values, at).toEqual(kids(field.tag).map(textContent));
        } else if (field.kind === 'child-flag') {
          expect(
            field.children.map((c) => c.checked),
            at,
          ).toEqual(kids(field.tag).map((c) => Object.hasOwn(c.attrs, field.attribute)));
        } else if (field.kind === 'child-text') {
          expect(
            field.children.map((c) => c.value),
            at,
          ).toEqual(kids(field.tag).map((c) => c.attrs[field.attribute] ?? ''));
        } else if (field.kind === 'child-choice') {
          expect(
            field.children.map((c) => c.value),
            at,
          ).toEqual(kids(field.tag).map((c) => c.attrs[field.attribute] ?? ''));
          // Enum source: every child offers the attribute's values, as radios, or in a select after the choice of none of
          // them. Child source: every child can pick any option child by its id in a select (several, by checkboxes,
          // with `multiple`: always, or while the element has the attribute it names), and shows what its source says.
          const spec = (descriptor?.fields ?? deriveFields(manifest)).find(
            (f) =>
              f.kind === 'child-choice' && f.tag === field.tag && f.attribute === field.attribute && shown(f),
          );
          const source = spec?.kind === 'child-choice' ? spec.options : undefined;
          if (source === undefined) {
            const values = manifest.children
              .find((c) => c.tag === field.tag)
              ?.attributes.find((a) => a.name === field.attribute)?.values;
            const none = spec?.kind === 'child-choice' && spec.none !== undefined;
            expect(field.control, at).toBe(none ? 'select' : 'radios');
            for (const child of field.children) {
              expect(
                child.options.map((o) => o.value),
                at,
              ).toEqual([...(none ? [''] : []), ...(values ?? [])]);
            }
          } else {
            const options = kids(source).map((c) => c.attrs.id);
            const several =
              spec?.kind === 'child-choice' &&
              spec.multiple !== undefined &&
              (spec.multiple === true || Object.hasOwn(el.attrs, spec.multiple));
            expect(field.control, at).toBe(several ? 'checkboxes' : 'select');
            expect(options.length, at).toBeGreaterThan(0);
            for (const child of field.children) {
              expect(
                child.options.map((o) => o.value),
                at,
              ).toEqual(
                expect.arrayContaining([...(several ? tokensOf(child.value) : [child.value]), ...options]),
              );
            }
          }
        } else if (field.kind === 'child-table') {
          expect(
            field.rows.map((r) => r.values),
            at,
          ).toEqual(kids(field.tag).map((c) => field.columns.map((col) => c.attrs[col.attribute] ?? '')));
        } else if (field.kind === 'picture-regions' || field.kind === 'picture-points') {
          expect(field.src, at).toBe(el.attrs[field.srcAttribute] ?? '');
          const items = field.kind === 'picture-regions' ? field.regions : field.points;
          expect(
            items.map((item) => item.id),
            at,
          ).toEqual(kids(field.tag).map((c) => c.attrs.id ?? ''));
        } else if (field.control === 'checkbox') {
          expect(field.checked, at).toBe(Object.hasOwn(el.attrs, field.name));
        } else if (field.control === 'checkboxes') {
          const spec = manifest.attributes.find((a) => a.name === field.name);
          const words = tokensOf(el.attrs[field.name] ?? String(spec?.default ?? ''));
          expect(
            field.options.map((o) => [o.value, o.checked]),
            at,
          ).toEqual(spec?.values?.map((value) => [value, words.includes(value)]));
        } else if (Object.hasOwn(el.attrs, field.name)) {
          expect(field.value, at).toBe(el.attrs[field.name]);
        }
      }
    }
  });

  it('writes nothing when a field is set to what it shows', () => {
    const parsed = parsedComponents(parseHtml(source));
    for (const [i, scanned] of componentsOf(fixture).entries()) {
      const html = source.slice(scanned.start, scanned.end);
      for (const field of pl.inspect(html)?.fields ?? []) {
        for (const change of sameChange(field, parsed[i] as ElementNode)) {
          expect(pl.update(html, change), `${fixture.id} ${scanned.id} ${JSON.stringify(change)}`).toBe(html);
        }
      }
    }
  });

  it('round-trips edits: the change shows in the inspector, undoing it restores the element', () => {
    for (const scanned of componentsOf(fixture)) {
      const html = source.slice(scanned.start, scanned.end);
      const model = pl.inspect(html);
      for (const field of model?.fields ?? []) {
        // A Check element's, a badge's, a figure's and music's own fields: no component has them.
        if (
          field.kind === 'check-targets' ||
          field.kind === 'text' ||
          field.kind === 'drawing' ||
          field.kind === 'music'
        )
          continue;
        const at = `${fixture.id} ${scanned.id} ${field.kind === 'attribute' ? field.name : field.tag}`;
        if (field.kind === 'text-list') {
          const added = pl.update(html, {
            kind: 'text-list',
            tag: field.tag,
            values: [...field.values, 'nowa'],
          });
          const shown = pl.inspect(added)?.fields.find((f) => f.kind === 'text-list' && f.tag === field.tag);
          expect(shown, at).toMatchObject({ values: [...field.values, 'nowa'] });
          expect(pl.update(added, { kind: 'text-list', tag: field.tag, values: field.values }), at).toBe(
            html,
          );
        } else if (field.kind === 'child-flag') {
          for (const child of field.children) {
            const flag = (h: string, value: boolean) =>
              pl.update(h, {
                kind: 'child-flag',
                tag: field.tag,
                attribute: field.attribute,
                index: child.index,
                value,
              });
            const flipped = flag(html, !child.checked);
            const shown = pl.inspect(flipped)?.fields.find((f) => f.kind === 'child-flag');
            expect(shown?.kind === 'child-flag' && shown.children[child.index]?.checked, at).toBe(
              !child.checked,
            );
            expect(parse(flag(flipped, child.checked)), at).toBe(parse(html));
          }
        } else if (field.kind === 'child-text') {
          const root = parseHtml(html).find((n): n is ElementNode => isElement(n));
          const kids = root?.children.filter((c): c is ElementNode => isElement(c, field.tag)) ?? [];
          for (const child of field.children) {
            const write = (h: string, value: string | null) =>
              pl.update(h, {
                kind: 'child-attributes',
                tag: field.tag,
                index: child.index,
                attributes: { [field.attribute]: value },
              });
            const changed = write(html, 'zmiana');
            const shown = pl
              .inspect(changed)
              ?.fields.find(
                (f) => f.kind === 'child-text' && f.tag === field.tag && f.attribute === field.attribute,
              );
            expect(shown?.kind === 'child-text' && shown.children[child.index]?.value, at).toBe('zmiana');
            expect(parse(write(changed, writtenOn(kids[child.index], field.attribute))), at).toBe(
              parse(html),
            );
          }
        } else if (field.kind === 'child-choice') {
          const root = parseHtml(html).find((n): n is ElementNode => isElement(n));
          // Deep in a rich block's content: the words of a passage.
          const kids = root === undefined ? [] : childrenWith(root, field.tag);
          for (const child of field.children) {
            // Another value it offers ("not set" aside), else one it does not.
            const other = child.options.find((o) => o.value !== '' && o.value !== child.value)?.value ?? 'x';
            const choose = (h: string, value: string | null) =>
              pl.update(h, {
                kind: 'child-choice',
                tag: field.tag,
                attribute: field.attribute,
                index: child.index,
                value,
              });
            const changed = choose(html, other);
            const shown = pl
              .inspect(changed)
              ?.fields.find(
                (f) => f.kind === 'child-choice' && f.tag === field.tag && f.attribute === field.attribute,
              );
            expect(shown?.kind === 'child-choice' && shown.children[child.index]?.value, at).toBe(other);
            expect(parse(choose(changed, writtenOn(kids[child.index], field.attribute))), at).toBe(
              parse(html),
            );
          }
        } else if (field.kind === 'child-table') {
          // A new row with the first values it offers, then removed; a changed cell, then written back.
          const added = pl.update(html, { kind: 'child-add', tag: field.tag, attributes: field.added });
          const table = (h: string) =>
            pl.inspect(h)?.fields.find((f) => f.kind === 'child-table' && f.tag === field.tag);
          const grown = table(added);
          expect(grown?.kind === 'child-table' && grown.rows.at(-1)?.id, at).toBe(field.added.id);
          expect(
            parse(pl.update(added, { kind: 'child-remove', tag: field.tag, index: field.rows.length })),
            at,
          ).toBe(parse(html));
          const [column] = field.columns;
          const row = field.rows[0];
          if (column === undefined || row === undefined) continue;
          const set = (h: string, value: string | null) =>
            pl.update(h, {
              kind: 'child-attributes',
              tag: field.tag,
              index: row.index,
              attributes: { [column.attribute]: value },
            });
          const value =
            column.control === 'select'
              ? (column.options.at(-1)?.value ?? 'x')
              : column.control === 'number'
                ? '1'
                : 'zmiana';
          const changed = table(set(html, value));
          expect(changed?.kind === 'child-table' && changed.rows[0]?.values[0], at).toBe(value);
          const root = parseHtml(html).find((n): n is ElementNode => isElement(n));
          const first = root?.children.find((c): c is ElementNode => isElement(c, field.tag));
          expect(parse(set(set(html, value), writtenOn(first, column.attribute))), at).toBe(parse(html));
        } else if (field.kind === 'picture-regions' || field.kind === 'picture-points') {
          const count = (field.kind === 'picture-regions' ? field.regions : field.points).length;
          const added = pl.update(html, {
            kind: 'child-add',
            tag: field.tag,
            attributes: { id: 'nowy', x: '1', y: '2' },
          });
          const shown = pl.inspect(added)?.fields.find((f) => f.kind === field.kind && f.tag === field.tag);
          const items =
            shown?.kind === 'picture-regions'
              ? shown.regions
              : shown?.kind === 'picture-points'
                ? shown.points
                : [];
          expect(items.map((item) => item.id).at(-1), at).toBe('nowy');
          expect(parse(pl.update(added, { kind: 'child-remove', tag: field.tag, index: count })), at).toBe(
            parse(html),
          );
        } else if (field.control === 'checkbox') {
          const set = (h: string, value: boolean) =>
            pl.update(h, { kind: 'attribute', name: field.name, value });
          expect(parse(set(set(html, !field.checked), field.checked)), at).toBe(parse(html));
        } else {
          const value =
            field.control === 'select' || field.control === 'checkboxes'
              ? (field.options.at(-1)?.value ?? 'x')
              : field.control === 'number'
                ? '7'
                : 'zmiana';
          const changed = pl.update(html, { kind: 'attribute', name: field.name, value });
          const shown = pl
            .inspect(changed)
            ?.fields.find((f) => f.kind === 'attribute' && f.name === field.name);
          expect(shown, at).toMatchObject(
            field.control === 'checkboxes'
              ? { options: field.options.map((o) => ({ value: o.value, checked: o.value === value })) }
              : { value },
          );
          // Only the start tag changes (its end found past quoted values, which may hold a `>`: `answer="A -> B"`).
          const end = (h: string) =>
            h.slice(/^<[^"'>]*(?:(?:"[^"]*"|'[^']*')[^"'>]*)*>/.exec(h)?.[0].length ?? 0);
          expect(end(changed), at).toBe(end(html));
          const attrs = parseHtml(html).find((n) => isElement(n))?.attrs ?? {};
          const restore = Object.hasOwn(attrs, field.name) ? (attrs[field.name] ?? '') : null;
          // The same element (a serializer may write `>` in a value as `&gt;`).
          expect(parse(pl.update(changed, { kind: 'attribute', name: field.name, value: restore })), at).toBe(
            parse(html),
          );
        }
      }
    }
  });

  it('assigns ids only where they are missing', () => {
    const missing = (s: string) => engine.validate(s).issues.filter((i) => i.code === 'ID_MISSING');
    if (missing(source).length === 0) expect(pl.assignIds(source)).toBe(source);
    const named = (tag: string) => tag === PAGE_TAG || tag === REFERENCE_TAG || registered.has(tag);
    const stripped = applyEdits(
      source,
      scanRanges(source).flatMap(({ tag, range }) =>
        named(tag)
          ? range.startTag.attributes
              .filter((a) => a.name === 'id')
              .map((a) => ({ start: a.start - 1, end: a.end, text: '' }))
          : [],
      ),
    );
    const filled = pl.assignIds(stripped);
    expect(missing(filled)).toEqual([]);
    expect(
      scanElements(filled)
        .filter((e) => named(e.tag))
        .every((e) => e.id),
    ).toBe(true);
    // Only ids were added: removing them again gives the stripped source.
    const prefixes = ['page', 'reference', ...descriptors.map((d) => d.idPrefix)].join('|');
    expect(filled.replace(new RegExp(` id="(${prefixes})-\\d+"`, 'g'), '')).toBe(stripped);
  });

  it('outlines pages, reference sheets and components with the issue totals of validation', () => {
    const outline = pl.outline(source);
    const report = engine.validate(source);
    expect(outline.errors).toBe(report.issues.filter((i) => i.severity === 'error').length);
    expect(outline.warnings).toBe(report.issues.filter((i) => i.severity === 'warning').length);
    expect([...outline.pages, ...outline.references].flatMap((p) => p.components.map((i) => i.id))).toEqual(
      parsedComponents(parseHtml(source)).map((e) => e.attrs.id ?? null),
    );
    if (fixture.metadata !== null) {
      expect(outline.pages.map((p) => p.label)).toEqual(fixture.metadata.pages.map((p) => p.label));
      expect(outline.references.map((s) => s.label)).toEqual(
        (fixture.metadata.references ?? []).map((s) => s.label),
      );
    }
  });

  it('describes every issue in Polish and English', () => {
    for (const issue of engine.validate(source).issues) {
      for (const authoring of [pl, en]) {
        const text = authoring.describe(issue);
        expect(text, `${issue.code} ${authoring.locale}`).not.toBe(issue.code);
        expect(text).not.toMatch(/[{}]/);
      }
    }
  });

  if (!fixture.valid) {
    it('shows the blocking issues instead of a preview', async () => {
      const result = await pl.preview(source);
      expect(result.ok).toBe(false);
      // The blocking ones: warnings (a document of flash cards alone has nothing graded) come along.
      expect(result.issues.filter((i) => i.severity === 'error').map((i) => i.code)).toEqual(
        fixture.issues.filter((i) => i.severity === 'error').map((i) => i.code),
      );
    });
    return;
  }

  it('previews the golden view and grades every grading case locally', async () => {
    const result = await pl.preview(source);
    if (!result.ok) throw new Error(`${fixture.id} does not preview`);
    expect(result.view).toBe(fixture.view);
    for (const c of fixture.grading) {
      // Hint costs, a teacher's points: a checker counts the hints it gave and nobody gives points in a check, so the
      // conformance suite and the server's contract test grade those cases.
      if (c.hintsUsed !== undefined || c.external !== undefined) continue;
      const resolved = await resolveCase(c);
      const request = { answers: resolved.answers, ...resolved.options };
      if (
        resolved.options.page !== undefined &&
        !(fixture.key?.pages ?? []).includes(resolved.options.page)
      ) {
        await expect(result.checker.check(request), c.name).rejects.toMatchObject({
          problem: { code: 'not_found' },
        });
        expect(c.expect.max).toBe(0);
        continue;
      }
      const { result: graded } = await result.checker.check(request);
      expect({ score: graded.score, max: graded.max, correct: graded.correct }, c.name).toEqual({
        score: c.expect.score,
        max: c.expect.max,
        correct: c.expect.correct,
      });
      for (const [group, verdict] of Object.entries(resolved.verdicts)) {
        expect(graded.groups.find((g) => g.id === group)?.verdict, `${c.name} ${group}`).toBe(verdict);
      }
    }
  });
});
