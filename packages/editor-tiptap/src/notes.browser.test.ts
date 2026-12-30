/**
 * Margin notes (`astl-note`) in the editor: "Margin note" in the Layout menu puts one in after the text with the cursor,
 * and one about what is selected points at it. The surface draws a note where it is written, as the player draws its
 * card, and says on it what it points at; its form changes its kind, its colour and what it points at. What a note
 * points at gets an id for it, which stays with it through what the author types, cuts and pastes, and which the source
 * has only while a note names it.
 */
import { afterEach, describe, expect, it, onTestFinished } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { DRAWINGS } from '../../core/src/testing/drawings.js';
import type { AstlStyleForm } from '../../editor/src/elements/style-form.js';
import { expectTargets, root, text, waitFor } from '../../editor/src/testing/kit.js';
import { expectNoSeriousViolations } from '../../player/src/testing/invariants.js';
import type { AstlEditor } from './element.js';
import {
  caretAfter,
  caretBefore,
  focusCommandRun,
  kit,
  mountEditor,
  openMenu,
  selectNode,
  selectText,
  settled,
  surface,
  tiptap,
} from './testing/editor.js';

afterEach(() => {
  document.body.replaceChildren();
});

const doc = (body: string, lang = 'en') => `<astl-doc lang="${lang}">${body}</astl-doc>`;
const body = (editor: AstlEditor) => editor.value.replace(/^<astl-doc[^>]*>|<\/astl-doc>$/g, '');
const notes = (editor: AstlEditor) => [
  ...(surface(editor) as HTMLElement).querySelectorAll<HTMLElement>('astl-note'),
];
const head = (note: HTMLElement | undefined) => note?.querySelector<HTMLElement>('.astl-note-head');
/** The label of its kind, there once the player's module of notes has loaded. */
const label = (note: HTMLElement | undefined) =>
  waitFor(() => head(note)?.querySelector<HTMLElement>('.astl-note-label'));
/** What the note says of what it points at. */
const about = (note: HTMLElement | undefined) => text(head(note)?.querySelector('.astl-note-about') ?? null);

const NOTE = (inner: string, attributes = '') => `<astl-note${attributes}>${inner}</astl-note>`;
const EMPTY = (attributes = '') => NOTE('<p></p>', attributes);
const GAP = (id: string) => `<astl-gap id="${id}" answer="x"></astl-gap>`;
const CHOICE =
  '<astl-choice id="q"><astl-prompt>Pick one</astl-prompt><astl-option id="a" correct="">Yes</astl-option><astl-option id="b">No</astl-option></astl-choice>';
const MAP = new URL('/packages/components/src/gap/fixtures/gap-notes/map.svg', location.href).href;
const PICTURE = `<img src="${MAP}" alt="A map">`;

async function type(editor: AstlEditor, keys: string): Promise<void> {
  await focusCommandRun();
  await userEvent.keyboard(keys);
  await settled(editor);
}

async function insertNote(editor: AstlEditor): Promise<void> {
  const menu = await openMenu(editor, 'layouts');
  await userEvent.click(root(menu).querySelector('[data-content="note"]') as HTMLElement);
  await settled(editor);
}

/** The note's form in the inspector: opened from its card's button. */
async function noteForm(editor: AstlEditor) {
  await settled(editor);
  const { inspector } = kit(editor);
  if (root(inspector).querySelector('astl-style-form') === null) {
    const button = await waitFor(() =>
      [...root(inspector).querySelectorAll('button')].find((one) => text(one).startsWith('Note style')),
    );
    await userEvent.click(button);
  }
  const form = await waitFor(() => root(inspector).querySelector<AstlStyleForm>('astl-style-form'));
  await form.updateComplete;
  const section = () => root(form).querySelector('[data-section="note"]') as HTMLElement;
  const field = (name: 'kind' | 'palette' | 'for') =>
    section().querySelector(`[data-note="${name}"]`) as HTMLSelectElement;
  const button = (name: string) =>
    [...section().querySelectorAll('button')].find((one) => text(one) === name) as HTMLButtonElement;
  return { form, section, field, button };
}

