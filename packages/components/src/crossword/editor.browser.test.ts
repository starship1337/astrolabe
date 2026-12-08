/**
 * The editor side of `<astl-crossword>` in a real browser: its named starter "Crossword" under Exercises in the grouped
 * insert menu (pl and en), the word table in the inspector (edit, add, remove), live issues in the UI locale (the
 * brief's Gherkin scenario "[author] crossing letters disagree"), and the preview playing the grid.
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

const starter = (kit: Kit) =>
  root(kit.menu).querySelector<HTMLButtonElement>(
    '[aria-labelledby="group-exercises"] button[data-tag="astl-crossword"]',
  );
const table = (kit: Kit) =>
  root(kit.inspector).querySelector('fieldset[data-tag="astl-crossword-word"]') as HTMLFieldSetElement;
const cell = (kit: Kit, row: number, name: string) =>
  table(kit).querySelector(`fieldset.row[data-index="${row}"] [data-name="${name}"]`) as HTMLInputElement &
    HTMLSelectElement;
const issues = (kit: Kit) => [...root(kit.issues).querySelectorAll<HTMLElement>('.issue')];

async function insertStarter(locale: string): Promise<Kit> {
  const kit = await mountKit(START(locale), { authoring: authoringFor(locale), width: 640 });
  await caretAt(kit, '</astl-page>');
  await userEvent.click(starter(kit) as HTMLButtonElement);
  await caretAt(kit, '<astl-crossword-word id="w1"');
  await waitFor(() => table(kit));
  return kit;
}

it.each([
  [
    'pl',
    'Ćwiczenia',
    'Krzyżówka: Siatka 5 na 5, dwa hasła ze wspólną pierwszą literą',
    'Zwierzęta znad stawu',
    'ŻABA',
    'ŻÓŁW',
  ],
  [
    'en',
    'Exercises',
    'Crossword: A 5 by 5 grid, two words crossing at their first letter',
    'Pond animals',
    'FROG',
    'FISH',
  ],
] as const)(
  'lists the starter under %s Exercises and inserts it: a heading, the instruction, two words crossing at their first letter',
  async (locale, group, name, heading, across, down) => {
    const authoring = authoringFor(locale);
    const kit = await mountKit(START(locale), { authoring, width: 640 });
    expect(text(root(kit.menu).querySelector('#group-exercises'))).toBe(group);
    expect(starter(kit)?.dataset.template).toBe('crossword');
    expect(starter(kit)?.ariaLabel).toBe(name);
    await caretAt(kit, '</astl-page>');
    await userEvent.click(starter(kit) as HTMLButtonElement);
    await settle(kit);
    const source = kit.textarea.value;
    expect(source).toContain(`<h3>${heading}</h3><p>`);
    expect(source).toContain(
      `<astl-crossword id="crossword-1" rows="5" columns="5"><astl-crossword-word id="w1" answer="${across}" row="0" column="0" direction="across">`,
    );
    expect(source).toContain(
      `<astl-crossword-word id="w2" answer="${down}" row="0" column="0" direction="down">`,
    );
    expect(authoring.validate(source).issues).toEqual([]);
    expectTargets(root(kit.menu), 'menu');
    await expectNoSeriousViolations(kit.menu);
  },
);

it.each([
  [
    'pl',
    'Krzyżówka z hasłem: Hasła w wierszach przesuniętych tak, że wskazane litery tworzą w jednej kolumnie hasło krzyżówki',
    'GAZ',
    ['1', '3', '1'],
  ],
  [
    'en',
    'Crossword with a keyword: A crossword of words in rows, shifted so a marked letter of each spells a keyword in one column',
    'SUN',
    ['1', '3', '4'],
  ],
] as const)(
  '[author] %s: inserts the starter with a keyword, words in rows whose marked letters spell it, valid as it comes',
  async (locale, name, keyword, keys) => {
    const authoring = authoringFor(locale);
    const kit = await mountKit(START(locale), { authoring, width: 640 });
    const rows = root(kit.menu).querySelector<HTMLButtonElement>('button[data-template="crossword-rows"]');
    expect(rows?.ariaLabel).toBe(name);
    await caretAt(kit, '</astl-page>');
    await userEvent.click(rows as HTMLButtonElement);
    await settle(kit);
    const source = kit.textarea.value;
    expect(source).toContain(
      `<astl-crossword id="crossword-1" layout="rows" keyword="auto" keyword-answer="${keyword}">`,
    );
    expect(authoring.validate(source).issues).toEqual([]);
    await caretAt(kit, '<astl-crossword-word id="w1"');
    await waitFor(() => table(kit));
    expect([0, 1, 2].map((row) => cell(kit, row, 'key').value)).toEqual(keys);
    expect(text(root(kit.inspector).querySelector('[data-name="keyword"] option:checked'))).toBe(
      locale === 'pl' ? 'Wpisuje się samo' : 'Fills itself',
    );
  },
);

it('shows the words in a table: each row named by its clue, with its answer, row, column, direction and keyword letter', async () => {
  const kit = await insertStarter('en');
  expect(text(root(kit.inspector).querySelector('h2'))).toBe('Crossword');
  expect(root(kit.inspector).querySelector('h2')?.getAttribute('data-id')).toBe('crossword-1');
  const rows = [...table(kit).querySelectorAll('fieldset.row')];
  expect(
    rows.map((r) => [
      text(r.querySelector('legend')),
      [...r.querySelectorAll<HTMLInputElement & HTMLSelectElement>('[data-name]')].map((c) => c.value),
    ]),
  ).toEqual([
    ['It is green, jumps and croaks.', ['FROG', '0', '0', 'across', '']],
    ['It swims and breathes under water.', ['FISH', '0', '0', 'down', '']],
  ]);
  expect([...table(kit).querySelectorAll('.cell > span')].slice(0, 5).map(text)).toEqual([
    'Answer',
    'Row',
    'Column',
    'Direction',
    'Keyword letter',
  ]);
  expect([...cell(kit, 0, 'direction').options].map((o) => o.textContent?.trim())).toEqual([
    'Across',
    'Down',
  ]);
  expectTargets(root(kit.inspector), 'inspector', { buttons: 24 });
  await expectNoSeriousViolations(kit.inspector);
});

it.each(['pl', 'en'] as const)(
  '[author] %s: crossing letters that disagree are reported live in the UI locale',
  async (locale) => {
    const kit = await insertStarter(locale);
    const crossing = locale === 'pl' ? 'BÓBR' : 'BASS';
    const answer = cell(kit, 1, 'answer');
    await userEvent.clear(answer);
    await userEvent.type(answer, crossing);
    await waitFor(() => issues(kit).some((i) => i.dataset.code === 'CROSSWORD_CROSSING'));
    const [issue] = issues(kit);
    // The crossword is the page's block 2, after the intro's text.
    const expected =
      locale === 'pl'
        ? 'Błąd: Krzyżówka 2 na stronie 1: „ŻABA” i „BÓBR” krzyżują się w kratce, w której jedno ma „Ż”, a drugie „B”.'
        : 'Error: Crossword 2 on page 1: “FROG” and “BASS” cross where one has “F” and the other “B”.';
    expect([issue?.dataset.code, text(issue)]).toEqual(['CROSSWORD_CROSSING', expected]);
    // Turned the other way, the word no longer crosses: the issue goes.
    await userEvent.selectOptions(cell(kit, 1, 'direction'), 'across');
    await waitFor(() => issues(kit).some((i) => i.dataset.code === 'CROSSWORD_OVERLAP'));
    await userEvent.clear(cell(kit, 1, 'row'));
    await userEvent.type(cell(kit, 1, 'row'), '2');
    await userEvent.tab();
    await waitFor(() => issues(kit).length === 0);
    expect(kit.textarea.value).toContain(
      `<astl-crossword-word id="w2" answer="${crossing}" row="2" column="0" direction="across">`,
    );
  },
);

it('adds a word with a fresh id and an empty answer, which the issues ask to finish, and removes it', async () => {
  const kit = await insertStarter('en');
  await userEvent.click(table(kit).querySelector('[data-add]') as HTMLButtonElement);
  await waitFor(() => table(kit).querySelectorAll('fieldset.row').length === 3);
  // Its place is the layout's: a grid asks for a row, a column and a direction, rows for a keyword letter.
  expect(kit.textarea.value).toContain(
    '<astl-crossword-word id="crossword-word-3" answer=""></astl-crossword-word>',
  );
  // The focus goes to the new row's first control.
  expect(root(kit.inspector).activeElement).toBe(cell(kit, 2, 'answer'));
  await waitFor(() => issues(kit).some((i) => i.dataset.code === 'CROSSWORD_CLUE_EMPTY'));
  expect(issues(kit).map((i) => i.dataset.code)).toEqual(['CROSSWORD_CLUE_EMPTY', 'CROSSWORD_ANSWER_SHORT']);
  const remove = [
    ...table(kit).querySelectorAll<HTMLButtonElement>('fieldset.row button'),
  ][2] as HTMLButtonElement;
  expect(remove.getAttribute('aria-label')).toBe('Remove: Words 3');
  await userEvent.click(remove);
  await waitFor(() => issues(kit).length === 0);
  expect(kit.textarea.value).not.toContain('crossword-word-3');
});

it('plays the edited grid in the preview: typed letters and Check grade it', async () => {
  const kit = await insertStarter('en');
  const answer = cell(kit, 0, 'answer');
  await userEvent.clear(answer);
  await userEvent.type(answer, 'FROGS');
  await waitFor(() => kit.textarea.value.includes('answer="FROGS"'));
  await kit.preview.refresh();
  await waitFor(() => kit.preview.state === 'ready');
  const player = kit.preview.player as AstlPlayer;
  const crossword = root(player).querySelector('astl-crossword') as HTMLElement;
  await waitFor(() => crossword.shadowRoot?.querySelector('input[data-cell="0"]'));
  const first = root(crossword).querySelector('input[data-cell="0"]') as HTMLInputElement;
  await userEvent.click(first);
  await userEvent.keyboard('frogs');
  // Its own Check: practice checks each question on its own, and this one is the only one, so the result follows.
  const check = questionCheck(root(player));
  await userEvent.click(check as HTMLButtonElement);
  await waitFor(() => root(crossword).querySelector('.entry[data-verdict="correct"]'));
  expect(text(root(player).querySelector('.result .score'))).toBe('1 of 2 points');
});
