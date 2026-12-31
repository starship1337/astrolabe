/**
 * A frame (`astl-box`) in the editor: "Frame" in the Layout menu puts one in with the cursor in its title, written in
 * place; Enter goes on in it, Backspace never joins its first block to its title, and takes an empty frame away. Its
 * look, its tag and its removal are in its style form and on the adapter (`EditorStyles.editFrame`); the surface draws
 * it as the player does. Blocks go in it from the cursor and move in and out of it; a Check in it counts its questions.
 */
import type { Editor } from '@tiptap/core';
import { afterEach, describe, expect, it, onTestFinished } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import type { AstlStyleForm } from '../../editor/src/elements/style-form.js';
import { root, text, waitFor } from '../../editor/src/testing/kit.js';
import { expectNoSeriousViolations } from '../../player/src/testing/invariants.js';
import type { AstlEditor } from './element.js';
import {
  caretAfter,
  caretBefore,
  focusCommandRun,
  kit,
  mountEditor,
  openMenu,
  settled,
  surface,
} from './testing/editor.js';

afterEach(() => {
  document.body.replaceChildren();
});

const doc = (body: string) => `<astl-doc lang="en">${body}</astl-doc>`;
const body = (editor: AstlEditor) => editor.value.replace(/^<astl-doc[^>]*>|<\/astl-doc>$/g, '');
const tiptap = (editor: AstlEditor) => (surface(editor) as HTMLElement & { editor: Editor }).editor;
const frameOf = (editor: AstlEditor) =>
  surface(editor)?.querySelector<HTMLElement>('astl-box') as HTMLElement;
const GAP = (id: string) => `<astl-gap id="${id}" answer="x"></astl-gap>`;
const CHOICE =
  '<astl-choice id="q"><astl-prompt>Pick</astl-prompt><astl-option id="a" correct="">Yes</astl-option><astl-option id="b">No</astl-option></astl-choice>';
const FRAME = (inner: string, attributes = '') =>
  `<astl-box${attributes}><astl-box-title>Remember</astl-box-title>${inner}</astl-box>`;

async function insertFrame(editor: AstlEditor): Promise<void> {
  const menu = await openMenu(editor, 'layouts');
  const button = root(menu).querySelector('[data-content="frame"]') as HTMLElement;
  expect(text(button)).toContain('Frame');
  await userEvent.click(button);
  await settled(editor);
}

/** The frame's section of its style form, opened from the toolbar with the cursor in the frame. */
async function frameForm(editor: AstlEditor) {
  await settled(editor);
  await focusCommandRun();
  await kit(editor).toolbar.openStyle('frame');
  const panel = await waitFor(() =>
    root(kit(editor).toolbar).querySelector<HTMLElement>('#panel:popover-open'),
  );
  const form = await waitFor(() => panel.querySelector<AstlStyleForm>('astl-style-form'));
  await form.updateComplete;
  const section = () => root(form).querySelector('[data-section="frame"]') as HTMLElement;
  const button = (label: string) =>
    [...section().querySelectorAll('button')].find((b) => text(b) === label) as HTMLButtonElement;
  const select = (name: string) =>
    section().querySelector(`select[data-frame="${name}"]`) as HTMLSelectElement;
  return { form, section, button, select };
}

