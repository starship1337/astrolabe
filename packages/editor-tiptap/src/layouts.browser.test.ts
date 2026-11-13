/**
 * A layout once it is in: its bar on the surface while the cursor is in it, and the same commands in its style form
 * and on the adapter (`EditorStyles.editLayout`): remove it keeping the content, delete it with the content (asked
 * first when there is any), change its shape keeping the content, and Backspace in an empty one. Undo takes each back.
 */
import { layoutHtml } from '@astl/editor';
import type { Editor } from '@tiptap/core';
import { afterEach, describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import type { AstlStyleForm } from '../../editor/src/elements/style-form.js';
import { expectTargets, root, text, waitFor } from '../../editor/src/testing/kit.js';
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
const layoutBar = (editor: AstlEditor) =>
  surface(editor)?.querySelector<HTMLElement>('.astl-layout-bar') ?? null;
const barButton = (editor: AstlEditor, label: string) =>
  [...(layoutBar(editor)?.querySelectorAll('button') ?? [])].find(
    (b) => text(b) === label,
  ) as HTMLButtonElement;

const FILLED = doc(`<p>Before</p>${columns('<p>One</p>', '<p>Two</p>', '<p>Third</p>')}<p>After</p>`);

describe('the layout bar', () => {
  it('is a tab over every layout, with the commands while the cursor is in it; nothing moves; axe passes', async () => {
    const { editor } = await mountEditor({ value: FILLED, width: 1024 });
    await caretAfter(editor, 'Before');
    await settled(editor);
    const idle = await waitFor(() => layoutBar(editor));
    expect(text(idle.querySelector('.astl-layout-bar-name'))).toBe('Layout');
    expect(text(idle.querySelector('.astl-layout-bar-shape'))).toBe('Three columns');
    expect(idle.querySelectorAll('button, select')).toHaveLength(0);
    const column = surface(editor)?.querySelector('astl-column') as HTMLElement;
    const height = idle.getBoundingClientRect().height;
    const top = column.getBoundingClientRect().top;
    await caretAfter(editor, 'Two');
    const bar = await waitFor(() =>
      layoutBar(editor)?.getAttribute('role') === 'group' ? layoutBar(editor) : null,
    );
    expect(bar.ariaLabel).toBe('Layout');
    expect((bar.querySelector('select') as HTMLSelectElement).value).toBe('three');
    expect([...bar.querySelectorAll('button')].map((b) => text(b))).toEqual([
      'Remove layout',
      'Delete with content',
    ]);
    // As high as the tab was, so the columns stay where they were; the question too.
    expect(bar.getBoundingClientRect().height).toBe(height);
    expect(column.getBoundingClientRect().top).toBe(top);
    await userEvent.click(barButton(editor, 'Delete with content'));
    expect(layoutBar(editor)?.getBoundingClientRect().height).toBe(height);
    await userEvent.keyboard('{Escape}');
    expectTargets(surface(editor) as HTMLElement, 'layout bar');
    await expectNoSeriousViolations(editor);
    await caretAfter(editor, 'After');
    await waitFor(() => layoutBar(editor)?.querySelector('select') === null);
    expect(layoutBar(editor)?.getBoundingClientRect().height).toBe(height);
    expect(column.getBoundingClientRect().top).toBe(top);
  });

  it('a press on the tab puts the cursor in the layout, which brings its commands', async () => {
    const { editor } = await mountEditor({ value: FILLED });
    await caretAfter(editor, 'Before');
    await settled(editor);
    await userEvent.click(await waitFor(() => layoutBar(editor)));
    await waitFor(() => layoutBar(editor)?.querySelector('select') ?? null);
    await userEvent.keyboard('X');
    await settled(editor);
    expect(body(editor)).toContain('<p>XOne</p>');
  });

  it('"Remove layout" keeps the content in place, one column after another; undo brings the columns back', async () => {
    const { editor } = await mountEditor({ value: FILLED });
    await caretAfter(editor, 'Two');
    const before = body(editor);
    await userEvent.click(await waitFor(() => barButton(editor, 'Remove layout')));
    await settled(editor);
    expect(body(editor)).toBe('<p>Before</p><p>One</p><p>Two</p><p>Third</p><p>After</p>');
    // The text has the focus again, at the start of what was the layout.
    await userEvent.keyboard('X');
    await settled(editor);
    expect(body(editor)).toContain('<p>XOne</p>');
    editor.adapter?.undo?.();
    editor.adapter?.undo?.();
    expect(body(editor)).toBe(before);
  });

  it('"Delete with content" asks first in the bar when the columns hold text: Cancel keeps it, Yes deletes it', async () => {
    const { editor } = await mountEditor({ value: FILLED });
    await caretAfter(editor, 'One');
    const before = body(editor);
    await userEvent.click(await waitFor(() => barButton(editor, 'Delete with content')));
    expect(text(layoutBar(editor))).toContain('Delete the layout and its content?');
    // The focus on Cancel, the safe answer; Escape is the same.
    expect(document.activeElement).toBe(barButton(editor, 'Cancel'));
    await userEvent.keyboard('{Escape}');
    expect(body(editor)).toBe(before);
    expect(barButton(editor, 'Delete with content')).toBeDefined();
    await userEvent.click(barButton(editor, 'Delete with content'));
    await userEvent.click(barButton(editor, 'Yes, delete'));
    await settled(editor);
    expect(body(editor)).toBe('<p>Before</p><p>After</p>');
    editor.adapter?.undo?.();
    expect(body(editor)).toBe(before);
  });

  it('"Change layout" to two columns puts the third column\'s text at the end of the second', async () => {
    const { editor } = await mountEditor({ value: FILLED });
    await caretAfter(editor, 'Third');
    const before = body(editor);
    const select = await waitFor(() => layoutBar(editor)?.querySelector('select') ?? null);
    await userEvent.selectOptions(select, 'two');
    await settled(editor);
    expect(body(editor)).toBe(`<p>Before</p>${columns('<p>One</p>', '<p>Two</p><p>Third</p>')}<p>After</p>`);
    // The cursor kept its place in the text.
    await userEvent.keyboard('!');
    await settled(editor);
    expect(body(editor)).toContain('<p>Third!</p>');
    editor.adapter?.undo?.();
    editor.adapter?.undo?.();
    expect(body(editor)).toBe(before);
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
    await userEvent.click(await waitFor(() => barButton(editor, 'Delete with content')));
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
  it('has the same commands, asking before it deletes content', async () => {
    const { editor } = await mountEditor({ value: FILLED });
    await caretAfter(editor, 'Two');
    await settled(editor);
    await focusCommandRun();
    await kit(editor).toolbar.openStyle('layout');
    const bar = root(kit(editor).toolbar);
    const panel = await waitFor(() => bar.querySelector<HTMLElement>('#panel:popover-open'));
    const form = await waitFor(() => panel.querySelector<AstlStyleForm>('astl-style-form'));
    await form.updateComplete;
    const section = root(form).querySelector('[data-section="layout"]') as HTMLElement;
    expect(text(section.querySelector('summary'))).toBe('Layout');
    const button = (label: string) =>
      [...section.querySelectorAll('button')].find((b) => text(b) === label) as HTMLButtonElement;
    await userEvent.click(button('Delete with content'));
    await form.updateComplete;
    expect(text(section)).toContain('Delete the layout and its content?');
    expect(root(form).activeElement).toBe(button('Cancel'));
    await userEvent.click(button('Cancel'));
    await form.updateComplete;
    await userEvent.selectOptions(section.querySelector('select') as HTMLSelectElement, 'narrow-wide');
    await settled(editor);
    expect(body(editor)).toBe(
      `<p>Before</p><astl-columns>${column('<p>One</p>')}${column('<p>Two</p><p>Third</p>', 2)}</astl-columns><p>After</p>`,
    );
    await form.updateComplete;
    await userEvent.click(button('Remove layout'));
    await settled(editor);
    expect(body(editor)).toBe('<p>Before</p><p>One</p><p>Two</p><p>Third</p><p>After</p>');
  });
});
