import {
  type ChangeDetail,
  type ComponentManifest,
  compareCatalogs,
  type ElementFeedback,
  type MessageCatalog,
  PlayerEvent,
  type SlotVerdict,
} from '@astrolabe/core';
import { seededShuffle } from '@astrolabe/player';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { parseView } from '../../../player/src/player/view.js';
import {
  type Dataset,
  describeElementMatrix,
  type ElementCase,
  elementContext,
  expectNoSeriousViolations,
  installTokens,
  opaqueId,
  tabInto,
} from '../../../player/src/testing/index.js';
import { choiceManifest } from '../choice/manifest.js';
import { SelectElement, selectElement } from './element.js';
import { selectManifest } from './manifest.js';
import { selectUiMessages } from './ui-messages.js';

// Datasets: views of selects (opaque ids, no answers) with the answers, feedback and solution of each state.

interface SelectSpec {
  readonly options: readonly string[];
  /** Index of the correct option. */
  readonly correct: number;
  readonly variant?: 'dropdown' | 'search' | 'buttons';
  readonly shuffle?: boolean;
}

/** A dataset of selects: each `{{select}}` in `markup` becomes the next select of `selects`. */
function selectDataset(
  name: string,
  options: {
    readonly markup: string;
    readonly selects: readonly SelectSpec[];
    readonly lang?: string;
    readonly seed?: string | null;
  },
): Dataset {
  const seed = options.seed ?? null;
  const elements: ElementCase[] = [];
  let index = 0;
  const markup = options.markup.replace(/\{\{select\}\}/g, () => {
    const spec = options.selects[index];
    if (spec === undefined) throw new Error(`${name}: more {{select}} placeholders than selects`);
    const id = opaqueId(`${name}/select/${index}`);
    const ids = spec.options.map((_, o) => opaqueId(`${name}/select/${index}/option/${o}`));
    index++;
    const rendered = spec.shuffle && seed !== null ? seededShuffle(ids, `${seed}:${id}`) : ids;
    const correct = ids[spec.correct] ?? '';
    const wrong = rendered.find((o) => o !== correct) ?? '';
    const label = spec.options[spec.correct] ?? '';
    const slot = (answer: string, verdict: SlotVerdict) => ({
      answers: { [id]: answer },
      feedback: { slots: { [id]: verdict }, group: verdict } satisfies ElementFeedback,
    });
    elements.push({
      tag: 'astl-select',
      id,
      inline: true,
      slotIds: [id],
      answered: { [id]: correct },
      verdicts: {
        correct: slot(correct, 'correct'),
        incorrect: slot(wrong, 'incorrect'),
        empty: { answers: {}, feedback: { slots: {}, group: 'empty' } },
      },
      solution: { [id]: correct },
      solutionTexts: (_t, shown) =>
        (shown.feedback?.slots[id] ?? shown.feedback?.group) === 'correct' ? [] : [label],
      labels: (t, number) => [number > 0 ? t('ui.label', { n: number }) : t('ui.labelPlain')],
      // Search: typing changes the text, so the answer goes. Dropdown: type-ahead to the correct option. Buttons: the
      // next option.
      editKeys:
        spec.variant === 'search' ? 'x' : spec.variant === 'buttons' ? '{ArrowRight}' : (label[0] ?? ''),
    });
    const attributes = `${spec.variant ? ` variant="${spec.variant}"` : ''}${spec.shuffle ? ' shuffle' : ''}`;
    const items = spec.options.map((text, o) => `<astl-option id="${ids[o]}">${text}</astl-option>`);
    return `<astl-select id="${id}" v="1"${attributes}>${items.join('')}</astl-select>`;
  });
  if (index !== options.selects.length)
    throw new Error(`${name}: ${options.selects.length - index} selects without a placeholder`);
  return { name, lang: options.lang ?? 'pl', dir: 'ltr', markup, elements, seed };
}

const CLASSES = [
  'amphibian',
  'arachnid',
  'bird',
  'crustacean',
  'fish',
  'insect',
  'jellyfish',
  'mammal',
  'mollusc',
  'reptile',
  'sponge',
  'worm',
];
const MAMMAL = CLASSES.indexOf('mammal');
const LONG = [
  'the process in which green plants use sunlight to make sugar from water and carbon dioxide',
  'the process in which animals break food down in their stomachs to release the energy it holds',
  'the process in which water evaporates from leaves, rises into the clouds and falls back as rain',
];
const ANIMALS_PL = ['jeż', 'łoś', 'wąż', 'żaba', 'żółw'];
const NUMBERS = ['an even number', 'a prime number', 'a square number', 'a fraction'];