describe('"Frame" from the Layout menu', () => {
  it('goes in after the paragraph with the cursor, its title to write in place; Enter goes on in its first line', async () => {
    const { editor } = await mountEditor({ value: doc('<p>Before</p><p>After</p>') });
    await caretAfter(editor, 'Before');
    const before = editor.value;
    await insertFrame(editor);
    // An empty title is not written.
    expect(body(editor)).toBe('<p>Before</p><astl-box><p></p></astl-box><p>After</p>');
    const title = frameOf(editor).querySelector('astl-box-title') as HTMLElement;
    const words = title.querySelector('.astl-box-text') as HTMLElement;
    expect(words.dataset.placeholder).toBe('Frame title');
    expect(getComputedStyle(words, '::before').content).toBe('"Frame title"');
    await userEvent.keyboard('Remember{Enter}The sun is a star.');
    await settled(editor);
    expect(body(editor)).toBe(
      '<p>Before</p><astl-box><astl-box-title>Remember</astl-box-title><p>The sun is a star.</p></astl-box><p>After</p>',
    );
    expect(words.classList.contains('astl-box-empty')).toBe(false);
    for (let i = 0; i < 3; i++) editor.adapter?.undo?.();
    expect(editor.value).toBe(before);
  });

  it('with its title left empty, keeps what is written in it when that value is loaded again', async () => {
    const { editor } = await mountEditor({ value: doc('<p>Before</p><p>After</p>') });
    await caretAfter(editor, 'Before');
    await insertFrame(editor);
    await userEvent.keyboard('{Enter}Mars has a volcano.');
    await settled(editor);
    const written = doc('<p>Before</p><astl-box><p>Mars has a volcano.</p></astl-box><p>After</p>');
    expect(editor.value).toBe(written);
    // As a host that saved it and opens it again: the text stays in the frame, under its empty title.
    editor.value = written;
    await settled(editor);
    expect(editor.value).toBe(written);
    expect(frameOf(editor).querySelector('astl-box-title')).not.toBeNull();
    expect(text(frameOf(editor).querySelector('p'))).toBe('Mars has a volcano.');
  });

  it('goes after the frame the cursor is in, never into it', async () => {
    const { editor } = await mountEditor({ value: doc(`${FRAME('<p>Inside</p>')}<p>After</p>`) });
    await caretAfter(editor, 'Inside');
    await insertFrame(editor);
    expect(body(editor)).toBe(`${FRAME('<p>Inside</p>')}<astl-box><p></p></astl-box><p>After</p>`);
  });

  it('goes in a column, and a layout goes after the frame of a column, as the format allows two levels', async () => {
    const value = doc(
      '<astl-columns><astl-column><p>Left</p></astl-column><astl-column><p>Right</p></astl-column></astl-columns>',
    );
    const { editor } = await mountEditor({ value });
    await caretAfter(editor, 'Left');
    await insertFrame(editor);
    // A frame that ends its column leaves a line after it to go on writing.
    expect(body(editor)).toContain(
      '<astl-column><p>Left</p><astl-box><p></p></astl-box><p></p></astl-column>',
    );
    // The cursor is in the new frame's title: two columns would be a third level.
    expect(
      editor.adapter?.style?.insertLayout(
        '<astl-columns><astl-column><p></p></astl-column><astl-column><p></p></astl-column></astl-columns>',
      ),
    ).toBe(true);
    expect(body(editor)).toMatch(/^<astl-columns>.*<\/astl-columns><astl-columns>/);
  });

  it('is named in Polish', async () => {
    const { editor } = await mountEditor({ value: doc('<p>Before</p>'), attributes: { locale: 'pl' } });
    await caretAfter(editor, 'Before');
    const menu = await openMenu(editor, 'layouts');
    expect(text(root(menu).querySelector('[data-content="frame"] .label'))).toBe('Ramka');
  });
});