describe('"Margin note" from the Layout menu', () => {
  it('goes in after the paragraph with the cursor, to write in, about nothing yet', async () => {
    const { editor } = await mountEditor({ value: doc('<p>Before</p><p>After</p>') });
    await caretAfter(editor, 'Before');
    const before = editor.value;
    await insertNote(editor);
    expect(body(editor)).toBe(`<p>Before</p>${EMPTY()}<p>After</p>`);
    expect(about(notes(editor)[0])).toBe('Margin note');
    await type(editor, 'Look!');
    expect(body(editor)).toBe(`<p>Before</p>${NOTE('<p>Look!</p>')}<p>After</p>`);
    for (let i = 0; i < 2; i++) editor.adapter?.undo?.();
    expect(editor.value).toBe(before);
  });

  it('with words selected, points at them: they get an id, and one undo takes both away', async () => {
    const { editor } = await mountEditor({ value: doc('<p>One square is ten steps long.</p>') });
    selectText(editor, ' ten steps ');
    const before = editor.value;
    await insertNote(editor);
    expect(body(editor)).toBe(
      `<p>One square is <span id="about-1">ten steps</span> long.</p>${EMPTY(' for="about-1"')}<p></p>`,
    );
    expect(about(notes(editor)[0])).toBe('About: Words: ten steps');
    await type(editor, 'Write it down.');
    editor.adapter?.undo?.();
    editor.adapter?.undo?.();
    expect(editor.value).toBe(before);
    editor.adapter?.redo?.();
    expect(body(editor)).toContain('<span id="about-1">ten steps</span>');
    expect(body(editor)).toContain(EMPTY(' for="about-1"'));
  });

  it.each<[string, string, string, string, string?]>([
    ['all the words of a paragraph', 'One two', 'One two', '<p id="about-1">One two</p>'],
    ['words with a gap among them', 'One', 'two', `<p><span id="about-1">One ${GAP('g')} two</span>!</p>`],
    ['words of a heading', 'big', 'big', '<h2>A <span id="about-1">big</span> one</h2>'],
    [
      'words of an item of a list',
      'big',
      'big',
      '<ul><li><p>A <span id="about-1">big</span> one</p></li></ul>',
    ],
    [
      'words in a cell',
      'big',
      'big',
      '<table><tbody><tr><td>A <span id="about-1">big</span> one</td></tr></tbody></table>',
    ],
    ['bold words', 'big', 'big', '<p>A <span id="about-1"><strong>big</strong></span> one</p>'],
    [
      'words partly bold',
      'very',
      'big',
      '<p>A <span id="about-1">very <strong>big</strong></span><strong> on</strong>e</p>',
      '<p>A very <strong>big on</strong>e</p>',
    ],
    [
      'the words of a link',
      'big',
      'big',
      '<p>A <span id="about-1"><a href="https://a.test/">big</a></span> one</p>',
    ],
  ])('%s: the words, or their whole block', async (_, from, to, after, before) => {
    const plain = before ?? after.replace(' id="about-1"', '').replace(/<span>(.*?)<\/span>/, '$1');
    const { editor } = await mountEditor({ value: doc(plain) });
    expect(body(editor)).toBe(plain);
    selectText(editor, from, to);
    await insertNote(editor);
    expect(body(editor)).toContain(after);
    expect(body(editor)).toContain(EMPTY(' for="about-1"'));
  });

  it.each([
    ['a picture in text', 'astl-picture', `<p>See ${PICTURE.replace('<img', '<img id="about-1"')} here</p>`],
    ['a figure', 'astl-figure', `<figure id="about-1">${PICTURE}<figcaption>The bay</figcaption></figure>`],
    ['a question', 'astl-choice', CHOICE],
    ['a gap', 'astl-gap', `<p>Steps: ${GAP('q')}</p>`],
  ])('%s selected whole', async (_, tag, after) => {
    const { editor } = await mountEditor({
      value: doc(`${after.replace(/ id="about-1"(.*?)>/, '$1>')}<p>End</p>`),
    });
    selectNode(editor, tag);
    await insertNote(editor);
    const id = after.includes('about-1') ? 'about-1' : 'q';
    const written = after.includes('<img id')
      ? after.replace(/<img id="about-1" (.*?)>/, '<img $1 id="about-1">')
      : after;
    expect(body(editor)).toBe(`${written}${EMPTY(` for="${id}"`)}<p>End</p>`);
  });

  it('with words selected in a question, points at the question; in a hand-drawn mark, at the mark', async () => {
    const { editor } = await mountEditor({
      value: doc(`${CHOICE}<p>A <astl-ink id="loop" shape="circle">big round</astl-ink> one</p>`),
    });
    selectText(editor, 'Pick');
    await insertNote(editor);
    expect(body(editor)).toContain(`${CHOICE}${EMPTY(' for="q"')}`);
    selectText(editor, 'round');
    await insertNote(editor);
    expect(body(editor)).toContain(EMPTY(' for="loop"'));
    expect(body(editor)).not.toContain('about-');
  });

  it('with a field selected as words are, the spaces around it too, points at the field', async () => {
    const { editor } = await mountEditor({ value: doc(`<p>It is ${GAP('q')} long.</p>`) });
    let at = 0;
    tiptap(editor).state.doc.descendants((node, pos) => {
      if (node.type.name === 'astlGap') at = pos;
      return true;
    });
    tiptap(editor).commands.setTextSelection({ from: at - 1, to: at + 2 });
    await insertNote(editor);
    expect(body(editor)).toBe(`<p>It is ${GAP('q')} long.</p>${EMPTY(' for="q"')}<p></p>`);
  });

  it('with words a note points at already, points at the same', async () => {
    const { editor } = await mountEditor({
      value: doc(
        `<p>One <span id="x">two three</span> four</p>${NOTE('<p>First</p>', ' for="x"')}<p>End</p>`,
      ),
    });
    selectText(editor, 'three', 'four');
    await insertNote(editor);
    expect(body(editor)).toBe(
      `<p>One <span id="x">two three</span> four</p>${EMPTY(' for="x"')}${NOTE('<p>First</p>', ' for="x"')}<p>End</p>`,
    );
  });

  it('about nothing where nothing can be pointed at: several blocks, help, words of another note', async () => {
    const value = doc(
      `<p>One</p><p>Two</p>${NOTE('<p>In a note</p>')}<astl-hint><p>A hint</p></astl-hint><p>End</p>`,
    );
    const { editor } = await mountEditor({ value });
    for (const [from, to] of [
      ['One', 'Two'],
      ['In a', 'note'],
      ['A hint', 'A hint'],
    ] as const) {
      editor.value = value;
      await settled(editor);
      selectText(editor, from, to);
      await insertNote(editor);
      expect(body(editor), from).toContain(EMPTY());
      expect(body(editor), from).not.toContain('about-');
    }
  });

  it('keeps what the source of a new one says it is about', async () => {
    const { editor } = await mountEditor({ value: doc(`<p>One two</p>${CHOICE}`) });
    selectText(editor, 'two');
    expect(editor.adapter?.style?.insertLayout(NOTE('<p>Look</p>', ' kind="hint" for="q"'))).toBe(true);
    expect(body(editor)).toBe(`<p>One two</p>${NOTE('<p>Look</p>', ' kind="hint" for="q"')}${CHOICE}`);
  });

  it('is named in Polish, and so is what it points at', async () => {
    const { editor } = await mountEditor({
      value: doc('<p>Jeden dwa</p>', 'pl'),
      attributes: { locale: 'pl' },
    });
    selectText(editor, 'dwa');
    const menu = await openMenu(editor, 'layouts');
    const button = root(menu).querySelector('[data-content="note"]') as HTMLElement;
    expect(text(button.querySelector('.label'))).toBe('Notatka na marginesie');
    await userEvent.click(button);
    await settled(editor);
    expect(about(notes(editor)[0])).toBe('Dotyczy: Słowa: dwa');
  });
});

