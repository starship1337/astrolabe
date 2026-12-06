/**
 * Badges (`<astl-badge>`) on the surface: "Badge" in the Elements menu puts one at the cursor, selected, its card open;
 * the card writes its text and look; a source with badges round-trips and shows each as the player draws it; a press
 * selects one, which takes the selection's colours and no ring that would cover the words beside it.
 */
import type { Editor } from '@tiptap/core';
import { afterEach, describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { root, text, waitFor } from '../../editor/src/testing/kit.js';
import { expectNoSeriousViolations } from '../../player/src/testing/invariants.js';
import type { AstlEditor } from './element.js';
import { caretAfter, kit, mountEditor, openMenu, settled, surface } from './testing/editor.js';

afterEach(() => {
  document.body.replaceChildren();
});

const doc = (body: string) => `<astl-doc lang="en">${body}</astl-doc>`;
const body = (editor: AstlEditor) => editor.value.replace(/^<astl-doc[^>]*>|<\/astl-doc>$/g, '');
const tiptap = (editor: AstlEditor) => (surface(editor) as HTMLElement & { editor: Editor }).editor;
const drawn = (editor: AstlEditor) => [
  ...(surface(editor)?.querySelectorAll<HTMLElement>('astl-badge') ?? []),
];
const card = (editor: AstlEditor) => root(kit(editor).inspector);

describe('"Badge" from the Elements menu', () => {
  it('goes in at the cursor as a pill holding 1 with a fresh id, selected with its card, one undo step', async () => {
    const { editor } = await mountEditor({
      value: doc('<p>Level <astl-badge id="badge-1">A</astl-badge> ok</p>'),
    });
    await caretAfter(editor, 'ok');
    const before = editor.value;
    const menu = await openMenu(editor, 'elements');
    const button = root(menu).querySelector('[data-content="badge"]') as HTMLElement;
    expect(text(button)).toContain('Badge');
    await userEvent.click(button);
    await settled(editor);
    expect(body(editor)).toBe(
      '<p>Level <astl-badge id="badge-1">A</astl-badge> ok<astl-badge id="badge-2">1</astl-badge></p>',
    );
    expect(editor.adapter?.getSelection()).toEqual({ id: 'badge-2', tag: 'astl-badge' });
    await waitFor(() => card(editor).querySelector('input[data-name="text"]'));
    expect((card(editor).querySelector('input[data-name="text"]') as HTMLInputElement).value).toBe('1');
    editor.adapter?.undo?.();
    expect(editor.value).toBe(before);
  });

  it('is named in Polish', async () => {
    const { editor } = await mountEditor({ value: doc('<p>Before</p>'), attributes: { locale: 'pl' } });
    await caretAfter(editor, 'Before');
    const menu = await openMenu(editor, 'elements');
    expect(text(root(menu).querySelector('[data-content="badge"] .label'))).toBe('Znaczek');
  });
});

describe('the card of a selected badge', () => {
  it('writes its text as it is typed, then its shape, fill and colour; the accent takes the colour away', async () => {
    const { editor } = await mountEditor({
      value: doc('<p>Level <astl-badge id="b1" palette="2">A</astl-badge> today.</p>'),
    });
    await userEvent.click(drawn(editor)[0] as HTMLElement);
    await settled(editor);
    const field = await waitFor(() =>
      card(editor).querySelector<HTMLInputElement>('input[data-name="text"]'),
    );
    await userEvent.clear(field);
    await userEvent.type(field, 'B+');
    await settled(editor);
    expect(body(editor)).toBe('<p>Level <astl-badge id="b1" palette="2">B+</astl-badge> today.</p>');
    const select = (name: string) =>
      card(editor).querySelector<HTMLSelectElement>(`select[data-name="${name}"]`);
    await userEvent.selectOptions(select('shape') as HTMLSelectElement, 'shield');
    await userEvent.selectOptions(select('fill') as HTMLSelectElement, 'outline');
    await userEvent.selectOptions(select('palette') as HTMLSelectElement, '');
    await settled(editor);
    expect(body(editor)).toBe(
      '<p>Level <astl-badge id="b1" shape="shield" fill="outline">B+</astl-badge> today.</p>',
    );
    const badge = drawn(editor)[0] as HTMLElement;
    expect(badge.getAttribute('shape')).toBe('shield');
    expect(getComputedStyle(badge).clipPath).toMatch(/^polygon/);
  });
});

describe('badges on the surface', () => {
  const VALUE = doc(
    '<h2><astl-badge id="n7" shape="shield" palette="1">7</astl-badge> The planets</h2>' +
      '<ul><li><p><astl-badge id="s1" shape="circle" fill="soft">1</astl-badge> First</p></li></ul>' +
      '<astl-callout id="c1" kind="tip"><p>Remember <astl-badge id="t1" shape="tag" fill="outline">pairs</astl-badge></p></astl-callout>',
  );

  it('round-trip as written, each drawn as the player draws it; axe passes', async () => {
    const { editor } = await mountEditor({ value: VALUE });
    expect(editor.value).toBe(VALUE);
    const [shield, circle, tag] = drawn(editor) as [HTMLElement, HTMLElement, HTMLElement];
    expect([shield.textContent, circle.textContent, tag.textContent]).toEqual(['7', '1', 'pairs']);
    expect(getComputedStyle(shield).clipPath).toMatch(/^polygon/);
    expect(getComputedStyle(circle).borderTopLeftRadius).toBe('50%');
    const box = circle.getBoundingClientRect();
    expect(Math.abs(box.width - box.height)).toBeLessThan(1);
    expect(getComputedStyle(tag, '::before').clipPath).toMatch(/^polygon/);
    await expectNoSeriousViolations(editor);
  });

  it('a press selects one: its ring is inside its box, around the badge, never over the words beside it', async () => {
    const { editor } = await mountEditor({ value: VALUE });
    const circle = drawn(editor)[1] as HTMLElement;
    await userEvent.click(circle);
    await settled(editor);
    await waitFor(() => (tiptap(editor).state.selection.toJSON().type === 'node' ? true : null));
    expect(editor.adapter?.getSelection()).toEqual({ id: 's1', tag: 'astl-badge' });
    const holder = circle.parentElement as HTMLElement;
    expect(holder.classList.contains('ProseMirror-selectednode')).toBe(true);
    const style = getComputedStyle(holder);
    expect(style.outlineStyle).toBe('solid');
    const ring = Number.parseFloat(style.outlineWidth);
    expect(Number.parseFloat(style.outlineOffset)).toBe(-ring);
    // The ring sits in the room between the box and the badge.
    const box = holder.getBoundingClientRect();
    const badge = circle.getBoundingClientRect();
    expect(badge.left - box.left).toBeGreaterThanOrEqual(ring);
    expect(box.right - badge.right).toBeGreaterThanOrEqual(ring);
    expect(card(editor).querySelector('h2')?.textContent).toContain('Badge');
  });
});