describe('a frame on the surface', () => {
  it('round-trips with its look, title and tag; is drawn as the player draws it; axe passes', async () => {
    const value = doc(
      '<astl-box title-place="pill" variant="card" icon="star" palette="3"><astl-box-title>Review <strong>now</strong></astl-box-title>' +
        `<astl-box-tag>test</astl-box-tag><p>The red planet is ${GAP('g1')}.</p></astl-box><p>After</p>`,
    );
    const { editor } = await mountEditor({ value, width: 1024 });
    expect(editor.value).toBe(value);
    const frame = frameOf(editor);
    const title = frame.querySelector('astl-box-title') as HTMLElement;
    // The icon first, then the words in one box of the row; the tag on a line of its own under it.
    expect(title.firstElementChild?.classList.contains('astl-box-icon')).toBe(true);
    expect(title.querySelector('.astl-box-text')?.textContent).toBe('Review now');
    const style = getComputedStyle(title);
    expect(style.borderTopLeftRadius).not.toBe('0px');
    expect(style.backgroundColor).not.toBe('rgba(0, 0, 0, 0)');
    expect(getComputedStyle(frame).boxShadow).not.toBe('none');
    // The pill straddles the top edge of the frame.
    const top = frame.getBoundingClientRect().top;
    const pill = title.getBoundingClientRect();
    expect(pill.top).toBeLessThan(top);
    expect(pill.bottom).toBeGreaterThan(top);
    await expectNoSeriousViolations(editor);
  });

  it('without a title keeps its content, with a tag or not and in a column, loaded, inserted or pasted', async () => {
    const value = doc(
      '<astl-box variant="soft"><p>The sun is a star.</p></astl-box>' +
        '<astl-box><astl-box-tag>test</astl-box-tag><p>Mars has a volcano.</p></astl-box>' +
        '<astl-columns><astl-column><astl-box><p>Left</p></astl-box></astl-column>' +
        '<astl-column><p>Right</p></astl-column></astl-columns><p>After</p>',
    );
    const { editor } = await mountEditor({ value });
    // Each frame has its title to write in, empty and so not written: the source is as it was.
    expect(editor.value).toBe(value);
    expect(surface(editor)?.querySelectorAll('astl-box > astl-box-title')).toHaveLength(3);
    // Whitespace before its first child, as a source written by hand has it, changes nothing.
    editor.value = doc('<astl-box>\n  <p>Spaced.</p>\n</astl-box>');
    await settled(editor);
    expect(body(editor)).toBe('<astl-box><p>Spaced.</p></astl-box>');
    // A snippet with such a frame, and a paste of one.
    editor.value = doc('<p>Before</p>');
    await settled(editor);
    await caretAfter(editor, 'Before');
    editor.adapter?.insert('<astl-box><p>Inserted.</p></astl-box>');
    await settled(editor);
    expect(body(editor)).toContain('<astl-box><p>Inserted.</p></astl-box>');
    const pasted = await mountEditor({ value: doc('<p>start</p>') });
    await caretAfter(pasted.editor, 'start');
    tiptap(pasted.editor).view.pasteHTML('<p>head</p><astl-box><p>Pasted.</p></astl-box><p>tail</p>');
    await settled(pasted.editor);
    expect(body(pasted.editor)).toContain('<astl-box><p>Pasted.</p></astl-box>');
  });

  it('marks the frame with the cursor, outside it, so nothing moves; not while a component in it has the cursor', async () => {
    const { editor } = await mountEditor({ value: doc(`<p>Before</p>${FRAME(`<p>Inside</p>${CHOICE}`)}`) });
    await caretAfter(editor, 'Before');
    await settled(editor);
    const frame = frameOf(editor);
    const box = frame.getBoundingClientRect();
    expect(frame.hasAttribute('data-astl-current')).toBe(false);
    await caretAfter(editor, 'Inside');
    await waitFor(() => (frame.hasAttribute('data-astl-current') ? frame : null));
    expect(getComputedStyle(frame, '::after').borderTopStyle).toBe('dashed');
    expect(frame.getBoundingClientRect()).toEqual(box);
    await caretAfter(editor, 'Pick');
    await waitFor(() => (frame.hasAttribute('data-astl-current') ? null : frame));
    expect(editor.adapter?.style?.state().targets.map((target) => target.kind)).toEqual([
      'block',
      'component',
      'frame',
    ]);
  });
});

