/**
 * The inspector of a rich block (`content: 'flow'`): its inline children sit in its text, and child fields list and
 * change them wherever they are; a child flag's label and help get the counts.
 */
import type { ComponentDefinition, ComponentManifest, EditorDescriptor } from '@astrolabe/core';
import { createEngine, kit } from '@astrolabe/engine';
import { describe, expect, it } from 'vitest';
import { createAuthoring } from './authoring.js';

const manifest: ComponentManifest = {
  tag: 'test-passage',
  version: 1,
  display: 'block',
  graded: false,
  attributes: [],
  content: 'flow',
  children: [
    {
      tag: 'test-term',
      visibility: 'public',
      content: 'inline',
      min: 1,
      max: null,
      attributes: [
        { name: 'id', type: 'id', visibility: 'public', required: true },
        { name: 'key', type: 'boolean', visibility: 'private' },
      ],
    },
  ],
  scoring: null,
  variants: null,
  slotKinds: [],
  issues: [],
  messages: 'test.passage',
  a11y: { pattern: 'none', keys: [] },
  cssParts: [],
};
const definition: ComponentDefinition = {
  manifest,
  validate() {},
  slots: () => [],
  toView: (el, ctx) => kit.publicView(el, manifest, ctx),
};
const descriptor: EditorDescriptor = {
  manifest,
  messages: [
    {
      namespace: 'test.passage',
      locale: 'en',
      messages: {
        'editor.terms': 'Key terms: {checked} of {count}',
        'editor.terms.help': '{count, plural, one {# term} other {# terms}} in the text.',
      },
    },
  ],
  label: 'editor.label',
  description: 'editor.description',
  icon: 'note',
  idPrefix: 'passage',
  template: '<test-passage id="{{id}}"><p>Text</p></test-passage>',
  fields: [
    {
      kind: 'child-flag',
      tag: 'test-term',
      attribute: 'key',
      label: 'editor.terms',
      help: 'editor.terms.help',
    },
  ],
};
const authoring = createAuthoring({
  engine: createEngine({ components: [definition] }),
  descriptors: [descriptor],
  locale: 'en',
});

const PASSAGE =
  '<test-passage id="t1"><p>Jest <test-term id="a" key>kot</test-term> i <strong><test-term id="b">pies</test-term></strong>.</p>' +
  '<ul><li>Oraz <test-term id="c" key>ryba</test-term></li></ul></test-passage>';

describe('the inspector of a rich block', () => {
  it('lists the inline children wherever they are, with counts in the label and help', () => {
    const [field] = authoring.inspect(PASSAGE)?.fields ?? [];
    expect(field).toMatchObject({
      kind: 'child-flag',
      label: 'Key terms: 2 of 3',
      help: '3 terms in the text.',
      children: [
        { index: 0, id: 'a', label: 'kot', checked: true },
        { index: 1, id: 'b', label: 'pies', checked: false },
        { index: 2, id: 'c', label: 'ryba', checked: true },
      ],
    });
  });

  it('changes the flag of the child it lists, leaving the rest as written', () => {
    const changed = authoring.update(PASSAGE, {
      kind: 'child-flag',
      tag: 'test-term',
      attribute: 'key',
      index: 1,
      value: true,
    });
    expect(changed).toBe(PASSAGE.replace('<test-term id="b">', '<test-term id="b" key>'));
    const off = authoring.update(changed, {
      kind: 'child-flag',
      tag: 'test-term',
      attribute: 'key',
      index: 2,
      value: false,
    });
    expect(off).toBe(changed.replace('<test-term id="c" key>', '<test-term id="c">'));
  });
});
