/**
 * Hand-drawn marks (`<astl-ink>`) on the surface: the toolbar's "Hand-drawn mark" menu puts a shape and a colour on the
 * selected words, each stretch with an id of its own and linked text left out, or changes and takes off the mark the
 * cursor is in, keeping its id; a source with marks round-trips and shows each with the shared stand-ins; a mark split
 * in two gets a second id; text typed after a mark is not in it.
 */
import type { Editor } from '@tiptap/core';
import { afterEach, describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { root, waitFor } from '../../editor/src/testing/kit.js';
import { deepActiveElement } from '../../player/src/testing/dom.js';
import { expectNoSeriousViolations } from '../../player/src/testing/invariants.js';
import type { AstlEditor } from './element.js';
import {
  caretAfter,
  focusCommandRun,
  kit,
  mountEditor,
  selectText,
  settled,
  surface,
} from './testing/editor.js';

afterEach(() => {
  document.body.replaceChildren();
});

const doc = (body: string) => `<astl-doc lang="en">${body}</astl-doc>`;
const body = (editor: AstlEditor) => editor.value.replace(/^<astl-doc[^>]*>|<\/astl-doc>$/g, '');
const tiptap = (editor: AstlEditor) => (surface(editor) as HTMLElement & { editor: Editor }).editor;
const bar = (editor: AstlEditor) => root(kit(editor).toolbar);
const button = (editor: AstlEditor) => bar(editor).querySelector('[data-id="ink"]') as HTMLElement;

/** Opens the "Hand-drawn mark" menu by its button, as the pointer does. */
async function openInk(editor: AstlEditor): Promise<HTMLElement> {
  await settled(editor);
  await focusCommandRun();
  await userEvent.click(button(editor));
  return waitFor(() => {
    const popup = bar(editor).querySelector<HTMLElement>('#ink');
    return popup?.matches(':popover-open') === true ? popup : null;
  });
}

/** The choice of `value` in the menu's shape group (0) or colour group (1). */
const choice = (popup: HTMLElement, group: 0 | 1, value: string) =>
  popup.querySelectorAll('.menu-section')[group]?.querySelector(`[data-value="${value}"]`) as HTMLElement;

async function pick(editor: AstlEditor, group: 0 | 1, value: string): Promise<void> {
  const popup = await openInk(editor);
  await userEvent.click(choice(popup, group, value));
  await settled(editor);
}

describe('the "Hand-drawn mark" menu', () => {
  it('puts a shape on the selected words with a fresh id, one undo step', async () => {
    const { editor } = await mountEditor({ value: doc('<p>One two three</p>') });
    selectText(editor, 'two');
    await pick(editor, 0, 'box');
    expect(body(editor)).toBe('<p>One <astl-ink id="ink-1" shape="box">two</astl-ink> three</p>');
    expect(bar(editor).querySelector('#ink:popover-open')).toBeNull();
    editor.adapter?.undo?.();
    expect(body(editor)).toBe('<p>One two three</p>');
  });

  it('puts a colour on with the default circle, written without its shape', async () => {
    const { editor } = await mountEditor({ value: doc('<p>One two three</p>') });
    selectText(editor, 'two');
    await pick(editor, 1, '3');
    expect(body(editor)).toBe('<p>One <astl-ink id="ink-1" palette="3">two</astl-ink> three</p>');
  });

  it('changes the mark the cursor is in, keeping its id, and "No mark" takes it off', async () => {
    const { editor } = await mountEditor({
      value: doc('<p>One <astl-ink id="m" shape="underline" palette="2">two</astl-ink> three</p>'),
    });
    await caretAfter(editor, 'tw');
    await settled(editor);
    expect(button(editor).getAttribute('aria-disabled')).toBeNull();
    const popup = await openInk(editor);
    expect(choice(popup, 0, 'underline').getAttribute('aria-checked')).toBe('true');
    expect(choice(popup, 1, '2').getAttribute('aria-checked')).toBe('true');
    await userEvent.click(choice(popup, 0, 'strike'));
    await settled(editor);
    expect(body(editor)).toBe('<p>One <astl-ink id="m" shape="strike" palette="2">two</astl-ink> three</p>');
    await caretAfter(editor, 'tw');
    await pick(editor, 1, '');
    expect(body(editor)).toBe('<p>One <astl-ink id="m" shape="strike">two</astl-ink> three</p>');
    await caretAfter(editor, 'tw');
    await pick(editor, 0, '');
    expect(body(editor)).toBe('<p>One two three</p>');
  });

  it('is off for a cursor outside a mark, and named in Polish', async () => {
    const { editor } = await mountEditor({
      value: doc('<p>One two three</p>'),
      attributes: { locale: 'pl' },
    });
    await caretAfter(editor, 'One');
    await settled(editor);
    expect(button(editor).getAttribute('aria-disabled')).toBe('true');
    expect(button(editor).getAttribute('aria-label')).toBe('Zaznaczenie odręczne');
    expect(button(editor).getAttribute('aria-haspopup')).toBe('menu');
    selectText(editor, 'two');
    await settled(editor);
    expect(button(editor).getAttribute('aria-disabled')).toBeNull();
    const popup = await openInk(editor);
    expect(choice(popup, 0, 'circle').textContent?.trim()).toBe('Kółko');
    expect(choice(popup, 0, 'highlight').textContent?.trim()).toBe('Zakreślacz');
    expect(choice(popup, 0, 'wavy').textContent?.trim()).toBe('Falka');
    await expectNoSeriousViolations(popup);
  });

  it('opens from the keyboard: the down arrow goes into the menu, Enter picks, Escape comes back to the button', async () => {
    const { editor } = await mountEditor({ value: doc('<p>One two three</p>') });
    selectText(editor, 'two');
    await settled(editor);
    button(editor).focus();
    await userEvent.keyboard('{ArrowDown}');
    const popup = await waitFor(() => bar(editor).querySelector<HTMLElement>('#ink:popover-open'));
    await waitFor(() => (deepActiveElement() as HTMLElement).matches('#ink [role="menuitemradio"]'));
    await userEvent.keyboard('{Escape}');
    await waitFor(() => !popup.isConnected || !popup.matches(':popover-open'));
    expect((deepActiveElement() as HTMLElement | null)?.dataset.id).toBe('ink');
    expect(body(editor)).toBe('<p>One two three</p>');
    await userEvent.keyboard('{ArrowDown}');
    await waitFor(() => (deepActiveElement() as HTMLElement).matches('#ink [role="menuitemradio"]'));
    // The colours are a grid of swatches, each named: the side arrows walk them.
    const menu = bar(editor).querySelector('#ink') as HTMLElement;
    const swatches = [...menu.querySelectorAll<HTMLElement>('button.swatch')];
    expect(swatches.map((one) => one.getAttribute('aria-label'))).toEqual([
      'Accent colour',
      ...Array.from({ length: 8 }, (_, i) => `Theme colour ${i + 1}`),
    ]);
    (swatches[0] as HTMLElement).focus();
    await userEvent.keyboard('{ArrowRight}');
    expect(deepActiveElement()).toBe(swatches[1]);
    await userEvent.keyboard('{ArrowLeft}{ArrowLeft}');
    expect(deepActiveElement()).toBe(swatches[8]);
    (choice(menu, 0, 'double') as HTMLElement).focus();
    await userEvent.keyboard('{Enter}');
    await settled(editor);
    expect(body(editor)).toBe('<p>One <astl-ink id="ink-1" shape="double">two</astl-ink> three</p>');
  });

  it('marks each stretch of a selection on its own, with an id of its own, and leaves linked text out', async () => {
    const { editor } = await mountEditor({
      value: doc('<p>a <a href="https://example.org">link</a> b</p><p>c d</p>'),
    });
    selectText(editor, 'a ', 'c');
    await pick(editor, 0, 'underline');
    expect(body(editor)).toBe(
      '<p><astl-ink id="ink-1" shape="underline">a </astl-ink><a href="https://example.org">link</a>' +
        '<astl-ink id="ink-2" shape="underline"> b</astl-ink></p>' +
        '<p><astl-ink id="ink-3" shape="underline">c</astl-ink> d</p>',
    );
  });
});

describe('marks in a source', () => {
  const SOURCE = doc(
    '<p><astl-ink id="i1">circle</astl-ink> <astl-ink id="i2" shape="underline" palette="4">underline</astl-ink> ' +
      '<astl-ink id="i3" shape="double">double</astl-ink> <astl-ink id="i4" shape="box">box</astl-ink> ' +
      '<astl-ink id="i5" shape="strike"><strong>strike</strong></astl-ink> ' +
      '<astl-ink id="i6" shape="highlight">highlight</astl-ink> <astl-ink id="i7" shape="wavy">wavy</astl-ink></p>',
  );

  it('round-trip, and the surface shows each with its stand-in', async () => {
    const { editor } = await mountEditor({ value: SOURCE });
    expect(editor.value).toBe(SOURCE);
    const marks = new Map(
      [...(surface(editor)?.querySelectorAll<HTMLElement>('astl-ink') ?? [])].map((el) => [el.id, el]),
    );
    expect([...marks.keys()]).toEqual(['i1', 'i2', 'i3', 'i4', 'i5', 'i6', 'i7']);
    const style = (id: string) => getComputedStyle(marks.get(id) as HTMLElement);
    expect(style('i1').boxShadow).not.toBe('none');
    expect(style('i2').textDecorationLine).toBe('underline');
    expect(style('i3').textDecorationStyle).toBe('double');
    expect(style('i4').boxShadow).not.toBe('none');
    expect(style('i5').textDecorationLine).toBe('line-through');
    expect(style('i6').backgroundImage).toContain('linear-gradient');
    expect(style('i7').textDecorationStyle).toBe('wavy');
    // The colour of a palette slot, not the accent.
    expect(style('i2').textDecorationColor).not.toBe(style('i3').textDecorationColor);
  });

  it('split in two by Enter: the second half gets an id of its own', async () => {
    const { editor } = await mountEditor({ value: doc('<p><astl-ink id="m">one two</astl-ink></p>') });
    await caretAfter(editor, 'one');
    await userEvent.keyboard('{Enter}');
    await settled(editor);
    expect(body(editor)).toBe(
      '<p><astl-ink id="m">one</astl-ink></p><p><astl-ink id="ink-1"> two</astl-ink></p>',
    );
  });

  it('take no text typed right after them', async () => {
    const { editor } = await mountEditor({ value: doc('<p><astl-ink id="m">two</astl-ink> three</p>') });
    await caretAfter(editor, 'two');
    await userEvent.keyboard('x');
    await settled(editor);
    expect(body(editor)).toBe('<p><astl-ink id="m">two</astl-ink>x three</p>');
  });

  it('go with clear formatting, the part outside the selection staying with its id', async () => {
    const { editor } = await mountEditor({
      value: doc('<p>One <astl-ink id="m" shape="box">two three</astl-ink> four</p>'),
    });
    selectText(editor, 'One', 'two');
    expect(editor.adapter?.style?.clear()).toBe(true);
    await settled(editor);
    expect(body(editor)).toBe('<p>One two<astl-ink id="m" shape="box"> three</astl-ink> four</p>');
  });

  it('take no link: the link button is off on a mark', async () => {
    const { editor } = await mountEditor({ value: doc('<p>One <astl-ink id="m">two</astl-ink> three</p>') });
    selectText(editor, 'two');
    await settled(editor);
    expect(editor.adapter?.formatState?.().enabled).not.toContain('link');
    expect(tiptap(editor).can().setLink({ href: 'https://example.org' })).toBe(false);
  });
});
