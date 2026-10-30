/**
 * Authoring a gap for a word in `<astl-editor>` (TipTap): the first gap brings its word bank at the end of the
 * document, the inspectors of the gap and of the bank, an edit there, and the preview playing the result.
 */
import type { AstlPlayer } from '@astrolabe/player';
import { afterEach, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { root, text, waitFor } from '../../../editor/src/testing/kit.js';
import type { AstlEditor } from '../../../editor-tiptap/src/element.js';
import { kit, mountEditor, settled, surface } from '../../../editor-tiptap/src/testing/editor.js';

afterEach(() => {
  document.body.replaceChildren();
});

const heading = (el: HTMLElement) => text(root(el).querySelector('h2'));
const issueCodes = (editor: AstlEditor) =>
  [...root(kit(editor).issues).querySelectorAll<HTMLElement>('.issue')].map((i) => i.dataset.code);

it('inserts a gap for a word with its bank, inspects both, edits the gap and previews it', async () => {
  const { editor } = await mountEditor({
    attributes: { locale: 'pl' },
    value: '<astl-doc lang="pl"><p>Kot łowi myszy.</p></astl-doc>',
  });
  const { menu, inspector, preview } = kit(editor);
  await userEvent.click(surface(editor)?.querySelector('p') as HTMLElement);
  await userEvent.click(root(menu).querySelector('[data-tag="astl-drop"]') as HTMLElement);
  await settled(editor);
  expect(editor.value).toContain('<astl-drop id="drop-1" answer="a" bank="bank-1"></astl-drop>');
  expect(editor.value).toMatch(/<astl-word-bank id="bank-1">.*<\/astl-word-bank><\/astl-doc>$/);
  // The cursor stays on the new gap: its inspector shows, and the document is valid at once.
  expect(heading(inspector)).toBe('Luka na słowo drop-1');
  await waitFor(() => issueCodes(editor).length === 0);

  // The gap expects the second word instead.
  const answer = root(inspector).querySelector<HTMLInputElement>('[data-name="answer"]') as HTMLInputElement;
  await userEvent.clear(answer);
  await userEvent.type(answer, 'b');
  await waitFor(() => editor.value.includes('<astl-drop id="drop-1" answer="b" bank="bank-1"></astl-drop>'));

  // The bank's inspector: distractor flags per word and the reuse switch.
  const bank = [...(surface(editor)?.querySelectorAll<HTMLElement>('.astl-child') ?? [])].find(
    (el) => text(el) === 'drugie słowo',
  ) as HTMLElement;
  await userEvent.click(bank);
  await settled(editor);
  expect(heading(inspector)).toBe('Bank słów bank-1');
  const flags = [
    ...root(inspector).querySelectorAll<HTMLInputElement>('fieldset[data-tag="astl-word"] input'),
  ].map((input) => input.checked);
  expect(flags).toEqual([false, false, true]);
  expect(root(inspector).querySelector('[data-name="reuse"]')).not.toBeNull();

  await userEvent.click(root(preview).querySelector('button') as HTMLElement);
  await waitFor(() => preview.state === 'ready');
  const player = preview.player as AstlPlayer;
  const words = new Map(
    [...(root(player).querySelectorAll('astl-word') ?? [])].map((w) => [text(w), w.id] as const),
  );
  const drop = root(player).querySelector('astl-drop') as HTMLElement;
  player.setAnswers({ [drop.id]: words.get('drugie słowo') ?? '' });
  const response = await player.check();
  expect(response?.result).toMatchObject({ score: 1, max: 1, correct: true });
});
