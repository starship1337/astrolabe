/**
 * Pictures in `<astl-editor>`: "Picture" in the insert menu; picture files pasted or dropped into the surface, through
 * the host's upload and the picture dialog, or refused with a message without an upload; a picture on the surface as
 * the page has it, with its buttons outside it; editing a picture's address and alt text later, from the keyboard
 * (Enter) or with its button; a picture chosen from the host's library. The upload and the library are registered last:
 * `defineEditor` keeps them for every later editor of the page.
 */
import { type AstlPictureDialog, EDITOR_NAMESPACE } from '@astl/editor';
import { afterEach, describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { root, text, waitFor } from '../../editor/src/testing/kit.js';
import { deepActiveElement } from '../../player/src/testing/dom.js';
import { expectNoSeriousViolations } from '../../player/src/testing/invariants.js';
import { defineEditor } from './define.js';
import type { AstlEditor } from './element.js';
import {
  builtIns,
  caretAfter,
  expectNoOverflow,
  kit,
  type Mounted,
  mountEditor,
  openMenu,
  settled,
  surface,
} from './testing/editor.js';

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
const pictureIn = (editor: AstlEditor, n = 0) =>
  surface(editor)?.querySelectorAll<HTMLElement>('.astl-picture')[n] as HTMLElement;
/** The buttons of the picture at the cursor, wherever they are drawn. */
const buttonsOf = (editor: AstlEditor) =>
  [
    ...editor.querySelectorAll<HTMLElement>('.astl-surface :is(.astl-picture-edit, .astl-picture-place)'),
  ].filter((el) => el.checkVisibility());
const buttonOf = (editor: AstlEditor, name: 'edit' | 'place') =>
  buttonsOf(editor).find((el) => el.classList.contains(`astl-picture-${name}`)) as HTMLElement;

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
    // Right before the picture in text, the arrow selects it.
    await caretAfter(editor, 'A ');
    await userEvent.keyboard('{ArrowRight}');
    expect(pictureIn(editor).classList.contains('ProseMirror-selectednode')).toBe(true);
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
    // Still selected, with the focus in the text.
    await settled(editor);
    expect(pictureIn(editor).classList.contains('ProseMirror-selectednode')).toBe(true);
    expect(deepActiveElement()).toBe(surface(editor));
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
    const edit = buttonOf(editor, 'edit');
    expect([text(edit), edit.tabIndex]).toEqual([t(editor, 'surface.picture.edit'), -1]);
    await userEvent.click(edit);
    await waitFor(() => nativeOf(dialog).open);
    await userEvent.keyboard('{Escape}');
    await waitFor(() => !nativeOf(dialog).open);
    expect(editor.value).toBe(after);
  });
});

