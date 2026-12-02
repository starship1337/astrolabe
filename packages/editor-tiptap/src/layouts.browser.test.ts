/**
 * A layout once it is in: no row of its own on the surface, only a mark while the cursor is in it (`data-astl-current`,
 * its columns' edges in the accent colour) so the page keeps the place the student sees; its commands in its style form and on the adapter
 * (`EditorStyles.editLayout`): remove it keeping the content, delete it with the content (asked first when there is
 * any), change its shape keeping the content, and Backspace in an empty one. Undo takes each back.
 */
import { layoutHtml } from '@astl/editor';
import type { Editor } from '@tiptap/core';
import { afterEach, describe, expect, it, onTestFinished } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import type { AstlStyleForm } from '../../editor/src/elements/style-form.js';
import { root, text, waitFor } from '../../editor/src/testing/kit.js';
import { expectNoSeriousViolations } from '../../player/src/testing/invariants.js';
import type { AstlEditor } from './element.js';
import { caretAfter, focusCommandRun, kit, mountEditor, settled, surface } from './testing/editor.js';

afterEach(() => {
  document.body.replaceChildren();
});

const doc = (body: string) => `<astl-doc lang="en">${body}</astl-doc>`;
const body = (editor: AstlEditor) => editor.value.replace(/^<astl-doc[^>]*>|<\/astl-doc>$/g, '');
const column = (content: string, grow?: number) =>
  `<astl-column${grow === undefined ? '' : ` style="flex-grow: ${grow};"`}>${content}</astl-column>`;
const columns = (...contents: string[]) =>
  `<astl-columns>${contents.map((c) => column(c)).join('')}</astl-columns>`;
const layoutOf = (editor: AstlEditor) =>
  surface(editor)?.querySelector<HTMLElement>('astl-columns') as HTMLElement;
const marked = (editor: AstlEditor) => [...(surface(editor)?.querySelectorAll('[data-astl-current]') ?? [])];

/** The layout's section of its style form, opened from the toolbar with the cursor in the layout. */
async function layoutForm(editor: AstlEditor) {
  await settled(editor);
  await focusCommandRun();
  await kit(editor).toolbar.openStyle('layout');
  const panel = await waitFor(() =>
    root(kit(editor).toolbar).querySelector<HTMLElement>('#panel:popover-open'),
  );
  const form = await waitFor(() => panel.querySelector<AstlStyleForm>('astl-style-form'));
  await form.updateComplete;
  const section = root(form).querySelector('[data-section="layout"]') as HTMLElement;
  const button = (label: string) =>
    [...section.querySelectorAll('button')].find((b) => text(b) === label) as HTMLButtonElement;
  return { form, section, button };
}

const FILLED = doc(`<p>Before</p>${columns('<p>One</p>', '<p>Two</p>', '<p>Third</p>')}<p>After</p>`);

describe('the layout with the cursor', () => {
  it("has no row of its own: the cursor in a column marks it, its columns' edges solid; nothing moves; axe passes", async () => {
    const { editor } = await mountEditor({ value: FILLED, width: 1024 });
    await caretAfter(editor, 'Before');
    await settled(editor);
    const layout = layoutOf(editor);
    // Nothing between the paragraph before and the layout, as on the student's page.
    expect(text(layout.previousElementSibling)).toBe('Before');
    expect(marked(editor)).toEqual([]);
    const first = layout.querySelector('astl-column') as HTMLElement;
    const top = first.getBoundingClientRect().top;
    expect(getComputedStyle(first).borderTopStyle).toBe('dashed');
    const box = layout.getBoundingClientRect();
    await caretAfter(editor, 'Two');
    await waitFor(() => (layout.hasAttribute('data-astl-current') ? layout : null));
    expect(marked(editor)).toEqual([layout]);
    expect(layout.classList.contains('astl-layout-current')).toBe(true);
    for (const one of layout.querySelectorAll('astl-column'))
      expect(getComputedStyle(one).borderTopStyle).toBe('solid');
    expect(first.getBoundingClientRect().top).toBe(top);
    expect(layout.getBoundingClientRect()).toEqual(box);
    await expectNoSeriousViolations(editor);
    await caretAfter(editor, 'After');
    await waitFor(() => (layout.hasAttribute('data-astl-current') ? null : layout));
    expect(layout.classList.contains('astl-layout-current')).toBe(false);
    expect(getComputedStyle(first).borderTopStyle).toBe('dashed');
  });

  it('is marked with it or a column of it selected whole, as its style targets list it first; not for a block in a column', async () => {
    const { editor } = await mountEditor({ value: FILLED });
    await caretAfter(editor, 'Before');
    await settled(editor);
    const tiptap = (surface(editor) as HTMLElement & { editor: Editor }).editor;
    let at = -1;
    tiptap.state.doc.descendants((node, pos) => {
      if (at === -1 && node.type.name === 'astlLayout') at = pos;
      return at === -1;
    });
    const kinds = () => editor.adapter?.style?.state().targets.map((target) => target.kind);
    const isMarked = (yes: boolean) =>
      waitFor(() => (layoutOf(editor).hasAttribute('data-astl-current') === yes ? layoutOf(editor) : null));
    // Its first column, then that column's paragraph, then the layout.
    tiptap.commands.setNodeSelection(at + 1);
    await isMarked(true);
    expect(kinds()).toEqual(['layout']);
    tiptap.commands.setNodeSelection(at + 2);
    await isMarked(false);
    expect(kinds()).toEqual(['column', 'layout']);
    tiptap.commands.setNodeSelection(at);
    await isMarked(true);
    expect(marked(editor)).toEqual([layoutOf(editor)]);
  });

  it('leaves the mark to a component in a column: its frame is the one with the cursor', async () => {
    const choice =
      '<astl-choice id="q"><astl-prompt>Pick</astl-prompt><astl-option id="a" correct="">Yes</astl-option><astl-option id="b">No</astl-option></astl-choice>';
    const { editor } = await mountEditor({ value: doc(columns('<p>Left</p>', choice)) });
    await caretAfter(editor, 'Pick');
    await settled(editor);
    const frame = await waitFor(
      () => surface(editor)?.querySelector<HTMLElement>('.astl-frame.astl-frame-current') ?? null,
    );
    expect(marked(editor)).toEqual([frame]);
    await caretAfter(editor, 'Left');
    await waitFor(() => (layoutOf(editor).hasAttribute('data-astl-current') ? layoutOf(editor) : null));
    expect(marked(editor)).toEqual([layoutOf(editor)]);
  });
});