const SELECT_DATASETS: readonly Dataset[] = [
  selectDataset('dropdown in a sentence', {
    markup: '<p>Wydra to {{select}}.</p>',
    selects: [{ options: ['ssak', 'ryba', 'ptak'], correct: 0 }],
  }),
  selectDataset('search, twelve options', {
    lang: 'en',
    markup: '<p>A whale is a {{select}}.</p>',
    selects: [{ options: CLASSES, correct: MAMMAL, variant: 'search' }],
  }),
  selectDataset('both variants in one paragraph', {
    markup: '<p>Lis to {{select}}, a pstrąg to {{select}}.</p>',
    selects: [
      { options: ['ssak', 'ryba'], correct: 0 },
      { options: ['ssak', 'ryba'], correct: 1, variant: 'search' },
    ],
  }),
  selectDataset('long option texts', {
    lang: 'en',
    markup: '<p>Photosynthesis is {{select}}.</p><p>The water cycle is {{select}}.</p>',
    selects: [
      { options: LONG, correct: 0 },
      { options: LONG, correct: 2, variant: 'search' },
    ],
  }),
  selectDataset('in a heading and at a line end', {
    lang: 'en',
    markup: '<h2>Capitals of {{select}}</h2><ul><li>The capital of France is {{select}}</li></ul>',
    selects: [
      { options: ['Europe', 'Asia'], correct: 0 },
      { options: ['Lyon', 'Paris', 'Nice'], correct: 1, variant: 'search' },
    ],
  }),
  selectDataset('Polish diacritics', {
    markup: '<p>Skorupę nosi {{select}}, a kolce ma {{select}}.</p>',
    selects: [
      { options: ANIMALS_PL, correct: 4, variant: 'search' },
      { options: ANIMALS_PL, correct: 0 },
    ],
  }),
  selectDataset('shuffle, seed A', {
    lang: 'en',
    seed: 'seed-a',
    markup: '<p>Seven is {{select}}, nine is {{select}}.</p>',
    selects: [
      { options: NUMBERS, correct: 1, shuffle: true },
      { options: NUMBERS, correct: 2, shuffle: true, variant: 'search' },
    ],
  }),
  selectDataset('shuffle, seed B', {
    lang: 'en',
    seed: 'seed-b',
    markup: '<p>Seven is {{select}}, nine is {{select}}.</p>',
    selects: [
      { options: NUMBERS, correct: 1, shuffle: true },
      { options: NUMBERS, correct: 2, shuffle: true, variant: 'search' },
    ],
  }),
  selectDataset('buttons, two and three options', {
    lang: 'en',
    markup: '<p>The cat sat on the {{select}}, and the bat flies at {{select}}.</p>',
    selects: [
      { options: ['mat', 'hat'], correct: 0, variant: 'buttons' },
      { options: ['noon', 'night', 'dawn'], correct: 1, variant: 'buttons' },
    ],
  }),
  selectDataset('buttons with long options, shuffled', {
    lang: 'en',
    seed: 'seed-a',
    markup: '<p>Photosynthesis is {{select}}.</p>',
    selects: [{ options: LONG, correct: 0, variant: 'buttons', shuffle: true }],
  }),
  selectDataset('buttons next to a dropdown, Polish', {
    markup: '<p>Skorupę nosi {{select}}, a kolce ma {{select}}.</p>',
    selects: [
      { options: ANIMALS_PL, correct: 4, variant: 'buttons' },
      { options: ANIMALS_PL, correct: 0 },
    ],
  }),
];

// Single elements.

const ID = opaqueId('test/select');
const idOf = (label: string) => opaqueId(`test/select/${label}`);
const markup = (labels: readonly string[], attributes = '') =>
  `<astl-select id="${ID}" v="1"${attributes}>${labels
    .map((label) => `<astl-option id="${idOf(label)}">${label}</astl-option>`)
    .join('')}</astl-select>`;

interface Mounted {
  readonly select: SelectElement;
  readonly announced: string[];
  readonly changes: ChangeDetail[];
}

beforeAll(() => {
  installTokens();
  if (!customElements.get(selectManifest.tag)) customElements.define(selectManifest.tag, SelectElement);
});

afterEach(() => {
  document.body.replaceChildren();
});

/** One select in a sentence of a 600px canvas, attached like the player does it (element number 1). */
async function mount(
  labels: readonly string[],
  options: {
    readonly attributes?: string;
    readonly lang?: string;
    readonly locale?: string;
    readonly seed?: string | null;
  } = {},
): Promise<Mounted> {
  const container = document.createElement('div');
  container.className = 'astl-test-canvas astl-theme';
  container.dataset.theme = 'light';
  container.lang = options.lang ?? 'en';
  container.style.inlineSize = '600px';
  const before = document.createElement('button');
  before.textContent = 'before';
  container.innerHTML = `<p>A whale is a ${markup(labels, options.attributes)}.</p>`;
  const select = container.querySelector('astl-select') as SelectElement;
  const announced: string[] = [];
  select.attach(
    elementContext(
      [selectElement],
      selectManifest.tag,
      { locale: options.locale ?? 'en', number: 1, seed: options.seed ?? null },
      announced,
    ),
  );
  const changes: ChangeDetail[] = [];
  select.addEventListener(PlayerEvent.change, (e) => changes.push((e as CustomEvent<ChangeDetail>).detail));
  document.body.append(before, container);
  await select.updateComplete;
  return { select, announced, changes };
}

