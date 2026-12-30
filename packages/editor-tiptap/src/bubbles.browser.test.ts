/**
 * Speech bubbles (`astl-bubble`) in the editor: "Speech bubble" in the Layout menu puts one in with the cursor in its
 * words. Enter goes on in the answer, on the other side and in the look of the last bubble there, so a dialogue is typed
 * without the mouse; Enter in an empty one ends it. Who speaks, the side and the colour are in the bubble's form, which
 * opens by itself, and on the adapter (`EditorStyles.editBubble`). The surface draws a bubble as the player does, and
 * nothing typed in it, no format and no key makes a heading or a list of it, which would forget who speaks.
 */
import { afterEach, describe, expect, it, onTestFinished } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { DRAWINGS } from '../../core/src/testing/drawings.js';
import type { AstlPictureDialog } from '../../editor/src/elements/picture-dialog.js';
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

const doc = (body: string) => `<astl-doc lang="en">${body}</astl-doc>`;
const body = (editor: AstlEditor) => editor.value.replace(/^<astl-doc[^>]*>|<\/astl-doc>$/g, '');
const bubbles = (editor: AstlEditor) => [
  ...(surface(editor) as HTMLElement).querySelectorAll<HTMLElement>('astl-bubble'),
];
const part = (bubble: HTMLElement | undefined, name: 'who' | 'name' | 'face' | 'words') =>
  bubble?.querySelector<HTMLElement>(`.astl-bubble-${name}`) as HTMLElement;
/** Where the words are written, with their placeholder. */
const line = (bubble: HTMLElement | undefined) => part(bubble, 'words').firstElementChild as HTMLElement;

const SRC = (name: string) =>
  new URL(`/packages/components/src/gap/fixtures/gap-bubbles-polish/${name}.svg`, location.href).href;
const FACE = (name: string, alt = '') => `<img src="${SRC(name)}" alt="${alt}">`;
const DRAWN = (id: string, alt = 'Ola') =>
  `<astl-figure id="${id}" alt="${alt}">${DRAWINGS.sketch}</astl-figure>`;
const BUBBLE = (inner: string, attributes = '') => `<astl-bubble${attributes}>${inner}</astl-bubble>`;
const GAP = (id: string) => `<astl-gap id="${id}" answer="x"></astl-gap>`;
const CHOICE =
  '<astl-choice id="q"><astl-prompt>Pick</astl-prompt><astl-option id="a" correct="">Yes</astl-option><astl-option id="b">No</astl-option></astl-choice>';
const OLA = ' speaker="Ola" palette="2"';
const TOM = ' speaker="Tom" side="end" palette="1"';
const TALK = `${BUBBLE(`${FACE('ola')}Hi!`, OLA)}${BUBBLE(`${FACE('tomek')}Hello!`, TOM)}`;

async function type(editor: AstlEditor, keys: string): Promise<void> {
  await focusCommandRun();
  await userEvent.keyboard(keys);
  await settled(editor);
}

async function insertBubble(editor: AstlEditor): Promise<void> {
  const menu = await openMenu(editor, 'layouts');
  await userEvent.click(root(menu).querySelector('[data-content="bubble"]') as HTMLElement);
  await settled(editor);
}

/** The bubble's form, which the inspector opens by itself with the cursor in one. */
async function bubbleForm(editor: AstlEditor) {
  await settled(editor);
  const form = await waitFor(() =>
    root(kit(editor).inspector).querySelector<AstlStyleForm>('astl-style-form'),
  );
  await form.updateComplete;
  const section = () => root(form).querySelector('[data-section="bubble"]') as HTMLElement;
  const field = <T extends HTMLElement>(name: string) =>
    section().querySelector(`[data-bubble="${name}"]`) as T;
  const button = (label: string) =>
    [...section().querySelectorAll('button')].find((b) => text(b) === label) as HTMLButtonElement;
  return { form, section, field, button };
}

describe('"Speech bubble" from the Layout menu', () => {
  it('goes in after the paragraph with the cursor, its words to write in; it asks who speaks', async () => {
    const { editor } = await mountEditor({ value: doc('<p>Before</p><p>After</p>') });
    await caretAfter(editor, 'Before');
    const before = editor.value;
    await insertBubble(editor);
    expect(body(editor)).toBe(`<p>Before</p>${BUBBLE('')}<p>After</p>`);
    const [bubble] = bubbles(editor);
    expect(text(part(bubble, 'name'))).toBe('Who speaks?');
    expect(getComputedStyle(line(bubble), '::before').content).toBe('"What do they say?"');
    await type(editor, 'Hi!');
    expect(body(editor)).toBe(`<p>Before</p>${BUBBLE('Hi!')}<p>After</p>`);
    expect(getComputedStyle(line(bubble), '::before').content).toBe('none');
    for (let i = 0; i < 2; i++) editor.adapter?.undo?.();
    expect(editor.value).toBe(before);
  });

  it('with the cursor in a bubble, is its answer: on the other side, as the last bubble there looks', async () => {
    const { editor } = await mountEditor({ value: doc(`${TALK}${BUBBLE('How are you?', OLA)}<p>After</p>`) });
    await caretAfter(editor, 'How are');
    await insertBubble(editor);
    await type(editor, 'Fine.');
    expect(body(editor)).toBe(
      `${TALK}${BUBBLE('How are you?', OLA)}${BUBBLE(`${FACE('tomek')}Fine.`, TOM)}<p>After</p>`,
    );
  });

  it('is named in Polish, and so is what to write in it', async () => {
    const { editor } = await mountEditor({ value: doc('<p>Before</p>'), attributes: { locale: 'pl' } });
    await caretAfter(editor, 'Before');
    const menu = await openMenu(editor, 'layouts');
    const button = root(menu).querySelector('[data-content="bubble"]') as HTMLElement;
    expect(text(button.querySelector('.label'))).toBe('Dymek');
    await userEvent.click(button);
    await settled(editor);
    const [bubble] = bubbles(editor);
    const name = part(bubble, 'name');
    expect([text(name), name.lang]).toEqual(['Kto mówi?', 'pl']);
    expect(line(bubble).dataset.placeholder).toBe('Co mówi?');
  });
});

