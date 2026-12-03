/**
 * The buttons a block shows under its children on the surface ("Add option", "Add prompt"): each adds its child, the
 * cursor where the author types next, counted in the frame's tab; in Select words, whose words are marks in its text, a
 * new marked word ends its last line.
 */
import type { Editor } from '@tiptap/core';
import { afterEach, describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { builtInEditors } from '../../components/src/editors.js';
import { root, text } from '../../editor/src/testing/kit.js';
import type { AstlEditor } from './element.js';
import { kit, mountEditor, settled, surface } from './testing/editor.js';

afterEach(() => {
  document.body.replaceChildren();
});

const tiptap = (editor: AstlEditor) => (surface(editor) as HTMLElement & { editor: Editor }).editor;
/** The visible buttons of the blocks' add rows, by their text. */
const adds = (editor: AstlEditor) =>
  [...(surface(editor)?.querySelectorAll<HTMLButtonElement>('.astl-block-add button') ?? [])].filter((b) =>
    b.checkVisibility(),
  );
/** What the first frame's tab counts ("3 items"), or null. */
const items = (editor: AstlEditor) =>
  [...(surface(editor)?.querySelectorAll('.astl-frame-tab .astl-frame-meta') ?? [])]
    .map(text)
    .find((meta) => /item/.test(meta ?? '')) ?? null;
const toolbarButton = (editor: AstlEditor, name: string) =>
  [...root(kit(editor).toolbar).querySelectorAll<HTMLButtonElement>('[role="toolbar"] button')].find(
    (b) => (b.getAttribute('aria-label') ?? text(b)) === name,
  ) as HTMLButtonElement;

const WORDS = `<astl-doc lang="en"><astl-mark-words id="odd"><astl-prompt>Which word does not fit?</astl-prompt><p><astl-mark-word id="w1">apple</astl-mark-word> <astl-mark-word id="w2">pear</astl-mark-word> <astl-mark-word id="w3" correct="">carrot</astl-mark-word></p></astl-mark-words></astl-doc>`;

describe('the add buttons on the surface', () => {
  it('"Add option" in Select words ends its last line with a marked word, selected to type over, counted, through undo and redo', async () => {
    const { editor } = await mountEditor({ value: WORDS });
    expect(items(editor)).toBe('3 items');
    const add = adds(editor).find((b) => text(b) === 'Add option') as HTMLButtonElement;
    await userEvent.click(add);
    await settled(editor);
    expect(editor.value).toContain(
      'carrot</astl-mark-word> <astl-mark-word id="mark-word-1">word</astl-mark-word></p>',
    );
    expect(items(editor)).toBe('4 items');
    // Shown as a word of the line, and selected: the author types over it.
    const { state } = tiptap(editor);
    expect(state.doc.textBetween(state.selection.from, state.selection.to)).toBe('word');
    const shown = [
      ...(surface(editor)?.querySelectorAll<HTMLElement>(
        '[data-astl-tag="astl-mark-word"], .astl-mark-word, span',
      ) ?? []),
    ].find((el) => text(el) === 'word');
    expect(shown?.checkVisibility()).toBe(true);
    await userEvent.keyboard('plum');
    await settled(editor);
    expect(editor.value).toContain('<astl-mark-word id="mark-word-1">plum</astl-mark-word></p>');
    expect(editor.authoring.validate(editor.value).issues.filter((i) => i.severity === 'error')).toEqual([]);
    // Undo takes the word and its typing (one step when typed at once, two after a pause); redo brings them back.
    const press = async (name: string, done: () => boolean) => {
      for (let i = 0; i < 3 && !done(); i++) {
        if (toolbarButton(editor, name).getAttribute('aria-disabled') === 'true') break;
        await userEvent.click(toolbarButton(editor, name));
        await settled(editor);
      }
    };
    await press('Undo', () => editor.value === WORDS);
    expect(editor.value).toBe(WORDS);
    expect(items(editor)).toBe('3 items');
    await press('Redo', () => editor.value.includes('plum'));
    expect(editor.value).toContain('<astl-mark-word id="mark-word-1">plum</astl-mark-word></p>');
    expect(items(editor)).toBe('4 items');
  });

  it('each adds its child in every block type that shows one, the source and the count following', async () => {
    const { editor } = await mountEditor({ value: '<astl-doc lang="en"><p>Start.</p></astl-doc>' });
    let pressed = 0;
    for (const { manifest } of builtInEditors.filter((d) => d.manifest.display !== 'inline')) {
      const element = editor.authoring.instantiate(manifest.tag, editor.value);
      editor.value = `<astl-doc lang="en">${element}</astl-doc>`;
      await settled(editor);
      for (const name of adds(editor).map(text)) {
        const button = adds(editor).find((b) => text(b) === name);
        if (button === undefined) continue;
        const [before, count] = [editor.value, items(editor)];
        await userEvent.click(button);
        await settled(editor);
        expect(editor.value, `${manifest.tag} ${name}`).not.toBe(before);
        if (name === 'Add option' && count !== null) {
          const n = (value: string | null) => Number(value?.match(/\d+/)?.[0]);
          expect(n(items(editor)), `${manifest.tag} ${name}`).toBe(n(count) + 1);
        }
        pressed++;
      }
    }
    expect(pressed).toBeGreaterThan(3);
  });
});