describe('margin notes on the surface', () => {
  it('round-trip with their kind, colour, language, style and questions; axe passes', async () => {
    const value = doc(
      `<p id="rule">A rule</p>${NOTE(
        `<p>Think.</p>${CHOICE}<p>Then ${GAP('g')}</p>`,
        ' kind="hint" for="rule" palette="3" lang="pl" style="border-color: rgb(20, 40, 60);"',
      )}${NOTE('<ul><li><p>a pencil</p></li></ul>', ' kind="materials"')}<p>After</p>`,
    );
    const { editor } = await mountEditor({ value, width: 1024 });
    expect(editor.value).toBe(value);
    const [hint, materials] = notes(editor);
    expect(text(await label(hint))).toBe('Podpowiedź');
    expect((await label(hint)).lang).toBe('pl');
    expect(text(await label(materials))).toBe('You will need');
    expect(about(hint)).toBe('About: Paragraph: A rule');
    expect(about(materials)).toBe('Margin note');
    // The head is no text of the page.
    expect(head(hint)?.isContentEditable).toBe(false);
    // The author's look is on the card, and so is its colour.
    expect(getComputedStyle(hint as HTMLElement).borderTopColor).toBe('rgb(20, 40, 60)');
    expect(getComputedStyle(hint as HTMLElement).backgroundColor).not.toBe(
      getComputedStyle(materials as HTMLElement).backgroundColor,
    );
    await expectNoSeriousViolations(editor);
  });

  it('of a kind, have a line around them only in high contrast, as the player draws them', async () => {
    const value = doc(`<p>A rule</p>${NOTE('<p>Think.</p>', ' kind="hint"')}`);
    for (const theme of ['light', 'dark', 'hc'] as const) {
      const { editor } = await mountEditor({ value, theme });
      const { borderTopColor, color } = getComputedStyle(notes(editor)[0] as HTMLElement);
      expect(borderTopColor, theme).toBe(theme === 'hc' ? color : 'rgba(0, 0, 0, 0)');
      document.body.replaceChildren();
    }
  });

  it('out of place, in a line, a list, a cell or another note, leave what they hold there', async () => {
    const { editor } = await mountEditor({
      value: doc(
        `<ul><li>${NOTE('<p>four</p>')}</li></ul>` +
          `<table><tbody><tr><td>${NOTE('<p>five</p>')}</td></tr></tbody></table>` +
          `${NOTE(`${NOTE('<p>six</p>')}<p>seven</p>`)}`,
      ),
    });
    expect(body(editor)).toBe(
      '<ul><li><p>four</p></li></ul><table><tbody><tr><td><p>five</p></td></tr></tbody></table>' +
        `${NOTE('<p>six</p><p>seven</p>')}`,
    );
  });

  it.each([
    ['li', '<ul><li id="x"><p>one</p></li><li><p>two</p></li></ul>', 'List item: one'],
    ['ul', '<ul id="x"><li><p>one</p></li><li><p>two</p></li></ul>', 'List: one two'],
    ['h2', '<h2 id="x">Title</h2>', 'Heading: Title'],
    ['blockquote', '<blockquote id="x"><p>To be</p></blockquote>', 'Quote: To be'],
    ['hr', '<p>A</p><hr id="x">', 'Line'],
    ['td', '<table><tbody><tr><td id="x">1</td><td>2</td></tr></tbody></table>', 'Cell: 1'],
    ['table', '<table id="x"><tbody><tr><td>1</td><td>2</td></tr></tbody></table>', 'Table: 1 2'],
    ['img', `<p>A ${PICTURE.replace('>', ' id="x">')}</p>`, 'Picture: A map'],
    ['figure', `<figure id="x">${PICTURE}<figcaption>The bay</figcaption></figure>`, 'Picture: A map'],
    [
      'the picture of a figure',
      `<figure>${PICTURE.replace('>', ' id="x">')}<figcaption>The bay</figcaption></figure>`,
      'Picture: A map',
    ],
    ['figcaption', `<figure>${PICTURE}<figcaption id="x">The bay</figcaption></figure>`, 'Picture: A map'],
    [
      'a frame',
      '<astl-box id="x"><astl-box-title>Rule</astl-box-title><p>Text</p></astl-box>',
      'Frame: Rule',
    ],
    [
      'a frame title',
      '<astl-box><astl-box-title id="x">Rule</astl-box-title><p>Text</p></astl-box>',
      'Frame title: Rule',
    ],
    [
      'a column',
      '<astl-columns><astl-column id="x"><p>Left</p></astl-column><astl-column><p>Right</p></astl-column></astl-columns>',
      'Column: Left',
    ],
    ['a bubble', '<astl-bubble speaker="Ola" id="x">Hi!</astl-bubble>', 'Speech bubble: Hi!'],
    [
      'a task',
      '<astl-task id="x"><astl-instruction>Do it.</astl-instruction><p>Text</p></astl-task>',
      'Task: Do it.',
    ],
    [
      'a step',
      '<astl-steps><astl-step id="x"><astl-step-title>Mix</astl-step-title><p>Text</p></astl-step></astl-steps>',
      'Step: Mix',
    ],
    [
      'a box of a diagram',
      '<astl-diagram id="d" shape="chain"><astl-node id="x">Rain</astl-node><astl-node id="y">Flood</astl-node></astl-diagram>',
      'Box in a diagram: Rain',
    ],
    ['a question', CHOICE.replace('id="q"', 'id="x"'), 'Closed question: Pick one'],
    ['a gap', `<p>A ${GAP('x')} b</p>`, 'Gap: x'],
    ['a hand-drawn mark', '<p>A <astl-ink id="x" shape="circle">big</astl-ink> one</p>', 'Marked words: big'],
    ['words', '<p>A <span id="x">big</span> one</p>', 'Words: big'],
  ])('%s keeps the id a note names, and the note says what it is', async (_, target, name) => {
    const value = doc(`${target}${NOTE('<p>Look</p>', ' for="x"')}`);
    const { editor } = await mountEditor({ value });
    expect(editor.value).toBe(value);
    expect(about(notes(editor)[0])).toBe(`About: ${name}`);
    // The surface is in the host's page, whose ids are the host's (a hand-drawn mark's is there, as it always was).
    expect(editor.querySelector('.astl-surface #x:not(astl-ink)')).toBeNull();
  });

  it('an inline element with an id is words with an id, whatever it is besides', async () => {
    const note = NOTE('<p>Look</p>', ' for="x"');
    const { editor } = await mountEditor({
      value: doc(`<p>A <strong id="x">big <em>round</em></strong> one</p>${note}`),
    });
    expect(body(editor)).toBe(`<p>A <span id="x"><strong>big <em>round</em></strong></span> one</p>${note}`);
    // A box or a colour around such words and more stays one element.
    for (const style of ['border: 1px solid rgb(0, 0, 0);', 'color: rgb(200, 0, 0);']) {
      const styled = doc(`<p>A <span style="${style}">big <span id="x">round</span> one</span></p>${note}`);
      editor.value = styled;
      await settled(editor);
      expect(editor.value).toBe(styled);
    }
    // A hand-drawn mark, which has an id, has none in it.
    editor.value = doc(
      `<p>A <astl-ink id="i" shape="circle">big <strong id="x">round</strong> one</astl-ink></p>${note}`,
    );
    await settled(editor);
    expect(body(editor)).toBe(
      `<p>A <astl-ink id="i" shape="circle">big <strong>round</strong> one</astl-ink></p>${note}`,
    );
    expect(about(notes(editor)[0])).toBe('What it points at is not on this page');
  });

  it('an id no note names is not kept, but for those the format wants; of two the same, the first stays', async () => {
    const note = NOTE('<p>Look</p>', ' for="x"');
    const { editor } = await mountEditor({
      value: doc(
        `<p id="a">One</p><p id="x">Two <b id="b">bold</b> <span id="s">plain</span></p><h2 id="x">Three</h2><ul id="c"><li id="d"><p>Four</p></li></ul>${CHOICE}<astl-box id="e"><p>Five</p></astl-box>${note}`,
      ),
    });
    expect(body(editor)).toBe(
      `<p>One</p><p id="x">Two <strong>bold</strong> plain</p><h2>Three</h2><ul><li><p>Four</p></li></ul>${CHOICE}<astl-box><p>Five</p></astl-box>${note}`,
    );
  });

  it('an id in a component, or one that a component has too, is no one else’s after a change', async () => {
    const [inside, outside] = ['<p id="x">Mind it</p>', '<p id="x">One</p><p id="c">Two</p>'];
    const callout = (inner: string) => `<astl-callout id="c">${inner}</astl-callout>`;
    const both = `${NOTE('<p>Look</p>', ' for="x"')}${NOTE('<p>See</p>', ' for="c"')}`;
    const { editor } = await mountEditor({ value: doc(`${callout(inside)}${outside}${both}`) });
    await caretAfter(editor, 'Two');
    await type(editor, '!');
    expect(body(editor)).toBe(`${callout('<p>Mind it</p>')}<p id="x">One</p><p>Two!</p>${both}`);
    expect(notes(editor).map(about)).toEqual(['About: Paragraph: One', 'About: Callout: Mind it']);
  });

  it('leave the ids of a question and of its parts alone, the columns of a table to match among them', async () => {
    const match =
      '<astl-match id="m"><astl-row id="r1" column="c1">Bee</astl-row><astl-row id="r2" column="c2">Bird</astl-row><astl-column id="c1">Hive</astl-column><astl-column id="c2">Nest</astl-column></astl-match>';
    const layout =
      '<astl-columns><astl-column id="x"><p>Left</p></astl-column><astl-column><p>Right</p></astl-column></astl-columns>';
    const value = doc(`${match}${layout}${NOTE('<p>Look</p>', ' for="x"')}`);
    const { editor } = await mountEditor({ value });
    expect(editor.value).toBe(value);
    await caretAfter(editor, 'Hive');
    await type(editor, 's');
    expect(editor.value).toBe(value.replace('Hive', 'Hives'));
  });

  it('say so when what they point at is not on their page, and find it again when it is back', async () => {
    const note = NOTE('<p>Look</p>', ' for="x"');
    const pages = (first: string) =>
      doc(`<astl-page id="p1">${first}</astl-page><astl-page id="p2"><p>Two</p>${note}</astl-page>`);
    const { editor } = await mountEditor({ value: pages('<p id="x">One</p>') });
    const lost = 'What it points at is not on this page';
    expect(about(notes(editor)[0])).toBe(lost);
    expect(editor.value).toBe(pages('<p id="x">One</p>'));
    const other = await mountEditor({ value: doc(`<p>One</p><p id="x">Two</p>${note}`) });
    const says = () => about(notes(other.editor)[0]);
    expect(says()).toBe('About: Paragraph: Two');
    tiptap(other.editor).commands.setNodeSelection(5);
    tiptap(other.editor).view.focus();
    await type(other.editor, '{Delete}');
    expect(body(other.editor)).toBe(`<p>One</p>${note}`);
    expect(says()).toBe(lost);
    other.editor.adapter?.undo?.();
    expect(says()).toBe('About: Paragraph: Two');
    // What it says follows what is typed.
    await caretAfter(other.editor, 'Two');
    await type(other.editor, ' more');
    expect(says()).toBe('About: Paragraph: Two more');
  });

  it('mark the one with the cursor and what it points at, outside them, so nothing moves', async () => {
    const { editor } = await mountEditor({
      value: doc(
        `<p>Before</p><p>One <span id="x">two</span></p>${NOTE(`<p>Look ${GAP('g')} here</p>`, ' for="x"')}${NOTE('<p>Other</p>', ' for="y"')}<p id="y">Last</p>`,
      ),
    });
    await caretAfter(editor, 'Before');
    await settled(editor);
    const [first, second] = notes(editor);
    const box = first?.getBoundingClientRect();
    const targets = () =>
      [...(surface(editor) as HTMLElement).querySelectorAll('.astl-note-target')].map(text);
    expect([first?.hasAttribute('data-astl-current'), targets()]).toEqual([false, []]);
    await caretAfter(editor, 'Look');
    await waitFor(() => (first?.hasAttribute('data-astl-current') === true ? first : null));
    expect(first?.classList.contains('astl-note-current')).toBe(true);
    expect(getComputedStyle(first as HTMLElement).outlineStyle).toBe('dashed');
    expect(first?.getBoundingClientRect()).toEqual(box);
    expect(targets()).toEqual(['two']);
    expect(editor.adapter?.style?.state().targets.map(({ kind }) => kind)).toEqual(['block', 'note']);
    await caretAfter(editor, 'Other');
    await waitFor(() => (second?.hasAttribute('data-astl-current') === true ? second : null));
    expect(first?.hasAttribute('data-astl-current')).toBe(false);
    expect(targets()).toEqual(['Last']);
    // A question in a note has its own.
    selectNode(editor, 'astl-gap');
    await waitFor(() => (second?.hasAttribute('data-astl-current') === false ? second : null));
    expect(first?.hasAttribute('data-astl-current')).toBe(false);
    expect(editor.adapter?.style?.state().targets.map(({ kind }) => kind)).toEqual(['component', 'note']);
  });

  it('with the cursor next to a field in it, the field is the one the cards are about, not the note', async () => {
    const { editor } = await mountEditor({ value: doc(NOTE(`<p>In ${GAP('g')} it</p>`)) });
    const current = () => notes(editor)[0]?.classList.contains('astl-note-current');
    await caretAfter(editor, ' it');
    expect(current()).toBe(true);
    await caretBefore(editor, ' it');
    expect(current()).toBe(false);
  });

  it('a press on the head puts the cursor in the note and asks for its form', async () => {
    await page.viewport(1024, 768);
    onTestFinished(() => page.viewport(414, 896));
    const { editor } = await mountEditor({
      value: doc(`<p>Before</p>${NOTE('<p>First</p>', ' kind="tip"')}${NOTE('<p>Second</p>')}`),
    });
    await caretAfter(editor, 'Before');
    const asked: string[] = [];
    editor.addEventListener('astl-style-open', (event) => {
      asked.push((event as CustomEvent<{ target: string }>).detail.target);
    });
    await label(notes(editor)[0]);
    await userEvent.click(head(notes(editor)[0]) as HTMLElement);
    await settled(editor);
    expect(asked).toEqual(['note']);
    expect(editor.adapter?.style?.note?.()?.kind).toBe('tip');
    const panel = await waitFor(() =>
      root(kit(editor).toolbar).querySelector<HTMLElement>('#panel:popover-open'),
    );
    expect(text(panel.querySelector('.panel-head span'))).toBe('Note style');
    // The cursor of the text stays where it is when it is in the note already.
    await caretAfter(editor, 'Fir');
    const { from } = tiptap(editor).state.selection;
    await userEvent.click(head(notes(editor)[0]) as HTMLElement);
    await settled(editor);
    expect(tiptap(editor).state.selection.from).toBe(from);
  });
});

