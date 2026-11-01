/**
 * Authoring gaps for words in `<astl-editor>` (TipTap): the first gap brings its word bank at the end of the
 * document, the inspectors of the gap (its answer picked among the bank's words) and of the bank, an edit there, and
 * the preview playing the result; the starter "Drag words into gaps" from the Exercises group, edited and previewed
 * the same way.
 */
import type { AstlPlayer } from '@astl/player';
import { afterEach, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { root, text, waitFor } from '../../../editor/src/testing/kit.js';
import type { AstlEditor } from '../../../editor-tiptap/src/element.js';
import { kit, mountEditor, openMenu, settled, surface } from '../../../editor-tiptap/src/testing/editor.js';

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
  const { inspector, preview } = kit(editor);
  await userEvent.click(surface(editor)?.querySelector('p') as HTMLElement);
  const menu = await openMenu(editor);
  await userEvent.click(root(menu).querySelector('[data-tag="astl-drop"]') as HTMLElement);
  await settled(editor);
  expect(editor.value).toContain('<astl-drop id="drop-1" answer="a" bank="bank-1"></astl-drop>');
  expect(editor.value).toMatch(/<astl-word-bank id="bank-1">.*<\/astl-word-bank><\/astl-doc>$/);
  // The cursor stays on the new gap: its inspector shows, and the document is valid at once.
  expect(heading(inspector)).toBe('Luka na słowo');
  expect(root(inspector).querySelector('h2')?.getAttribute('data-id')).toBe('drop-1');
  await waitFor(() => issueCodes(editor).length === 0);

  // The gap expects the second word instead, picked by its text among the words of its bank.
  const answer = root(inspector).querySelector<HTMLSelectElement>(
    'select[data-name="answer"]',
  ) as HTMLSelectElement;
  expect([...answer.options].map((o) => [o.value, o.text])).toEqual([
    ['a', 'pierwsze słowo'],
    ['b', 'drugie słowo'],
    ['c', 'dodatkowe słowo'],
  ]);
  await userEvent.selectOptions(answer, 'b');
  await waitFor(() => editor.value.includes('<astl-drop id="drop-1" answer="b" bank="bank-1"></astl-drop>'));

  // The bank's inspector: distractor flags per word and the reuse switch.
  const bank = [...(surface(editor)?.querySelectorAll<HTMLElement>('.astl-child') ?? [])].find(
    (el) => text(el) === 'drugie słowo',
  ) as HTMLElement;
  await userEvent.click(bank);
  await settled(editor);
  expect(heading(inspector)).toBe('Bank słów');
  expect(root(inspector).querySelector('h2')?.getAttribute('data-id')).toBe('bank-1');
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

it('inserts the starter "Drag words into gaps" from Exercises, switches reuse on and previews it', async () => {
  const { editor } = await mountEditor({
    attributes: { locale: 'en' },
    value: '<astl-doc lang="en"><p>Space.</p></astl-doc>',
  });
  const { inspector, preview } = kit(editor);
  await userEvent.click(surface(editor)?.querySelector('p') as HTMLElement);
  const menu = await openMenu(editor, 'templates');
  const starter = root(menu).querySelector<HTMLElement>(
    '[aria-labelledby="group-exercises"] [data-template="drag-words"]',
  );
  expect(text(starter?.querySelector('.label'))).toBe('Drag words into gaps');
  await userEvent.click(starter as HTMLElement);
  await settled(editor);
  // Fresh ids for the bank and both gaps, each gap linked to the bank it came with: valid at once.
  expect(editor.value).toContain('<astl-word-bank id="bank-1">');
  expect(editor.value).toContain(
    'The Sun is a <astl-drop id="drop-1" answer="a" bank="bank-1"></astl-drop>, and the Moon goes round the ' +
      '<astl-drop id="drop-2" answer="b" bank="bank-1"></astl-drop>.',
  );
  await waitFor(() => issueCodes(editor).length === 0);

  const word = [...(surface(editor)?.querySelectorAll<HTMLElement>('.astl-child') ?? [])].find(
    (el) => text(el) === 'planet',
  ) as HTMLElement;
  await userEvent.click(word);
  await settled(editor);
  expect(heading(inspector)).toBe('Word bank');
  expect(root(inspector).querySelector('h2')?.getAttribute('data-id')).toBe('bank-1');
  await userEvent.click(root(inspector).querySelector('[data-name="reuse"]') as HTMLElement);
  await waitFor(() => /<astl-word-bank id="bank-1" reuse/.test(editor.value));

  await userEvent.click(root(preview).querySelector('button') as HTMLElement);
  await waitFor(() => preview.state === 'ready');
  const player = preview.player as AstlPlayer;
  const words = new Map(
    [...(root(player).querySelectorAll('astl-word') ?? [])].map((w) => [text(w), w.id] as const),
  );
  expect([...words.keys()].sort()).toEqual(['Earth', 'planet', 'star']);
  const [first, second] = [...root(player).querySelectorAll<HTMLElement>('astl-drop')];
  player.setAnswers({
    [first?.id ?? '']: words.get('star') ?? '',
    [second?.id ?? '']: words.get('Earth') ?? '',
  });
  const response = await player.check();
  expect(response?.result).toMatchObject({ score: 2, max: 2, correct: true });
});