const root = (select: SelectElement) => select.shadowRoot as ShadowRoot;
const control = (select: SelectElement) => root(select).querySelector('[part~="control"]') as HTMLElement;
const input = (select: SelectElement) => root(select).querySelector('input') as HTMLInputElement;
const shown = (select: SelectElement) =>
  [...root(select).querySelectorAll<HTMLElement>('[role="option"]')]
    .filter((o) => o.getClientRects().length > 0)
    .map((o) => o.textContent);
const activeText = (select: SelectElement) => {
  const id = input(select).getAttribute('aria-activedescendant');
  return id === null ? null : root(select).getElementById(id)?.textContent;
};
const expanded = (select: SelectElement) => input(select).getAttribute('aria-expanded');

async function focusControl(select: SelectElement): Promise<void> {
  (document.body.querySelector('button') as HTMLButtonElement).focus();
  await tabInto(select);
}

describe('astl-select, dropdown (native select)', () => {
  it('renders a native select: the placeholder, then the options in view order, named by its number', async () => {
    const { select } = await mount(['mammal', 'fish', 'bird']);
    const before = select.innerHTML;
    const native = control(select) as HTMLSelectElement;
    expect(native.localName).toBe('select');
    expect([...native.options].map((o) => [o.value, o.textContent])).toEqual([
      ['', 'Choose…'],
      [idOf('mammal'), 'mammal'],
      [idOf('fish'), 'fish'],
      [idOf('bird'), 'bird'],
    ]);
    expect(native.getAttribute('aria-label')).toBe('Choice 1');
    expect(native.lang).toBe('en');
    expect(native.value).toBe('');
    expect(select.slotIds).toEqual([ID]);
    expect(select.innerHTML).toBe(before);
  });

  it('picks with the keyboard (type-ahead) and reports the option id', async () => {
    const { select, changes } = await mount(['mammal', 'fish', 'bird']);
    await focusControl(select);
    expect(root(select).activeElement).toBe(control(select));
    await userEvent.keyboard('fi');
    await select.updateComplete;
    expect(select.getAnswers()).toEqual({ [ID]: idOf('fish') });
    expect(changes.at(-1)).toEqual({ answers: { [ID]: idOf('fish') } });
    expect(select.units()).toEqual({ answered: 1, total: 1 });
  });

  it('clears the answer when the placeholder is picked again', async () => {
    const { select, changes } = await mount(['mammal', 'fish']);
    select.setAnswers({ [ID]: idOf('fish') });
    await select.updateComplete;
    await userEvent.selectOptions(control(select), '');
    expect(changes).toEqual([{ answers: { [ID]: '' } }]);
    expect(select.getAnswers()).toEqual({});
    expect(select.units()).toEqual({ answered: 0, total: 1 });
  });

  it('sets and clears answers without change events; an unknown id clears, as in a single choice', async () => {
    const { select, changes } = await mount(['mammal', 'fish', 'bird']);
    select.setAnswers({ [ID]: idOf('bird') });
    await select.updateComplete;
    expect((control(select) as HTMLSelectElement).value).toBe(idOf('bird'));
    select.setAnswers({ [ID]: 'kunknownoption00' });
    await select.updateComplete;
    expect(select.getAnswers()).toEqual({});
    expect((control(select) as HTMLSelectElement).value).toBe('');
    select.setAnswers({ [ID]: idOf('fish') });
    select.setAnswers({ other: idOf('bird') });
    await select.updateComplete;
    expect(select.getAnswers()).toEqual({ [ID]: idOf('fish') });
    expect(changes).toEqual([]);
  });

  it('shows the verdict on the control (border style, icon, hidden word) and drops it when edited', async () => {
    const { select } = await mount(['mammal', 'fish', 'bird']);
    select.setAnswers({ [ID]: idOf('fish') });
    select.feedback = { slots: { [ID]: 'incorrect' }, group: 'incorrect' };
    await select.updateComplete;
    const native = control(select);
    expect(native.dataset.verdict).toBe('incorrect');
    expect(getComputedStyle(native).borderBlockStartStyle).toBe('dashed');
    expect(native.getAttribute('aria-invalid')).toBe('true');
    expect(native.getAttribute('aria-describedby')).toBe('verdict');
    expect(root(select).getElementById('verdict')?.textContent).toBe('Not yet');
    expect(root(select).querySelector('.astl-verdict svg')).not.toBeNull();
    await focusControl(select);
    await userEvent.keyboard('b');
    await select.updateComplete;
    expect(select.feedback).toEqual({ slots: {}, group: null });
    expect(root(select).querySelector('.astl-verdict')).toBeNull();
    expect(control(select).hasAttribute('aria-invalid')).toBe(false);
  });
});

