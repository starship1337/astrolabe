/**
 * Badges in the authoring kit: their card (`Authoring.inspect`), the changes it makes, and `insertBadge` over any
 * adapter. The browser tests (`editor-tiptap/src/badges.browser.test.ts`) drive the same through the built-in surface.
 */
import type { EditorAdapter } from '@astl/core';
import { createEngine } from '@astl/engine';
import { describe, expect, it } from 'vitest';
import { gapDefinition } from '../../components/src/gap/definition.js';
import { gapEditor } from '../../components/src/gap/editor.js';
import { createAuthoring, insertBadge } from './authoring.js';
import type { InspectorFieldModel } from './inspect.js';

const engine = createEngine({ components: [gapDefinition], secret: 'editor-preview-only-key' });
const authoring = (locale: string) => createAuthoring({ engine, descriptors: [gapEditor], locale });

const summary = (field: InspectorFieldModel) =>
  field.kind === 'text'
    ? ['text', field.value]
    : field.kind === 'attribute' && field.control === 'select'
      ? [field.name, field.value, field.options.map((option) => option.label)]
      : [field.kind];

describe('the card of a badge', () => {
  it('Given a badge, Then it shows its text, then its shape, fill and colour, each written or its default', () => {
    const model = authoring('en').inspect('<astl-badge id="b1" shape="tag" palette="3">new</astl-badge>');
    expect(model?.tag).toBe('astl-badge');
    expect(model?.id).toBe('b1');
    expect(model?.label).toBe('Badge');
    expect(model?.fields.map(summary)).toEqual([
      ['text', 'new'],
      ['shape', 'tag', ['Pill', 'Circle', 'Square', 'Shield', 'Tag']],
      ['fill', 'solid', ['Solid', 'Soft', 'Outline']],
      ['palette', '3', ['Accent colour', ...Array.from({ length: 8 }, (_, i) => `Theme colour ${i + 1}`)]],
    ]);
  });

  it('Given Polish, Then every label is Polish', () => {
    const model = authoring('pl').inspect('<astl-badge id="b1">7</astl-badge>');
    expect(model?.label).toBe('Znaczek');
    expect(model?.fields.map(summary)).toEqual([
      ['text', '7'],
      ['shape', 'pill', ['Pigułka', 'Koło', 'Kwadrat', 'Tarcza', 'Etykieta']],
      ['fill', 'solid', ['Pełne', 'Jasne', 'Obrys']],
      ['palette', '', ['Kolor akcentu', ...Array.from({ length: 8 }, (_, i) => `Kolor motywu ${i + 1}`)]],
    ]);
  });

  it('Given an unknown shape in the source, Then the field shows the default', () => {
    const model = authoring('en').inspect('<astl-badge id="b1" shape="star">7</astl-badge>');
    expect(model?.fields.map(summary)[1]?.[1]).toBe('pill');
  });

  it('Given a new text, Then it replaces the whole content, escaped, and nothing else changes', () => {
    const kit = authoring('en');
    const before = '<astl-badge id="b1" shape="circle"><b>7</b></astl-badge>';
    expect(kit.update(before, { kind: 'text', value: 'A < B & C' })).toBe(
      '<astl-badge id="b1" shape="circle">A &lt; B &amp; C</astl-badge>',
    );
    expect(kit.update(before, { kind: 'attribute', name: 'palette', value: '2' })).toBe(
      '<astl-badge id="b1" shape="circle" palette="2"><b>7</b></astl-badge>',
    );
  });
});

describe('insertBadge', () => {
  it('Given an adapter, Then it inserts a pill holding 1 with the first free id', () => {
    let source = '<astl-doc lang="en"><p><astl-badge id="badge-1">x</astl-badge></p></astl-doc>';
    const inserted: string[] = [];
    const adapter = {
      getSource: () => source,
      insert: (html: string) => {
        inserted.push(html);
        source = source.replace('</p>', `${html}</p>`);
      },
    } as unknown as EditorAdapter;
    expect(insertBadge(adapter)).toBe('<astl-badge id="badge-2">1</astl-badge>');
    expect(inserted).toEqual(['<astl-badge id="badge-2">1</astl-badge>']);
    expect(engine.validate(source).issues.map((issue) => issue.code)).toEqual(['NO_COMPONENTS']);
  });
});
