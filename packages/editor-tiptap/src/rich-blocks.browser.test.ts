/**
 * Rich blocks (`content: 'flow'`) on the TipTap surface: an editable block whose inline children are marks over its
 * text, kept only inside a block that declares them, each with its own id; Delete on a selected block keeps its
 * text; the `wrap` command (`EditorDescriptor.wrap`) marks and unmarks the selected words.
 */
import type { ComponentDefinition, ComponentManifest, EditorDescriptor } from '@astl/core';
import { createAuthoring } from '@astl/editor';
import { createEngine, kit } from '@astl/engine';
import { Editor } from '@tiptap/core';
import { NodeSelection, TextSelection } from '@tiptap/pm/state';
import { afterEach, describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { builtInDefinitions } from '../../components/src/definitions.js';
import { builtInEditors } from '../../components/src/editors.js';
import { createTiptapAdapter } from './adapter.js';
import { astrolabeExtensions } from './nodes.js';

/** A passage with words to pick (`key`, private, marks the right ones), and a note of rich content. */
const passage: ComponentManifest = {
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
const note: ComponentManifest = { ...passage, tag: 'test-note', children: [], messages: 'test.note' };
const definition = (manifest: ComponentManifest): ComponentDefinition => ({
  manifest,
  validate() {},
  slots: () => [],
  toView: (el, ctx) => kit.publicView(el, manifest, ctx),
});
const descriptor = (manifest: ComponentManifest, prefix: string, wrap?: EditorDescriptor['wrap']) => ({
  manifest,
  label: 'editor.label',
  description: 'editor.description',
  icon: 'note',
  idPrefix: prefix,
  template: `<${manifest.tag} id="{{id}}"><p>Text</p></${manifest.tag}>`,
  ...(wrap === undefined ? {} : { wrap }),
});

const engine = createEngine({
  components: [...builtInDefinitions, definition(passage), definition(note)],
  secret: 'a-test-secret-of-32-characters!!',
});
const authoring = createAuthoring({
  engine,
  descriptors: [
    ...builtInEditors,
    descriptor(passage, 'passage', { label: 'editor.wrap', child: 'test-term', attributes: { key: '' } }),
    descriptor(note, 'note'),
  ],
  locale: 'en',
});
const editors: Editor[] = [];

afterEach(() => {
  for (const editor of editors.splice(0)) editor.destroy();
  document.body.replaceChildren();
});

function open(source: string) {
  const element = document.body.appendChild(document.createElement('div'));
  const editor = new Editor({ element, injectCSS: false, extensions: astrolabeExtensions(authoring) });
  editors.push(editor);
  const adapter = createTiptapAdapter(editor, engine.manifests);
  adapter.setSource(`<astl-doc lang="pl">${source}</astl-doc>`);
  const body = () => adapter.getSource().replace(/^<astl-doc lang="pl">|<\/astl-doc>$/g, '');
  return { editor, adapter, body };
}

/** The document position of `text` (its start, or with `end` its end). */
function at(editor: Editor, text: string, end = false): number {
  let pos = -1;
  editor.state.doc.descendants((node, offset) => {
    const index = node.isText ? (node.text ?? '').indexOf(text) : -1;
    if (pos === -1 && index !== -1) pos = offset + index + (end ? text.length : 0);
    return pos === -1;
  });
  if (pos === -1) throw new Error(`no "${text}" in the document`);
  return pos;
}

function select(editor: Editor, from: string, to: string = from): void {
  const { doc } = editor.state;
  editor.view.dispatch(
    editor.state.tr.setSelection(TextSelection.create(doc, at(editor, from), at(editor, to, true))),
  );
}

describe('rich blocks on the TipTap surface', () => {
  it('keep their content and inline children as written, as plain spans in the editing DOM', () => {
    const source =
      '<test-note id="n1"><h3>Uwaga</h3><p>Coś <em>ważnego</em>.</p><ul><li><p>Jeden</p></li></ul></test-note>' +
      '<test-passage id="t1"><p>Na łące jest <test-term id="a" key="">kot</test-term> i <test-term id="b">pies</test-term>.</p></test-passage>';
    const { editor, body } = open(source);
    expect(body()).toBe(source);
    expect(editor.view.dom.querySelector('test-term, test-passage, test-note')).toBeNull();
    const marks = [...editor.view.dom.querySelectorAll<HTMLElement>('.astl-mark')];
    expect(marks.map((m) => [m.textContent, m.hasAttribute('data-flagged')])).toEqual([
      ['kot', true],
      ['pies', false],
    ]);
    // A word in formatting stays one word: its mark is written outside the formatting.
    const bold = open(
      '<test-passage id="t1"><p><strong>Ala <test-term id="a">ma</test-term></strong> k<test-term id="b">o<em>t</em></test-term></p></test-passage>',
    );
    expect(bold.body()).toBe(
      '<test-passage id="t1"><p><strong>Ala </strong><test-term id="a"><strong>ma</strong></test-term> k<test-term id="b">o<em>t</em></test-term></p></test-passage>',
    );
  });

  it('keep a child that leads them (a prompt) as an editable node before their content; content without one stays as it was', () => {
    const words = '<p>Na łące jest <astl-mark-word id="a" correct="">kot</astl-mark-word>.</p>';
    const source = `<astl-mark-words id="m1"><astl-prompt>Które to <em>zwierzęta</em>?</astl-prompt>${words}</astl-mark-words>`;
    const { editor, body } = open(source);
    expect(body()).toBe(source);
    let block: string[] = [];
    editor.state.doc.descendants((node) => {
      if (node.type.name === 'astlMarkWords') block = node.content.content.map((child) => child.type.name);
      return block.length === 0;
    });
    expect(block).toEqual(['astlPrompt', 'paragraph']);
    editor.commands.insertContentAt(at(editor, 'Które'), 'Powiedz: ');
    expect(body()).toContain('<astl-prompt>Powiedz: Które to <em>zwierzęta</em>?</astl-prompt><p>');
    expect(open(`<astl-mark-words id="m1">${words}</astl-mark-words>`).body()).toBe(
      `<astl-mark-words id="m1">${words}</astl-mark-words>`,
    );
  });

  it('keep inline children only in a block that declares them, each with an id of its own', () => {
    expect(open('<p>Luźne <test-term id="x" key="">słowo</test-term>.</p>').body()).toBe(
      '<p>Luźne słowo.</p>',
    );
    const copies = open(
      '<test-passage id="t1"><p><test-term id="a" key="">kot</test-term> <test-term id="a" key="">kot</test-term> <test-term key="">pies</test-term></p></test-passage>',
    );
    expect(copies.body()).toBe(
      '<test-passage id="t1"><p><test-term id="a" key="">kot</test-term> <test-term id="test-term-1">kot</test-term> <test-term id="test-term-2" key="">pies</test-term></p></test-passage>',
    );
  });

  it('go on Delete or Backspace when selected, keeping their text and dropping their inline children', async () => {
    for (const key of ['{Delete}', '{Backspace}']) {
      const { editor, body } = open(
        '<p>Przed.</p><test-passage id="t1"><p>Jest <test-term id="a" key="">kot</test-term>.</p><p>Drugi.</p></test-passage>',
      );
      const block = at(editor, 'Jest') - 2;
      editor.view.dispatch(editor.state.tr.setSelection(NodeSelection.create(editor.state.doc, block)));
      editor.view.focus();
      await userEvent.keyboard(key);
      expect(body(), key).toBe('<p>Przed.</p><p>Jest kot.</p><p>Drugi.</p>');
      editor.destroy();
    }
  });

  it('wrap the selected words in a block of the type, marked with the command attributes, and unmark them', () => {
    const { editor, adapter, body } = open('<p>Kot i pies.</p><p>Ryba pływa.</p>');
    select(editor, 'Kot', 'pies');
    expect(adapter.wrap?.('test-passage')).toBe(true);
    expect(body()).toBe(
      '<test-passage id="passage-1"><p><test-term id="test-term-1" key="">Kot</test-term> <test-term id="test-term-2" key="">i</test-term> <test-term id="test-term-3" key="">pies</test-term>.</p></test-passage><p>Ryba pływa.</p>',
    );
    expect(adapter.getSelection()).toEqual({ id: 'passage-1', tag: 'test-passage' });
    // On marked words it unmarks them; a collapsed cursor takes the word it is in.
    select(editor, 'i');
    adapter.wrap?.('test-passage');
    expect(body()).toContain('</test-term> i <test-term id="test-term-3"');
    editor.commands.setTextSelection(at(editor, 'Kot') + 1);
    adapter.wrap?.('test-passage');
    expect(body()).toContain('<p>Kot i <test-term id="test-term-3" key="">pies</test-term>.</p>');
    // A word in the next paragraph: its new block joins the one before.
    select(editor, 'pływa');
    adapter.wrap?.('test-passage');
    expect(body()).toBe(
      '<test-passage id="passage-1"><p>Kot i <test-term id="test-term-3" key="">pies</test-term>.</p><p>Ryba <test-term id="test-term-1" key="">pływa</test-term>.</p></test-passage>',
    );
  });

  it('wrap nothing inside another component, in a figure caption, or for a type without the command', () => {
    const choice =
      '<astl-choice id="q1"><astl-prompt>Które pływa?</astl-prompt><astl-option id="a" correct>Ryba</astl-option><astl-option id="b">Kot</astl-option></astl-choice>';
    const { editor, adapter, body } = open(choice);
    select(editor, 'Ryba');
    expect(adapter.wrap?.('test-passage')).toBe(false);
    expect(adapter.wrap?.('test-note')).toBe(false);
    expect(body()).not.toContain('test-');
    const pictures = open(
      '<figure><img src="https://assets.example.org/cat.png" alt="Kot"><figcaption>Kot śpi</figcaption></figure>',
    );
    select(pictures.editor, 'śpi');
    expect(pictures.adapter.wrap?.('test-passage')).toBe(false);
  });
});