describe('astl-select, search (APG combobox, list autocomplete)', () => {
  const search = (labels: readonly string[] = CLASSES, lang = 'en') =>
    mount(labels, { attributes: ' variant="search"', lang });

  it('Given 12 options, When the student types "mam", Then only matching options remain and the count is announced', async () => {
    const { select, announced } = await search();
    await focusControl(select);
    expect(expanded(select)).toBe('false');
    await userEvent.keyboard('mam');
    await select.updateComplete;
    expect(shown(select)).toEqual(['mammal']);
    expect(expanded(select)).toBe('true');
    expect(announced.at(-1)).toBe('1 matching option');
    // Nothing is picked by typing a part of an option.
    expect(select.getAnswers()).toEqual({});
    await userEvent.keyboard('{Backspace}{Backspace}');
    await select.updateComplete;
    expect(shown(select)).toEqual(['amphibian', 'mammal', 'mollusc', 'worm']);
    expect(announced.at(-1)).toBe('4 matching options');
  });

  it('announces in the UI locale, with Polish plural forms', async () => {
    const { select, announced } = await mount(CLASSES, { attributes: ' variant="search"', locale: 'pl' });
    await focusControl(select);
    await userEvent.keyboard('i');
    await select.updateComplete;
    expect(shown(select)).toHaveLength(7);
    expect(announced.at(-1)).toBe('7 pasujących odpowiedzi');
    await userEvent.keyboard('n');
    await select.updateComplete;
    expect(announced.at(-1)).toBe('1 pasująca odpowiedź');
    await userEvent.keyboard('q');
    await select.updateComplete;
    expect(expanded(select)).toBe('false');
    expect(announced.at(-1)).toBe('Brak pasujących odpowiedzi');
  });

  it('moves the visual focus with the arrows (aria-activedescendant), Enter picks and closes the list', async () => {
    const { select, changes } = await search();
    await focusControl(select);
    await userEvent.keyboard('{ArrowDown}');
    await select.updateComplete;
    expect([expanded(select), activeText(select)]).toEqual(['true', 'amphibian']);
    await userEvent.keyboard('{ArrowDown}{ArrowDown}{ArrowUp}');
    await select.updateComplete;
    expect(activeText(select)).toBe('arachnid');
    const active = root(select).querySelector('[role="option"][data-active]');
    expect(active?.getAttribute('aria-selected')).toBe('true');
    expect(getComputedStyle(active as Element).outlineStyle).toBe('solid');
    await userEvent.keyboard('{Enter}');
    await select.updateComplete;
    expect([expanded(select), input(select).value]).toEqual(['false', 'arachnid']);
    expect(changes).toEqual([{ answers: { [ID]: idOf('arachnid') } }]);
    expect(root(select).activeElement).toBe(input(select));
    // ArrowUp on a closed list opens it on the last option; at the ends the arrows stay.
    await userEvent.keyboard('{ArrowUp}');
    await select.updateComplete;
    expect(activeText(select)).toBe('worm');
    await userEvent.keyboard('{ArrowDown}');
    await select.updateComplete;
    expect(activeText(select)).toBe('worm');
  });

  it('jumps with Home and End while an option has the visual focus; otherwise they move the caret', async () => {
    const { select } = await search();
    await focusControl(select);
    await userEvent.keyboard('{ArrowDown}{End}');
    await select.updateComplete;
    expect(activeText(select)).toBe('worm');
    await userEvent.keyboard('{Home}');
    await select.updateComplete;
    expect(activeText(select)).toBe('amphibian');
    await userEvent.keyboard('{Escape}fi');
    await select.updateComplete;
    expect(activeText(select)).toBeNull();
    await userEvent.keyboard('{Home}x');
    await select.updateComplete;
    expect(input(select).value).toBe('xfi');
  });

  it('opens with Alt+ArrowDown without moving the visual focus, closes with Alt+ArrowUp', async () => {
    const { select } = await search();
    await focusControl(select);
    await userEvent.keyboard('{Alt>}{ArrowDown}{/Alt}');
    await select.updateComplete;
    expect([expanded(select), activeText(select), shown(select).length]).toEqual(['true', null, 12]);
    await userEvent.keyboard('{Alt>}{ArrowUp}{/Alt}');
    await select.updateComplete;
    expect(expanded(select)).toBe('false');
  });

  it('closes the list with Escape; a second Escape clears the field and the answer', async () => {
    const { select, changes } = await search();
    select.setAnswers({ [ID]: idOf('fish') });
    await select.updateComplete;
    await focusControl(select);
    await userEvent.keyboard('{ArrowDown}');
    await select.updateComplete;
    await userEvent.keyboard('{Escape}');
    await select.updateComplete;
    expect([expanded(select), input(select).value]).toEqual(['false', 'fish']);
    expect(changes).toEqual([]);
    await userEvent.keyboard('{Escape}');
    await select.updateComplete;
    expect([input(select).value, select.getAnswers()]).toEqual(['', {}]);
    expect(changes).toEqual([{ answers: { [ID]: '' } }]);
  });

  it('answers when the text equals an option; other text clears the answer, and leaving shows what is graded', async () => {
    const { select, changes } = await search();
    await focusControl(select);
    await userEvent.keyboard('Mammal');
    await select.updateComplete;
    expect(select.getAnswers()).toEqual({ [ID]: idOf('mammal') });
    await userEvent.keyboard('s');
    await select.updateComplete;
    expect(select.getAnswers()).toEqual({});
    expect(changes).toEqual([{ answers: { [ID]: idOf('mammal') } }, { answers: { [ID]: '' } }]);
    await userEvent.keyboard('{Backspace}');
    await userEvent.tab();
    await select.updateComplete;
    // The field now shows the option as written, closed.
    expect([input(select).value, expanded(select)]).toEqual(['mammal', 'false']);
    await focusControl(select);
    await userEvent.keyboard('{End}zz');
    await userEvent.tab();
    await select.updateComplete;
    expect([input(select).value, select.getAnswers()]).toEqual(['', {}]);
  });

  it('ignores case and diacritics in the content language: "zolw" finds "żółw", "LOS" finds "łoś"', async () => {
    const { select } = await search(ANIMALS_PL, 'pl');
    await focusControl(select);
    await userEvent.keyboard('zolw');
    await select.updateComplete;
    expect(shown(select)).toEqual(['żółw']);
    expect(select.getAnswers()).toEqual({ [ID]: idOf('żółw') });
    await userEvent.keyboard('{Escape}{Escape}LOS');
    await select.updateComplete;
    expect(shown(select)).toEqual(['łoś']);
    await userEvent.keyboard('{Escape}{Escape}z');
    await select.updateComplete;
    expect(shown(select)).toEqual(['jeż', 'wąż', 'żaba', 'żółw']);
  });

  it('picks with a click on an option, keeping the focus in the field; a click on the field toggles the list', async () => {
    const { select, changes } = await search(['mammal', 'fish', 'bird']);
    await userEvent.click(input(select));
    await select.updateComplete;
    expect([expanded(select), shown(select)]).toEqual(['true', ['mammal', 'fish', 'bird']]);
    const bird = [...root(select).querySelectorAll<HTMLElement>('[role="option"]')].find(
      (o) => o.textContent === 'bird',
    );
    await userEvent.click(bird as HTMLElement);
    await select.updateComplete;
    expect([expanded(select), input(select).value]).toEqual(['false', 'bird']);
    expect(changes).toEqual([{ answers: { [ID]: idOf('bird') } }]);
    expect(root(select).activeElement).toBe(input(select));
    await userEvent.click(input(select));
    await select.updateComplete;
    expect(root(select).querySelector('[role="option"][data-picked]')?.textContent).toBe('bird');
    await userEvent.click(input(select));
    await select.updateComplete;
    expect(expanded(select)).toBe('false');
    // A click while typing (to move the caret) only hides the list: the typed text stays.
    await userEvent.keyboard('{Escape}{Escape}fi');
    await select.updateComplete;
    await userEvent.click(input(select));
    await select.updateComplete;
    expect([expanded(select), input(select).value]).toEqual(['false', 'fi']);
  });

  it('wires the APG roles: a combobox with list autocomplete controlling a labelled listbox of options', async () => {
    const { select } = await search(['mammal', 'fish']);
    const field = input(select);
    expect([field.getAttribute('role'), field.getAttribute('aria-autocomplete')]).toEqual([
      'combobox',
      'list',
    ]);
    const listbox = root(select).getElementById(field.getAttribute('aria-controls') ?? '');
    expect(listbox?.getAttribute('role')).toBe('listbox');
    expect(listbox?.getAttribute('aria-label')).toBe('Choice 1');
    expect(listbox?.hidden).toBe(true);
    await focusControl(select);
    await userEvent.keyboard('{ArrowDown}');
    await select.updateComplete;
    expect(
      [...(listbox?.querySelectorAll('[role="option"]') ?? [])].map((o) => o.getAttribute('aria-selected')),
    ).toEqual(['true', 'false']);
    await expectNoSeriousViolations(document.body);
  });
});