describe('the icon of a frame on a narrow surface', () => {
  it('stays beside the words of the title, long, short or not written yet', async () => {
    const box = (title: string) =>
      `<astl-box icon="star" title-place="pill"><astl-box-title>${title}</astl-box-title><p>One.</p></astl-box>`;
    const long = 'Remember: every sentence starts with a capital letter';
    const { editor } = await mountEditor({ value: doc(box(long) + box('Remember') + box('')), width: 390 });
    const titles = [...(surface(editor)?.querySelectorAll<HTMLElement>('astl-box-title') ?? [])];
    const lines = titles.map((title) => {
      const [icon, words] = [...title.children] as [SVGSVGElement, HTMLElement];
      const [i, w] = [icon.getBoundingClientRect(), words.getBoundingClientRect()];
      expect(w.left - i.right, words.textContent ?? '').toBeCloseTo(8, 0);
      expect(Math.abs((i.top + i.bottom) / 2 - (w.top + w.bottom) / 2)).toBeLessThan(1);
      expect(w.right).toBeLessThanOrEqual(title.getBoundingClientRect().right);
      return Math.round(w.height / Number.parseFloat(getComputedStyle(title).lineHeight));
    });
    expect(lines[0]).toBeGreaterThan(1);
    expect(lines.slice(1)).toEqual([1, 1]);
  });
});

describe('the keys in a frame', () => {
  it('Backspace at the start of its first line goes to the end of its title, never joining them', async () => {
    const { editor } = await mountEditor({ value: doc(FRAME('<p>Line</p>')) });
    await caretBefore(editor, 'Line');
    await userEvent.keyboard('{Backspace}!');
    await settled(editor);
    expect(body(editor)).toBe('<astl-box><astl-box-title>Remember!</astl-box-title><p>Line</p></astl-box>');
  });

  it('Backspace takes an empty first line with lines after it, and the frame when it is empty', async () => {
    const { editor } = await mountEditor({ value: doc(`<p>Before</p>${FRAME('<p></p><p>Line</p>')}`) });
    await caretAfter(editor, 'Remember');
    // Into the empty line under the title.
    tiptap(editor).commands.setTextSelection(tiptap(editor).state.selection.from + 2);
    await focusCommandRun();
    await userEvent.keyboard('{Backspace}');
    await settled(editor);
    expect(body(editor)).toBe(`<p>Before</p>${FRAME('<p>Line</p>')}`);
    await caretAfter(editor, 'Before');
    await insertFrame(editor);
    await focusCommandRun();
    await userEvent.keyboard('{Backspace}');
    await settled(editor);
    expect(body(editor)).toBe(`<p>Before</p>${FRAME('<p>Line</p>')}`);
  });

  it('Delete at the end of its title stays there; Backspace at the start of a page in a frame joins no pages', async () => {
    const value = doc(
      `<astl-page id="p1"><p>One</p></astl-page><astl-page id="p2">${FRAME('<p>Line</p>')}</astl-page>`,
    );
    const { editor } = await mountEditor({ value });
    await caretAfter(editor, 'Remember');
    await userEvent.keyboard('{Delete}');
    await settled(editor);
    expect(editor.value).toBe(value);
    tiptap(editor).commands.setTextSelection(tiptap(editor).state.selection.from - 'Remember'.length);
    await focusCommandRun();
    await userEvent.keyboard('{Backspace}');
    await settled(editor);
    expect(editor.value).toBe(value);
  });
});