describe('an empty layout', () => {
  async function emptyLayout(name: 'two' | 'three') {
    const mounted = await mountEditor({ value: doc('<p>Before</p><p>After</p>') });
    await caretAfter(mounted.editor, 'Before');
    expect(mounted.editor.adapter?.style?.insertLayout(layoutHtml(name))).toBe(true);
    await settled(mounted.editor);
    return mounted;
  }

  it('goes with "Delete with content" without a question', async () => {
    const { editor } = await emptyLayout('three');
    expect(editor.adapter?.style?.layout?.()).toEqual({ shape: 'three', columns: 3, empty: true });
    const { button } = await layoutForm(editor);
    await userEvent.click(button('Delete with content'));
    await settled(editor);
    expect(body(editor)).toBe('<p>Before</p><p>After</p>');
  });

  it('goes with Backspace at the start of its first column, one undo step', async () => {
    const { editor } = await emptyLayout('three');
    const filled = body(editor);
    await focusCommandRun();
    await userEvent.keyboard('{Backspace}');
    await settled(editor);
    expect(body(editor)).toBe('<p>Before</p><p>After</p>');
    editor.adapter?.undo?.();
    expect(body(editor)).toBe(filled);
  });

  it('stays on Backspace in its second column, and once anything is written in it', async () => {
    const { editor } = await emptyLayout('two');
    await focusCommandRun();
    // Into the second column's paragraph.
    const tiptap = (surface(editor) as HTMLElement & { editor: Editor }).editor;
    let second = -1;
    tiptap.state.doc.descendants((node, pos) => {
      if (second === -1 && node.type.name === 'astlLayout')
        second = pos + 1 + (node.firstChild?.nodeSize ?? 0) + 2;
      return second === -1;
    });
    tiptap.chain().setTextSelection(second).focus().run();
    await focusCommandRun();
    await userEvent.keyboard('{Backspace}{Backspace}');
    await settled(editor);
    expect(body(editor)).toContain('<astl-columns>');
    expect(editor.adapter?.style?.insertLayout(layoutHtml('two'))).toBe(true);
    await settled(editor);
    await focusCommandRun();
    await userEvent.keyboard('a{ArrowLeft}{Backspace}');
    await settled(editor);
    expect(body(editor)).toContain('<astl-columns><astl-column><p>a</p></astl-column><astl-column><p></p>');
  });
});

describe('the layout commands of the adapter', () => {
  it("change a shape keeping each column's own style but its width; refuse the shape it has", async () => {
    const value = doc(
      `<astl-columns><astl-column style="padding: 8px;"><p>One</p></astl-column>${column('<p>Two</p>')}</astl-columns>`,
    );
    const { editor } = await mountEditor({ value });
    await caretAfter(editor, 'One');
    const styles = editor.adapter?.style;
    expect(styles?.editLayout?.('two')).toBe(false);
    expect(styles?.editLayout?.('wide-narrow')).toBe(true);
    expect(body(editor)).toBe(
      `<astl-columns><astl-column style="padding: 8px; flex-grow: 2;"><p>One</p></astl-column>${column('<p>Two</p>')}</astl-columns>`,
    );
    expect(styles?.layout?.()?.shape).toBe('wide-narrow');
    expect(styles?.editLayout?.('three')).toBe(true);
    expect(body(editor)).toBe(
      `<astl-columns><astl-column style="padding: 8px;"><p>One</p></astl-column>${column('<p>Two</p>')}${column('<p></p>')}</astl-columns>`,
    );
  });

  it('do nothing outside a layout', async () => {
    const { editor } = await mountEditor({ value: FILLED });
    await caretAfter(editor, 'Before');
    expect(editor.adapter?.style?.layout?.()).toBeNull();
    expect(editor.adapter?.style?.editLayout?.('unwrap')).toBe(false);
  });

  it('delete the only thing on a page and leave an empty paragraph to write in', async () => {
    const { editor } = await mountEditor({
      value: doc(`<astl-page id="p">${columns('<p>Left</p>', '<p>Right</p>')}</astl-page>`),
    });
    await caretAfter(editor, 'Left');
    expect(editor.adapter?.style?.editLayout?.('delete')).toBe(true);
    expect(body(editor)).toBe('<astl-page id="p"><p></p></astl-page>');
  });
});

