/**
 * Rich blocks (`content: 'flow'`) on the TipTap surface: an editable block whose inline children are marks over its
 * text, kept only inside a block that declares them, each with its own id; Delete on a selected block keeps its
 * text; the `wrap` command (`EditorDescriptor.wrap`) marks and unmarks the selected words, or a letter in one.
 * Children that lead a block and repeat (the colours of words) are lines of their own, which show their colour.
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
    // What leads them (a prompt, the name of a colour) stays as text of its own, not as a question made up to hold it.
    const { editor, body } = open(
      '<astl-mark-words id="m1"><astl-prompt>Zaznacz <em>oba</em>.</astl-prompt><astl-mark-category id="a">rzeczowniki</astl-mark-category><astl-mark-category id="b"></astl-mark-category><p>Kot śpi.</p></astl-mark-words>',
    );
    editor.view.dispatch(editor.state.tr.setSelection(NodeSelection.create(editor.state.doc, 0)));
    editor.view.focus();
    await userEvent.keyboard('{Backspace}');
    expect(body()).toBe('<p>Zaznacz <em>oba</em>.</p><p>rzeczowniki</p><p>Kot śpi.</p>');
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

  it('wrap the part of a word that is selected, and unmark every letter of a word that is', () => {
    const { editor, adapter, body } = open('<test-passage id="t1"><p>Kot i pies-ek.</p></test-passage>');
    const part = (from: string, start: number, end: number) =>
      editor.commands.setTextSelection({ from: at(editor, from) + start, to: at(editor, from) + end });
    part('Kot', 1, 2);
    adapter.wrap?.('test-passage');
    expect(body()).toContain('<p>K<test-term id="test-term-1" key="">o</test-term>t i pies-ek.</p>');
    // Another letter of the same word, which stands on its own now, and a part of a longer one.
    part('K', 0, 1);
    adapter.wrap?.('test-passage');
    part('pies-ek', 5, 7);
    adapter.wrap?.('test-passage');
    expect(body()).toContain(
      '<p><test-term id="test-term-2" key="">K</test-term><test-term id="test-term-1" key="">o</test-term>t i pies-<test-term id="test-term-3" key="">ek</test-term>.</p>',
    );
    // With the cursor in a word, or all of it selected, its letters go together.
    editor.commands.setTextSelection(at(editor, 'K'));
    adapter.wrap?.('test-passage');
    expect(body()).toContain('<p>Kot i pies-<test-term id="test-term-3" key="">ek</test-term>.</p>');
    // Letters and the next word: words are whole again.
    editor.commands.setTextSelection({ from: at(editor, 'Kot') + 2, to: at(editor, 'i pies') + 1 });
    adapter.wrap?.('test-passage');
    expect(body()).toContain(
      '<p><test-term id="test-term-1" key="">Kot</test-term> <test-term id="test-term-2" key="">i</test-term> pies-<test-term',
    );
  });
});

describe('children that lead a rich block and repeat (the colours of words)', () => {
  const PROMPT = '<astl-prompt>Zaznacz wyrazy.</astl-prompt>';
  const NOUNS = '<astl-mark-category id="noun">rzeczowniki</astl-mark-category>';
  const VERBS = '<astl-mark-category id="verb" palette="5">czasowniki</astl-mark-category>';
  const TEXT =
    '<p>Mały <astl-mark-word id="a" category="noun">kot</astl-mark-word> <strong><astl-mark-word id="b" category="verb">śpi</astl-mark-word></strong> <astl-mark-word id="c">dziś</astl-mark-word>.</p>';
  const passage = (...parts: string[]) => `<astl-mark-words id="m1">${parts.join('')}</astl-mark-words>`;
  /** Types with real keys, the cursor at the end of `text`. */
  const typeAfter = async (editor: Editor, text: string, keys: string) => {
    editor.view.focus();
    editor.commands.setTextSelection(at(editor, text, true));
    await userEvent.keyboard(keys);
  };

  it('keep them as written, as editable lines before the content', () => {
    const source = passage(PROMPT, NOUNS, VERBS, TEXT);
    const { editor, body } = open(source);
    expect(body()).toBe(
      source.replace(
        '<strong><astl-mark-word id="b" category="verb">śpi</astl-mark-word></strong>',
        '<astl-mark-word id="b" category="verb"><strong>śpi</strong></astl-mark-word>',
      ),
    );
    editor.commands.insertContentAt(at(editor, 'rzeczowniki', true), ' i nazwy');
    expect(body()).toContain('>rzeczowniki i nazwy</astl-mark-category>');
    // Without them, and with loose text after the prompt, none comes by itself.
    for (const plain of [passage(PROMPT, '<p>Kot.</p>'), passage('<p>Kot.</p>')])
      expect(open(plain).body()).toBe(plain);
    expect(open(passage(PROMPT, 'Kot śpi.')).body()).toBe(passage(PROMPT, '<p>Kot śpi.</p>'));
  });

  it('show the colour of each at its name and under its words: its own slot, else the next free one', () => {
    const { editor } = open(passage(NOUNS, VERBS, TEXT));
    const dom = editor.view.dom;
    const shown = () =>
      [...dom.querySelectorAll<HTMLElement>('[data-astl-palette]')].map((el) => [
        el.textContent?.trim(),
        el.dataset.astlPalette,
      ]);
    expect(shown()).toEqual([
      ['rzeczowniki', '1'],
      ['czasowniki', '5'],
      ['kot', '1'],
      ['śpi', '5'],
    ]);
    // Another slot at once under its words.
    const { doc } = editor.state;
    doc.descendants((node, pos) => {
      if ((node.attrs.attributes as Record<string, string> | undefined)?.id === 'noun')
        editor.view.dispatch(
          editor.state.tr.setNodeAttribute(pos, 'attributes', { id: 'noun', palette: '7' }),
        );
      return true;
    });
    expect(shown().map(([, slot]) => slot)).toEqual(['7', '5', '7', '5']);
  });

  it('get another on Enter, with an id of its own, up to the most the block may have; then the cursor goes on', async () => {
    const { editor, body } = open(passage(PROMPT, NOUNS, VERBS, TEXT));
    await typeAfter(editor, 'czasowniki', '{Enter}przymiotniki');
    expect(body()).toContain(
      `${VERBS}<astl-mark-category id="mark-category-1">przymiotniki</astl-mark-category><p>`,
    );
    await typeAfter(editor, 'przymiotniki', '{Enter}inne');
    expect(body()).toContain('<astl-mark-category id="mark-category-2">inne</astl-mark-category><p>');
    await typeAfter(editor, 'inne', '{Enter}x');
    expect(body()).toContain('inne</astl-mark-category><p>xMały ');
    // From the prompt, the cursor goes to the first of them; an empty one goes on Backspace.
    await typeAfter(editor, 'wyrazy.', '{Enter}y');
    expect(body()).toContain(`${PROMPT}<astl-mark-category id="noun">yrzeczowniki<`);
    await typeAfter(editor, 'inne', '{Backspace}{Backspace}{Backspace}{Backspace}{Backspace}');
    expect(body()).not.toContain('mark-category-2');
    expect(body()).toContain('przymiotniki</astl-mark-category><p>');
  });

  it('come only from the author: Enter after a prompt with none makes a paragraph', async () => {
    const { editor, body } = open(passage(PROMPT, '<p>Kot.</p>'));
    await typeAfter(editor, 'wyrazy.', '{Enter}Nowy.');
    expect(body()).toBe(passage(PROMPT, '<p>Nowy.</p><p>Kot.</p>'));
  });

  it('a word marked beside them belongs to none, without the mark of a right word', () => {
    const { editor, adapter, body } = open(passage(NOUNS, VERBS, TEXT));
    select(editor, 'Mały');
    adapter.wrap?.('astl-mark-words');
    expect(body()).toContain('<p><astl-mark-word id="mark-word-1">Mały</astl-mark-word> ');
    const plain = open(passage('<p>Kot.</p>'));
    select(plain.editor, 'Kot');
    plain.adapter.wrap?.('astl-mark-words');
    expect(plain.body()).toContain('<astl-mark-word id="mark-word-1" correct="">Kot</astl-mark-word>');
  });

  it('a word marked in the paragraph after their block goes into it; before it, into a block of its own', () => {
    const { editor, adapter, body } = open(`<p>Przed.</p>${passage(PROMPT, NOUNS, VERBS, TEXT)}<p>Po.</p>`);
    select(editor, 'Po');
    adapter.wrap?.('astl-mark-words');
    // In a block with colours, no mark of a right word.
    expect(body()).toMatch(
      /<p><astl-mark-word id="mark-word-1">Po<\/astl-mark-word>\.<\/p><\/astl-mark-words>$/,
    );
    // The block's prompt and colours stay first in it.
    select(editor, 'Przed');
    expect(adapter.wrap?.('astl-mark-words')).toBe(true);
    expect(body()).toContain(
      `<astl-mark-words id="mark-words-1"><p><astl-mark-word id="mark-word-2" correct="">Przed</astl-mark-word>.</p></astl-mark-words><astl-mark-words id="m1">${PROMPT}`,
    );
  });

  it('hold no marked words, nor does the prompt: those are in the text', () => {
    const source = passage(PROMPT, NOUNS, VERBS, '<p>Mały kot.</p>');
    const { editor, adapter, body } = open(source);
    for (const word of ['Zaznacz', 'rzeczowniki']) {
      select(editor, word);
      expect(adapter.wrap?.('astl-mark-words'), word).toBe(false);
    }
    // From a colour into the text: only the words of the text.
    select(editor, 'czasowniki', 'Mały');
    expect(adapter.wrap?.('astl-mark-words')).toBe(true);
    expect(body()).toBe(source.replace('Mały', '<astl-mark-word id="mark-word-1">Mały</astl-mark-word>'));
  });

  it('take the formats of words, not of paragraphs, from the toolbar and from the keyboard', async () => {
    const source = passage(PROMPT, NOUNS, VERBS, TEXT);
    const { editor, adapter, body } = open(source);
    const before = body();
    for (const line of ['wyrazy.', 'rzeczowniki', 'czasowniki']) {
      select(editor, line);
      expect(adapter.formatState?.().enabled, line).toEqual(['bold', 'italic', 'underline', 'link']);
      for (const format of ['paragraph', 'heading', 'bulleted'] as const)
        expect(adapter.format?.(format), line).toBe(false);
      for (const keys of ['{Alt>}3{/Alt}', '{Alt>}0{/Alt}', '{Shift>}8{/Shift}'])
        await typeAfter(editor, line, `{ControlOrMeta>}${keys}{/ControlOrMeta}`);
    }
    expect(body()).toBe(before);
    // With all of the block selected too.
    editor.commands.selectAll();
    expect(adapter.format?.('bulleted')).toBe(false);
    editor.commands.setTextSelection(at(editor, 'Mały'));
    expect(adapter.formatState?.().enabled).toContain('heading');
  });

  it('what is typed at the start of a prompt, an option or a colour is text, though it starts a quote or a heading in a paragraph', async () => {
    const question = (prompt: string, option: string) =>
      `<astl-choice id="q"><astl-prompt>${prompt}</astl-prompt><astl-option id="a" correct="">${option}</astl-option></astl-choice>`;
    const { editor, body } = open(
      `${question('Który znak?', 'większe')}${passage(NOUNS, VERBS, TEXT)}<p>Koniec.</p>`,
    );
    const before = body();
    const typeBefore = async (text: string, keys: string) => {
      editor.view.focus();
      editor.commands.setTextSelection(at(editor, text));
      await userEvent.keyboard(keys);
    };
    await typeBefore('Który znak?', '> ');
    await typeBefore('większe', '> ');
    await typeBefore('czasowniki', '### ');
    expect(body()).toBe(
      before
        .replace(question('Który znak?', 'większe'), question('&gt; Który znak?', '&gt; większe'))
        .replace('>czasowniki<', '>### czasowniki<'),
    );
    await typeBefore('Koniec.', '> ');
    expect(body()).toMatch(/<blockquote><p>Koniec\.<\/p><\/blockquote>$/);
  });

  it('a click that selects a block (Ctrl or Cmd) on a prompt selects its question', async () => {
    const { editor } = open(`<p>Przed.</p>${passage(PROMPT, NOUNS, VERBS, TEXT)}`);
    const prompt = editor.view.dom.querySelector('.astl-child') as HTMLElement;
    await userEvent.click(prompt, { modifiers: ['ControlOrMeta'] });
    const { selection } = editor.state;
    expect(selection instanceof NodeSelection && selection.node.type.name).toBe('astlMarkWords');
  });

  it('keep their id with their text when Enter at its start puts a new one before them', async () => {
    const { editor, body } = open(passage(NOUNS, VERBS, TEXT));
    editor.view.focus();
    editor.commands.setTextSelection(at(editor, 'czasowniki'));
    await userEvent.keyboard('{Enter}');
    expect(body()).toContain(
      `${NOUNS}<astl-mark-category id="mark-category-1"></astl-mark-category>${VERBS}<p>`,
    );
    // An option keeps the mark of a right one too.
    const choice = (options: string) => `<astl-choice id="q">${options}</astl-choice>`;
    const right = '<astl-option id="a" correct="">Kot</astl-option>';
    const question = open(choice(`<astl-prompt>Kto?</astl-prompt>${right}`));
    question.editor.view.focus();
    question.editor.commands.setTextSelection(at(question.editor, 'Kot'));
    await userEvent.keyboard('{Enter}');
    expect(question.body()).toBe(
      choice(`<astl-prompt>Kto?</astl-prompt><astl-option id="option-1"></astl-option>${right}`),
    );
  });
});
