/**
 * Pictures in `<astl-editor>`: "Picture" in the insert menu; picture files pasted or dropped into the surface, through
 * the host's upload and the picture dialog, or refused with a message without an upload; editing a picture's address
 * and alt text later, from the keyboard (Enter) or with its button; a picture chosen from the host's library. The upload
 * and the library are registered last: `defineEditor` keeps them for every later editor of the page.
 */
import { type AstlPictureDialog, EDITOR_NAMESPACE } from '@astl/editor';
import { afterEach, describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { root, text, waitFor } from '../../editor/src/testing/kit.js';
import { deepActiveElement } from '../../player/src/testing/dom.js';
import { defineEditor } from './define.js';
import type { AstlEditor } from './element.js';
import { builtIns, caretAfter, kit, mountEditor, openMenu, settled, surface } from './testing/editor.js';

/** A picture the test server serves (the URL policy needs an absolute http address). */
const SRC = new URL('/packages/components/src/gap/fixtures/gap-picture/tree.svg', location.href).href;
const START = '<astl-doc lang="en"><p>A mole lives underground.</p></astl-doc>';

afterEach(() => {
  document.body.replaceChildren();
});

const png = (name = 'mole.png') => new File(['png'], name, { type: 'image/png' });

function paste(editor: AstlEditor, file: File, text?: string): void {
  const clipboardData = new DataTransfer();
  clipboardData.items.add(file);
  if (text !== undefined) clipboardData.setData('text/plain', text);
  surface(editor)?.dispatchEvent(
    new ClipboardEvent('paste', { clipboardData, bubbles: true, cancelable: true }),
  );
}

/** Drops `file` at the end of `target`'s first line. */
function drop(editor: AstlEditor, file: File, target: Element): void {
  const dataTransfer = new DataTransfer();
  dataTransfer.items.add(file);
  const [line] = target.getClientRects();
  surface(editor)?.dispatchEvent(
    new DragEvent('drop', {
      dataTransfer,
      clientX: (line?.right ?? 0) - 1,
      clientY: ((line?.top ?? 0) + (line?.bottom ?? 0)) / 2,
      bubbles: true,
      cancelable: true,
    }),
  );
}

/** The editor's own picture dialog (pasted, dropped and edited pictures). */
const dialogOf = (editor: AstlEditor) =>
  root(editor).querySelector('astl-picture-dialog') as AstlPictureDialog;
const nativeOf = (dialog: AstlPictureDialog) => root(dialog).querySelector('dialog') as HTMLDialogElement;
const statusOf = (editor: AstlEditor) => root(editor).querySelector<HTMLElement>('.status') as HTMLElement;
/** The status line has nothing to say: out of sight, still a live region for its next message. */
const quiet = (editor: AstlEditor) => statusOf(editor).classList.contains('idle');
const t = (editor: AstlEditor, key: string) => editor.authoring.t(EDITOR_NAMESPACE, key);

const caretAtEnd = (editor: AstlEditor) => caretAfter(editor, 'underground.');

describe('without an upload', () => {
  it('inserts a picture from "Elements", Picture: by address, with its alt text and caption', async () => {
    const { editor } = await mountEditor({ value: START });
    await caretAtEnd(editor);
    const menu = await openMenu(editor);
    await userEvent.click(root(menu).querySelector('[data-content="picture"]') as HTMLElement);
    // The toolbar's dialog: outside the menu, which closes while the dialog asks.
    const dialog = root(kit(editor).toolbar).querySelector('astl-picture-dialog') as AstlPictureDialog;
    await waitFor(() => nativeOf(dialog).open);
    expect([...root(dialog).querySelectorAll('.note')].map(text)).toContain(t(editor, 'picture.urlOnly'));
    // The address field has the focus: type it, then the alt text and the caption, and Enter inserts.
    await userEvent.keyboard(SRC);
    await userEvent.tab();
    await userEvent.keyboard('A tree');
    await userEvent.tab();
    await userEvent.tab();
    await userEvent.keyboard('An old tree{Enter}');
    await waitFor(() => editor.value.includes('<figure>'));
    expect(editor.value).toContain(
      `<figure><img src="${SRC}" alt="A tree"><figcaption>An old tree</figcaption></figure>`,
    );
    expect(surface(editor)?.querySelector('figure.astl-figure img')?.getAttribute('src')).toBe(SRC);
  });

  it('refuses a pasted or dropped picture file, says why, and drops the message on the next edit', async () => {
    const { editor } = await mountEditor({ value: START });
    await caretAtEnd(editor);
    const before = editor.value;
    expect(quiet(editor)).toBe(true);
    paste(editor, png());
    await settled(editor);
    expect(editor.value).toBe(before);
    expect(quiet(editor)).toBe(false);
    expect(statusOf(editor).getAttribute('role')).toBe('status');
    expect(text(statusOf(editor))).toBe(t(editor, 'picture.pasteRefused'));
    expect(nativeOf(dialogOf(editor)).open).toBe(false);
    drop(editor, png(), surface(editor)?.querySelector('p') as HTMLElement);
    await settled(editor);
    expect(editor.value).toBe(before);
    await userEvent.keyboard('!');
    await settled(editor);
    expect(editor.value).toContain('underground.!</p>');
    expect(quiet(editor)).toBe(true);
    // A file that is not a picture is not ours to refuse.
    paste(editor, new File(['x'], 'notes.txt', { type: 'text/plain' }));
    await settled(editor);
    expect(quiet(editor)).toBe(true);
    // Text with a picture (a word processor's copy) pastes as text.
    paste(editor, png(), ' Moles dig.');
    await settled(editor);
    expect(quiet(editor)).toBe(true);
    expect(editor.value).toContain('underground.! Moles dig.</p>');
  });

  it('edits the address and alt text of a picture with Enter, or of a figure with Enter in its caption', async () => {
    const value =
      `<astl-doc lang="en"><p>A <img src="${SRC}" alt="A tree" width="320" height="200" lang="en"> here.</p>` +
      `<figure><img src="${SRC}" alt="Old"><figcaption>Caption</figcaption></figure></astl-doc>`;
    const { editor } = await mountEditor({ value });
    const dialog = dialogOf(editor);
    // A picture in text shows its Edit button once selected; right before it, the arrow selects it.
    const inline = surface(editor)?.querySelector('p .astl-picture-edit') as HTMLElement;
    expect(getComputedStyle(inline).display).toBe('none');
    await caretAfter(editor, 'A ');
    await userEvent.keyboard('{ArrowRight}');
    expect(
      surface(editor)?.querySelector('.ProseMirror-selectednode')?.classList.contains('astl-picture'),
    ).toBe(true);
    expect(getComputedStyle(inline).display).not.toBe('none');
    await userEvent.keyboard('{Enter}');
    await waitFor(() => nativeOf(dialog).open);
    expect(text(root(dialog).querySelector('h2'))).toBe(t(editor, 'picture.editTitle'));
    const inputs = [...root(dialog).querySelectorAll<HTMLInputElement>('input')];
    expect(inputs.map((i) => [i.type, i.type === 'checkbox' ? i.checked : i.value])).toEqual([
      ['url', SRC],
      ['text', 'A tree'],
      ['checkbox', false],
    ]);
    const alt = inputs[1] as HTMLInputElement;
    await userEvent.clear(alt);
    await userEvent.type(alt, 'A tall tree{Enter}');
    await waitFor(() => editor.value.includes('A tall tree'));
    // The size and the language stay; nothing else of the paragraph changes.
    expect(editor.value).toContain(
      `<p>A <img src="${SRC}" alt="A tall tree" width="320" height="200" lang="en"> here.</p>`,
    );
    // In the caption, Enter edits the figure's picture and never splits the caption.
    await userEvent.click(surface(editor)?.querySelector('figcaption') as HTMLElement);
    await userEvent.keyboard('{Enter}');
    await waitFor(() => nativeOf(dialog).open);
    await userEvent.click(root(dialog).querySelector('input[type="checkbox"]') as HTMLInputElement);
    await userEvent.click(root(dialog).querySelector('button[type="submit"]') as HTMLElement);
    await waitFor(() =>
      editor.value.includes(`<figure><img src="${SRC}" alt=""><figcaption>Caption</figcaption>`),
    );
    // The pointer has a button for it; cancelling changes nothing.
    const after = editor.value;
    const edit = surface(editor)?.querySelector<HTMLButtonElement>(
      'figure .astl-picture-edit',
    ) as HTMLButtonElement;
    expect([text(edit), edit.tabIndex]).toEqual([t(editor, 'surface.picture.edit'), -1]);
    await userEvent.click(edit);
    await waitFor(() => nativeOf(dialog).open);
    await userEvent.keyboard('{Escape}');
    await waitFor(() => !nativeOf(dialog).open);
    expect(editor.value).toBe(after);
  });
});

describe('with an upload', () => {
  const uploaded: string[] = [];
  let fail = false;

  it('uploads a pasted picture with the host hook, asks for its alt text and inserts it at the cursor', async () => {
    defineEditor({
      ...builtIns,
      uploadAsset: async (file) => {
        uploaded.push(file.name);
        if (fail) throw new Error('offline');
        return { src: SRC, width: 320, height: 200 };
      },
    });
    const { editor } = await mountEditor({ value: START });
    await caretAtEnd(editor);
    paste(editor, png('<b>mole</b>.png'));
    const dialog = dialogOf(editor);
    await waitFor(() => nativeOf(dialog).open);
    const address = root(dialog).querySelector('input[type="url"]') as HTMLInputElement;
    await waitFor(() => address.value === SRC);
    expect(text(root(dialog).querySelector('[role="status"]'))).toBe(t(editor, 'picture.uploaded'));
    expect(uploaded).toEqual(['<b>mole</b>.png']);
    expect(root(dialog).innerHTML).not.toContain('<b>mole');
    const alt = root(dialog).querySelector('input[type="text"]') as HTMLInputElement;
    await userEvent.type(alt, 'A mole{Enter}');
    await waitFor(() => editor.value.includes('alt="A mole"'));
    expect(editor.value).toBe(
      `<astl-doc lang="en"><p>A mole lives underground.<img src="${SRC}" alt="A mole" width="320" height="200"></p></astl-doc>`,
    );
    expect(quiet(editor)).toBe(true);
  });

  it('asks for a dropped picture too, and inserts nothing when the author cancels', async () => {
    const { editor } = await mountEditor({ value: START });
    const before = editor.value;
    drop(editor, png(), surface(editor)?.querySelector('p') as HTMLElement);
    const dialog = dialogOf(editor);
    await waitFor(() => nativeOf(dialog).open);
    await waitFor(() => (root(dialog).querySelector('input[type="url"]') as HTMLInputElement).value === SRC);
    await userEvent.click(root(dialog).querySelector('.actions button[type="button"]') as HTMLElement);
    await waitFor(() => !nativeOf(dialog).open);
    await settled(editor);
    expect(editor.value).toBe(before);
  });

  it('says when the upload fails and still takes an address', async () => {
    fail = true;
    const { editor } = await mountEditor({ value: START });
    await caretAtEnd(editor);
    paste(editor, png());
    const dialog = dialogOf(editor);
    await waitFor(() => text(root(dialog).querySelector('[role="alert"]')) !== '');
    expect(text(root(dialog).querySelector('[role="alert"]'))).toBe(t(editor, 'picture.uploadFailed'));
    const address = root(dialog).querySelector('input[type="url"]') as HTMLInputElement;
    await userEvent.type(address, SRC);
    // The preview loads once typing pauses (it moves the fields below it).
    await waitFor(() => root(dialog).querySelector('img.preview'));
    await userEvent.click(root(dialog).querySelector('input[type="checkbox"]') as HTMLInputElement);
    await userEvent.click(root(dialog).querySelector('button[type="submit"]') as HTMLElement);
    await waitFor(() => editor.value.includes('<img'));
    expect(editor.value).toContain(`underground.<img src="${SRC}" alt=""></p>`);
  });
});

describe('with a library', () => {
  it('keeps the surface when the same library is registered again, and rebuilds it for another', async () => {
    const pickPicture = async () => null;
    defineEditor({ ...builtIns, pickPicture });
    const { editor } = await mountEditor({ value: START });
    const editing = surface(editor);
    defineEditor({ ...builtIns, pickPicture });
    await settled(editor);
    expect(surface(editor)).toBe(editing);
    expect(editor.authoring.pickPicture).toBe(pickPicture);
    const another = async () => null;
    defineEditor({ ...builtIns, pickPicture: another });
    await settled(editor);
    expect(surface(editor)).not.toBe(editing);
    expect(editor.authoring.pickPicture).toBe(another);
  });

  it('inserts a picture chosen in a modal of the host, while the dialog steps aside', async () => {
    // The host's library: a button of its own page that gives the picture once clicked.
    const choose = document.createElement('button');
    choose.textContent = 'Tree';
    const signals: AbortSignal[] = [];
    defineEditor({
      ...builtIns,
      pickPicture: ({ signal }) => {
        signals.push(signal);
        document.body.append(choose);
        return new Promise((resolve) =>
          choose.addEventListener('click', () => resolve({ src: SRC, width: 320, height: 200 }), {
            once: true,
          }),
        );
      },
    });
    const { editor } = await mountEditor({ value: START });
    await caretAtEnd(editor);
    const menu = await openMenu(editor);
    await userEvent.click(root(menu).querySelector('[data-content="picture"]') as HTMLElement);
    const dialog = root(kit(editor).toolbar).querySelector('astl-picture-dialog') as AstlPictureDialog;
    await waitFor(() => nativeOf(dialog).open);
    await userEvent.click(root(dialog).querySelector('[data-library]') as HTMLElement);
    await waitFor(() => !nativeOf(dialog).open);
    // Out of the way, so the host's button takes the pointer; the dialog comes back with the picture.
    await userEvent.click(choose);
    await waitFor(() => nativeOf(dialog).open);
    expect((root(dialog).querySelector('input[type="url"]') as HTMLInputElement).value).toBe(SRC);
    expect(text(root(dialog).querySelector('[role="status"]'))).toBe(t(editor, 'picture.picked'));
    expect(deepActiveElement()).toBe(root(dialog).querySelector('#alt'));
    await userEvent.keyboard('A tree{Enter}');
    await waitFor(() => editor.value.includes('alt="A tree"'));
    expect(editor.value).toContain(`<img src="${SRC}" alt="A tree" width="320" height="200">`);
    expect(signals.map((s) => s.aborted)).toEqual([false]);
  });
});