describe('speech bubbles on the surface', () => {
  it('round-trip with who speaks, their picture, their side, colour, style and components; axe passes', async () => {
    const value = doc(
      `<p>Before</p>${BUBBLE(
        `${FACE('ola', 'A girl')}The s${GAP('g1')}n is a <strong>star</strong>.<br>Look!`,
        ' speaker="Ola" palette="2" lang="pl" style="background-color: rgb(255, 243, 205); margin-block-end: 24px;"',
      )}${BUBBLE('', ' side="end"')}${BUBBLE(FACE('tomek'))}<p>After</p>`,
    );
    const { editor } = await mountEditor({ value, width: 1024 });
    expect(editor.value).toBe(value);
    const [ola, empty, silent] = bubbles(editor);
    expect([ola?.getAttribute('side'), ola?.getAttribute('palette'), ola?.lang]).toEqual([null, '2', 'pl']);
    expect(empty?.getAttribute('side')).toBe('end');
    const face = part(ola, 'face') as HTMLImageElement;
    expect([face.localName, face.alt, text(part(ola, 'name'))]).toEqual(['img', 'A girl', 'Ola']);
    // Who speaks is no text of the page; the picture says it alone when there is no name.
    expect(part(ola, 'who').isContentEditable).toBe(false);
    expect(part(silent, 'name')).toBeNull();
    // The author's margin is the row's, the rest dresses the box of the words.
    expect(getComputedStyle(ola as HTMLElement).marginBottom).toBe('24px');
    expect(getComputedStyle(part(ola, 'words')).backgroundColor).toBe('rgb(255, 243, 205)');
    expect(getComputedStyle(ola as HTMLElement).backgroundColor).toBe('rgba(0, 0, 0, 0)');
    await expectNoSeriousViolations(editor);
  });

  it('are drawn as the player draws them: the end side turned round, the box as wide as its words, narrow in a narrow sheet', async () => {
    const { editor, column } = await mountEditor({ value: doc(TALK), width: 1024 });
    const [ola, tom] = bubbles(editor);
    const words = part(ola, 'words').getBoundingClientRect();
    expect(words.width).toBeLessThan(150);
    expect(part(ola, 'who').getBoundingClientRect().right).toBeLessThan(words.left);
    expect(part(tom, 'who').getBoundingClientRect().left).toBeGreaterThan(
      part(tom, 'words').getBoundingClientRect().right,
    );
    expect(part(ola, 'face').getBoundingClientRect().width).toBe(64);
    column.style.inlineSize = '360px';
    await waitFor(() => (part(ola, 'face').getBoundingClientRect().width === 48 ? true : null));
    expect(part(ola, 'who').getBoundingClientRect().right).toBeLessThan(
      part(ola, 'words').getBoundingClientRect().left,
    );
    // No room beside them in large text: the speaker over the words, each on their own side.
    onTestFinished(() => {
      document.documentElement.style.fontSize = '';
    });
    document.documentElement.style.fontSize = '200%';
    await waitFor(() => {
      const [who, say] = [part(ola, 'who'), part(ola, 'words')].map((el) => el.getBoundingClientRect());
      return (who as DOMRect).bottom < (say as DOMRect).top ? true : null;
    });
    expect(getComputedStyle(part(ola, 'words'), '::before').rotate).toBe('90deg');
    expect(getComputedStyle(part(tom, 'words'), '::before').rotate).toBe('-90deg');
    expect(part(tom, 'face').getBoundingClientRect().left).toBeGreaterThan(
      part(ola, 'face').getBoundingClientRect().right,
    );
  });

  it('out of place, in a line, a list or a cell, leave their words there; a picture in the words is not the speaker', async () => {
    const { editor } = await mountEditor({
      value: doc(
        `<p>One ${BUBBLE('two', OLA)} three</p><ul><li>${BUBBLE('four')}</li></ul>` +
          `<table><tbody><tr><td>${BUBBLE('five')}</td></tr></tbody></table>` +
          `${BUBBLE(`${BUBBLE('six')} seven`)}`,
      ),
    });
    expect(body(editor)).toBe(
      '<p>One two three</p><ul><li><p>four</p></li></ul>' +
        '<table><tbody><tr><td>five</td></tr></tbody></table>' +
        `${BUBBLE('six seven')}`,
    );
    // The first picture in a span is one of the words, and stays one when it is saved and loaded again.
    const value = doc(BUBBLE(`<span>${FACE('tomek', 'A star')}</span> is up.`));
    editor.value = value;
    await settled(editor);
    expect(part(bubbles(editor)[0], 'face')).toBeNull();
    expect(editor.value).toBe(value);
  });

  it('copied from the page and pasted, are the same bubbles, their pictures too', async () => {
    const { editor } = await mountEditor({ value: doc(TALK) });
    const { view, state } = tiptap(editor);
    const { dom } = view.serializeForClipboard(state.doc.slice(0, state.doc.content.size));
    const other = await mountEditor({ value: doc('<p>start</p><p>end</p>') });
    await caretAfter(other.editor, 'start');
    tiptap(other.editor).view.pasteHTML(dom.innerHTML);
    await settled(other.editor);
    expect(body(other.editor)).toBe(`<p>start</p>${TALK}<p>end</p>`);
    // Words copied out of one are words: they go in a paragraph as text.
    selectText(editor, 'Hel');
    const words = tiptap(editor).view.serializeForClipboard(tiptap(editor).state.selection.content()).dom;
    await caretAfter(other.editor, 'end');
    tiptap(other.editor).view.pasteHTML(words.innerHTML);
    await settled(other.editor);
    expect(body(other.editor)).toBe(`<p>start</p>${TALK}<p>endHel</p>`);
  });

  it('a picture whose address may not load leaves an empty round, which says so; typing loads no picture again', async () => {
    const { editor } = await mountEditor({
      value: doc(`${BUBBLE('<img src="javascript:alert(1)" alt="Ola">Hi!')}${TALK}`),
    });
    const [blocked, ola] = bubbles(editor);
    const face = part(blocked, 'face');
    expect(face.localName).toBe('span');
    expect(face.title).toContain('Ola');
    expect(face.getBoundingClientRect().width).toBeGreaterThan(40);
    // Its edge shows it where its fill does not, in high contrast.
    expect(parseFloat(getComputedStyle(face).borderTopWidth)).toBeGreaterThan(0);
    const kept = part(ola, 'face');
    await caretAfter(editor, 'Hi!');
    await type(editor, '!!');
    expect(part(ola, 'face')).toBe(kept);
  });

  it('with a figure its author drew for a picture show it in the round and keep it; one that cannot be read says so', async () => {
    const value = doc(
      `${BUBBLE(`${DRAWN('face')}Hi!`, OLA)}${BUBBLE('<astl-figure id="later" alt="Tom">{"format":"drawing/99"}</astl-figure>Hello!')}`,
    );
    const { editor } = await mountEditor({ value });
    expect(editor.value).toBe(value);
    const [ola, later] = bubbles(editor);
    const drawn = await waitFor(() => part(ola, 'face').shadowRoot?.querySelector('svg'));
    const [round, picture] = [part(ola, 'face').getBoundingClientRect(), drawn.getBoundingClientRect()];
    expect([part(ola, 'face').getAttribute('aria-label'), round.width, round.height]).toEqual([
      'Ola',
      64,
      64,
    ]);
    expect(picture.width).toBeCloseTo(64, 0);
    expect(picture.top).toBeGreaterThanOrEqual(round.top - 0.5);
    expect(picture.bottom).toBeLessThanOrEqual(round.bottom + 0.5);
    expect([part(later, 'face').localName, part(later, 'face').title]).toEqual([
      'span',
      'Figure (not shown: its drawing cannot be read)',
    ]);
    // Its description is changed, or it goes, as a picture does; it has no address.
    await caretAfter(editor, 'Hi!');
    const styles = editor.adapter?.style;
    expect(styles?.bubble?.()?.picture).toEqual({ src: '', alt: 'Ola' });
    expect(styles?.editBubble?.({ picture: { src: '', alt: 'Ola Nowak' } })).toBe(true);
    expect(body(editor)).toContain(BUBBLE(`${DRAWN('face', 'Ola Nowak')}Hi!`, OLA));
    expect(styles?.editBubble?.({ picture: { src: SRC('ola'), alt: '' } })).toBe(true);
    expect(body(editor)).toContain(BUBBLE(`${FACE('ola')}Hi!`, OLA));
    editor.adapter?.undo?.();
    expect(styles?.editBubble?.({ picture: null })).toBe(true);
    expect(body(editor)).toContain(BUBBLE('Hi!', OLA));
  });

  it('mark the one with the cursor, outside it, so nothing moves; not while a component in it has the cursor', async () => {
    const { editor } = await mountEditor({
      value: doc(`<p>Before</p>${BUBBLE(`Say it: ${GAP('g1')} twice.`, OLA)}${BUBBLE('Yes', TOM)}`),
    });
    await caretAfter(editor, 'Before');
    await settled(editor);
    const [ola] = bubbles(editor);
    const box = ola?.getBoundingClientRect();
    expect(ola?.hasAttribute('data-astl-current')).toBe(false);
    await caretAfter(editor, 'Say');
    await waitFor(() => (ola?.hasAttribute('data-astl-current') === true ? ola : null));
    expect(bubbles(editor).map((bubble) => bubble.classList.contains('astl-bubble-current'))).toEqual([
      true,
      false,
    ]);
    expect(getComputedStyle(part(ola, 'words')).outlineStyle).toBe('dashed');
    expect(ola?.getBoundingClientRect()).toEqual(box);
    expect(editor.adapter?.style?.state().targets).toMatchObject([{ kind: 'bubble', tag: 'astl-bubble' }]);
    selectNode(editor, 'astl-gap');
    await waitFor(() => (ola?.hasAttribute('data-astl-current') === false ? ola : null));
    expect(editor.adapter?.style?.state().targets.map(({ kind }) => kind)).toEqual(['component', 'bubble']);
  });

  it('a press on who speaks puts the cursor in the bubble and asks for its form', async () => {
    await page.viewport(1024, 768);
    onTestFinished(() => page.viewport(414, 896));
    const { editor } = await mountEditor({ value: doc(`<p>Before</p>${TALK}`) });
    await caretAfter(editor, 'Before');
    const asked: string[] = [];
    editor.addEventListener('astl-style-open', (event) => {
      asked.push((event as CustomEvent<{ target: string }>).detail.target);
    });
    await userEvent.click(part(bubbles(editor)[1], 'face'));
    await settled(editor);
    expect(asked).toEqual(['bubble']);
    expect(editor.adapter?.style?.bubble?.()?.speaker).toBe('Tom');
    const panel = await waitFor(() =>
      root(kit(editor).toolbar).querySelector<HTMLElement>('#panel:popover-open'),
    );
    expect(text(panel.querySelector('.panel-head span'))).toBe('Bubble style');
    // The cursor of the text stays where it is when it is in the bubble already.
    await caretBefore(editor, 'Hello!');
    const { from } = tiptap(editor).state.selection;
    await userEvent.click(part(bubbles(editor)[1], 'name'));
    await settled(editor);
    expect(tiptap(editor).state.selection.from).toBe(from);
  });
});