describe('the keys in margin notes, and in what they point at', () => {
  it('Enter goes on in the note; Backspace in an empty one takes it away; nothing joins it to the text', async () => {
    const value = doc(`<p>Before</p>${NOTE('<p>One</p>', ' kind="tip"')}<p>After</p>`);
    const { editor } = await mountEditor({ value });
    await caretAfter(editor, 'One');
    await type(editor, '{Enter}Two');
    expect(body(editor)).toBe(`<p>Before</p>${NOTE('<p>One</p><p>Two</p>', ' kind="tip"')}<p>After</p>`);
    editor.value = value;
    await settled(editor);
    await caretBefore(editor, 'One');
    await type(editor, '{Backspace}');
    await caretAfter(editor, 'One');
    await type(editor, '{Delete}');
    await caretBefore(editor, 'After');
    await type(editor, '{Backspace}');
    await caretAfter(editor, 'Before');
    await type(editor, '{Delete}');
    expect(editor.value).toBe(value);
    editor.value = doc(`<p>Before</p>${EMPTY(' kind="tip"')}<p>After</p>`);
    await settled(editor);
    tiptap(editor).commands.setTextSelection(10);
    tiptap(editor).view.focus();
    await type(editor, '{Backspace}');
    expect(body(editor)).toBe('<p>Before</p><p>After</p>');
  });

  it('Backspace and Delete at the edge of a page that is a note’s join no pages', async () => {
    const value = doc(
      `<astl-page id="p1"><p>One</p>${NOTE('<p>Last</p>')}</astl-page><astl-page id="p2">${NOTE('<p>First</p>')}<p>Two</p></astl-page>`,
    );
    const { editor } = await mountEditor({ value });
    await caretBefore(editor, 'First');
    await type(editor, '{Backspace}');
    await caretAfter(editor, 'Last');
    await type(editor, '{Delete}');
    expect(editor.value).toBe(value);
  });

  it('of a paragraph split in two, the part with words keeps the id', async () => {
    const note = NOTE('<p>Look</p>', ' for="x"');
    const { editor } = await mountEditor({ value: doc(`<p id="x">One two</p>${note}`) });
    await caretAfter(editor, 'One');
    await type(editor, '{Enter}');
    expect(body(editor)).toBe(`<p id="x">One</p><p> two</p>${note}`);
    editor.adapter?.undo?.();
    await caretAfter(editor, 'One two');
    await type(editor, '{Enter}More');
    expect(body(editor)).toBe(`<p id="x">One two</p><p>More</p>${note}`);
    editor.value = doc(`<p id="x">One two</p>${note}`);
    await settled(editor);
    await caretBefore(editor, 'One');
    await type(editor, '{Enter}');
    expect(body(editor)).toBe(`<p></p><p id="x">One two</p>${note}`);
    // Joined to the paragraph before, it is part of that one.
    await type(editor, '{Backspace}');
    expect(body(editor)).toBe(`<p id="x">One two</p>${note}`);
  });

  it('words with an id stay one element when they are formatted, typed in or split; typing after them is not theirs', async () => {
    const note = NOTE('<p>Look</p>', ' for="x"');
    const { editor } = await mountEditor({
      value: doc(`<p>One <span id="x">two three</span> four</p>${note}`),
    });
    selectText(editor, 'three');
    editor.adapter?.format?.('bold');
    expect(body(editor)).toBe(`<p>One <span id="x">two <strong>three</strong></span> four</p>${note}`);
    await caretAfter(editor, 'three');
    editor.adapter?.format?.('bold');
    await type(editor, 'x');
    expect(body(editor)).toBe(`<p>One <span id="x">two <strong>three</strong></span>x four</p>${note}`);
    await caretAfter(editor, 'two');
    await type(editor, '!{Enter}');
    expect(body(editor)).toBe(
      `<p>One <span id="x">two!</span></p><p> <strong>three</strong>x four</p>${note}`,
    );
  });

  it('a mark drawn by hand across the edge of such words is not cut: they keep their id, it goes on one side', async () => {
    const note = NOTE('<p>Look</p>', ' for="x"');
    const { editor } = await mountEditor({
      value: doc(`<p>One <span id="x">two three</span> four</p>${note}`),
    });
    selectText(editor, 'three', 'four');
    expect(editor.adapter?.style?.setInk?.({ shape: 'circle', palette: null })).toBe(true);
    const ids = [...body(editor).matchAll(/ id="([^"]*)"/g)].map(([, id]) => id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(body(editor).match(/id="x"/g)).toHaveLength(1);
  });

  it('a box drawn over a part of such words does not cut them: the id is on one element', async () => {
    const note = NOTE('<p>Look</p>', ' for="x"');
    const { editor } = await mountEditor({
      value: doc(`<p>One <span id="x">two three</span> four</p>${note}`),
    });
    selectText(editor, 'One', 'two');
    editor.adapter?.style?.setText({ border: '1px solid rgb(0, 0, 0)' });
    const box = '<span style="border: 1px solid rgb(0, 0, 0);">';
    expect(body(editor)).toBe(
      `<p>${box}One </span><span id="x">${box}two</span> three</span> four</p>${note}`,
    );
  });

  it('"Clear formatting" keeps the id', async () => {
    const note = NOTE('<p>Look</p>', ' for="x"');
    const { editor } = await mountEditor({
      value: doc(`<p>One <span id="x"><strong>two</strong></span> four</p>${note}`),
    });
    selectText(editor, 'One', 'four');
    editor.adapter?.style?.clear();
    expect(body(editor)).toBe(`<p>One <span id="x">two</span> four</p>${note}`);
  });
});