describe('astl-select, buttons (native radios in a radio group)', () => {
  const radios = (select: SelectElement) => [...root(select).querySelectorAll<HTMLInputElement>('input')];
  const picked = (select: SelectElement) => radios(select).find((radio) => radio.checked)?.value ?? null;
  const focusedValue = (select: SelectElement) =>
    (root(select).activeElement as HTMLInputElement | null)?.value;
  const chip = (select: SelectElement, index: number) => radios(select)[index]?.labels?.[0] as HTMLElement;
  const buttons = (labels: readonly string[]) => mount(labels, { attributes: ' variant="buttons"' });

  it('renders a radio group named by its number: one labelled radio per option in view order, nothing picked', async () => {
    const { select } = await buttons(['mat', 'hat', 'cap']);
    const before = select.innerHTML;
    const group = control(select);
    expect([group.getAttribute('role'), group.getAttribute('aria-label'), group.lang]).toEqual([
      'radiogroup',
      'Choice 1',
      'en',
    ]);
    expect(radios(select).map((radio) => [radio.type, radio.value])).toEqual([
      ['radio', idOf('mat')],
      ['radio', idOf('hat')],
      ['radio', idOf('cap')],
    ]);
    expect(radios(select).map((radio) => radio.labels?.[0]?.textContent)).toEqual(['mat', 'hat', 'cap']);
    expect(picked(select)).toBeNull();
    expect(select.slotIds).toEqual([ID]);
    expect(select.innerHTML).toBe(before);
    await expectNoSeriousViolations(document.body);
  });

  it('Given "The cat sat on the [mat / hat]", When a keyboard student presses Tab, then ArrowRight, Then "hat" is picked', async () => {
    const { select, changes } = await buttons(['mat', 'hat']);
    await focusControl(select);
    expect(focusedValue(select)).toBe(idOf('mat'));
    expect(picked(select)).toBeNull();
    await userEvent.keyboard('{ArrowRight}');
    await select.updateComplete;
    expect([picked(select), focusedValue(select)]).toEqual([idOf('hat'), idOf('hat')]);
    expect(changes).toEqual([{ answers: { [ID]: idOf('hat') } }]);
    expect(select.units()).toEqual({ answered: 1, total: 1 });
  });

  it('moves and picks with the arrow keys, wrapping at both ends; Home and End go to the ends', async () => {
    const { select } = await buttons(['noon', 'night', 'dawn']);
    await focusControl(select);
    const steps: [string, string][] = [
      ['{ArrowLeft}', 'dawn'],
      ['{ArrowRight}', 'noon'],
      ['{ArrowDown}', 'night'],
      ['{ArrowUp}', 'noon'],
      ['{End}', 'dawn'],
      ['{Home}', 'noon'],
    ];
    for (const [key, label] of steps) {
      await userEvent.keyboard(key);
      await select.updateComplete;
      expect([picked(select), focusedValue(select)], key).toEqual([idOf(label), idOf(label)]);
    }
  });

  it('keeps the picked option when it is picked again: Space, Home on the first, a click', async () => {
    const { select, changes } = await buttons(['mat', 'hat']);
    await focusControl(select);
    await userEvent.keyboard(' ');
    await select.updateComplete;
    expect(changes).toEqual([{ answers: { [ID]: idOf('mat') } }]);
    await userEvent.keyboard(' {Home}');
    await userEvent.click(chip(select, 0));
    await select.updateComplete;
    expect(picked(select)).toBe(idOf('mat'));
    expect(changes).toHaveLength(1);
  });

  it('has one tab stop, the picked option else the first, from both sides; a click picks', async () => {
    const { select, changes } = await buttons(['mat', 'hat', 'cap']);
    const after = document.createElement('button');
    after.textContent = 'after';
    document.body.append(after);
    const stops = () => radios(select).map((radio) => radio.tabIndex);
    expect(stops()).toEqual([0, -1, -1]);
    after.focus();
    await userEvent.tab({ shift: true });
    expect(focusedValue(select)).toBe(idOf('mat'));
    await userEvent.click(chip(select, 2));
    await select.updateComplete;
    expect(changes).toEqual([{ answers: { [ID]: idOf('cap') } }]);
    expect(stops()).toEqual([-1, -1, 0]);
    after.focus();
    await userEvent.tab({ shift: true });
    expect(focusedValue(select)).toBe(idOf('cap'));
    await focusControl(select);
    expect(focusedValue(select)).toBe(idOf('cap'));
    // A restored answer moves the stop too, without taking the focus.
    after.focus();
    select.setAnswers({ [ID]: idOf('hat') });
    await select.updateComplete;
    expect(stops()).toEqual([-1, 0, -1]);
    expect(document.activeElement).toBe(after);
  });

  it('shows the verdict on the tray (border style, icon, hidden word) and the solution after it; locked, the buttons stay', async () => {
    const { select } = await buttons(['mat', 'hat']);
    select.setAnswers({ [ID]: idOf('hat') });
    select.feedback = { slots: { [ID]: 'incorrect' }, group: 'incorrect' };
    select.solution = { [ID]: idOf('mat') };
    await select.updateComplete;
    const tray = control(select);
    expect(tray.dataset.verdict).toBe('incorrect');
    expect(getComputedStyle(tray).borderBlockStartStyle).toBe('dashed');
    expect(tray.getAttribute('aria-invalid')).toBe('true');
    expect(radios(select).map((radio) => radio.getAttribute('aria-describedby'))).toEqual([
      'verdict solution',
      'verdict solution',
    ]);
    expect(root(select).getElementById('verdict')?.textContent).toBe('Not yet');
    expect(root(select).querySelector('[part~="solution"] .astl-vh')?.textContent).toBe(
      'Correct answer: mat',
    );
    select.disabled = true;
    await select.updateComplete;
    expect(radios(select).map((radio) => [radio.disabled, radio.checked])).toEqual([
      [true, false],
      [true, true],
    ]);
    expect(control(select).dataset.verdict).toBe('incorrect');
    expect(root(select).querySelector('textarea')).toBeNull();
  });

  it('drops the verdict when the student picks another option', async () => {
    const { select } = await buttons(['mat', 'hat']);
    select.setAnswers({ [ID]: idOf('hat') });
    select.feedback = { slots: { [ID]: 'incorrect' }, group: 'incorrect' };
    await select.updateComplete;
    await focusControl(select);
    await userEvent.keyboard('{ArrowLeft}');
    await select.updateComplete;
    expect(select.feedback).toEqual({ slots: {}, group: null });
    expect(control(select).hasAttribute('aria-invalid')).toBe(false);
    expect(root(select).querySelector('.astl-verdict')).toBeNull();
  });

  it('marks the pick by shape, not by colour alone, and keeps the weight of the text around it', async () => {
    const { select } = await buttons(['mat', 'hat']);
    (select.closest('p') as HTMLElement).style.fontWeight = '700';
    select.setAnswers({ [ID]: idOf('hat') });
    await select.updateComplete;
    const [rest, pick] = [chip(select, 0), chip(select, 1)].map((el) => getComputedStyle(el));
    expect(rest?.boxShadow).toBe('none');
    expect(pick?.boxShadow).toMatch(/inset/);
    expect([rest?.fontWeight, pick?.fontWeight]).toEqual(['700', '700']);
  });

  it('shows the separator only where a look sets --astl-separator-display', async () => {
    const { select } = await buttons(['mat', 'hat', 'cap']);
    const separators = () =>
      [...root(select).querySelectorAll<HTMLElement>('[part~="separator"]')].map(
        (el) => el.getClientRects().length > 0,
      );
    expect(separators()).toEqual([false, false]);
    select.style.setProperty('--astl-separator-display', 'inline');
    expect(separators()).toEqual([true, true]);
    const [separator] = root(select).querySelectorAll('[part~="separator"]');
    expect([separator?.textContent, separator?.getAttribute('aria-hidden')]).toEqual(['/', 'true']);
  });

  it('wraps long options inside the tray, never wider than the line, every button at least 44px tall', async () => {
    const { select } = await buttons(LONG);
    const tray = control(select).getBoundingClientRect();
    const line = (select.closest('p') as HTMLElement).getBoundingClientRect();
    expect(tray.width).toBeLessThanOrEqual(line.width);
    for (const [i] of LONG.entries()) {
      const box = chip(select, i).getBoundingClientRect();
      expect(box.right).toBeLessThanOrEqual(tray.right);
      expect(box.height).toBeGreaterThanOrEqual(44);
    }
  });
});