describe('the frame in its style form', () => {
  it('starts with its look, its tag and its commands, open; each change writes its attribute, the default none', async () => {
    await page.viewport(1024, 768);
    onTestFinished(() => page.viewport(414, 896));
    const { editor } = await mountEditor({ value: doc(`${FRAME('<p>Inside</p>')}<p>After</p>`) });
    await caretAfter(editor, 'Inside');
    const { form, section, select } = await frameForm(editor);
    const sections = [...root(form).querySelectorAll<HTMLDetailsElement>('details')];
    expect(sections[0]).toBe(section());
    expect(text(section().querySelector('summary'))).toBe('Frame');
    expect(sections.filter((one) => one.open)).toEqual([section()]);
    expect([...select('title-place').options].map((o) => text(o))).toEqual([
      'Inside, at the top',
      'On the border',
      'In a pill',
      'On a tab',
    ]);
    await userEvent.selectOptions(select('title-place'), 'border');
    await userEvent.selectOptions(select('variant'), 'soft');
    await userEvent.selectOptions(select('icon'), 'book');
    await userEvent.selectOptions(select('palette'), '4');
    await settled(editor);
    expect(body(editor)).toBe(
      `${FRAME('<p>Inside</p>', ' title-place="border" variant="soft" icon="book" palette="4"')}<p>After</p>`,
    );
    // The surface draws the new icon in the title.
    await waitFor(() => frameOf(editor).querySelector('astl-box-title > .astl-box-icon'));
    await userEvent.selectOptions(select('variant'), '');
    await settled(editor);
    expect(body(editor)).toContain('<astl-box title-place="border" icon="book" palette="4">');
    expect(editor.adapter?.style?.frame?.()).toEqual({
      look: { 'title-place': 'border', icon: 'book', palette: '4' },
      tag: false,
      empty: false,
    });
  });

  it('"Look" offers the sticky note and the sketch after the card; the surface draws them as the player does, standing straight', async () => {
    const { editor } = await mountEditor({ value: doc(`${FRAME('<p>Inside</p>')}<p>After</p>`) });
    await caretAfter(editor, 'Inside');
    const { select } = await frameForm(editor);
    expect([...select('variant').options].map((o) => [o.value, text(o)])).toEqual([
      ['', 'Outline'],
      ['soft', 'Tinted'],
      ['card', 'Card'],
      ['note', 'Sticky note'],
      ['sketch', 'Sketch'],
    ]);
    await userEvent.selectOptions(select('variant'), 'note');
    await settled(editor);
    expect(body(editor)).toContain('<astl-box variant="note">');
    const note = getComputedStyle(frameOf(editor));
    expect(note.backgroundColor).toBe('rgb(253, 240, 163)');
    expect(getComputedStyle(frameOf(editor), '::before').content).toBe('""');
    // In the editor it stands straight: text is written in it.
    expect(note.rotate).toBe('none');
    await userEvent.selectOptions(select('variant'), 'sketch');
    await settled(editor);
    expect(body(editor)).toContain('<astl-box variant="sketch">');
    const stroke = getComputedStyle(frameOf(editor), '::before');
    expect(stroke.borderTopStyle).toBe('solid');
    expect(stroke.rotate).not.toBe('none');
    // With the cursor in it, its side strokes give way to the dashed line around the frame, which stays straight.
    await caretAfter(editor, 'Inside');
    await waitFor(() => frameOf(editor).classList.contains('astl-box-current'));
    const mark = getComputedStyle(frameOf(editor), '::after');
    expect([mark.borderTopStyle, mark.rotate]).toEqual(['dashed', 'none']);
  });

  it('"Paper" offers plain (the default, none written), lines, squares and dots, each one undo step', async () => {
    const { editor } = await mountEditor({ value: doc(`${FRAME('<p>Inside</p>')}<p>After</p>`) });
    await caretAfter(editor, 'Inside');
    const { select } = await frameForm(editor);
    expect([...select('paper').options].map((o) => [o.value, text(o)])).toEqual([
      ['', 'Plain'],
      ['lines', 'Lines'],
      ['squares', 'Squares'],
      ['dots', 'Dots'],
    ]);
    await userEvent.selectOptions(select('paper'), 'lines');
    await settled(editor);
    expect(body(editor)).toBe(`${FRAME('<p>Inside</p>', ' paper="lines"')}<p>After</p>`);
    expect(editor.adapter?.style?.frame?.()?.look).toEqual({ paper: 'lines' });
    await userEvent.selectOptions(select('paper'), '');
    await settled(editor);
    expect(body(editor)).toBe(`${FRAME('<p>Inside</p>')}<p>After</p>`);
    editor.adapter?.undo?.();
    expect(body(editor)).toBe(`${FRAME('<p>Inside</p>', ' paper="lines"')}<p>After</p>`);
    expect(editor.adapter?.style?.editFrame?.({ attribute: 'paper', value: 'grid' })).toBe(false);
  });

  it('"Tag after the title" adds a tag to write in, and takes it away', async () => {
    const { editor } = await mountEditor({ value: doc(FRAME('<p>Inside</p>')) });
    await caretAfter(editor, 'Inside');
    const { section } = await frameForm(editor);
    const box = section().querySelector('input[data-frame="tag"]') as HTMLInputElement;
    await userEvent.click(box);
    await settled(editor);
    const tag = frameOf(editor).querySelector('astl-box-tag') as HTMLElement;
    expect(tag.dataset.placeholder).toBe('Tag');
    await focusCommandRun();
    await userEvent.keyboard('worksheet');
    await settled(editor);
    expect(body(editor)).toBe(
      '<astl-box><astl-box-title>Remember</astl-box-title><astl-box-tag>worksheet</astl-box-tag><p>Inside</p></astl-box>',
    );
    expect(editor.adapter?.style?.editFrame?.({ tag: false })).toBe(true);
    expect(body(editor)).toBe(FRAME('<p>Inside</p>'));
  });

  it('"Remove frame" keeps its content in place, its title a heading and its tag a paragraph; undo brings it back', async () => {
    const value = doc(
      `<p>Before</p><astl-box><astl-box-title>Remember</astl-box-title><astl-box-tag>note</astl-box-tag><p>Inside</p>${CHOICE}</astl-box>`,
    );
    const { editor } = await mountEditor({ value });
    await caretAfter(editor, 'Inside');
    const { button } = await frameForm(editor);
    await userEvent.click(button('Remove frame'));
    await settled(editor);
    expect(body(editor)).toBe(`<p>Before</p><h3>Remember</h3><p>note</p><p>Inside</p>${CHOICE}`);
    editor.adapter?.undo?.();
    expect(editor.value).toBe(value);
  });

  it('"Delete with content" asks first when it holds text, and goes at once when empty', async () => {
    const { editor } = await mountEditor({ value: doc(`<p>Before</p>${FRAME('<p>Inside</p>')}`) });
    await caretAfter(editor, 'Inside');
    const { form, section, button } = await frameForm(editor);
    await userEvent.click(button('Delete with content'));
    await form.updateComplete;
    expect(text(section())).toContain('Delete the frame and its content?');
    expect(root(form).activeElement).toBe(button('Cancel'));
    await userEvent.click(button('Yes, delete'));
    await settled(editor);
    expect(body(editor)).toBe('<p>Before</p>');
    await caretAfter(editor, 'Before');
    await insertFrame(editor);
    expect(editor.adapter?.style?.frame?.()?.empty).toBe(true);
    expect(editor.adapter?.style?.editFrame?.('delete')).toBe(true);
    // The line the frame left after it to go on writing stays.
    expect(body(editor)).toBe('<p>Before</p><p></p>');
  });

  it('refuses a value the format does not take, and does nothing outside a frame', async () => {
    const { editor } = await mountEditor({ value: doc(`${FRAME('<p>Inside</p>')}<p>After</p>`) });
    await caretAfter(editor, 'Inside');
    const styles = editor.adapter?.style;
    expect(styles?.editFrame?.({ attribute: 'variant', value: 'glow' })).toBe(false);
    expect(styles?.editFrame?.({ attribute: 'palette', value: '9' })).toBe(false);
    expect(styles?.editFrame?.({ attribute: 'variant', value: null })).toBe(false);
    await caretAfter(editor, 'After');
    expect(styles?.frame?.()).toBeNull();
    expect(styles?.editFrame?.('unwrap')).toBe(false);
  });
});