describe('the form of a margin note', () => {
  it('has its kind, its colour and what it points at; a change writes the attribute, the default none', async () => {
    await page.viewport(1280, 900);
    onTestFinished(() => page.viewport(414, 896));
    const { editor } = await mountEditor({
      value: doc(
        `<h2>The bay</h2><p>One <strong>two</strong></p><p>${PICTURE}</p>${NOTE('<p>Look</p>')}${CHOICE}<p></p>`,
      ),
      width: 1280,
    });
    await caretAfter(editor, 'Look');
    const { form, section, field } = await noteForm(editor);
    const sections = [...root(form).querySelectorAll<HTMLDetailsElement>('details')];
    expect(sections.filter((one) => one.open)).toEqual([section()]);
    expect(text(section().querySelector('summary'))).toBe('Margin note');
    const options = (select: HTMLSelectElement) => [...select.options].map((o) => [o.value, text(o)]);
    expect(options(field('kind'))).toEqual([
      ['', 'Plain'],
      ['hint', 'Hint'],
      ['tip', 'Tip'],
      ['materials', 'You will need'],
    ]);
    // The blocks of its page and what stands in their text; no empty line, nothing in a question, not the note itself.
    expect(options(field('for'))).toEqual([
      ['', 'Nothing'],
      ['0', 'Heading: The bay'],
      ['1', 'Paragraph: One two'],
      ['2', 'Picture: A map'],
      ['3', 'Closed question: Pick one'],
    ]);
    expect(field('for').getAttribute('aria-describedby')).toBe('note-for-help');
    expect(text(section().querySelector('#note-for-help'))).toContain('the block before it');
    await userEvent.selectOptions(field('kind'), 'hint');
    await settled(editor);
    await userEvent.selectOptions(field('palette'), '4');
    await settled(editor);
    await userEvent.selectOptions(field('for'), '1');
    await settled(editor);
    expect(body(editor)).toBe(
      `<h2>The bay</h2><p id="about-1">One <strong>two</strong></p><p>${PICTURE}</p>${NOTE('<p>Look</p>', ' kind="hint" palette="4" for="about-1"')}${CHOICE}<p></p>`,
    );
    expect(text(await label(notes(editor)[0]))).toBe('Hint');
    expect(about(notes(editor)[0])).toBe('About: Paragraph: One two');
    expect(editor.adapter?.style?.note?.()).toMatchObject({
      kind: 'hint',
      palette: 4,
      target: 'about-1',
      current: 1,
      empty: false,
    });
    // Pointed elsewhere, what it pointed at has its id no more; a question has one of its own.
    await userEvent.selectOptions(field('for'), '3');
    await settled(editor);
    expect(body(editor)).toBe(
      `<h2>The bay</h2><p>One <strong>two</strong></p><p>${PICTURE}</p>${NOTE('<p>Look</p>', ' kind="hint" palette="4" for="q"')}${CHOICE}<p></p>`,
    );
    await userEvent.selectOptions(field('kind'), '');
    await settled(editor);
    await userEvent.selectOptions(field('palette'), '');
    await settled(editor);
    await userEvent.selectOptions(field('for'), '');
    await settled(editor);
    expect(body(editor)).toContain(`</p>${NOTE('<p>Look</p>')}${CHOICE}`);
    expect(head(notes(editor)[0])?.querySelector('.astl-note-label')).toBeNull();
    // One undo step each.
    editor.adapter?.undo?.();
    expect(body(editor)).toContain(NOTE('<p>Look</p>', ' for="q"'));
    editor.adapter?.undo?.();
    expect(body(editor)).toContain(NOTE('<p>Look</p>', ' palette="4" for="q"'));
    await form.updateComplete;
    await expectNoSeriousViolations(form);
    expectTargets(root(form), 'the form of a margin note');
  });

  it('gives what it points at its id and the note its name in one undo step', async () => {
    const value = doc(`<p>One</p><p>Two</p>${NOTE('<p>Look</p>')}`);
    const { editor } = await mountEditor({ value });
    await caretAfter(editor, 'Look');
    const styles = editor.adapter?.style;
    expect(styles?.note?.()?.targets).toEqual([
      { tag: 'p', text: 'One' },
      { tag: 'p', text: 'Two' },
    ]);
    expect(styles?.editNote?.({ target: 0 })).toBe(true);
    expect(body(editor)).toBe(`<p id="about-1">One</p><p>Two</p>${NOTE('<p>Look</p>', ' for="about-1"')}`);
    editor.adapter?.undo?.();
    expect(editor.value).toBe(value);
  });

  it('offers each thing of its page once: a list, a quote or a table whole, nothing in a component, words that a note points at', async () => {
    const { editor } = await mountEditor({
      value: doc(
        `<ul><li><p>Salt</p></li></ul><blockquote><p>Said</p></blockquote><table><tbody><tr><td><p>One</p><p>Two</p></td></tr></tbody></table><astl-callout id="c"><p>Mind it</p></astl-callout><p>A <span id="w">big</span> one</p>${NOTE('<p>Look</p>', ' for="w"')}${NOTE('<p>See</p>', ' for="c"')}`,
      ),
    });
    await caretAfter(editor, 'Look');
    const styles = editor.adapter?.style;
    const offered = () => styles?.note?.()?.targets.map(({ tag, text: words }) => `${tag} ${words}`.trim());
    const page = ['ul Salt', 'blockquote Said', 'table One Two', 'astl-callout Mind it', 'p A big one'];
    expect(offered()).toEqual([...page, 'span big']);
    expect(styles?.editNote?.({ target: null })).toBe(true);
    expect(offered()).toEqual(page);
  });

  it('points at a speech bubble by an id of its own, not by that of the figure drawn for who speaks', async () => {
    const FACE = `<astl-figure id="ola" alt="Ola">${DRAWINGS.sketch}</astl-figure>`;
    const { editor } = await mountEditor({
      value: doc(`<astl-bubble>${FACE}Hi!</astl-bubble>${NOTE('<p>Look</p>')}`),
    });
    await caretAfter(editor, 'Look');
    const styles = editor.adapter?.style;
    expect(styles?.note?.()?.targets).toEqual([{ tag: 'astl-bubble', text: 'Hi!' }]);
    expect(styles?.editNote?.({ target: 0 })).toBe(true);
    expect(body(editor)).toBe(
      `<astl-bubble id="about-1">${FACE}Hi!</astl-bubble>${NOTE('<p>Look</p>', ' for="about-1"')}`,
    );
    // A note may name that figure all the same: it is then about the bubble it is in.
    editor.value = doc(`<astl-bubble>${FACE}Hi!</astl-bubble>${NOTE('<p>Look</p>', ' for="ola"')}`);
    await settled(editor);
    await caretAfter(editor, 'Look');
    expect(styles?.note?.()).toMatchObject({ target: 'ola', current: 0 });
  });

  it('shows what it names that is not on the page, until another is chosen', async () => {
    const { editor } = await mountEditor({
      value: doc(`<p>One</p>${NOTE('<p>Look</p>', ' for="gone"')}`),
      width: 1280,
    });
    await caretAfter(editor, 'Look');
    const { field } = await noteForm(editor);
    const select = field('for');
    expect([select.value, text(select.selectedOptions[0] ?? null)]).toEqual([
      'lost',
      'Not on this page (gone)',
    ]);
    await userEvent.selectOptions(select, '0');
    await settled(editor);
    expect(body(editor)).toBe(`<p id="about-1">One</p>${NOTE('<p>Look</p>', ' for="about-1"')}`);
    expect([...field('for').options].map((o) => o.value)).toEqual(['', '0']);
  });

  it('lists the page it is on, or its reference sheet, no other', async () => {
    const { editor } = await mountEditor({
      value: doc(
        `<astl-page id="p1"><p>One</p>${NOTE('<p>First</p>')}</astl-page><astl-page id="p2"><p>Two</p>${NOTE('<p>Second</p>')}</astl-page><astl-reference id="r1" label="Rules"><p>Three</p>${NOTE('<p>Third</p>')}</astl-reference>`,
      ),
    });
    for (const [where, words] of [
      ['First', 'One'],
      ['Second', 'Two'],
      ['Third', 'Three'],
    ] as const) {
      await caretAfter(editor, where);
      expect(editor.adapter?.style?.note?.()?.targets).toEqual([{ tag: 'p', text: words }]);
    }
  });

  it('"Remove the note" keeps what it holds; "Delete with content" asks first', async () => {
    const value = doc(`<p>Before</p>${NOTE(`<p>One</p>${CHOICE}<p></p>`, ' kind="hint"')}<p>After</p>`);
    const { editor } = await mountEditor({ value, width: 1280 });
    expect(editor.value).toBe(value);
    await caretAfter(editor, 'One');
    const { button } = await noteForm(editor);
    await userEvent.click(button('Remove the note, keep the content'));
    await settled(editor);
    expect(body(editor)).toBe(`<p>Before</p><p>One</p>${CHOICE}<p>After</p>`);
    // The cursor is where the note began.
    const { $from } = tiptap(editor).state.selection;
    expect([$from.parent.textContent, $from.parentOffset]).toEqual(['One', 0]);
    editor.adapter?.undo?.();
    expect(editor.value).toBe(value);
    await caretAfter(editor, 'One');
    const again = await noteForm(editor);
    await userEvent.click(again.button('Delete with content'));
    await again.form.updateComplete;
    expect(text(again.section())).toContain('Delete the note and its content?');
    expect(root(again.form).activeElement).toBe(again.button('Cancel'));
    await userEvent.click(again.button('Yes, delete'));
    await settled(editor);
    expect(body(editor)).toBe('<p>Before</p><p>After</p>');
  });

  it('refuses what the format does not take, and does nothing outside a note', async () => {
    const { editor } = await mountEditor({
      value: doc(`<p>One</p>${NOTE('<p>Look</p>', ' kind="tip" palette="2"')}<p>After</p>`),
    });
    await caretAfter(editor, 'Look');
    const styles = editor.adapter?.style;
    const { value } = editor;
    for (const [attribute, bad] of [
      ['kind', 'warning'],
      ['palette', '9'],
      ['palette', '1.5'],
      ['kind', 'tip'],
    ] as const)
      expect(styles?.editNote?.({ attribute, value: bad }), `${attribute} ${bad}`).toBe(false);
    expect(styles?.editNote?.({ target: 7 })).toBe(false);
    expect(styles?.editNote?.({ target: null })).toBe(false);
    expect(editor.value).toBe(value);
    await caretAfter(editor, 'After');
    expect(styles?.note?.()).toBeNull();
    expect(styles?.editNote?.('unwrap')).toBe(false);
  });
});