describe('the layout in its style form', () => {
  it('starts with its commands, open; its style follows, closed', async () => {
    // The commands wrap by design when the form is narrow, and how narrow depends on the fonts: at the default 414 px
    // viewport the form is cut to 100vw minus its margins, and Linux's wider fonts wrap the two buttons there. At its
    // full 26rem the row fits with either.
    await page.viewport(1024, 768);
    onTestFinished(() => page.viewport(414, 896));
    const { editor } = await mountEditor({ value: FILLED });
    await caretAfter(editor, 'Two');
    const { form, section } = await layoutForm(editor);
    const sections = [...root(form).querySelectorAll<HTMLDetailsElement>('details')];
    expect(sections[0]).toBe(section);
    expect(text(section.querySelector('summary'))).toBe('Columns');
    expect(section.querySelector('[role="group"]')?.ariaLabel).toBe('Columns');
    expect(sections.filter((one) => one.open)).toEqual([section]);
    expect((section.querySelector('select') as HTMLSelectElement).value).toBe('three');
    expect([...section.querySelectorAll('button')].map((b) => text(b))).toEqual([
      'Remove layout',
      'Delete with content',
    ]);
    // In a row from the start of the section, as its select.
    const [remove, wipe] = [...section.querySelectorAll('button')].map((b) => b.getBoundingClientRect());
    const select = (section.querySelector('select') as HTMLSelectElement).getBoundingClientRect();
    expect(Math.abs((remove?.left ?? 0) - select.left)).toBeLessThanOrEqual(1);
    expect(Math.abs((remove?.top ?? 0) - (wipe?.top ?? 1))).toBeLessThanOrEqual(1);
  });

  it('"Remove layout" keeps the content in place, one column after another; undo brings the columns back', async () => {
    const { editor } = await mountEditor({ value: FILLED });
    await caretAfter(editor, 'Two');
    const before = body(editor);
    const { button } = await layoutForm(editor);
    await userEvent.click(button('Remove layout'));
    await settled(editor);
    expect(body(editor)).toBe('<p>Before</p><p>One</p><p>Two</p><p>Third</p><p>After</p>');
    // The text has the focus again, at the start of what was the layout.
    await focusCommandRun();
    await userEvent.keyboard('X');
    await settled(editor);
    expect(body(editor)).toContain('<p>XOne</p>');
    editor.adapter?.undo?.();
    editor.adapter?.undo?.();
    expect(body(editor)).toBe(before);
  });

  it('"Delete with content" asks first when the columns hold text: Cancel keeps it, Yes deletes it', async () => {
    const { editor } = await mountEditor({ value: FILLED });
    await caretAfter(editor, 'One');
    const before = body(editor);
    const { form, section, button } = await layoutForm(editor);
    await userEvent.click(button('Delete with content'));
    await form.updateComplete;
    expect(text(section)).toContain('Delete the layout and its content?');
    // The question on a line of its own, its answers under it; the focus on Cancel, the safe answer.
    const question = section.querySelector('[role="alert"]') as HTMLElement;
    expect(question.getBoundingClientRect().bottom).toBeLessThanOrEqual(
      button('Cancel').getBoundingClientRect().top,
    );
    expect(root(form).activeElement).toBe(button('Cancel'));
    await userEvent.click(button('Cancel'));
    await form.updateComplete;
    expect(body(editor)).toBe(before);
    await userEvent.click(button('Delete with content'));
    await form.updateComplete;
    await userEvent.click(button('Yes, delete'));
    await settled(editor);
    expect(body(editor)).toBe('<p>Before</p><p>After</p>');
    editor.adapter?.undo?.();
    expect(body(editor)).toBe(before);
  });

  it('"Change layout" puts the text of a column that goes at the end of the last one left', async () => {
    const { editor } = await mountEditor({ value: FILLED });
    await caretAfter(editor, 'Third');
    const before = body(editor);
    const { section } = await layoutForm(editor);
    await userEvent.selectOptions(section.querySelector('select') as HTMLSelectElement, 'two');
    await settled(editor);
    expect(body(editor)).toBe(`<p>Before</p>${columns('<p>One</p>', '<p>Two</p><p>Third</p>')}<p>After</p>`);
    // The cursor kept its place in the text.
    await focusCommandRun();
    await userEvent.keyboard('!');
    await settled(editor);
    expect(body(editor)).toContain('<p>Third!</p>');
    editor.adapter?.undo?.();
    editor.adapter?.undo?.();
    expect(body(editor)).toBe(before);
  });
});