describe('the keys in speech bubbles', () => {
  it('Enter goes on in the answer, on the other side; in an empty bubble it ends the dialogue', async () => {
    const { editor } = await mountEditor({ value: doc('<p>Before</p>') });
    await caretAfter(editor, 'Before');
    await insertBubble(editor);
    await type(editor, 'Hi!{Enter}Hello!{Enter}How are you?{Enter}{Enter}After');
    expect(body(editor)).toBe(
      `<p>Before</p>${BUBBLE('Hi!')}${BUBBLE('Hello!', ' side="end"')}${BUBBLE('How are you?')}<p>After</p>`,
    );
  });

  it('Enter in the words takes the rest to the answer; before the first word the answer goes before, empty', async () => {
    const { editor } = await mountEditor({ value: doc(TALK) });
    await caretAfter(editor, 'Hel');
    await type(editor, '{Enter}');
    const parted = `${BUBBLE(`${FACE('ola')}Hi!`, OLA)}${BUBBLE(`${FACE('tomek')}Hel`, TOM)}${BUBBLE(`${FACE('ola')}lo!`, OLA)}`;
    expect(body(editor)).toBe(parted);
    // Backspace joins them again, as Delete does from the other side.
    await type(editor, '{Backspace}');
    expect(body(editor)).toBe(TALK);
    editor.adapter?.undo?.();
    expect(body(editor)).toBe(parted);
    await caretAfter(editor, 'Hel');
    await type(editor, '{Delete}');
    expect(body(editor)).toBe(TALK);
    await caretBefore(editor, 'Hello!');
    await type(editor, '{Enter}');
    expect(body(editor)).toBe(
      `${BUBBLE(`${FACE('ola')}Hi!`, OLA)}${BUBBLE(FACE('ola'), OLA)}${BUBBLE(`${FACE('tomek')}Hello!`, TOM)}`,
    );
    await type(editor, '!');
    expect(body(editor)).toContain(`${FACE('tomek')}!Hello!`);
  });

  it('gives the answer of who was drawn a figure of its own, in the one undo step; so does pasting the bubble', async () => {
    const ola = BUBBLE(`${DRAWN('figure-1')}Hi!`, OLA);
    const { editor } = await mountEditor({ value: doc(`${ola}${BUBBLE('Hello!', TOM)}`) });
    const before = body(editor);
    await caretAfter(editor, 'Hel');
    await type(editor, '{Enter}');
    expect(body(editor)).toBe(`${ola}${BUBBLE('Hel', TOM)}${BUBBLE(`${DRAWN('figure-2')}lo!`, OLA)}`);
    editor.adapter?.undo?.();
    expect(body(editor)).toBe(before);
    await caretAfter(editor, 'Hello!');
    expect(editor.adapter?.style?.editBubble?.('add')).toBe(true);
    expect(body(editor)).toBe(`${before}${BUBBLE(DRAWN('figure-2'), OLA)}`);
    editor.adapter?.undo?.();
    selectNode(editor, 'astl-bubble');
    const { view, state } = tiptap(editor);
    const { dom } = view.serializeForClipboard(state.selection.content());
    await caretAfter(editor, 'Hello!');
    view.pasteHTML(dom.innerHTML);
    await settled(editor);
    expect(body(editor)).toBe(`${before}${BUBBLE(`${DRAWN('figure-2')}Hi!`, OLA)}`);
  });

  it('Enter over selected words puts the answer in their place; Shift+Enter breaks the line', async () => {
    const { editor } = await mountEditor({ value: doc(BUBBLE('One two three', OLA)) });
    selectText(editor, ' two ');
    tiptap(editor).view.focus();
    await type(editor, '{Enter}');
    expect(body(editor)).toBe(`${BUBBLE('One', OLA)}${BUBBLE('three', ' side="end"')}`);
    await type(editor, '{Shift>}{Enter}{/Shift}');
    await caretAfter(editor, 'three');
    await type(editor, '{Shift>}{Enter}{/Shift}four');
    expect(body(editor)).toBe(`${BUBBLE('One', OLA)}${BUBBLE('<br>three<br>four', ' side="end"')}`);
  });

  it('Backspace takes an empty bubble away, the cursor where the text before it ends', async () => {
    const { editor } = await mountEditor({ value: doc(`${TALK}${BUBBLE('', OLA)}<p>After</p>`) });
    tiptap(editor).commands.setTextSelection(tiptap(editor).view.posAtDOM(line(bubbles(editor)[2]), 0));
    tiptap(editor).view.focus();
    await type(editor, '{Backspace}');
    expect(body(editor)).toBe(`${TALK}<p>After</p>`);
    await type(editor, '!');
    expect(body(editor)).toBe(`${TALK.replace('Hello!', 'Hello!!')}<p>After</p>`);
  });

  it('Backspace and Delete at the edge of a page that is a bubble’s join no pages', async () => {
    const paged = doc(
      `<astl-page id="p1"><p>One</p><astl-bubble speaker="Ola">Bye</astl-bubble></astl-page><astl-page id="p2"><astl-bubble speaker="Ola">Hi</astl-bubble><p>Two</p></astl-page>`,
    );
    const { editor } = await mountEditor({ value: paged });
    await caretBefore(editor, 'Hi');
    await type(editor, '{Backspace}');
    await caretAfter(editor, 'Bye');
    await type(editor, '{Delete}');
    expect(editor.value).toBe(paged);
  });

  it('Backspace and Delete join no bubble to a paragraph: it stays who said what', async () => {
    const value = doc(`<p>Before</p>${BUBBLE('Hi!', OLA)}<p>After</p>`);
    const { editor } = await mountEditor({ value });
    await caretBefore(editor, 'Hi!');
    await type(editor, '{Backspace}');
    await caretAfter(editor, 'Hi!');
    await type(editor, '{Delete}');
    await caretAfter(editor, 'Before');
    await type(editor, '{Delete}');
    expect(editor.value).toBe(value);
  });

  it('nothing typed or pressed makes a heading, a list or a quote of a bubble', async () => {
    const { editor } = await mountEditor({ value: doc(`${BUBBLE('', OLA)}<p>After</p>`) });
    for (const start of ['## ', '- ', '1. ', '> ']) {
      editor.value = doc(`${BUBBLE('', OLA)}<p>After</p>`);
      await settled(editor);
      tiptap(editor).commands.setTextSelection(1);
      tiptap(editor).view.focus();
      await type(editor, `${start}x`);
      expect(body(editor), start).toBe(`${BUBBLE(`${start.replace('>', '&gt;')}x`, OLA)}<p>After</p>`);
    }
    const mod = /Mac/.test(navigator.platform) ? 'Meta' : 'Control';
    const value = editor.value;
    for (const keys of [
      '{Alt>}2{/Alt}',
      '{Alt>}0{/Alt}',
      '{Shift>}8{/Shift}',
      '{Shift>}7{/Shift}',
      '{Shift>}b{/Shift}',
    ])
      await type(editor, `{${mod}>}${keys}{/${mod}}`);
    expect(editor.value).toBe(value);
    // Its words take the formats of text alone, and so does a choice of words that reaches one.
    for (const to of ['x', 'After']) {
      selectText(editor, 'x', to);
      expect(editor.adapter?.formatState?.().enabled, to).toEqual(['bold', 'italic', 'underline', 'link']);
    }
    selectText(editor, 'x');
    editor.adapter?.format?.('bold');
    expect(body(editor)).toContain('<strong>x</strong></astl-bubble>');
  });
});