describe('what goes in a margin note, and beside it', () => {
  it('a question, a diagram and a speech bubble go in it; what it does not hold goes after it', async () => {
    const { editor } = await mountEditor({ value: doc('<p>x</p>') });
    const held = [
      CHOICE,
      '<astl-bubble>Hi!</astl-bubble>',
      '<table><tbody><tr><td>1</td></tr></tbody></table>',
      '<astl-diagram id="d" shape="chain"><astl-node id="n1">Rain</astl-node><astl-node id="n2">Flood</astl-node></astl-diagram>',
    ];
    for (const html of held) {
      editor.value = doc(`${NOTE('<p>In</p>')}<p>After</p>`);
      await caretAfter(editor, 'In');
      editor.adapter?.insert(html);
      expect(body(editor), html).toBe(`${NOTE(`<p>In</p>${html}`)}<p>After</p>`);
    }
    for (const html of [
      '<astl-box><p>Framed</p></astl-box>',
      '<astl-columns><astl-column><p>L</p></astl-column><astl-column><p>R</p></astl-column></astl-columns>',
      '<astl-steps><astl-step><p>Do</p></astl-step></astl-steps>',
      '<astl-task id="t"><p>Do</p></astl-task>',
      NOTE('<p>Another</p>'),
    ]) {
      editor.value = doc(`${NOTE('<p>In</p><p>More</p>')}<p>After</p>`);
      await caretAfter(editor, 'In');
      expect(editor.adapter?.style?.insertLayout(html), html).toBe(true);
      expect(body(editor), html).toBe(`${NOTE('<p>In</p><p>More</p>')}${html}<p>After</p>`);
    }
  });

  it('goes in a frame, a column, a task, a sub-task and a step; after a list and a table', async () => {
    const holders: [string, string][] = [
      ['<astl-box><p>In</p>', '</astl-box>'],
      [
        '<astl-columns><astl-column><p>In</p>',
        '</astl-column><astl-column><p>Right</p></astl-column></astl-columns>',
      ],
      ['<astl-task><p>In</p>', '</astl-task>'],
      ['<astl-task><astl-subtask><p>In</p>', '</astl-subtask></astl-task>'],
      ['<astl-steps><astl-step><p>In</p>', '</astl-step></astl-steps>'],
      ['<ul><li><p>In</p></li></ul>', ''],
      ['<table><tbody><tr><td>In</td></tr></tbody></table>', ''],
    ];
    for (const [before, after] of holders) {
      const { editor } = await mountEditor({ value: doc(`${before}${after}<p>After</p>`) });
      await caretAfter(editor, 'In');
      expect(editor.adapter?.style?.insertLayout(EMPTY()), before).toBe(true);
      const written = body(editor);
      expect(written, before).toBe(`${before}${EMPTY()}${after === '' ? '' : `<p></p>${after}`}<p>After</p>`);
      const { $from } = tiptap(editor).state.selection;
      expect($from.node(-1).type.name, before).toBe('astlNote');
      document.body.replaceChildren();
    }
  });
});