describe('variants present, never grade', () => {
  it('take and give the same answers, at the same width whatever is picked', async () => {
    const dropdown = (await mount(CLASSES)).select;
    const search = (await mount(CLASSES, { attributes: ' variant="search"' })).select;
    const width = (select: SelectElement) => (root(select).querySelector('.box') as HTMLElement).offsetWidth;
    const rest = width(dropdown);
    expect(width(search)).toBe(rest);
    for (const label of CLASSES) {
      for (const select of [dropdown, search]) {
        select.setAnswers({ [ID]: idOf(label) });
        await select.updateComplete;
        expect(select.getAnswers(), label).toEqual({ [ID]: idOf(label) });
        expect(width(select), label).toBe(rest);
      }
    }
    // Locked, the answer is read-only text in the same place.
    for (const select of [dropdown, search]) {
      select.disabled = true;
      await select.updateComplete;
      expect(width(select)).toBe(rest);
    }
  });

  it('picking the same option by keyboard sends the same answer in every variant', async () => {
    const dropdown = await mount(CLASSES);
    await focusControl(dropdown.select);
    await userEvent.keyboard('mammal');
    document.body.replaceChildren();
    const search = await mount(CLASSES, { attributes: ' variant="search"' });
    await focusControl(search.select);
    await userEvent.keyboard('mam{ArrowDown}{Enter}');
    document.body.replaceChildren();
    const buttons = await mount(CLASSES, { attributes: ' variant="buttons"' });
    await focusControl(buttons.select);
    await userEvent.keyboard('{ArrowRight}'.repeat(MAMMAL));
    expect(search.changes.at(-1)).toEqual(dropdown.changes.at(-1));
    expect(buttons.changes.at(-1)).toEqual(dropdown.changes.at(-1));
    expect(search.changes.at(-1)).toEqual({ answers: { [ID]: idOf('mammal') } });
  });
});

