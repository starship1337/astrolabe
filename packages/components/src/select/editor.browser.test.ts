/**
 * The editor side of the select's buttons variant in a real browser: an author inserts "Choose from a list" (a
 * drop-down list), switches it to buttons in the inspector, and the preview plays and grades the buttons.
 */
import type { AstlPlayer } from '@astrolabe/player';
import { afterEach, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { authoringFor, mountKit, root, settle, text, waitFor } from '../../../editor/src/testing/kit.js';

afterEach(() => {
  document.body.replaceChildren();
});

it('turns the "Choose from a list" starter into buttons in the inspector, and the preview plays and grades them', async () => {
  const authoring = authoringFor('en');
  const source = '<astl-doc lang="en">\n</astl-doc>';
  const kit = await mountKit(source, { authoring, width: 768 });
  kit.textarea.setSelectionRange(source.indexOf('\n') + 1, source.indexOf('\n') + 1);
  await userEvent.click(
    root(kit.menu).querySelector<HTMLButtonElement>(
      'button[data-template="choose-from-a-list"]',
    ) as HTMLElement,
  );
  await settle(kit);
  kit.adapter.select('select-1');
  await waitFor(() => text(root(kit.inspector).querySelector('h2')) === 'Choice in the text select-1');

  const variant = root(kit.inspector).querySelector<HTMLSelectElement>(
    '[data-name="variant"]',
  ) as HTMLSelectElement;
  expect([...variant.options].map((option) => [option.value, text(option)])).toEqual([
    ['dropdown', 'Drop-down list'],
    ['search', 'List with search'],
    ['buttons', 'Buttons in the text'],
  ]);
  expect(variant.value).toBe('dropdown');
  await userEvent.selectOptions(variant, 'buttons');
  await waitFor(() => kit.textarea.value.includes('<astl-select id="select-1" variant="buttons">'));
  expect(authoring.validate(kit.textarea.value).issues).toEqual([]);

  await kit.preview.refresh();
  await waitFor(() => kit.preview.state === 'ready');
  const player = kit.preview.player as AstlPlayer;
  const select = root(player).querySelector('astl-select') as HTMLElement;
  const radios = await waitFor(() => {
    const found = [...(select.shadowRoot?.querySelectorAll<HTMLInputElement>('input[type="radio"]') ?? [])];
    return found.length === 3 ? found : null;
  });
  expect(radios.map((radio) => text(radio.labels?.[0]))).toEqual(['the Sun', 'the Earth', 'Mars']);
  await userEvent.click(radios[1]?.labels?.[0] as HTMLElement);
  const check = [...root(player).querySelectorAll('button')].find((button) => text(button) === 'Check');
  await userEvent.click(check as HTMLButtonElement);
  await waitFor(() => root(select).querySelector('.control[data-verdict="correct"]'));
});