describe('the form of a bubble', () => {
  it('opens by itself with who speaks, the side and the colour; a change writes the attribute, the default none', async () => {
    await page.viewport(1280, 900);
    onTestFinished(() => page.viewport(414, 896));
    const { editor } = await mountEditor({ value: doc(`${BUBBLE('Hi!')}<p>After</p>`), width: 1280 });
    await caretAfter(editor, 'Hi!');
    const { form, section, field } = await bubbleForm(editor);
    const sections = [...root(form).querySelectorAll<HTMLDetailsElement>('details')];
    expect(sections.filter((one) => one.open)).toEqual([section()]);
    expect(text(section().querySelector('summary'))).toBe('Speech bubble');
    const side = field<HTMLSelectElement>('side');
    expect([...side.options].map((o) => [o.value, text(o)])).toEqual([
      ['', 'On the left'],
      ['end', 'On the right'],
    ]);
    await userEvent.type(field('speaker'), 'Ola');
    await userEvent.tab();
    await settled(editor);
    expect(body(editor)).toBe(`${BUBBLE('Hi!', ' speaker="Ola"')}<p>After</p>`);
    expect(text(part(bubbles(editor)[0], 'name'))).toBe('Ola');
    await userEvent.selectOptions(field('side'), 'end');
    await settled(editor);
    await userEvent.selectOptions(field('palette'), '3');
    await settled(editor);
    expect(body(editor)).toBe(`${BUBBLE('Hi!', ' speaker="Ola" side="end" palette="3"')}<p>After</p>`);
    expect(editor.adapter?.style?.bubble?.()).toEqual({
      speaker: 'Ola',
      side: 'end',
      palette: 3,
      picture: null,
      can: { add: true, up: false, down: false, unwrap: true, delete: true },
      empty: false,
    });
    await userEvent.selectOptions(field('side'), '');
    await settled(editor);
    await userEvent.selectOptions(field('palette'), '');
    await settled(editor);
    await userEvent.clear(field('speaker'));
    await userEvent.tab();
    await settled(editor);
    expect(body(editor)).toBe(`${BUBBLE('Hi!')}<p>After</p>`);
    editor.adapter?.undo?.();
    expect(body(editor)).toBe(`${BUBBLE('Hi!', ' speaker="Ola"')}<p>After</p>`);
    await form.updateComplete;
    await expectNoSeriousViolations(form);
    expectTargets(root(form), 'the form of a bubble');
  });

  it('asks for the picture of who speaks in the picture dialog, changes it and takes it away', async () => {
    await page.viewport(1280, 900);
    onTestFinished(() => page.viewport(414, 896));
    const { editor } = await mountEditor({ value: doc(BUBBLE('Hi!', OLA)), width: 1280 });
    await caretAfter(editor, 'Hi!');
    const { form, field, button } = await bubbleForm(editor);
    const dialog = () =>
      root(form)
        .querySelector<AstlPictureDialog>('astl-picture-dialog')
        ?.shadowRoot?.querySelector('dialog') as HTMLDialogElement;
    await userEvent.click(button('Add a picture'));
    await waitFor(() => (dialog().open ? true : null));
    // A caption is a figure's; a face has none.
    expect(text(dialog())).not.toContain('Caption');
    const [address, alt] = [
      ...dialog().querySelectorAll<HTMLInputElement>('input:not([type="checkbox"], [type="file"])'),
    ];
    await userEvent.fill(address as HTMLInputElement, SRC('ola'));
    await userEvent.fill(alt as HTMLInputElement, 'A girl');
    await userEvent.keyboard('{Enter}');
    await waitFor(() => (body(editor).includes('<img') ? true : null));
    await settled(editor);
    expect(body(editor)).toBe(BUBBLE(`${FACE('ola', 'A girl')}Hi!`, OLA));
    expect((part(bubbles(editor)[0], 'face') as HTMLImageElement).src).toBe(SRC('ola'));
    await form.updateComplete;
    // The focus stays with the picture, on its button; the picture and its buttons are on one line.
    await waitFor(() => (root(form).activeElement === field('picture') ? true : null));
    const middle = (el: Element | null) => {
      const { top, height } = (el as Element).getBoundingClientRect();
      return top + height / 2;
    };
    expect(middle(root(form).querySelector('.face'))).toBeCloseTo(middle(field('picture')), 0);
    await userEvent.click(button('Change'));
    await waitFor(() => (dialog().open ? true : null));
    await userEvent.keyboard('{Escape}');
    await waitFor(() => (dialog().open ? null : true));
    expect(body(editor)).toBe(BUBBLE(`${FACE('ola', 'A girl')}Hi!`, OLA));
    await userEvent.click(button('Remove'));
    await settled(editor);
    expect(body(editor)).toBe(BUBBLE('Hi!', OLA));
    await waitFor(() => (root(form).activeElement === button('Add a picture') ? true : null));
  });

  it('in the panel of the toolbar, Escape closes the picture dialog alone', async () => {
    await page.viewport(1024, 768);
    onTestFinished(() => page.viewport(414, 896));
    const { editor } = await mountEditor({ value: doc(BUBBLE('Hi!', OLA)) });
    await caretAfter(editor, 'Hi!');
    await focusCommandRun();
    await kit(editor).toolbar.openStyle('bubble');
    const panel = await waitFor(() =>
      root(kit(editor).toolbar).querySelector<HTMLElement>('#panel:popover-open'),
    );
    const form = panel.querySelector('astl-style-form') as AstlStyleForm;
    await form.updateComplete;
    await userEvent.click(root(form).querySelector('[data-bubble="picture"]') as HTMLElement);
    const dialog = await waitFor(() =>
      root(form)
        .querySelector('astl-picture-dialog')
        ?.shadowRoot?.querySelector<HTMLDialogElement>('dialog[open]'),
    );
    await userEvent.keyboard('{Escape}');
    await waitFor(() => (dialog.open ? null : true));
    expect(panel.matches(':popover-open')).toBe(true);
    await userEvent.keyboard('{Escape}');
    await waitFor(() => (panel.matches(':popover-open') ? null : true));
  });

  it('adds the answer after it, moves it past its neighbours, each one undo step', async () => {
    const { editor } = await mountEditor({ value: doc(`${TALK}<p>After</p>`), width: 1280 });
    const [ola, tom] = [BUBBLE(`${FACE('ola')}Hi!`, OLA), BUBBLE(`${FACE('tomek')}Hello!`, TOM)];
    await caretAfter(editor, 'Hello!');
    const { button } = await bubbleForm(editor);
    await userEvent.click(button('Add a bubble after it'));
    await settled(editor);
    await type(editor, 'Bye!');
    const bye = BUBBLE(`${FACE('ola')}Bye!`, OLA);
    expect(body(editor)).toBe(`${ola}${tom}${bye}<p>After</p>`);
    const styles = editor.adapter?.style;
    expect(styles?.bubble?.()?.can).toMatchObject({ up: true, down: false });
    expect(styles?.editBubble?.('down')).toBe(false);
    expect(styles?.editBubble?.('up')).toBe(true);
    expect(body(editor)).toBe(`${ola}${bye}${tom}<p>After</p>`);
    // The cursor goes with it.
    expect(tiptap(editor).state.selection.$from.parent.textContent).toBe('Bye!');
    expect(styles?.editBubble?.('up')).toBe(true);
    expect(styles?.editBubble?.('up')).toBe(false);
    expect(body(editor)).toBe(`${bye}${ola}${tom}<p>After</p>`);
    editor.adapter?.undo?.();
    expect(body(editor)).toBe(`${ola}${bye}${tom}<p>After</p>`);
    expect(styles?.editBubble?.('down')).toBe(true);
    expect(body(editor)).toBe(`${ola}${tom}${bye}<p>After</p>`);
  });

  it('"Remove the bubble" keeps its words as a paragraph; "Delete with content" asks first', async () => {
    const value = doc(`<p>Before</p>${BUBBLE(`${FACE('ola')}Hi <strong>you</strong>!`, `${OLA} lang="pl"`)}`);
    const { editor } = await mountEditor({ value, width: 1280 });
    expect(editor.value).toBe(value);
    await caretAfter(editor, 'Hi');
    const { form, section, button } = await bubbleForm(editor);
    await userEvent.click(button('Remove the bubble, keep the text'));
    await settled(editor);
    expect(body(editor)).toBe('<p>Before</p><p lang="pl">Hi <strong>you</strong>!</p>');
    editor.adapter?.undo?.();
    expect(editor.value).toBe(value);
    await caretAfter(editor, 'Hi');
    await bubbleForm(editor);
    const again = await bubbleForm(editor);
    await userEvent.click(again.button('Delete with content'));
    await form.updateComplete;
    expect(text(again.section())).toContain('Delete the bubble and its content?');
    expect(root(again.form).activeElement).toBe(again.button('Cancel'));
    await userEvent.click(again.button('Yes, delete'));
    await settled(editor);
    expect(body(editor)).toBe('<p>Before</p>');
    expect(section()).toBeDefined();
  });

  it('refuses what the format does not take, and does nothing outside a bubble', async () => {
    const { editor } = await mountEditor({ value: doc(`${TALK}<p>After</p>`) });
    await caretAfter(editor, 'Hello!');
    const styles = editor.adapter?.style;
    const { value } = editor;
    for (const [attribute, bad] of [
      ['side', 'middle'],
      ['palette', '9'],
      ['palette', '1.5'],
      ['side', 'end'],
      ['speaker', ' Tom '],
    ] as const)
      expect(styles?.editBubble?.({ attribute, value: bad }), `${attribute} ${bad}`).toBe(false);
    expect(styles?.editBubble?.({ picture: { src: SRC('tomek'), alt: '' } })).toBe(false);
    expect(editor.value).toBe(value);
    // Another alt text keeps what the picture has besides; another file does not.
    const styled = (face: string) => doc(BUBBLE(`${face}Hi!`, TOM));
    const [at, look] = [SRC('tomek'), 'style="border-style: solid;"'];
    editor.value = styled(`<img src="${at}" alt="" ${look}>`);
    await caretAfter(editor, 'Hi!');
    expect(styles?.editBubble?.({ picture: { src: at, alt: 'A boy' } })).toBe(true);
    expect(editor.value).toBe(styled(`<img src="${at}" alt="A boy" ${look}>`));
    expect(styles?.editBubble?.({ picture: { src: SRC('ola'), alt: 'A girl', width: 96, height: 96 } })).toBe(
      true,
    );
    expect(editor.value).toBe(styled(`<img src="${SRC('ola')}" alt="A girl" width="96" height="96">`));
    editor.value = value;
    await settled(editor);
    await caretAfter(editor, 'After');
    expect(styles?.bubble?.()).toBeNull();
    expect(styles?.editBubble?.('add')).toBe(false);
  });
});

