/**
 * The editor side of the true-false's own button names in a real browser: an author inserts "Prawda czy fałsz", names
 * the buttons "Tak" and "Nie" in the inspector, and the preview shows and grades them.
 */
import type { AstlPlayer } from '@astl/player';
import { afterEach, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import {
  authoringFor,
  inspects,
  mountKit,
  root,
  settle,
  text,
  waitFor,
} from '../../../editor/src/testing/kit.js';

afterEach(() => {
  document.body.replaceChildren();
});

it('names the buttons "Tak" and "Nie" in the inspector, and the preview shows and grades them', async () => {
  const authoring = authoringFor('pl');
  const source = '<astl-doc lang="pl">\n</astl-doc>';
  const kit = await mountKit(source, { authoring, width: 768 });
  kit.textarea.setSelectionRange(source.indexOf('\n') + 1, source.indexOf('\n') + 1);
  await userEvent.click(
    root(kit.menu).querySelector<HTMLButtonElement>('button[data-template="true-or-false"]') as HTMLElement,
  );
  await settle(kit);
  kit.adapter.select('tf-1');
  await waitFor(() => inspects(kit.inspector, 'Prawda czy fałsz', 'tf-1'));

  const field = (name: string) =>
    root(kit.inspector).querySelector<HTMLInputElement>(`input[data-name="${name}"]`) as HTMLInputElement;
  expect(text(field('true-label').labels?.[0])).toBe('Nazwa przycisku „prawda”');
  expect(text(field('false-label').labels?.[0])).toBe('Nazwa przycisku „fałsz”');
  await userEvent.type(field('true-label'), 'Tak');
  await userEvent.type(field('false-label'), 'Nie');
  await waitFor(() =>
    kit.textarea.value.includes('<astl-true-false id="tf-1" true-label="Tak" false-label="Nie">'),
  );
  expect(authoring.validate(kit.textarea.value).issues).toEqual([]);

  await kit.preview.refresh();
  await waitFor(() => kit.preview.state === 'ready');
  const player = kit.preview.player as AstlPlayer;
  const trueFalse = root(player).querySelector('astl-true-false') as HTMLElement;
  const radios = await waitFor(() => {
    const found = [
      ...(trueFalse.shadowRoot?.querySelectorAll<HTMLInputElement>('input[type="radio"]') ?? []),
    ];
    return found.length === 6 ? found : null;
  });
  const names = radios.map((radio) => radio.labels?.[0]?.querySelector('.label > :not(.sizer)')?.textContent);
  expect(names).toEqual(['Tak', 'Nie', 'Tak', 'Nie', 'Tak', 'Nie']);
  // The starter's answers: true, false, true. "Tak" stays true and "Nie" false.
  for (const index of [0, 3, 4]) await userEvent.click(radios[index]?.labels?.[0] as HTMLElement);
  // Its own Check: practice checks each question on its own, and this one is the only one, so the result follows.
  const check = [...root(player).querySelectorAll('.astl-help button')].find((button) =>
    text(button)?.startsWith('Sprawdź'),
  );
  await userEvent.click(check as HTMLButtonElement);
  await waitFor(() => root(trueFalse).querySelector('[part="verdict"][data-verdict="correct"]'));
  expect(text(root(player).querySelector('.score'))).toMatch(/^1 z 1 /);
});