describe('blocks and a frame', () => {
  it('a component goes in the frame with the cursor: after the line with it, or first from its title', async () => {
    const { editor } = await mountEditor({ value: doc(FRAME('<p>Inside</p>')) });
    await caretAfter(editor, 'Inside');
    editor.adapter?.insert(CHOICE);
    await settled(editor);
    expect(body(editor)).toBe(FRAME(`<p>Inside</p>${CHOICE}`));
    await caretAfter(editor, 'Remember');
    editor.adapter?.insert('<astl-check id="c1" for="q"></astl-check>');
    await settled(editor);
    expect(body(editor)).toBe(FRAME(`<astl-check id="c1" for="q"></astl-check><p>Inside</p>${CHOICE}`));
  });

  it('moves into a frame and out of it, one place at a time, and keeps the frame a line to write in', async () => {
    const { editor } = await mountEditor({ value: doc(`${CHOICE}${FRAME('<p></p>')}<p>After</p>`) });
    const adapter = editor.adapter;
    const block = { page: null, index: 0 };
    // Down, into the frame, in the place of its empty line.
    expect(adapter?.moveBlock?.(block, 'down')).toBe(true);
    expect(body(editor)).toBe(`${FRAME(CHOICE)}<p>After</p>`);
    // Down again: out of the frame, which keeps an empty line.
    expect(adapter?.moveBlock?.(block, 'down')).toBe(true);
    expect(body(editor)).toBe(`${FRAME('<p></p>')}${CHOICE}<p>After</p>`);
    // Up: back in, last; up again: out, before the frame.
    expect(adapter?.moveBlock?.({ page: null, index: 1 }, 'up')).toBe(true);
    expect(body(editor)).toBe(`${FRAME(CHOICE)}<p>After</p>`);
    expect(adapter?.moveBlock?.({ page: null, index: 0 }, 'up')).toBe(true);
    expect(body(editor)).toBe(`${CHOICE}${FRAME('<p></p>')}<p>After</p>`);
  });

  it("a page's own help between the text that moves into a frame stays on the page, the frame in one piece", async () => {
    const hint = '<astl-hint><p>Look again.</p></astl-hint>';
    const { editor } = await mountEditor({ value: doc(`<p>One</p>${hint}<p>Two</p>${FRAME(CHOICE)}`) });
    const block = { page: null, index: 0 };
    expect(editor.adapter?.moveBlock?.(block, 'down')).toBe(true);
    expect(body(editor)).toBe(`${hint}${FRAME(`<p>One</p><p>Two</p>${CHOICE}`)}`);
    // The help alone is no text to move.
    expect(editor.adapter?.moveBlock?.(block, 'down')).toBe(false);
    expect(body(editor)).toBe(`${hint}${FRAME(`<p>One</p><p>Two</p>${CHOICE}`)}`);
  });

  it('numbers the blocks in a frame in reading order, its title aside', async () => {
    const { editor } = await mountEditor({
      value: doc(`<p>Before</p>${FRAME(`<p>Inside</p>${CHOICE}`)}<p>After</p>`),
    });
    await caretAfter(editor, 'Pick');
    expect(editor.adapter?.getCursor?.()).toEqual({ page: null, index: 2 });
    await caretAfter(editor, 'After');
    expect(editor.adapter?.getCursor?.()).toEqual({ page: null, index: 3 });
  });

  it("a frame's questions get the automatic Check in the frame, after the block of the last of them", async () => {
    const { editor } = await mountEditor({
      value: doc(
        `<astl-page id="p" check>${FRAME(`<p>One ${GAP('g1')} two ${GAP('g2')}</p>`)}<p>After</p></astl-page>`,
      ),
    });
    const auto = await waitFor(() => surface(editor)?.querySelector<HTMLElement>('.astl-check-auto'));
    expect(auto.parentElement?.localName).toBe('astl-box');
  });
});
