/**
 * The card keeps its element while an author writes in it, the cursor in the element's prompt among other blocks: a
 * whole word typed key by key into an empty help field, a hint or the explanation taken away with its cross, a row added
 * to a table or taken from it, and undo and redo of each. The field keeps its focus and caret, the surface's cursor stays
 * in the prompt, and a click in the prompt afterwards selects the element. A page's help box keeps its caret the same way.
 */
import type { Editor } from '@tiptap/core';
import { afterEach, describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { root, text, waitFor } from '../../editor/src/testing/kit.js';
import type { AstlEditor } from './element.js';
import { kit, mountEditor, selectNode, settled, surface } from './testing/editor.js';

afterEach(() => {
  document.body.replaceChildren();
});

const PROMPT = 'Które miasto leży nad Wisłą?';
const TABLE = 'Wpisz zwierzęta.';
const DOC = `<astl-doc lang="pl"><astl-page id="p1" check>
<p>Przeczytaj pytania uważnie.</p>
<astl-choice id="q"><astl-prompt>${PROMPT}</astl-prompt><astl-option id="krakow" correct="">Kraków</astl-option><astl-option id="poznan">Poznań</astl-option><astl-hint><p>To dawna stolica.</p></astl-hint></astl-choice>
<astl-crossword id="zoo" rows="6" columns="5"><astl-prompt>${TABLE}</astl-prompt><astl-crossword-word id="cat" answer="KOT" row="0" column="0" direction="across">Mruczy.</astl-crossword-word><astl-crossword-word id="fox" answer="LIS" row="2" column="0" direction="across">Rudy i sprytny.</astl-crossword-word></astl-crossword>
<p>Tekst pod pytaniami.</p>
<astl-explanation><p></p></astl-explanation>
</astl-page></astl-doc>`;

const form = (editor: AstlEditor) =>
  root(kit(editor).inspector).querySelector('astl-help-form')?.shadowRoot ?? null;
const field = (editor: AstlEditor, name: string) =>
  form(editor)?.querySelector<HTMLTextAreaElement>(`[data-help="${name}"]`) ?? null;
/** The id of the element the card is for (the adapter's selection), or null. */
const selected = (editor: AstlEditor) => editor.adapter?.getSelection()?.id ?? null;
const tiptap = (editor: AstlEditor) => (surface(editor) as HTMLElement & { editor: Editor }).editor;
/** The text of the line the surface's cursor is in. */
const cursorLine = (editor: AstlEditor) => tiptap(editor).state.selection.$from.parent.textContent;
/** Whether ProseMirror's cursor is where the page's caret is: a write that throws the cursor away parts them. */
const inStep = (editor: AstlEditor) => {
  const { view } = tiptap(editor);
  const caret = getSelection();
  if (caret?.anchorNode === null || caret?.anchorNode === undefined) return false;
  return view.posAtDOM(caret.anchorNode, caret.anchorOffset) === view.state.selection.head;
};
/** A click on the line of the surface that reads `words` (a prompt, a paragraph), as an author clicks it. */
const clickLine = async (editor: AstlEditor, words: string) => {
  const line = [...(surface(editor)?.querySelectorAll<HTMLElement>('[data-astl-child], p, div') ?? [])].find(
    (el) => el.textContent === words,
  );
  if (line === undefined) throw new Error(`no "${words}" on the surface`);
  await userEvent.click(line);
  await settled(editor);
};
/** The card's help for students, opened: it is closed for each element until then. */
const openHelp = async (editor: AstlEditor) => {
  const toggle = await waitFor(() => form(editor)?.querySelector<HTMLButtonElement>('[part~="help-toggle"]'));
  if (toggle.getAttribute('aria-expanded') !== 'true') await userEvent.click(toggle);
  await waitFor(() => form(editor)?.querySelector('[part~="help-body"]'));
};
/** Whether the card's field `name` has the focus, the caret at the end of its text (null otherwise, for `waitFor`). */
const caretAtEnd = (editor: AstlEditor, name: string) => {
  const target = field(editor, name);
  const end = target?.value.length;
  return target !== null &&
    form(editor)?.activeElement === target &&
    target.selectionStart === end &&
    target.selectionEnd === end
    ? true
    : null;
};
const press = async (editor: AstlEditor, label: string) => {
  const button = [...(form(editor)?.querySelectorAll('button') ?? [])].find(
    (b) => b.getAttribute('aria-label') === label || text(b) === label,
  );
  if (button === undefined) throw new Error(`no button "${label}"`);
  await userEvent.click(button);
  await settled(editor);
};
/** Presses the toolbar's "Cofnij" or "Ponów" until `done` (typing may be more than one step), the card checked each time. */
const history = async (
  editor: AstlEditor,
  name: 'Cofnij' | 'Ponów',
  done: () => boolean,
  id: string | null,
) => {
  for (let i = 0; i < 10 && !done(); i++) {
    const button = [
      ...root(kit(editor).toolbar).querySelectorAll<HTMLButtonElement>('[role="toolbar"] button'),
    ].find((b) => (b.getAttribute('aria-label') ?? text(b)) === name) as HTMLButtonElement;
    if (button.getAttribute('aria-disabled') === 'true') break;
    await userEvent.click(button);
    await settled(editor);
    expect(selected(editor), `${name} ${i + 1}`).toBe(id);
  }
  expect(done(), name).toBe(true);
};

describe('the card while an author writes in it', () => {
  it.each([
    ['q', PROMPT],
    ['zoo', TABLE],
  ])(
    'stays on %s as each empty help field gets a whole word, key by key, the focus and caret in the field; undo and redo too',
    async (id, prompt) => {
      const { editor } = await mountEditor({ value: DOC, attributes: { locale: 'pl' } });
      await clickLine(editor, prompt);
      expect(selected(editor)).toBe(id);
      await openHelp(editor);
      const start = editor.value;
      for (const [name, words] of [
        ['explanation', 'Leży nad Wisłą.'],
        ['feedback-correct', 'Brawo!'],
      ] as const) {
        await userEvent.click(field(editor, name) as HTMLTextAreaElement);
        await userEvent.keyboard(words);
        await settled(editor);
        expect(selected(editor), name).toBe(id);
        expect(caretAtEnd(editor, name), name).toBe(true);
        expect(field(editor, name)?.value, name).toBe(words);
        expect(editor.value, name).toContain(`<p>${words}</p>`);
      }
      // A new hint is a draft until its first letter writes it; the rest of the word follows.
      const hints = form(editor)?.querySelectorAll('textarea[data-help^="hint-"]').length ?? 0;
      await press(editor, 'Dodaj podpowiedź');
      await waitFor(() => caretAtEnd(editor, `hint-${hints}`));
      await userEvent.keyboard('Nowa podpowiedź');
      await settled(editor);
      expect(selected(editor)).toBe(id);
      expect(caretAtEnd(editor, `hint-${hints}`)).toBe(true);
      expect(editor.value).toContain('<astl-hint><p>Nowa podpowiedź</p></astl-hint>');
      // The surface's cursor stayed in the prompt; the text around is as it was.
      expect(cursorLine(editor)).toBe(prompt);
      expect(editor.value).toContain(`<astl-prompt>${prompt}</astl-prompt>`);
      expect(editor.value).toContain('<p>Przeczytaj pytania uważnie.</p>');
      expect(editor.value).toContain('<p>Tekst pod pytaniami.</p>');
      // A click in the prompt puts the cursor there.
      await clickLine(editor, prompt);
      expect(selected(editor)).toBe(id);
      expect(inStep(editor)).toBe(true);
      await history(editor, 'Cofnij', () => editor.value === start, id);
      await history(editor, 'Ponów', () => editor.value.includes('<p>Nowa podpowiedź</p>'), id);
      expect(editor.value).toContain('<p>Leży nad Wisłą.</p>');
      expect(editor.value).toContain('<p>Brawo!</p>');
      // A click elsewhere, then in the prompt again: the element is selected again.
      await clickLine(editor, 'Tekst pod pytaniami.');
      expect(selected(editor)).toBe(null);
      await clickLine(editor, prompt);
      expect(selected(editor)).toBe(id);
      expect(inStep(editor)).toBe(true);
    },
  );

  it('stays on the question when the cross takes a hint or the explanation away, through undo and redo', async () => {
    const { editor } = await mountEditor({
      value: DOC.replace(
        '</astl-hint></astl-choice>',
        '</astl-hint><astl-explanation><p>Bo tak.</p></astl-explanation></astl-choice>',
      ),
      attributes: { locale: 'pl' },
    });
    const start = editor.value;
    await clickLine(editor, PROMPT);
    await openHelp(editor);
    await press(editor, 'Usuń podpowiedź 1');
    expect(selected(editor)).toBe('q');
    expect(editor.value).not.toContain('To dawna stolica.');
    // The only hint gone, the focus goes to "Dodaj podpowiedź".
    await waitFor(() => (form(editor)?.activeElement === field(editor, 'add-hint') ? true : null));
    await press(editor, 'Usuń wyjaśnienie');
    expect(selected(editor)).toBe('q');
    expect(editor.value).not.toContain('Bo tak.');
    // The field stays, empty, focused.
    await waitFor(() => caretAtEnd(editor, 'explanation'));
    expect(cursorLine(editor)).toBe(PROMPT);
    await history(editor, 'Cofnij', () => editor.value === start, 'q');
    await history(
      editor,
      'Ponów',
      () => !editor.value.includes('Bo tak.') && !editor.value.includes('To dawna stolica.'),
      'q',
    );
    await clickLine(editor, 'Tekst pod pytaniami.');
    expect(selected(editor)).toBe(null);
    await clickLine(editor, PROMPT);
    expect(selected(editor)).toBe('q');
  });

  it.each([
    ['the prompt', PROMPT],
    ['an option', 'Kraków'],
    ['no text, the block selected', null],
  ] as const)(
    'stays on the question as the cross takes the first, a middle and the last hint, then the explanation (the cursor in %s)',
    async (_, place) => {
      const hints = ['Pierwsza.', 'Druga.', 'Trzecia.', 'Czwarta.'];
      const { editor } = await mountEditor({
        value: DOC.replace(
          '<astl-hint><p>To dawna stolica.</p></astl-hint></astl-choice>',
          `${hints.map((h) => `<astl-hint><p>${h}</p></astl-hint>`).join('')}<astl-explanation><p>Bo tak.</p></astl-explanation></astl-choice>`,
        ),
        attributes: { locale: 'pl' },
      });
      if (place === null) {
        selectNode(editor, 'astl-choice');
        await settled(editor);
      } else await clickLine(editor, place);
      expect(selected(editor)).toBe('q');
      /** Where the surface's cursor is: the line it is in, or the node selected. */
      const where = () => {
        const { selection } = tiptap(editor).state;
        return 'node' in selection
          ? (selection.node as { type: { name: string } }).type.name
          : cursorLine(editor);
      };
      const at = where();
      expect(at).toBe(place ?? 'astlChoice');
      await openHelp(editor);
      const left = () =>
        [...editor.value.matchAll(/<astl-hint><p>([^<]*)<\/p><\/astl-hint>/g)].map((m) => m[1]);
      expect(left()).toEqual(hints);
      for (const [label, after] of [
        ['Usuń podpowiedź 1', ['Druga.', 'Trzecia.', 'Czwarta.']],
        ['Usuń podpowiedź 2', ['Druga.', 'Czwarta.']],
        ['Usuń podpowiedź 2', ['Druga.']],
      ] as const) {
        await press(editor, label);
        expect(selected(editor), label).toBe('q');
        expect(left(), label).toEqual(after);
        expect(where(), label).toBe(at);
        // The focus goes to the hint before it (the first when it was the first).
        await waitFor(() => (form(editor)?.activeElement === field(editor, 'hint-0') ? true : null));
      }
      await press(editor, 'Usuń wyjaśnienie');
      expect(selected(editor)).toBe('q');
      expect(editor.value).not.toContain('Bo tak.');
      expect(where()).toBe(at);
      await waitFor(() => caretAtEnd(editor, 'explanation'));
      // Afterwards a click elsewhere and back in the prompt selects the question again.
      await clickLine(editor, 'Tekst pod pytaniami.');
      expect(selected(editor)).toBe(null);
      await clickLine(editor, PROMPT);
      expect(selected(editor)).toBe('q');
    },
  );

  it('stays on a table when its card adds a row or removes one, the focus on that row', async () => {
    const { editor } = await mountEditor({ value: DOC, attributes: { locale: 'pl' } });
    await clickLine(editor, TABLE);
    expect(selected(editor)).toBe('zoo');
    const card = root(kit(editor).inspector);
    const table = () =>
      card.querySelector<HTMLElement>('fieldset[data-tag="astl-crossword-word"]') as HTMLElement;
    const rows = () => (editor.value.match(/<astl-crossword-word /g) ?? []).length;
    await userEvent.click(table().querySelector(':scope > button[data-add]') as HTMLElement);
    await settled(editor);
    expect(rows()).toBe(3);
    expect(selected(editor)).toBe('zoo');
    expect(cursorLine(editor)).toBe(TABLE);
    // The new row's first control has the focus.
    await waitFor(() => card.activeElement?.closest('fieldset.row')?.getAttribute('data-index') === '2');
    const removes = [...table().querySelectorAll<HTMLButtonElement>('fieldset.row button')];
    await userEvent.click(removes.at(-1) as HTMLButtonElement);
    await settled(editor);
    expect(rows()).toBe(2);
    expect(selected(editor)).toBe('zoo');
    expect(cursorLine(editor)).toBe(TABLE);
    await clickLine(editor, 'Tekst pod pytaniami.');
    await clickLine(editor, TABLE);
    expect(selected(editor)).toBe('zoo');
  });

  it("keeps the caret in a page's empty help box while it gets a whole word, through undo and redo", async () => {
    const { editor } = await mountEditor({ value: DOC, attributes: { locale: 'pl' } });
    const start = editor.value;
    const words = 'Rzeki płyną do morza.';
    await userEvent.click(
      surface(editor)?.querySelector<HTMLElement>(
        '.astl-help-box[data-help="astl-explanation"] .astl-help-content > p',
      ) as HTMLElement,
    );
    await userEvent.keyboard(words);
    await settled(editor);
    expect(editor.value).toContain(`<astl-explanation><p>${words}</p></astl-explanation>`);
    expect(document.activeElement).toBe(surface(editor));
    expect(cursorLine(editor)).toBe(words);
    expect(tiptap(editor).state.selection.$from.parentOffset).toBe(words.length);
    expect(inStep(editor)).toBe(true);
    await history(editor, 'Cofnij', () => editor.value === start, null);
    await history(editor, 'Ponów', () => editor.value.includes(`<p>${words}</p>`), null);
    await clickLine(editor, PROMPT);
    expect(selected(editor)).toBe('q');
  });
});
