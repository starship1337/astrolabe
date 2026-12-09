/**
 * The editor side of the select in a real browser: an author inserts "Choose from a list" (a drop-down list),
 * switches it to buttons in the inspector, and the preview plays and grades the buttons; a dropdown offers "Lista
 * systemowa" (the browser's own select), which the preview shows, and no other variant does.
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
import { questionCheck } from '../../../player/src/testing/dom.js';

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
  await waitFor(() => inspects(kit.inspector, 'Choice in the text', 'select-1'));

  const variant = root(kit.inspector).querySelector<HTMLSelectElement>(
    '[data-name="variant"]',
  ) as HTMLSelectElement;
  expect([...variant.options].map((option) => [option.value, text(option)])).toEqual([
    ['dropdown', 'Drop-down list'],
    ['search', 'List with search'],
    ['buttons', 'Buttons in the text'],
    ['slashes', 'Options in brackets'],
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
  const check = questionCheck(root(player));
  await userEvent.click(check as HTMLButtonElement);
  await waitFor(() => root(select).querySelector('.control[data-verdict="correct"]'));
});

it('Given a dropdown select, When the author ticks "Lista systemowa" in the inspector, Then the source gets native and the preview shows the system select; the field goes for the other variants', async () => {
  const authoring = authoringFor('pl');
  const source =
    '<astl-doc lang="pl">\n<p>Księżyc krąży wokół <astl-select id="select-1"><astl-option id="a">Słońca</astl-option>' +
    '<astl-option id="b" correct>Ziemi</astl-option></astl-select>.</p>\n</astl-doc>';
  const kit = await mountKit(source, { authoring, width: 768 });
  kit.adapter.select('select-1');
  await waitFor(() => inspects(kit.inspector, 'Wybór w tekście', 'select-1'));
  const control = async () => {
    await kit.preview.refresh();
    await waitFor(() => kit.preview.state === 'ready');
    const select = root(kit.preview.player as AstlPlayer).querySelector('astl-select') as HTMLElement;
    return waitFor(() => select.shadowRoot?.querySelector('[part~="control"]'));
  };
  expect((await control()).getAttribute('role')).toBe('combobox');

  const system = root(kit.inspector).querySelector<HTMLInputElement>(
    '[data-name="native"]',
  ) as HTMLInputElement;
  expect([system.type, system.checked, text(system.closest('label'))]).toEqual([
    'checkbox',
    false,
    'Lista systemowa',
  ]);
  await userEvent.click(system);
  await waitFor(() => kit.textarea.value.includes('<astl-select id="select-1" native>'));
  expect(authoring.validate(kit.textarea.value).issues).toEqual([]);
  expect((await control()).localName).toBe('select');

  const variant = root(kit.inspector).querySelector<HTMLSelectElement>(
    '[data-name="variant"]',
  ) as HTMLSelectElement;
  await userEvent.selectOptions(variant, 'search');
  await waitFor(() => kit.textarea.value.includes('variant="search"'));
  await waitFor(() => root(kit.inspector).querySelector('[data-name="native"]') === null);
});
