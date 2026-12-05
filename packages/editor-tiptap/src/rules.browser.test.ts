/**
 * The horizontal rule (`<hr>`) on the surface: "Horizontal line" in the Layout menu puts one after the block with the
 * cursor and the cursor on the line after it; a rule round-trips with its style, also in a rich block; a pointer takes
 * it in its box; selected, its style form ("Line style") edits its line, width and spacing; the document's rule for
 * `hr` reaches it.
 */
import type { Editor } from '@tiptap/core';
import { afterEach, describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import type { AstlStyleForm } from '../../editor/src/elements/style-form.js';
import { root, text, waitFor } from '../../editor/src/testing/kit.js';
import { expectNoSeriousViolations } from '../../player/src/testing/invariants.js';
import type { AstlEditor } from './element.js';
import { caretAfter, kit, mountEditor, openMenu, selectNode, settled, surface } from './testing/editor.js';

afterEach(() => {
  document.body.replaceChildren();
});

const doc = (body: string) => `<astl-doc lang="en">${body}</astl-doc>`;
const body = (editor: AstlEditor) => editor.value.replace(/^<astl-doc[^>]*>|<\/astl-doc>$/g, '');
const tiptap = (editor: AstlEditor) => (surface(editor) as HTMLElement & { editor: Editor }).editor;
const rules = (editor: AstlEditor) => [
  ...(surface(editor)?.querySelectorAll<HTMLElement>('.astl-rule > hr') ?? []),
];

async function insertRule(editor: AstlEditor): Promise<void> {
  const menu = await openMenu(editor, 'layouts');
  const button = root(menu).querySelector('[data-content="rule"]') as HTMLElement;
  expect(text(button)).toContain('Horizontal line');
  await userEvent.click(button);
  await settled(editor);
}

describe('"Horizontal line" from the Layout menu', () => {
  it('goes in after the paragraph with the cursor, one undo step, the cursor at the start of the next line', async () => {
    const { editor } = await mountEditor({ value: doc('<p>Before</p><p>After</p>') });
    await caretAfter(editor, 'Before');
    const before = editor.value;
    await insertRule(editor);
    expect(body(editor)).toBe('<p>Before</p><hr><p>After</p>');
    await userEvent.keyboard('Next: ');
    await settled(editor);
    expect(body(editor)).toBe('<p>Before</p><hr><p>Next: After</p>');
    editor.adapter?.undo?.();
    expect(body(editor)).toBe('<p>Before</p><hr><p>After</p>');
    editor.adapter?.undo?.();
    expect(editor.value).toBe(before);
  });

  it('that ends the page leaves a line after it to go on writing in, gone with the rule in one undo', async () => {
    const { editor } = await mountEditor({ value: doc('<p>Before</p>') });
    await caretAfter(editor, 'Before');
    const before = editor.value;
    await insertRule(editor);
    expect(body(editor)).toBe('<p>Before</p><hr><p></p>');
    await userEvent.keyboard('Typed');
    await settled(editor);
    expect(body(editor)).toBe('<p>Before</p><hr><p>Typed</p>');
    editor.adapter?.undo?.();
    editor.adapter?.undo?.();
    expect(editor.value).toBe(before);
  });

  it('takes the place of an empty line', async () => {
    const { editor } = await mountEditor({ value: doc('<p>Before</p><p>After</p>') });
    await caretAfter(editor, 'Before');
    await userEvent.keyboard('{Enter}');
    await settled(editor);
    expect(body(editor)).toBe('<p>Before</p><p></p><p>After</p>');
    await insertRule(editor);
    expect(body(editor)).toBe('<p>Before</p><hr><p>After</p>');
  });

  it('is named in Polish', async () => {
    const { editor } = await mountEditor({ value: doc('<p>Before</p>'), attributes: { locale: 'pl' } });
    await caretAfter(editor, 'Before');
    const menu = await openMenu(editor, 'layouts');
    expect(text(root(menu).querySelector('[data-content="rule"] .label'))).toBe('Linia pozioma');
  });
});

describe('a rule on the surface', () => {
  const STYLED = '<hr style="border-top: 3px dashed rgb(47, 107, 216); width: 50%;">';

  it('round-trips with its style and language, on a page, in a column and in a callout, and shows its style', async () => {
    const value = doc(
      `<p>One</p>${STYLED}<hr lang="pl"><astl-columns><astl-column><p>A</p><hr></astl-column><astl-column><p>B</p></astl-column></astl-columns>` +
        '<astl-callout id="c1" kind="tip"><p>Two</p><hr><p>Three</p></astl-callout>',
    );
    const { editor } = await mountEditor({ value });
    expect(editor.value).toBe(value);
    const [styled] = rules(editor);
    expect(rules(editor)).toHaveLength(4);
    const style = getComputedStyle(styled as HTMLElement);
    expect([style.borderTopStyle, style.borderTopWidth]).toEqual(['dashed', '3px']);
    const box = (styled as HTMLElement).parentElement as HTMLElement;
    expect((styled as HTMLElement).getBoundingClientRect().width).toBeCloseTo(box.clientWidth / 2, 0);
    expect(rules(editor)[1]?.getAttribute('lang')).toBe('pl');
    await expectNoSeriousViolations(editor);
  });

  it('a rule without a style is a thin solid line in the muted ink', async () => {
    const { editor } = await mountEditor({ value: doc('<p>One</p><hr><p>Two</p>') });
    const style = getComputedStyle(rules(editor)[0] as HTMLElement);
    expect([style.borderTopStyle, style.borderTopWidth, style.borderBottomStyle]).toEqual([
      'solid',
      '1px',
      'none',
    ]);
  });

  it('a press in its box selects it, with "Line style" as the only style target', async () => {
    const { editor } = await mountEditor({ value: doc('<p>One</p><hr><p>Two</p>') });
    await caretAfter(editor, 'One');
    const box = surface(editor)?.querySelector('.astl-rule') as HTMLElement;
    // Its box is a target a pointer can take: more than the line's one pixel.
    expect(box.getBoundingClientRect().height).toBeGreaterThanOrEqual(16);
    await userEvent.click(box, { position: { x: 40, y: 3 } });
    await settled(editor);
    await waitFor(() => (tiptap(editor).state.selection.toJSON().type === 'node' ? true : null));
    expect(tiptap(editor).state.selection.toJSON().anchor).toBe(5);
    expect(editor.adapter?.style?.state().targets.map((target) => [target.kind, target.tag])).toEqual([
      ['rule', 'hr'],
    ]);
    expect(box.classList.contains('ProseMirror-selectednode')).toBe(true);
  });

  it('selected, its style form shows the line, the width and the spacing, and writes what is changed', async () => {
    const { editor } = await mountEditor({ value: doc('<p>One</p><hr><p>Two</p>') });
    selectNode(editor, 'astl-rule');
    await settled(editor);
    const inspector = kit(editor).inspector;
    const form = await waitFor(() => root(inspector).querySelector<AstlStyleForm>('astl-style-form'));
    await form.updateComplete;
    const sections = [...root(form).querySelectorAll<HTMLElement>('[data-section]')].map(
      (section) => section.dataset.section,
    );
    expect(sections).toEqual(['line', 'size', 'spacing', 'named', 'own']);
    const fields = [...root(form).querySelectorAll<HTMLElement>('[data-property]')].map(
      (field) => field.dataset.property,
    );
    expect(fields).toEqual([
      'border-block-start-color',
      'border-block-start-style',
      'border-block-start-width',
      'width',
      'margin-block-start',
      'margin-block-end',
    ]);
    const thickness = root(form).querySelector<HTMLInputElement>(
      '[data-property="border-block-start-width"]',
    );
    (thickness as HTMLInputElement).value = '4';
    thickness?.dispatchEvent(new Event('change'));
    const kind = root(form).querySelector<HTMLSelectElement>('[data-property="border-block-start-style"]');
    (kind as HTMLSelectElement).value = 'dotted';
    kind?.dispatchEvent(new Event('change'));
    await settled(editor);
    expect(body(editor)).toBe(
      '<p>One</p><hr style="border-block-start-width: 4px; border-block-start-style: dotted;"><p>Two</p>',
    );
    const style = getComputedStyle(rules(editor)[0] as HTMLElement);
    expect([style.borderTopStyle, style.borderTopWidth]).toEqual(['dotted', '4px']);
    expect(text(root(inspector).querySelector('[data-style-target="rule"]'))).toBe('Line style');
  });

  it("the document's rule for hr and a named style reach it", async () => {
    const value = doc(
      '<astl-style for="hr" style="border-top-color: #2f6bd8"></astl-style>' +
        '<astl-style name="dots" label="Dots" style="border-top-style: dotted"></astl-style>' +
        '<p>One</p><hr><hr class="dots"><p>Two</p>',
    );
    const { editor } = await mountEditor({ value });
    const [plain, dotted] = rules(editor).map((rule) => getComputedStyle(rule));
    expect(plain?.borderTopColor).toBe('rgb(47, 107, 216)');
    expect(dotted?.borderTopColor).toBe('rgb(47, 107, 216)');
    expect([plain?.borderTopStyle, dotted?.borderTopStyle]).toEqual(['solid', 'dotted']);
    expect(editor.value).toBe(value);
  });
});
