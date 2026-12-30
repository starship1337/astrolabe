/**
 * The editor side of `<astl-arithmetic>` in a real browser: its entry and its named starters in the insert menu (pl and
 * en), its card in the inspector, the live issue of a difference below zero, and the preview playing the calculation.
 */
import type { AstlPlayer } from '@astl/player';
import { afterEach, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import {
  authoringFor,
  expectTargets,
  type Kit,
  mountKit,
  root,
  settle,
  text,
  waitFor,
} from '../../../editor/src/testing/kit.js';
import { questionCheck } from '../../../player/src/testing/dom.js';
import { expectNoSeriousViolations } from '../../../player/src/testing/invariants.js';

const START = (lang: string) =>
  `<astl-doc lang="${lang}"><astl-page id="p1" label="Start"><p>Intro.</p></astl-page></astl-doc>`;

afterEach(() => {
  document.body.replaceChildren();
});

/** Puts the textarea's caret before `needle` (the textarea adapter reads it on `select`). */
async function caretAt(kit: Kit, needle: string): Promise<void> {
  const at = kit.textarea.value.indexOf(needle);
  kit.textarea.focus();
  kit.textarea.setSelectionRange(at, at);
  kit.textarea.dispatchEvent(new Event('select'));
  await settle(kit);
}

/** The type's own entry (Components), or a named starter of it (Exercises). */
const entry = (kit: Kit, template?: string) =>
  root(kit.menu).querySelector<HTMLButtonElement>(
    `button[data-tag="astl-arithmetic"]${template === undefined ? ':not([data-template])' : `[data-template="${template}"]`}`,
  ) as HTMLButtonElement;
const field = (kit: Kit, name: string) =>
  root(kit.inspector).querySelector(`[data-name="${name}"]`) as HTMLInputElement & HTMLSelectElement;
const issues = (kit: Kit) => [...root(kit.issues).querySelectorAll<HTMLElement>('.issue')];

async function insert(locale: string, template?: string): Promise<Kit> {
  const kit = await mountKit(START(locale), { authoring: authoringFor(locale), width: 640 });
  await caretAt(kit, '</astl-page>');
  await userEvent.click(entry(kit, template));
  await caretAt(kit, '<astl-arithmetic id=');
  await waitFor(() => field(kit, 'op'));
  return kit;
}

it.each([
  [
    'pl',
    'Działanie pisemne: Dodawanie, odejmowanie albo mnożenie w słupku: uczeń wpisuje wynik cyfra po cyfrze.',
    'Oblicz sumę.',
  ],
  [
    'en',
    'Written calculation: An addition, a subtraction or a multiplication in columns: students write the result digit by digit.',
    'Work out the sum.',
  ],
] as const)('[author] %s: inserts an addition, valid as it comes', async (locale, name, prompt) => {
  const kit = await insert(locale);
  expect(entry(kit).ariaLabel).toBe(name);
  expect(kit.textarea.value).toContain(
    `<astl-arithmetic id="calculation-1" op="+" a="245" b="138"><astl-prompt>${prompt}</astl-prompt></astl-arithmetic>`,
  );
  expect(authoringFor(locale).validate(kit.textarea.value).issues).toEqual([]);
});

it.each([
  ['pl', 'written-subtraction', 'Odejmowanie pisemne', 'op="-" a="503" b="167" carries'],
  ['pl', 'written-multiplication', 'Mnożenie pisemne', 'op="*" a="34" b="12"'],
  ['en', 'written-subtraction', 'Written subtraction', 'op="-" a="503" b="167" carries'],
  ['en', 'written-multiplication', 'Written multiplication', 'op="*" a="34" b="12"'],
] as const)(
  '[author] %s: inserts the starter %s, valid as it comes',
  async (locale, id, label, attributes) => {
    const kit = await insert(locale, id);
    expect(text(entry(kit, id).querySelector('.label'))).toBe(label);
    expect(kit.textarea.value).toContain(`<astl-arithmetic id="calculation-1" ${attributes}>`);
    expect(authoringFor(locale).validate(kit.textarea.value).issues).toEqual([]);
  },
);

it('edits the operation, the numbers and the small boxes in its card', async () => {
  const kit = await insert('pl');
  expect(text(root(kit.inspector).querySelector('h2'))).toBe('Działanie pisemne');
  const labels = [...root(kit.inspector).querySelectorAll<HTMLElement>('label')].map(text);
  for (const label of ['Działanie', 'Pierwsza liczba', 'Druga liczba', 'Punktacja', 'Punkty'])
    expect(
      labels.some((l) => l.startsWith(label)),
      label,
    ).toBe(true);
  expect([...field(kit, 'op').options].map((o) => text(o))).toEqual(['Dodawanie', 'Odejmowanie', 'Mnożenie']);
  expect([...field(kit, 'scoring').options].map((o) => text(o))).toEqual(
    expect.arrayContaining(['Punkty za każdą cyfrę', 'Wszystko albo nic']),
  );
  await userEvent.selectOptions(field(kit, 'op'), '*');
  await userEvent.clear(field(kit, 'a'));
  await userEvent.type(field(kit, 'a'), '47');
  await userEvent.clear(field(kit, 'b'));
  await userEvent.type(field(kit, 'b'), '6');
  await userEvent.click(field(kit, 'carries'));
  await waitFor(() => / op="\*" a="47" b="6" carries(="")?>/.test(kit.textarea.value));
  await waitFor(() => issues(kit).length === 0);
  expectTargets(root(kit.inspector), 'inspector', { buttons: 24 });
  await expectNoSeriousViolations(kit.inspector);
});

it.each([
  [
    'pl',
    'Błąd: Działanie pisemne 2 na stronie 1: 245 odjąć 900 to mniej niż zero. Wpisz większą liczbę jako pierwszą.',
  ],
  [
    'en',
    'Error: Written calculation 2 on page 1: 245 minus 900 is less than zero. Write the larger number first.',
  ],
] as const)(
  '[author] %s: a difference below zero is reported live in the UI locale',
  async (locale, message) => {
    const kit = await insert(locale);
    await userEvent.selectOptions(field(kit, 'op'), '-');
    await userEvent.clear(field(kit, 'b'));
    await userEvent.type(field(kit, 'b'), '900');
    // A number counts once its field is left.
    await userEvent.tab();
    await waitFor(() => issues(kit).some((i) => i.dataset.code === 'ARITHMETIC_NEGATIVE'));
    expect(issues(kit).map(text)).toEqual([message]);
    await userEvent.selectOptions(field(kit, 'op'), '+');
    await waitFor(() => issues(kit).length === 0);
  },
);

it('plays the edited calculation in the preview: the result works itself out', async () => {
  const kit = await insert('en');
  await userEvent.clear(field(kit, 'a'));
  await userEvent.type(field(kit, 'a'), '95');
  await userEvent.clear(field(kit, 'b'));
  await userEvent.type(field(kit, 'b'), '7');
  await userEvent.tab();
  await waitFor(() => kit.textarea.value.includes('a="95" b="7"'));
  await kit.preview.refresh();
  await waitFor(() => kit.preview.state === 'ready');
  const player = kit.preview.player as AstlPlayer;
  const element = root(player).querySelector('astl-arithmetic') as HTMLElement;
  await waitFor(() => element.shadowRoot?.querySelector('input'));
  await userEvent.click(root(element).querySelector('input[tabindex="0"]') as HTMLInputElement);
  await userEvent.keyboard('201');
  await userEvent.click(questionCheck(root(player)) as HTMLButtonElement);
  await waitFor(() => root(element).querySelector('.group-verdict[data-verdict="correct"]'));
  expect(text(root(player).querySelector('.result .score'))).toBe('1 of 1 point');
});
