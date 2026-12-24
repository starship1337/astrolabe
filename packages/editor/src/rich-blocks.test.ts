/**
 * The inspector of a rich block (`content: 'flow'`): its inline children sit in its text, and child fields list and
 * change them wherever they are; a child flag's label and help get the counts. Children that lead the block and that
 * the inline ones may choose (`none`: topics of terms) hide the flag, and a new one goes after the heading.
 */
import type { ComponentDefinition, ComponentManifest, EditorDescriptor } from '@astl/core';
import { createEngine, kit } from '@astl/engine';
import { describe, expect, it } from 'vitest';
import { createAuthoring } from './authoring.js';
import type { InspectorFieldModel } from './inspect.js';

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

/** The passage with a heading and topics that lead it; a term may name a topic. */
const topics: ComponentManifest = {
  ...manifest,
  children: [
    {
      tag: 'test-heading',
      visibility: 'public',
      content: 'inline',
      place: 'lead',
      min: 0,
      max: 1,
      attributes: [],
    },
    {
      tag: 'test-topic',
      visibility: 'public',
      content: 'inline',
      place: 'lead',
      min: 0,
      max: 4,
      attributes: [
        { name: 'id', type: 'id', visibility: 'public', required: true },
        { name: 'palette', type: 'integer', visibility: 'public', min: 1, max: 8 },
      ],
    },
    ...manifest.children.map((term) => ({
      ...term,
      attributes: [
        ...term.attributes,
        { name: 'topic', type: 'string', visibility: 'private' } as (typeof term.attributes)[number],
      ],
    })),
  ],
};
const inTopics = createAuthoring({
  engine: createEngine({ components: [{ ...definition, manifest: topics }] }),
  descriptors: [
    {
      ...descriptor,
      manifest: topics,
      messages: [
        {
          namespace: 'test.passage',
          locale: 'en',
          messages: {
            'editor.terms': 'Key terms: {checked} of {count}',
            'editor.topics': 'Topics',
            'editor.palette': 'Colour',
            'editor.topicOf': 'The topic of each term',
            'editor.noTopic': 'none',
          },
        },
      ],
      fields: [
        {
          kind: 'child-flag',
          tag: 'test-term',
          attribute: 'key',
          label: 'editor.terms',
          unless: 'test-topic',
        },
        {
          kind: 'child-table',
          tag: 'test-topic',
          columns: [{ attribute: 'palette', label: 'editor.palette' }],
          label: 'editor.topics',
        },
        {
          kind: 'child-choice',
          tag: 'test-term',
          attribute: 'topic',
          options: 'test-topic',
          none: 'editor.noTopic',
          label: 'editor.topicOf',
        },
      ],
    },
  ],
  locale: 'en',
});

describe('the inspector of a rich block with children to choose from', () => {
  const HEADING = '<test-heading>Pets</test-heading>';
  const TERMS =
    '<p>A <test-term id="a" topic="f">cat</test-term>, a <test-term id="b">dog</test-term> and a <test-term id="c" topic="gone">hen</test-term>.</p>';
  const TOPICS =
    '<test-topic id="f">furry</test-topic><test-topic id="l" palette="1">loud</test-topic><test-topic id="s">small</test-topic>';
  const passage = (...parts: string[]) => `<test-passage id="t1">${parts.join('')}</test-passage>`;
  const kinds = (html: string) => (inTopics.inspect(html)?.fields ?? []).map((field) => field.kind);
  const found = <K extends InspectorFieldModel['kind']>(html: string, kind: K) =>
    inTopics.inspect(html)?.fields.find((field) => field.kind === kind) as
      | Extract<InspectorFieldModel, { kind: K }>
      | undefined;

  it('shows the flag without them, and the choice of each child with them', () => {
    const plain = passage('<p>A <test-term id="a" key>cat</test-term>.</p>');
    expect(kinds(plain)).toEqual(['child-flag', 'child-table']);
    expect(kinds(passage(TOPICS, TERMS))).toEqual(['child-table', 'child-choice']);
    // A choice whose topics are gone can still be taken back.
    expect(kinds(passage(TERMS))).toEqual(['child-flag', 'child-table', 'child-choice']);
  });

  it('offers "none" first, each of them by its text, and a written id that names none of them last', () => {
    const named = [
      { value: '', label: 'none' },
      { value: 'f', label: 'furry' },
      { value: 'l', label: 'loud' },
      { value: 's', label: 'small' },
    ];
    expect(found(passage(TOPICS, TERMS), 'child-choice')).toMatchObject({
      label: 'The topic of each term',
      control: 'select',
      children: [
        { id: 'a', label: 'cat', value: 'f', options: named },
        { id: 'b', label: 'dog', value: '', options: named },
        { id: 'c', label: 'hen', value: 'gone', options: [...named, { value: 'gone', label: 'gone' }] },
      ],
    });
  });

  it('says which slot of the palette each shows: its own, else the next that none names', () => {
    expect(found(passage(TOPICS, TERMS), 'child-table')?.rows.map((row) => [row.label, row.palette])).toEqual(
      [
        ['furry', 2],
        ['loud', 1],
        ['small', 3],
      ],
    );
  });

  it('names the word that a child is a letter or a part of, whatever formats it', () => {
    const letters = passage(
      '<p>k<test-term id="a" key>o</test-term>t, <strong>m<test-term id="b">ys</test-term></strong>z <test-term id="c">dom</test-term>-ek</p>' +
        '<ul><li>pies</li><li><test-term id="d">i</test-term><br>a</li></ul>',
    );
    expect(found(letters, 'child-flag')?.children.map((child) => child.label)).toEqual([
      'o (kot)',
      'ys (mysz)',
      'dom',
      'i',
    ]);
  });

  it('adds the first of them after the heading, or first, on a line of its own when the block has lines', () => {
    const add = (html: string, id = 'n') =>
      inTopics.update(html, { kind: 'child-add', tag: 'test-topic', attributes: { id } });
    const text = '<p>A cat.</p>';
    expect(add(passage(HEADING, text))).toBe(passage(HEADING, '<test-topic id="n"></test-topic>', text));
    expect(add(passage(text))).toBe(passage('<test-topic id="n"></test-topic>', text));
    expect(add(passage(HEADING, TOPICS, text))).toBe(
      passage(HEADING, TOPICS, '<test-topic id="n"></test-topic>', text),
    );
    expect(add('<test-passage id="t1">\n  <p>A cat.</p>\n</test-passage>')).toBe(
      '<test-passage id="t1">\n  <test-topic id="n"></test-topic>\n  <p>A cat.</p>\n</test-passage>',
    );
    expect(add('<test-passage id="t1"></test-passage>')).toBe(
      '<test-passage id="t1"><test-topic id="n"></test-topic></test-passage>',
    );
  });
});