describe('astl-select locked (review, handed in)', () => {
  it('shows the picked option read-only, with the verdict and the solution; no list, no picker', async () => {
    for (const attributes of ['', ' variant="search"']) {
      const { select } = await mount(['mammal', 'fish', 'bird'], { attributes });
      select.setAnswers({ [ID]: idOf('fish') });
      select.feedback = { slots: { [ID]: 'incorrect' }, group: 'incorrect' };
      select.solution = { [ID]: idOf('mammal') };
      select.disabled = true;
      await select.updateComplete;
      const field = control(select) as HTMLTextAreaElement;
      expect([field.localName, field.readOnly, field.value]).toEqual(['textarea', true, 'fish']);
      expect(field.getAttribute('aria-describedby')).toBe('verdict solution');
      expect(root(select).querySelector('select, input, [role="listbox"]')).toBeNull();
      const solution = root(select).querySelector('[part~="solution"]');
      expect(solution?.querySelector('.astl-vh')?.textContent).toBe('Correct answer: mammal');
      expect(solution?.querySelector(':scope > span[aria-hidden="true"]')?.textContent).toBe('mammal');
      document.body.replaceChildren();
    }
  });

  it('shows no solution next to a correct answer', async () => {
    const { select } = await mount(['mammal', 'fish']);
    select.setAnswers({ [ID]: idOf('mammal') });
    select.feedback = { slots: { [ID]: 'correct' }, group: 'correct' };
    select.solution = { [ID]: idOf('mammal') };
    select.disabled = true;
    await select.updateComplete;
    expect(root(select).querySelector('[part~="solution"]')).toBeNull();
    expect(getComputedStyle(control(select)).borderBlockStartStyle).toBe('solid');
  });
});