describe('what goes in a bubble, and beside it', () => {
  it('an inline component goes in its words, a block after it; from the first empty line it takes its place', async () => {
    const { editor } = await mountEditor({ value: doc(`${BUBBLE('Say ', OLA)}<p>After</p>`) });
    await caretAfter(editor, 'Say');
    await type(editor, ' ');
    editor.adapter?.insert(GAP('g1'));
    await settled(editor);
    expect(body(editor)).toContain(GAP('g1'));
    expect(bubbles(editor)[0]?.querySelector('.astl-chip')).not.toBeNull();
    await caretAfter(editor, 'Say');
    editor.adapter?.insert(CHOICE);
    await settled(editor);
    expect(body(editor)).toMatch(
      /^<astl-bubble[^>]*>Say .*<\/astl-bubble><astl-choice.*<\/astl-choice><p>After<\/p>$/,
    );
    for (const html of ['<astl-box><p>Framed</p></astl-box>', '<hr>', TALK]) {
      editor.value = doc(`${BUBBLE('Hi!', OLA)}<p>After</p>`);
      await caretAfter(editor, 'Hi!');
      if (html === '<hr>') editor.adapter?.insert(html);
      else expect(editor.adapter?.style?.insertLayout(html)).toBe(true);
      expect(body(editor)).toBe(`${BUBBLE('Hi!', OLA)}${html}<p>After</p>`);
    }
    editor.value = doc('<p></p><p>After</p>');
    await settled(editor);
    tiptap(editor).commands.setTextSelection(1);
    editor.adapter?.insert(TALK);
    expect(body(editor)).toBe(`${TALK}<p>After</p>`);
  });

  it('goes in a frame, a column, a task and a step; after a list and a table', async () => {
    const holders: [string, string][] = [
      ['<astl-box><p>In</p>', '</astl-box>'],
      [
        '<astl-columns><astl-column><p>In</p>',
        '</astl-column><astl-column><p>Right</p></astl-column></astl-columns>',
      ],
      ['<astl-task><p>In</p>', '</astl-task>'],
      ['<astl-steps><astl-step><p>In</p>', '</astl-step></astl-steps>'],
      ['<ul><li><p>In</p></li></ul>', ''],
      ['<table><tbody><tr><td><p>In</p></td></tr></tbody></table>', ''],
    ];
    for (const [before, after] of holders) {
      const { editor } = await mountEditor({ value: doc(`${before}${after}<p>After</p>`) });
      await caretAfter(editor, 'In');
      expect(editor.adapter?.style?.insertLayout(BUBBLE('')), before).toBe(true);
      expect(body(editor), before).toBe(`${before}${BUBBLE('')}${after}<p>After</p>`);
      expect(tiptap(editor).state.selection.$from.parent.type.name).toBe('astlBubble');
      document.body.replaceChildren();
    }
  });

  it('the alignment and the spacing of the toolbar are its own; "Clear formatting" keeps who speaks', async () => {
    const { editor } = await mountEditor({ value: doc(BUBBLE('Hi there!', OLA)) });
    await caretAfter(editor, 'Hi');
    const styles = editor.adapter?.style;
    styles?.setTarget('block', { 'text-align': 'center' });
    styles?.setTarget('block', { 'margin-block-end': '24px' });
    expect(body(editor)).toBe(
      BUBBLE('Hi there!', `${OLA} style="text-align: center; margin-block-end: 24px;"`),
    );
    const [bubble] = bubbles(editor);
    expect(getComputedStyle(part(bubble, 'words')).textAlign).toBe('center');
    expect(getComputedStyle(bubble as HTMLElement).marginBottom).toBe('24px');
    styles?.clear();
    expect(body(editor)).toBe(BUBBLE('Hi there!', OLA));
  });

  it('a rule or a named style says where the row stands and dresses the box of the words, as in the player', async () => {
    const { editor } = await mountEditor({
      value:
        '<astl-doc lang="en"><astl-style for="astl-bubble" style="margin-block-end: 40px; background-color: #fff3cd"></astl-style>' +
        '<astl-style name="loud" style="margin-block-end: 8px; color: #b00020"></astl-style>' +
        `${BUBBLE('Hi!', OLA)}${BUBBLE('Hey!', `${TOM} class="loud"`)}<p class="loud">After</p></astl-doc>`,
    });
    const looks = bubbles(editor).map((bubble) => {
      const [row, words] = [getComputedStyle(bubble), getComputedStyle(part(bubble, 'words'))];
      return [row.marginBottom, words.marginBottom, words.backgroundColor, words.color === row.color];
    });
    expect(looks).toEqual([
      ['40px', '0px', 'rgb(255, 243, 205)', true],
      ['8px', '0px', 'rgb(255, 243, 205)', false],
    ]);
    const after = getComputedStyle(surface(editor)?.querySelector('p.loud') as HTMLElement);
    expect([after.marginBottom, after.color]).toEqual(['8px', 'rgb(176, 0, 32)']);
  });
});