describe('on the surface', () => {
  const ALT = 'A girl with long black hair who waves to her friends from the window';
  const img = (style: string, alt = ALT) => `<img src="${SRC}" alt="${alt}" style="${style}">`;
  const doc = (body: string) => `<astl-doc lang="en">${body}</astl-doc>`;

  /** An editor with this content, its pictures loaded. */
  async function shown(html: string, width = 700): Promise<Mounted> {
    const mounted = await mountEditor({ value: doc(html), width });
    await waitFor(() =>
      [...(surface(mounted.editor)?.querySelectorAll('img:not(.ProseMirror-separator)') ?? [])].every(
        (one) => (one as HTMLImageElement).naturalWidth > 0,
      ),
    );
    return mounted;
  }

  /** The buttons outside `box`, over or under it and near it, on the sheet, each with its whole text on one line. */
  function expectButtonsBeside(editor: AstlEditor, box: Element): void {
    const buttons = buttonsOf(editor);
    expect(buttons.map((one) => one.classList[0])).toEqual(['astl-picture-edit', 'astl-picture-place']);
    const sheet = (surface(editor) as HTMLElement).getBoundingClientRect();
    const picture = box.getBoundingClientRect();
    for (const button of buttons) {
      const at = button.getBoundingClientRect();
      const name = text(button);
      const gap = Math.max(at.top - picture.bottom, picture.top - at.bottom);
      expect(gap, `"${name}" is outside the picture`).toBeGreaterThanOrEqual(0);
      expect(gap, `"${name}" is near the picture`).toBeLessThanOrEqual(24);
      expect(at.left, `"${name}" starts on the sheet`).toBeGreaterThanOrEqual(sheet.left);
      expect(at.right, `"${name}" ends on the sheet`).toBeLessThanOrEqual(sheet.right);
      const words = document.createRange();
      words.selectNodeContents(button);
      expect(words.getClientRects(), `"${name}" is on one line`).toHaveLength(1);
      expect(words.getBoundingClientRect().width, `"${name}" is in its button`).toBeLessThanOrEqual(at.width);
    }
  }

  it('is the picture alone: the image has the alt text, and no text stands beside it', async () => {
    const { editor } = await shown(
      `<p>One ${img('width: 56px')} two.</p><figure>${img('width: 200px')}<figcaption>Waving</figcaption></figure>`,
    );
    for (const n of [0, 1]) {
      const picture = pictureIn(editor, n);
      const image = picture.querySelector('img') as HTMLImageElement;
      expect(image.alt).toBe(ALT);
      expect(text(picture)).toBe('');
      expect(picture.getBoundingClientRect().height).toBeCloseTo(image.getBoundingClientRect().height, 0);
    }
  });

  const CELL = '<td>Text</td>';
  it.each([
    ['at the start of a line', 700, `<p>${img('width: 34px')} is from China.</p><p>Next.</p>`],
    ['at the end of a line', 700, `<p style="text-align: end">China ${img('width: 56px')}</p><p>Next.</p>`],
    ['in the last line', 700, `<p>Before.</p><p>${img('width: 56px')} is from China.</p>`],
    [
      'in a frame',
      700,
      `<astl-box><astl-box-title>Mei</astl-box-title><p>${img('width: 56px')}</p></astl-box>`,
    ],
    ['in the middle of a phone', 320, `<p style="text-align: center">${img('width: 56px')}</p><p>Next.</p>`],
    [
      'in a table that scrolls, on a phone',
      320,
      `<table><tbody><tr><td>${img('width: 56px')}</td>${CELL.repeat(9)}</tr></tbody></table><p>Next.</p>`,
    ],
  ])(
    'a small one %s keeps its size when selected, with its buttons outside it, whole',
    async (_, width, html) => {
      const mounted = await shown(html, width);
      const { editor } = mounted;
      const picture = pictureIn(editor);
      const size = () => [picture.offsetWidth, picture.offsetHeight];
      const before = size();
      expect(buttonsOf(editor)).toEqual([]);
      await userEvent.click(picture);
      await waitFor(() => buttonsOf(editor).length === 2);
      expect(picture.classList.contains('ProseMirror-selectednode')).toBe(true);
      expect(size()).toEqual(before);
      expectButtonsBeside(editor, picture);
      expectNoOverflow(mounted);
      await expectNoSeriousViolations(editor);
    },
  );

  /** Whether the buttons are over `box`, where nothing that comes after it is under them. */
  const over = (editor: AstlEditor, box: Element): boolean =>
    buttonsOf(editor).every((one) => one.getBoundingClientRect().bottom <= box.getBoundingClientRect().top);

  it('in a figure: a click on the picture selects it, and its buttons stand over it', async () => {
    const { editor } = await shown(
      `<p>Before.</p><p>Look.</p><figure style="width: 20%">${img('width: 100%')}<figcaption>Waving to friends</figcaption></figure><p>After.</p>`,
    );
    const figure = surface(editor)?.querySelector('figure') as HTMLElement;
    await caretAfter(editor, 'Before');
    expect(buttonsOf(editor)).toEqual([]);
    const height = figure.offsetHeight;
    await userEvent.click(pictureIn(editor));
    await waitFor(() => buttonsOf(editor).length === 2);
    expect(figure.classList.contains('ProseMirror-selectednode')).toBe(true);
    expect(deepActiveElement()).toBe(surface(editor));
    expectButtonsBeside(editor, figure);
    // With the cursor in its caption too; and gone with the cursor.
    await caretAfter(editor, 'Waving');
    expectButtonsBeside(editor, figure);
    expect(over(editor, figure)).toBe(true);
    expect(figure.offsetHeight).toBe(height);
    await caretAfter(editor, 'After');
    expect(buttonsOf(editor)).toEqual([]);
  });

  it('the line after a selected picture is free: a click on the picture there selects that one', async () => {
    const line = (name: string) => `<p>${img('width: 56px', name)} is from China.</p>`;
    const { editor } = await shown(
      `<h2>Friends</h2><p>Where are they from?</p>${['One', 'Two', 'Three'].map(line).join('')}`,
    );
    for (const n of [0, 1, 2]) {
      const picture = pictureIn(editor, n);
      await userEvent.click(picture);
      await waitFor(() => picture.classList.contains('ProseMirror-selectednode'));
      expectButtonsBeside(editor, picture);
      expect(over(editor, picture)).toBe(true);
    }
  });

  it('at the start of the sheet, with no room over the picture, the buttons go under it', async () => {
    const { editor } = await shown(`<p>${img('width: 56px')} is from China.</p><p>Next.</p><p>Last.</p>`);
    await userEvent.click(pictureIn(editor));
    await waitFor(() => buttonsOf(editor).length === 2);
    expectButtonsBeside(editor, pictureIn(editor));
    expect(over(editor, pictureIn(editor))).toBe(false);
  });

  it('two editors, each with a figure alone: the buttons of each by its own, its caption free', async () => {
    const figure = (caption: string) => `<figure>${img('')}<figcaption>${caption}</figcaption></figure>`;
    const editors = [(await shown(figure('Waving'))).editor, (await shown(figure('Smiling'))).editor];
    for (const editor of editors) {
      await userEvent.click(pictureIn(editor));
      await waitFor(() => buttonsOf(editor).length === 2);
      expectButtonsBeside(editor, surface(editor)?.querySelector('figure') as HTMLElement);
    }
  });

  it('the buttons go while the focus is out of the text, and come back with a press on the handle', async () => {
    const { editor } = await shown(`<p>Look.</p><p>Look.</p><p>${img('width: 56px')} is from China.</p>`);
    const beside = document.body.appendChild(document.createElement('input'));
    const picture = pictureIn(editor);
    await userEvent.click(picture);
    await waitFor(() => buttonsOf(editor).length === 2);
    await userEvent.click(beside);
    expect(buttonsOf(editor)).toEqual([]);
    expect(picture.classList.contains('ProseMirror-selectednode')).toBe(true);
    // A drag says the width in one of them.
    await userEvent.click(picture.querySelector('.astl-picture-handle') as HTMLElement);
    expect(deepActiveElement()).toBe(surface(editor));
    expect(buttonsOf(editor)).toHaveLength(2);
  });

  it('the buttons are of the picture at the cursor, and the text keeps the focus', async () => {
    const { editor } = await shown(
      `<p>${img('width: 56px', 'One')} and ${img('width: 40%; float: inline-end', 'Two')}</p>`,
    );
    await userEvent.click(pictureIn(editor, 0));
    await waitFor(() => buttonsOf(editor).length === 2);
    expect(text(buttonOf(editor, 'place'))).toBe('In the text');
    expect(buttonOf(editor, 'edit').closest('[role="group"]')?.ariaLabel).toBe('Picture: One');
    await userEvent.click(pictureIn(editor, 1));
    await waitFor(() => text(buttonOf(editor, 'place')) === 'On the right · 40%');
    expect(buttonOf(editor, 'place').ariaLabel).toBe('Position and size: On the right, 40%');
    expect(buttonOf(editor, 'edit').closest('[role="group"]')?.ariaLabel).toBe('Picture: Two');
    const dialog = dialogOf(editor);
    await userEvent.click(buttonOf(editor, 'edit'));
    await waitFor(() => nativeOf(dialog).open);
    const alt = root(dialog).querySelector('input[type="text"]') as HTMLInputElement;
    expect(alt.value).toBe('Two');
    await userEvent.keyboard('{Escape}');
    await waitFor(() => !nativeOf(dialog).open);
    expect(deepActiveElement()).toBe(surface(editor));
    expect(pictureIn(editor, 1).classList.contains('ProseMirror-selectednode')).toBe(true);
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