describe('margin notes copied, cut and pasted', () => {
  /** The HTML the browser gets for a copy of the source `inner`: that of another editor. */
  async function copied(inner: string): Promise<string> {
    const { editor } = await mountEditor({ value: doc(inner) });
    const { view, state } = tiptap(editor);
    const { innerHTML } = view.serializeForClipboard(state.doc.slice(0, state.doc.content.size)).dom;
    document.body.replaceChildren();
    return innerHTML;
  }
  const paste = async (editor: AstlEditor, html: string) => {
    tiptap(editor).view.pasteHTML(html);
    await settled(editor);
  };

  it('with what they point at, each copy points at its own', async () => {
    const both = `<p id="x">One <span id="y">two</span></p>${NOTE('<p>Look</p>', ' for="x"')}${NOTE('<p>See</p>', ' for="y"')}`;
    const html = await copied(both);
    const { editor } = await mountEditor({ value: doc(`${both}<p>end</p>`) });
    await caretAfter(editor, 'end');
    await paste(editor, html);
    expect(body(editor)).toBe(
      `${both}<p>end</p><p id="x-1">One <span id="y-1">two</span></p>${NOTE('<p>Look</p>', ' for="x-1"')}${NOTE('<p>See</p>', ' for="y-1"')}`,
    );
    // In a document without them, they come as they were.
    const other = await mountEditor({ value: doc('<p>end</p>') });
    await caretAfter(other.editor, 'end');
    await paste(other.editor, html);
    expect(body(other.editor)).toBe(`<p>end</p>${both}`);
  });

  it('with a question they point at, too', async () => {
    const both = `${CHOICE}${NOTE('<p>Look</p>', ' for="q"')}`;
    const html = await copied(both);
    const { editor } = await mountEditor({ value: doc(`${both}<p>end</p>`) });
    await caretAfter(editor, 'end');
    await paste(editor, html);
    const pasted = body(editor).split('<p>end</p>')[1] ?? '';
    const id = /<astl-choice id="([^"]*)"/.exec(pasted)?.[1];
    expect(id).not.toBe('q');
    expect(/<astl-note for="([^"]*)"/.exec(pasted)?.[1]).toBe(id);
    expect(body(editor).startsWith(both)).toBe(true);
  });

  it('a note alone still points at what it did; what it points at, copied alone, is another', async () => {
    const [target, note] = ['<p id="x">One</p>', NOTE('<p>Look</p>', ' for="x"')];
    const [aNote, aTarget] = [await copied(`${note}<p>z</p>`), await copied(`${target}<p>z</p>`)];
    const { editor } = await mountEditor({ value: doc(`${target}${note}<p>end</p>`) });
    await caretAfter(editor, 'end');
    await paste(editor, aNote);
    expect(body(editor)).toBe(`${target}${note}<p>end</p>${note}<p>z</p>`);
    editor.adapter?.undo?.();
    await caretAfter(editor, 'end');
    await paste(editor, aTarget);
    expect(body(editor)).toBe(`${target}${note}<p>end</p><p>One</p><p>z</p>`);
    // Before it, too.
    editor.value = doc(`<p>start</p>${target}${note}`);
    await settled(editor);
    await caretAfter(editor, 'start');
    await paste(editor, aTarget);
    expect(body(editor)).toBe(`<p>start</p><p>One</p><p>z</p>${target}${note}`);
  });

  it('what they point at, cut and pasted elsewhere on the page, is still it', async () => {
    const [target, note] = ['<p id="x">One</p>', NOTE('<p>Look</p>', ' for="x"')];
    const { editor } = await mountEditor({ value: doc(`${target}${note}<p>end</p>`) });
    tiptap(editor).commands.setNodeSelection(0);
    const { view } = tiptap(editor);
    const { innerHTML } = view.serializeForClipboard(view.state.selection.content()).dom;
    tiptap(editor).commands.deleteSelection();
    expect(body(editor)).toBe(`${note}<p>end</p>`);
    await caretAfter(editor, 'end');
    await paste(editor, innerHTML);
    expect(body(editor)).toBe(`${note}<p>end</p>${target}`);
    expect(about(notes(editor)[0])).toBe('About: Paragraph: One');
  });

  it('ids that come with text from another program are not taken', async () => {
    const { editor } = await mountEditor({ value: doc('<p></p>') });
    tiptap(editor).commands.setTextSelection(1);
    await paste(
      editor,
      '<b id="docs-internal-guid-1"><h2 id="intro">Title</h2><p id="p1">One <span id="w">two</span></p></b>',
    );
    expect(body(editor)).toBe('<h2><strong>Title</strong></h2><p><strong>One two</strong></p>');
    const kept = new Set<string>();
    tiptap(editor).state.doc.descendants((node) => {
      if (node.attrs.id) kept.add(String(node.attrs.id));
      for (const mark of node.marks) kept.add(mark.type.name);
      return true;
    });
    expect([...kept]).toEqual(['bold']);
  });
});