describe('astl-select, shuffle', () => {
  const texts = (select: SelectElement) =>
    [...(control(select) as HTMLSelectElement).options].slice(1).map((o) => o.textContent);

  it('keeps the view order without a seed or without the shuffle attribute', async () => {
    expect(texts((await mount(CLASSES, { attributes: ' shuffle' })).select)).toEqual(CLASSES);
    document.body.replaceChildren();
    expect(texts((await mount(CLASSES, { seed: 'attempt-1' })).select)).toEqual(CLASSES);
  });

  it('reorders the options per seed, stable for the same seed and element id', async () => {
    const orders = new Set<string>();
    for (const seed of ['s1', 's2', 's3', 's4']) {
      const first = texts((await mount(CLASSES, { attributes: ' shuffle', seed })).select);
      document.body.replaceChildren();
      const again = (await mount(CLASSES, { attributes: ' shuffle', seed })).select;
      expect(texts(again)).toEqual(first);
      expect([...first].sort()).toEqual(CLASSES);
      expect(again.slotIds).toEqual([ID]);
      orders.add(first.join());
      document.body.replaceChildren();
    }
    expect(orders.size).toBeGreaterThan(1);
  });
});

describe('one child tag, two parents', () => {
  it('the player keeps rich options in a choice and plain text options in a select', () => {
    const manifests = new Map<string, ComponentManifest>([
      [choiceManifest.tag, choiceManifest],
      [selectManifest.tag, selectManifest],
    ]);
    const view =
      '<astl-doc format="1" lang="en" dir="ltr"><astl-page id="kaaaaaaaaaaaaaaaa">' +
      '<astl-choice id="kbbbbbbbbbbbbbbbb" v="1"><astl-option id="kcccccccccccccccc">The <em>sea</em> otter</astl-option>' +
      '<astl-option id="kdddddddddddddddd" correct>Trout</astl-option></astl-choice>' +
      '<p>A trout is a <astl-select id="keeeeeeeeeeeeeeee" v="1"><astl-option id="kffffffffffffffff">mam<em>mal</em></astl-option>' +
      '<astl-option id="kgggggggggggggggg" correct>fish</astl-option></astl-select>.</p></astl-page></astl-doc>';
    const fragment = parseView(view, manifests);
    const options = (tag: string) =>
      [...fragment.querySelectorAll(`${tag} > astl-option`)].map((o) => [
        o.innerHTML,
        o.hasAttribute('correct'),
      ]);
    expect(options('astl-choice')).toEqual([
      ['The <em>sea</em> otter', false],
      ['Trout', false],
    ]);
    expect(options('astl-select')).toEqual([
      ['mammal', false],
      ['fish', false],
    ]);
  });
});

describe('astl-select parts and registration', () => {
  it('exposes exactly the parts of its manifest', async () => {
    const parts = new Set<string>();
    const collect = (select: SelectElement) => {
      for (const el of root(select).querySelectorAll('[part]')) parts.add(el.getAttribute('part') ?? '');
    };
    const search = (await mount(['mammal', 'fish'], { attributes: ' variant="search"' })).select;
    await focusControl(search);
    await userEvent.keyboard('{ArrowDown}');
    await search.updateComplete;
    collect(search);
    search.setAnswers({ [ID]: idOf('fish') });
    search.feedback = { slots: { [ID]: 'incorrect' }, group: 'incorrect' };
    search.solution = { [ID]: idOf('mammal') };
    search.disabled = true;
    await search.updateComplete;
    collect(search);
    collect((await mount(['mammal', 'fish'], { attributes: ' variant="buttons"' })).select);
    expect(parts).toEqual(new Set(selectManifest.cssParts));
  });

  it('registers with its manifest and complete catalogs', () => {
    expect(selectElement).toEqual({
      manifest: selectManifest,
      element: SelectElement,
      messages: selectUiMessages,
    });
    const [en, pl] = selectUiMessages as [MessageCatalog, MessageCatalog];
    expect(compareCatalogs(en, pl)).toEqual([]);
  });
});

describe('table-driven: datasets x states x themes, pl and en', () => {
  describeElementMatrix([selectElement], SELECT_DATASETS);
});
