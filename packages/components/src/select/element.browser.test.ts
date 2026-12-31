import {
  type ChangeDetail,
  type ComponentManifest,
  compareCatalogs,
  type ElementFeedback,
  type MessageCatalog,
  PlayerEvent,
  type SlotVerdict,
} from '@astl/core';
import { seededShuffle } from '@astl/player';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { cdp, userEvent } from 'vitest/browser';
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
import { mountPlayer, settle } from '../matrix/testing/player.js';
import { fixtureModels } from '../testing/models.js';
import { SelectElement, selectElement } from './element.js';
import { selectManifest } from './manifest.js';
import { selectUiMessages } from './ui-messages.js';

// Datasets: views of selects (opaque ids, no answers) with the answers, feedback and solution of each state.

interface SelectSpec {
  readonly options: readonly string[];
  /** Index of the correct option. */
  readonly correct: number;
  readonly variant?: 'dropdown' | 'search' | 'buttons';
  /** Dropdown: the browser's own select instead of the list. */
  readonly native?: boolean;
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
      // Search: typing changes the text, so the answer goes. List: type-ahead to an option with the correct one's first
      // letter (the next after the picked one), Enter picks it. Native select: type-ahead to the correct option.
      // Buttons: the next option.
      editKeys:
        spec.variant === 'search'
          ? 'x'
          : spec.variant === 'buttons'
            ? '{ArrowRight}'
            : spec.native
              ? (label[0] ?? '')
              : `${label[0] ?? ''}{Enter}`,
    });
    const attributes = `${spec.variant ? ` variant="${spec.variant}"` : ''}${spec.native ? ' native' : ''}${spec.shuffle ? ' shuffle' : ''}`;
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
  selectDataset('native select in a sentence', {
    markup: '<p>Wydra to {{select}}.</p>',
    selects: [{ options: ['ssak', 'ryba', 'ptak'], correct: 0, native: true }],
  }),
  selectDataset('native select next to the list, long options', {
    lang: 'en',
    markup: '<p>Photosynthesis is {{select}}.</p><p>The water cycle is {{select}}.</p>',
    selects: [
      { options: LONG, correct: 0, native: true },
      { options: LONG, correct: 2 },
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
    readonly dir?: 'ltr' | 'rtl';
    readonly locale?: string;
    readonly seed?: string | null;
    readonly theme?: 'light' | 'dark' | 'hc';
  } = {},
): Promise<Mounted> {
  const container = document.createElement('div');
  container.className = 'astl-test-canvas astl-theme';
  container.dataset.theme = options.theme ?? 'light';
  container.lang = options.lang ?? 'en';
  container.dir = options.dir ?? 'ltr';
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
/** The list's combobox, or the search's input (a combobox too). */
const combobox = (select: SelectElement) => root(select).querySelector('[role="combobox"]') as HTMLElement;
const optionsOf = (select: SelectElement) => [
  ...root(select).querySelectorAll<HTMLElement>('[role="option"]'),
];
const shown = (select: SelectElement) =>
  optionsOf(select)
    .filter((o) => o.getClientRects().length > 0)
    .map((o) => o.textContent);
const activeText = (select: SelectElement) => {
  const id = combobox(select).getAttribute('aria-activedescendant');
  return id === null ? null : root(select).getElementById(id)?.textContent;
};
const expanded = (select: SelectElement) => combobox(select).getAttribute('aria-expanded');
/** What the list's combobox shows: the picked option or "Choose...". */
const shownValue = (select: SelectElement) => (combobox(select).textContent ?? '').trim();

async function focusControl(select: SelectElement): Promise<void> {
  (document.body.querySelector('button') as HTMLButtonElement).focus();
  await tabInto(select);
}

/** Keys (`userEvent.keyboard` syntax), then the render. */
async function press(select: SelectElement, keys: string): Promise<void> {
  await userEvent.keyboard(keys);
  await select.updateComplete;
}

describe("astl-select, dropdown: a list in the components' style (the APG select-only combobox)", () => {
  it('Given a dropdown without native, Then a combobox named by its number shows "Choose…" in the UI language and controls a hidden listbox of the options in view order', async () => {
    const { select } = await mount(['mammal', 'fish', 'bird'], { locale: 'pl' });
    const before = select.innerHTML;
    const field = combobox(select);
    expect(root(select).querySelector('select')).toBeNull();
    expect([
      field.localName,
      field.tabIndex,
      field.getAttribute('aria-label'),
      expanded(select),
      field.lang,
    ]).toEqual(['div', 0, 'Wybór 1', 'false', 'en']);
    expect(field.hasAttribute('aria-activedescendant')).toBe(false);
    const placeholder = field.querySelector('.placeholder') as HTMLElement;
    expect([placeholder.textContent, placeholder.lang]).toEqual(['Wybierz…', 'pl']);
    expect(getComputedStyle(placeholder).color).not.toBe(getComputedStyle(field).color);
    const listbox = root(select).getElementById(field.getAttribute('aria-controls') ?? '') as HTMLElement;
    expect([listbox.getAttribute('role'), listbox.getAttribute('aria-label'), listbox.hidden]).toEqual([
      'listbox',
      'Wybór 1',
      true,
    ]);
    expect(optionsOf(select).map((o) => [o.textContent, o.getAttribute('aria-selected')])).toEqual([
      ['mammal', 'false'],
      ['fish', 'false'],
      ['bird', 'false'],
    ]);
    expect(select.slotIds).toEqual([ID]);
    expect(select.innerHTML).toBe(before);
    await expectNoSeriousViolations(document.body);
  });

  it('When the student presses Enter, Space, ArrowDown, ArrowUp or Alt+ArrowDown on the closed list, Then it opens without moving the visual focus: on the picked option, else on none', async () => {
    const { select, changes } = await mount(CLASSES);
    await focusControl(select);
    expect(root(select).activeElement).toBe(combobox(select));
    for (const key of ['{Enter}', ' ', '{ArrowDown}', '{ArrowUp}', '{Alt>}{ArrowDown}{/Alt}']) {
      await press(select, key);
      expect([expanded(select), activeText(select), shown(select).length], key).toEqual(['true', null, 12]);
      await press(select, '{Escape}');
      expect(expanded(select), key).toBe('false');
    }
    select.setAnswers({ [ID]: idOf('fish') });
    await select.updateComplete;
    await press(select, '{ArrowDown}');
    expect([expanded(select), activeText(select)]).toEqual(['true', 'fish']);
    expect(root(select).activeElement).toBe(combobox(select));
    expect(changes).toEqual([]);
  });

  it('When the list is open, Then the arrows move and stop at the ends, Home and End jump, PageDown and PageUp move ten options, the option in focus scrolls into view, and the focus stays on the combobox', async () => {
    const { select } = await mount(CLASSES);
    await focusControl(select);
    const inView = () => {
      const option = (
        root(select).querySelector('[role="option"][data-active]') as HTMLElement
      ).getBoundingClientRect();
      const list = (root(select).querySelector('[role="listbox"]') as HTMLElement).getBoundingClientRect();
      return option.top >= list.top - 1 && option.bottom <= list.bottom + 1;
    };
    const steps: [string, string][] = [
      ['{ArrowDown}{ArrowDown}', 'amphibian'],
      ['{ArrowDown}{ArrowDown}{ArrowUp}', 'arachnid'],
      ['{End}', 'worm'],
      ['{ArrowDown}', 'worm'],
      ['{Home}', 'amphibian'],
      ['{ArrowUp}', 'amphibian'],
      ['{PageDown}', 'sponge'],
      ['{PageDown}', 'worm'],
      ['{PageUp}', 'arachnid'],
      ['{PageUp}', 'amphibian'],
    ];
    for (const [keys, label] of steps) {
      await press(select, keys);
      expect([activeText(select), inView()], keys).toEqual([label, true]);
    }
    expect(root(select).activeElement).toBe(combobox(select));
    const active = root(select).querySelector('[role="option"][data-active]') as HTMLElement;
    expect(active.getAttribute('part')).toBe('option option-active');
    expect(getComputedStyle(active).outlineStyle).toBe('solid');
    // With no option in focus, ArrowUp goes to the last one; Home and End open a closed list on the ends.
    await press(select, '{Escape}{ArrowDown}{ArrowUp}');
    expect(activeText(select)).toBe('worm');
    await press(select, '{Escape}{Home}');
    expect([expanded(select), activeText(select)]).toEqual(['true', 'amphibian']);
    await press(select, '{Escape}{End}');
    expect([expanded(select), activeText(select)]).toEqual(['true', 'worm']);
  });

  it('When an option has the visual focus, Then Enter, Space and Alt+ArrowUp pick it and close the list; Escape closes it without picking', async () => {
    const { select, changes } = await mount(CLASSES);
    await focusControl(select);
    await press(select, '{ArrowDown}{ArrowDown}{Enter}');
    expect([expanded(select), shownValue(select), select.getAnswers()]).toEqual([
      'false',
      'amphibian',
      { [ID]: idOf('amphibian') },
    ]);
    await press(select, '{ArrowDown}{ArrowDown} ');
    expect([expanded(select), shownValue(select)]).toEqual(['false', 'arachnid']);
    await press(select, '{ArrowDown}{ArrowDown}{Alt>}{ArrowUp}{/Alt}');
    expect([expanded(select), shownValue(select)]).toEqual(['false', 'bird']);
    await press(select, '{ArrowDown}{ArrowDown}{Escape}');
    expect([expanded(select), shownValue(select)]).toEqual(['false', 'bird']);
    // With no option in focus, Enter only closes the list.
    select.setAnswers({ [ID]: '' });
    await select.updateComplete;
    await press(select, '{Enter}{Enter}');
    expect([expanded(select), shownValue(select), select.getAnswers()]).toEqual(['false', 'Choose…', {}]);
    expect(changes).toEqual(
      ['amphibian', 'arachnid', 'bird'].map((label) => ({ answers: { [ID]: idOf(label) } })),
    );
  });

  it('When the student presses Tab on the open list, Then the option in focus is picked and the focus moves on; leaving it another way picks nothing', async () => {
    const { select, changes } = await mount(CLASSES);
    const after = document.createElement('button');
    after.textContent = 'after';
    document.body.append(after);
    await focusControl(select);
    await press(select, '{ArrowDown}{ArrowDown}');
    await userEvent.tab();
    await select.updateComplete;
    expect([document.activeElement, expanded(select), shownValue(select)]).toEqual([
      after,
      'false',
      'amphibian',
    ]);
    await focusControl(select);
    await press(select, '{ArrowDown}{ArrowDown}');
    expect(activeText(select)).toBe('arachnid');
    await userEvent.click(after);
    await select.updateComplete;
    expect([expanded(select), shownValue(select)]).toEqual(['false', 'amphibian']);
    expect(changes).toEqual([{ answers: { [ID]: idOf('amphibian') } }]);
  });

  it('Given 12 options, When the student types "m", Then the list opens on "mammal" without picking it; "m" again moves on to "mollusc", "ar" typed together jumps to "arachnid", and after a pause typing starts over', async () => {
    const { select, changes } = await mount(CLASSES);
    await focusControl(select);
    await press(select, 'm');
    expect([expanded(select), activeText(select)]).toEqual(['true', 'mammal']);
    await press(select, 'm');
    expect(activeText(select)).toBe('mollusc');
    await press(select, 'm');
    expect(activeText(select)).toBe('mammal');
    await press(select, '{Escape}ar');
    expect([expanded(select), activeText(select)]).toEqual(['true', 'arachnid']);
    await press(select, 'a');
    expect(activeText(select)).toBe('arachnid');
    expect(changes).toEqual([]);
    await new Promise((resolve) => setTimeout(resolve, 1100));
    await press(select, 'a');
    expect(activeText(select)).toBe('amphibian');
    await press(select, '{Enter}');
    expect(select.getAnswers()).toEqual({ [ID]: idOf('amphibian') });
  });

  it('Given Polish options, When the student types "l", "Z", "O" or a key with "ż", Then the list jumps to "łoś", "żaba", "żółw" and "żaba": case and diacritics are ignored in the content language, as in the search', async () => {
    const { select } = await mount(ANIMALS_PL, { lang: 'pl' });
    await focusControl(select);
    await press(select, 'l');
    expect(activeText(select)).toBe('łoś');
    await press(select, 'Z');
    expect(activeText(select)).toBe('żaba');
    await press(select, 'O');
    expect(activeText(select)).toBe('żółw');
    combobox(select).dispatchEvent(new KeyboardEvent('keydown', { key: 'ż', bubbles: true, composed: true }));
    await select.updateComplete;
    expect(activeText(select)).toBe('żaba');
  });

  it('Given long options that start alike, When the student types the start of one with its spaces, Then Space goes on typing while an option starts so, and picks otherwise', async () => {
    const { select, changes } = await mount(LONG);
    await focusControl(select);
    await press(select, 'the process in which w');
    expect([expanded(select), activeText(select), changes]).toEqual(['true', LONG[2], []]);
    await press(select, ' ');
    expect([expanded(select), select.getAnswers()]).toEqual(['false', { [ID]: idOf(LONG[2] ?? '') }]);
  });

  it('When the student clicks the combobox, Then the list opens; a click on an option picks it and keeps the focus on the combobox; a click on the open combobox closes it', async () => {
    const { select, changes } = await mount(['mammal', 'fish', 'bird']);
    await userEvent.click(combobox(select));
    await select.updateComplete;
    expect([expanded(select), shown(select)]).toEqual(['true', ['mammal', 'fish', 'bird']]);
    expect(root(select).activeElement).toBe(combobox(select));
    await userEvent.click(optionsOf(select)[2] as HTMLElement);
    await select.updateComplete;
    expect([expanded(select), shownValue(select)]).toEqual(['false', 'bird']);
    expect(changes).toEqual([{ answers: { [ID]: idOf('bird') } }]);
    expect(root(select).activeElement).toBe(combobox(select));
    await userEvent.click(combobox(select));
    await select.updateComplete;
    expect([expanded(select), activeText(select)]).toEqual(['true', 'bird']);
    await userEvent.click(combobox(select));
    await select.updateComplete;
    expect(expanded(select)).toBe('false');
  });

  it('Then the picked option shows a check, bold text and aria-selected, the option in focus a ring and a fill; the parts name both states, and every option is a 44 px target', async () => {
    const { select } = await mount(['mammal', 'fish', 'bird']);
    select.setAnswers({ [ID]: idOf('fish') });
    await select.updateComplete;
    await focusControl(select);
    await press(select, '{ArrowDown}{ArrowDown}');
    const [mammal, fish, bird] = optionsOf(select) as [HTMLElement, HTMLElement, HTMLElement];
    expect(
      [mammal, fish, bird].map((o) => [o.getAttribute('part'), o.getAttribute('aria-selected')]),
    ).toEqual([
      ['option', 'false'],
      ['option option-picked', 'true'],
      ['option option-active', 'false'],
    ]);
    const check = (o: HTMLElement) => getComputedStyle(o.querySelector('.check') as Element).visibility;
    expect([check(mammal), check(fish), check(bird)]).toEqual(['hidden', 'visible', 'hidden']);
    expect([mammal, fish].map((o) => getComputedStyle(o).fontWeight)).toEqual(['400', '600']);
    expect(getComputedStyle(bird).outlineStyle).toBe('solid');
    expect(getComputedStyle(bird).backgroundColor).not.toBe(getComputedStyle(mammal).backgroundColor);
    for (const o of [mammal, fish, bird]) expect(o.getBoundingClientRect().height).toBeGreaterThanOrEqual(44);
    expect(combobox(select).getBoundingClientRect().height).toBeGreaterThanOrEqual(24);
  });

  it('In the high contrast theme, the picked option also shows the selected bar at its inline start', async () => {
    const { select } = await mount(['mammal', 'fish'], { theme: 'hc' });
    select.setAnswers({ [ID]: idOf('fish') });
    await select.updateComplete;
    await focusControl(select);
    await press(select, '{ArrowDown}');
    const [mammal, fish] = optionsOf(select) as [HTMLElement, HTMLElement];
    const bar = (o: HTMLElement) => getComputedStyle(o, '::before');
    expect(Number.parseFloat(bar(fish).inlineSize)).toBeGreaterThanOrEqual(5);
    expect(bar(fish).insetInlineStart).toBe('0px');
    expect(bar(mammal).content).toBe('none');
    expect(getComputedStyle(fish).fontWeight).toBe('600');
  });

  it('Under forced colours, the option in focus keeps its ring in the highlight colour and the picked one its check and bold text', async () => {
    await cdp().send('Emulation.setEmulatedMedia', {
      features: [{ name: 'forced-colors', value: 'active' }],
    });
    try {
      const { select } = await mount(['mammal', 'fish', 'bird']);
      select.setAnswers({ [ID]: idOf('fish') });
      await select.updateComplete;
      await focusControl(select);
      await press(select, '{ArrowDown}{ArrowDown}');
      expect(matchMedia('(forced-colors: active)').matches).toBe(true);
      const [, fish, bird] = optionsOf(select) as [HTMLElement, HTMLElement, HTMLElement];
      const highlight = document.createElement('span');
      highlight.style.color = 'Highlight';
      document.body.append(highlight);
      const ring = getComputedStyle(bird);
      expect([ring.outlineStyle, Number.parseFloat(ring.outlineWidth) >= 2, ring.outlineColor]).toEqual([
        'solid',
        true,
        getComputedStyle(highlight).color,
      ]);
      expect(getComputedStyle(fish.querySelector('.check') as Element).visibility).toBe('visible');
      expect(getComputedStyle(fish).fontWeight).toBe('600');
      expect(getComputedStyle(combobox(select)).outlineStyle).toBe('solid');
    } finally {
      await cdp().send('Emulation.setEmulatedMedia', { features: [] });
    }
  });

  it('Given short options (yes or no), Then it is as wide as the longest and keeps that width once one is picked; it shows "…" for "Choose…", the word kept for screen readers; a host keeps the word with --astl-select-choose: full', async () => {
    const { select } = await mount(['tak', 'nie'], { locale: 'pl' });
    const field = combobox(select);
    const placeholder = field.querySelector('[part~="placeholder"]') as HTMLElement;
    expect([...placeholder.querySelectorAll('[aria-hidden="true"]')].map((el) => el.textContent)).toEqual([
      '…',
    ]);
    expect(placeholder.querySelector('.astl-vh')?.textContent).toBe('Wybierz…');
    const size = Number.parseFloat(getComputedStyle(field).fontSize);
    const empty = field.getBoundingClientRect().width;
    select.setAnswers({ [ID]: idOf('nie') });
    await select.updateComplete;
    expect(field.getBoundingClientRect().width).toBe(empty);
    // The host's whole word: as wide as "Wybierz…" makes it, a good em wider than the options.
    select.style.setProperty('--astl-select-choose', 'full');
    select.setAnswers({ [ID]: '' });
    select.requestUpdate();
    await select.updateComplete;
    expect(shownValue(select)).toBe('Wybierz…');
    expect(field.getBoundingClientRect().width - empty).toBeGreaterThan(size);
  });

  it('Given a long option picked, Then the control wraps it in full, never wider than the line, and the full stop after the select follows its last line', async () => {
    const { select } = await mount(LONG);
    select.setAnswers({ [ID]: idOf(LONG[0] ?? '') });
    await select.updateComplete;
    const field = combobox(select);
    const line = (select.closest('p') as HTMLElement).getBoundingClientRect();
    expect(field.getBoundingClientRect().width).toBeLessThanOrEqual(line.width);
    expect(field.scrollWidth).toBeLessThanOrEqual(field.clientWidth);
    expect(shownValue(select)).toBe(LONG[0]);
    const words = document.createRange();
    words.selectNodeContents(field.querySelector('span') as Node);
    const bottoms = [...new Set([...words.getClientRects()].map((r) => Math.round(r.bottom)))];
    expect(bottoms.length).toBeGreaterThan(1);
    const stop = document.createRange();
    stop.selectNodeContents(select.nextSibling as Text);
    expect(Math.round(stop.getBoundingClientRect().bottom)).toBe(bottoms.at(-1));
  });

  it('In a right-to-left text, the list opens under the control, with the check at the inline start (right) and the chevron at the inline end (left)', async () => {
    const { select } = await mount(['כלב', 'חתול', 'דג'], { lang: 'he', dir: 'rtl' });
    select.setAnswers({ [ID]: idOf('חתול') });
    await select.updateComplete;
    await focusControl(select);
    await press(select, '{ArrowDown}');
    const field = combobox(select).getBoundingClientRect();
    const listbox = (root(select).querySelector('[role="listbox"]') as HTMLElement).getBoundingClientRect();
    expect(listbox.top).toBeGreaterThanOrEqual(field.bottom);
    expect(Math.abs(listbox.right - field.right)).toBeLessThanOrEqual(1);
    const picked = optionsOf(select)[1] as HTMLElement;
    const check = (picked.querySelector('.check') as Element).getBoundingClientRect();
    const label = (picked.querySelector('span') as Element).getBoundingClientRect();
    expect(check.left).toBeGreaterThanOrEqual(label.right - 1);
    const chevron = (root(select).querySelector('.indicator') as Element).getBoundingClientRect();
    expect(chevron.right).toBeLessThan(field.left + field.width / 2);
  });

  it('wires the APG select-only combobox: the option in focus is its active descendant while the list is open, aria-selected marks the picked option, and axe finds nothing serious', async () => {
    const { select } = await mount(['mammal', 'fish']);
    select.setAnswers({ [ID]: idOf('fish') });
    await select.updateComplete;
    await focusControl(select);
    await press(select, '{ArrowUp}');
    expect([expanded(select), activeText(select)]).toEqual(['true', 'fish']);
    await press(select, '{ArrowUp}');
    expect(activeText(select)).toBe('mammal');
    expect(optionsOf(select).map((o) => o.getAttribute('aria-selected'))).toEqual(['false', 'true']);
    await expectNoSeriousViolations(document.body);
    await press(select, '{Escape}');
    expect(combobox(select).hasAttribute('aria-activedescendant')).toBe(false);
  });

  it('shows the verdict on the control (border style, icon, hidden word) and drops it when another option is picked', async () => {
    const { select } = await mount(['mammal', 'fish', 'bird']);
    select.setAnswers({ [ID]: idOf('fish') });
    select.feedback = { slots: { [ID]: 'incorrect' }, group: 'incorrect' };
    await select.updateComplete;
    const field = combobox(select);
    expect(field.dataset.verdict).toBe('incorrect');
    expect(getComputedStyle(field).borderBlockStartStyle).toBe('dashed');
    expect([field.getAttribute('aria-invalid'), field.getAttribute('aria-describedby')]).toEqual([
      'true',
      'verdict',
    ]);
    await focusControl(select);
    await press(select, 'b{Enter}');
    expect(select.feedback).toEqual({ slots: {}, group: null });
    expect(combobox(select).hasAttribute('aria-invalid')).toBe(false);
  });

  it('shows answers set from outside without change events; an unknown id shows "Choose…" again', async () => {
    const { select, changes } = await mount(['mammal', 'fish', 'bird']);
    select.setAnswers({ [ID]: idOf('bird') });
    await select.updateComplete;
    expect(shownValue(select)).toBe('bird');
    select.setAnswers({ [ID]: 'kunknownoption00' });
    await select.updateComplete;
    expect([shownValue(select), select.getAnswers(), changes]).toEqual(['Choose…', {}, []]);
  });
});

describe('astl-select native (the system select)', () => {
  const system = (labels: readonly string[]) => mount(labels, { attributes: ' native' });

  it('Given native, Then it renders a native select: the placeholder, then the options in view order, named by its number', async () => {
    const { select } = await system(['mammal', 'fish', 'bird']);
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
    const { select, changes } = await system(['mammal', 'fish', 'bird']);
    await focusControl(select);
    expect(root(select).activeElement).toBe(control(select));
    await userEvent.keyboard('fi');
    await select.updateComplete;
    expect(select.getAnswers()).toEqual({ [ID]: idOf('fish') });
    expect(changes.at(-1)).toEqual({ answers: { [ID]: idOf('fish') } });
    expect(select.units()).toEqual({ answered: 1, total: 1 });
  });

  it('clears the answer when the placeholder is picked again', async () => {
    const { select, changes } = await system(['mammal', 'fish']);
    select.setAnswers({ [ID]: idOf('fish') });
    await select.updateComplete;
    await userEvent.selectOptions(control(select), '');
    expect(changes).toEqual([{ answers: { [ID]: '' } }]);
    expect(select.getAnswers()).toEqual({});
    expect(select.units()).toEqual({ answered: 0, total: 1 });
  });

  it('sets and clears answers without change events; an unknown id clears, as in a single choice', async () => {
    const { select, changes } = await system(['mammal', 'fish', 'bird']);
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
    const { select } = await system(['mammal', 'fish', 'bird']);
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

  it('Given native on the search or the buttons variant, Then nothing changes: native applies to the dropdown only', async () => {
    const search = (await mount(['mammal', 'fish'], { attributes: ' variant="search" native' })).select;
    expect([control(search).localName, control(search).getAttribute('role')]).toEqual(['input', 'combobox']);
    const buttons = (await mount(['mammal', 'fish'], { attributes: ' variant="buttons" native' })).select;
    expect(control(buttons).getAttribute('role')).toBe('radiogroup');
    expect(root(search).querySelector('select') ?? root(buttons).querySelector('select')).toBeNull();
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

  it('Given a long option picked and checked, Then it shows whole and wrapped, the full stop after its last line; with the focus the field types on one line again', async () => {
    const { select } = await search(LONG);
    select.setAnswers({ [ID]: idOf(LONG[0] ?? '') });
    await select.updateComplete;
    // Before a check the field keeps its one line and ellipsis.
    expect(root(select).querySelector('.shown')).toBeNull();
    select.feedback = { slots: { [ID]: 'correct' }, group: 'correct' };
    await select.updateComplete;
    const shownText = root(select).querySelector('.shown') as HTMLElement;
    expect(shownText.getAttribute('aria-hidden')).toBe('true');
    expect(shownText.textContent?.trim()).toBe(LONG[0]);
    const line = (select.closest('p') as HTMLElement).getBoundingClientRect();
    expect(shownText.getBoundingClientRect().width).toBeLessThanOrEqual(line.width);
    const words = document.createRange();
    words.selectNodeContents(shownText);
    const bottoms = [...new Set([...words.getClientRects()].map((r) => Math.round(r.bottom)))];
    expect(bottoms.length).toBeGreaterThan(1);
    const stop = document.createRange();
    stop.selectNodeContents(select.nextSibling as Text);
    expect(Math.round(stop.getBoundingClientRect().bottom)).toBe(bottoms.at(-1));
    // The field under it covers the same box and keeps the value for assistive technology.
    expect(input(select).value).toBe(LONG[0]);
    expect(getComputedStyle(input(select)).color).toBe('rgba(0, 0, 0, 0)');
    expect(Math.round(input(select).getBoundingClientRect().height)).toBe(
      Math.round(shownText.getBoundingClientRect().height),
    );
    await focusControl(select);
    expect(getComputedStyle(shownText).visibility).toBe('hidden');
    expect(getComputedStyle(input(select)).color).not.toBe('rgba(0, 0, 0, 0)');
    await userEvent.keyboard('{End}x');
    await select.updateComplete;
    expect(root(select).querySelector('.shown')).toBeNull();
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

  describe('on several rows', () => {
    const STATES = ['solid as ice', 'liquid', 'gas'];
    /** A layout, then the frame after it, in which the tray fits its rows, over. */
    const frames = async () => {
      for (let i = 0; i < 3; i++) await new Promise((resolve) => requestAnimationFrame(resolve));
    };
    const rectOf = (node: Text, from: number, to: number) => {
      const range = document.createRange();
      range.setStart(node, from);
      range.setEnd(node, to);
      return range.getBoundingClientRect();
    };
    /** The tray at rest: its rows, the room it leaves after the widest one, the full stop after it, the words before. */
    const measure = (select: SelectElement) => {
      const rtl = getComputedStyle(select).direction === 'rtl';
      const p = select.closest('p') as HTMLElement;
      const tray = control(select).getBoundingClientRect();
      const chips = STATES.map((_, i) => chip(select, i).getBoundingClientRect());
      const last = chips[chips.length - 1] as DOMRect;
      const before = select.previousSibling;
      const word = before instanceof Text ? before.data.trimEnd().length : 0;
      const stop = rectOf(select.nextSibling as Text, 0, 1);
      const left = Math.min(...chips.map((c) => c.left)) - tray.left;
      const right = tray.right - Math.max(...chips.map((c) => c.right));
      return {
        rows: new Set(chips.map((c) => Math.round(c.top))).size,
        // The same room on both sides of the widest row: what is left over at its end.
        spare: rtl ? left - right : right - left,
        stopAfterBox: rtl ? tray.left - stop.right : stop.left - tray.right,
        stopInLastRow: stop.top > last.top && stop.bottom < last.bottom,
        ownLine: word === 0 || rectOf(before as Text, word - 1, word).bottom <= tray.top + 1,
        inLine: rtl
          ? tray.left >= p.getBoundingClientRect().left
          : tray.right <= p.getBoundingClientRect().right,
        above: tray.top - p.getBoundingClientRect().top,
      };
    };
    const line = (select: SelectElement, px: number) => {
      (select.closest('.astl-test-canvas') as HTMLElement).style.inlineSize = `${px}px`;
    };
    /** The rows of a tray as wide as its line lets it be: a width of its own never adds one. */
    const rowsOfLine = (select: SelectElement) => {
      const box = control(select) as HTMLElement;
      const own = box.style.cssText;
      box.style.cssText = '';
      const { rows } = measure(select);
      box.style.cssText = own;
      return rows;
    };

    for (const dir of ['ltr', 'rtl'] as const) {
      it(`is as wide as its widest row, on a line of its own, the full stop beside the last row, at every width (${dir})`, async () => {
        const { select } = await mount(STATES, { attributes: ' variant="buttons"', dir });
        const seen = new Set<number>();
        for (let px = 180; px <= 460; px += 4) {
          line(select, px);
          await frames();
          const now = measure(select);
          seen.add(now.rows);
          expect(now.spare, `${px} px: room after the widest row`).toBeLessThanOrEqual(2);
          expect(now.inLine, `${px} px: inside its line`).toBe(true);
          expect(now.stopInLastRow, `${px} px: the full stop in the last row`).toBe(true);
          expect(now.stopAfterBox, `${px} px: the full stop right after the box`).toBeLessThan(6);
          expect(now.stopAfterBox, `${px} px: the full stop after the box`).toBeGreaterThan(-1);
          expect(now.ownLine || now.rows === 1, `${px} px: on a line of its own`).toBe(true);
          expect(now.rows, `${px} px: no more rows than its line makes`).toBe(rowsOfLine(select));
        }
        expect([...seen].sort()).toEqual([1, 2, 3]);
      });
    }

    it('has the full stop beside the last line of its last option, however long the options are', async () => {
      const long = ['a solid that keeps its shape', 'a liquid that takes the shape of its glass', 'a gas'];
      for (const labels of [long, long.toReversed()]) {
        const { select } = await buttons(labels);
        const text = chip(select, labels.length - 1).querySelector('span') as HTMLElement;
        for (const px of [180, 240, 320]) {
          line(select, px);
          await frames();
          const words = document.createRange();
          words.selectNodeContents(text);
          const last = [...words.getClientRects()].at(-1) as DOMRect;
          const stop = rectOf(select.nextSibling as Text, 0, 1);
          expect(Math.abs(stop.bottom - last.bottom), `${labels[2]}, ${px} px`).toBeLessThan(1);
        }
      }
    });

    it('leaves no empty line over it where it starts its paragraph, nor after a line break', async () => {
      const { select } = await buttons(STATES);
      const before = select.previousSibling as Text;
      line(select, 240);
      before.data = '';
      await frames();
      expect([measure(select).rows, measure(select).above < 10]).toEqual([2, true]);
      before.after(document.createElement('br'));
      before.data = 'Water is';
      select.requestUpdate();
      await select.updateComplete;
      const text = Number.parseFloat(getComputedStyle(select).lineHeight);
      expect([measure(select).rows, measure(select).above < text + 10]).toEqual([2, true]);
    });

    it('fits its rows again when it shows after it was hidden, in another place, and with larger text', async () => {
      const { select } = await buttons(STATES);
      const canvas = select.closest('.astl-test-canvas') as HTMLElement;
      const p = select.closest('p') as HTMLElement;
      const other = document.createElement('div');
      canvas.append(other);
      const expectFits = async (rows: number, at: string) => {
        await frames();
        const now = measure(select);
        expect([now.rows, rowsOfLine(select), now.stopInLastRow], at).toEqual([rows, rows, true]);
        expect(Math.abs(now.spare), at).toBeLessThanOrEqual(2);
      };
      canvas.style.display = 'none';
      line(select, 260);
      await frames();
      canvas.style.display = '';
      await expectFits(2, 'shown');
      other.style.inlineSize = '150px';
      other.append(p);
      await expectFits(3, 'in a narrower place');
      other.style.inlineSize = '260px';
      await expectFits(2, 'wider');
      p.style.fontSize = '32px';
      await expectFits(2, 'larger text in the same width');
      p.style.fontSize = '';
      await expectFits(2, 'text as before');
      other.style.inlineSize = '600px';
      await expectFits(1, 'one row');
    });
  });
});

describe('variants present, never grade', () => {
  it('take and give the same answers, at the same width whatever is picked', async () => {
    const dropdown = (await mount(CLASSES)).select;
    const native = (await mount(CLASSES, { attributes: ' native' })).select;
    const search = (await mount(CLASSES, { attributes: ' variant="search"' })).select;
    const width = (select: SelectElement) => (root(select).querySelector('.box') as HTMLElement).offsetWidth;
    const rest = width(dropdown);
    expect([width(native), width(search)]).toEqual([rest, rest]);
    for (const label of CLASSES) {
      for (const select of [dropdown, native, search]) {
        select.setAnswers({ [ID]: idOf(label) });
        await select.updateComplete;
        expect(select.getAnswers(), label).toEqual({ [ID]: idOf(label) });
        expect(width(select), label).toBe(rest);
      }
    }
    // Locked, the answer is read-only text in the same place.
    for (const select of [dropdown, native, search]) {
      select.disabled = true;
      await select.updateComplete;
      expect(width(select)).toBe(rest);
    }
  });

  it('picking the same option by keyboard sends the same answer in every variant, with and without native', async () => {
    const dropdown = await mount(CLASSES);
    await focusControl(dropdown.select);
    await userEvent.keyboard('mammal{Enter}');
    document.body.replaceChildren();
    const native = await mount(CLASSES, { attributes: ' native' });
    await focusControl(native.select);
    await userEvent.keyboard('mammal');
    document.body.replaceChildren();
    const search = await mount(CLASSES, { attributes: ' variant="search"' });
    await focusControl(search.select);
    await userEvent.keyboard('mam{ArrowDown}{Enter}');
    document.body.replaceChildren();
    const buttons = await mount(CLASSES, { attributes: ' variant="buttons"' });
    await focusControl(buttons.select);
    await userEvent.keyboard('{ArrowRight}'.repeat(MAMMAL));
    expect(dropdown.changes.at(-1)).toEqual({ answers: { [ID]: idOf('mammal') } });
    for (const other of [native, search, buttons])
      expect(other.changes.at(-1)).toEqual(dropdown.changes.at(-1));
  });
});

describe('astl-select, slashes (options in brackets, a radio group)', () => {
  const radios = (select: SelectElement) => [...root(select).querySelectorAll<HTMLInputElement>('input')];
  const picked = (select: SelectElement) => radios(select).find((radio) => radio.checked)?.value ?? null;
  const pick = (select: SelectElement, index: number) => radios(select)[index]?.labels?.[0] as HTMLElement;
  const slashes = (labels: readonly string[]) => mount(labels, { attributes: ' variant="slashes"' });

  it('prints "(mat / hat / cap)" as a radio group named by its number, brackets and slashes hidden from screen readers', async () => {
    const { select } = await slashes(['mat', 'hat', 'cap']);
    const group = control(select);
    expect([group.getAttribute('role'), group.getAttribute('aria-label')]).toEqual([
      'radiogroup',
      'Choice 1',
    ]);
    expect(group.textContent?.replace(/\s+/g, ' ').trim()).toBe('(mat / hat / cap)');
    expect(radios(select).map((radio) => radio.labels?.[0]?.textContent)).toEqual(['mat', 'hat', 'cap']);
    for (const mark of group.querySelectorAll('.bracket, .slash'))
      expect(mark.getAttribute('aria-hidden')).toBe('true');
    expect(picked(select)).toBeNull();
    await expectNoSeriousViolations(document.body);
  });

  it('Given "(Mars / Saturn / Venus)", When a keyboard student presses Tab, the right arrow twice and Space, Then the third is circled', async () => {
    const { select, changes } = await slashes(['Mars', 'Saturn', 'Venus']);
    await focusControl(select);
    await userEvent.keyboard('{ArrowRight}{ArrowRight} ');
    await select.updateComplete;
    expect(picked(select)).toBe(idOf('Venus'));
    expect(changes.at(-1)).toEqual({ answers: { [ID]: idOf('Venus') } });
    const circled = getComputedStyle(pick(select, 2));
    const plain = getComputedStyle(pick(select, 0));
    expect(circled.borderTopColor).not.toBe(plain.borderTopColor);
    expect(circled.borderTopLeftRadius).not.toBe('0px');
  });

  it('wraps between options, never inside one that fits its line, keeping the brackets and slashes with their options', async () => {
    const { select } = await slashes(['liquid water', 'steam over the pot', 'salt', 'sand']);
    const canvas = select.closest('.astl-test-canvas') as HTMLElement;
    /** Whether `mark` stands right beside `box`, within its height (on its last line when it wraps). */
    const beside = (mark: Element | undefined, box: Element) => {
      const m = mark?.getBoundingClientRect();
      const b = box.getBoundingClientRect();
      return m !== undefined && m.top >= b.top - 1 && m.bottom <= b.bottom + 1;
    };
    for (const width of ['600px', '320px', '160px']) {
      canvas.style.inlineSize = width;
      await select.updateComplete;
      // Each option with its bracket or slash is one piece of the line: never split.
      for (const end of control(select).querySelectorAll('.end'))
        expect(end.getClientRects(), `${width} ${end.textContent}`).toHaveLength(1);
      const [open, close] = [...control(select).querySelectorAll<HTMLElement>('.bracket')];
      expect(beside(open, pick(select, 0)), `${width} (`).toBe(true);
      expect(beside(close, pick(select, 3)), `${width} )`).toBe(true);
    }
    // At 320 px every option fits its line: none wraps inside, and the text wraps between them.
    canvas.style.inlineSize = '320px';
    await select.updateComplete;
    const lineHeight = (i: number) => pick(select, i).getBoundingClientRect().height;
    for (let i = 0; i < 4; i++) expect(lineHeight(i), `option ${i}`).toBeLessThan(2 * lineHeight(2));
    const tops = new Set([0, 1, 2, 3].map((i) => Math.round(pick(select, i).getBoundingClientRect().top)));
    expect(tops.size).toBeGreaterThan(1);
  });

  it('shows the verdict in the edge of the whole group, as a field in the text does', async () => {
    const { select } = await slashes(['mat', 'hat']);
    select.setAnswers({ [ID]: idOf('hat') });
    select.feedback = { slots: { [ID]: 'incorrect' }, group: 'incorrect' };
    select.solution = { [ID]: idOf('mat') };
    await select.updateComplete;
    expect(control(select).dataset.verdict).toBe('incorrect');
    expect(getComputedStyle(control(select)).borderTopStyle).toBe('dashed');
    expect(root(select).querySelector('[part~="solution"]')?.textContent).toContain('mat');
  });
});

describe('astl-select locked (review, handed in)', () => {
  it('shows the picked option read-only, with the verdict and the solution; no list, no picker', async () => {
    for (const attributes of ['', ' native', ' variant="search"']) {
      const { select } = await mount(['mammal', 'fish', 'bird'], { attributes });
      select.setAnswers({ [ID]: idOf('fish') });
      select.feedback = { slots: { [ID]: 'incorrect' }, group: 'incorrect' };
      select.solution = { [ID]: idOf('mammal') };
      select.disabled = true;
      await select.updateComplete;
      const field = control(select) as HTMLTextAreaElement;
      expect([field.localName, field.readOnly, field.value]).toEqual(['textarea', true, 'fish']);
      expect(field.getAttribute('aria-describedby')).toBe('verdict solution');
      expect(root(select).querySelector('select, input, [role="combobox"], [role="listbox"]')).toBeNull();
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

describe('astl-select worked example', () => {
  it('Given example naming an option, Then every variant shows it by hand, says "Example: fish" and holds no answer', async () => {
    for (const variant of ['', ' native', ' variant="search"', ' variant="buttons"']) {
      const { select, changes } = await mount(['mammal', 'fish', 'bird'], {
        attributes: `${variant} example="${idOf('fish')}"`,
      });
      expect(
        root(select).querySelector('select, input, textarea, [role="combobox"], [role="listbox"]'),
      ).toBeNull();
      const example = root(select).querySelector('[part~="example"]') as HTMLElement;
      expect(example.textContent).toBe('fish');
      expect(example.getAttribute('aria-hidden')).toBe('true');
      expect(root(select).querySelector('.astl-vh')?.textContent).toBe('Example: fish');
      expect(getComputedStyle(example).fontFamily).toContain('cursive');
      expect(select.slotIds).toEqual([]);
      select.setAnswers({ [ID]: idOf('bird') });
      await select.updateComplete;
      expect(select.getAnswers()).toEqual({});
      expect(select.units()).toEqual({ answered: 0, total: 0 });
      expect(example.textContent).toBe('fish');
      expect(changes).toEqual([]);
      document.body.replaceChildren();
    }
  });

  it('Given a button before and after an example, When the student presses Tab, Then the focus skips the example', async () => {
    await mount(['mammal', 'fish'], { attributes: ` example="${idOf('fish')}"` });
    const after = document.createElement('button');
    after.textContent = 'after';
    document.body.append(after);
    (document.body.querySelector('button') as HTMLButtonElement).focus();
    await userEvent.tab();
    expect(document.activeElement).toBe(after);
  });

  it('has no serious accessibility violations in every theme', async () => {
    for (const theme of ['light', 'dark', 'hc'] as const) {
      await mount(['mammal', 'fish'], { attributes: ` example="${idOf('fish')}"`, theme, locale: 'pl' });
      await expectNoSeriousViolations(document.body);
      document.body.replaceChildren();
    }
  });
});

describe('astl-select, shuffle', () => {
  const texts = (select: SelectElement) => optionsOf(select).map((o) => o.textContent);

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
      for (const el of root(select).querySelectorAll('[part]'))
        for (const name of (el.getAttribute('part') ?? '').split(/\s+/)) parts.add(name);
    };
    // The list, nothing picked yet: its "Choose...".
    collect((await mount(['mammal', 'fish'])).select);
    // The list, open: an option in focus, another picked.
    const list = (await mount(['mammal', 'fish'])).select;
    list.setAnswers({ [ID]: idOf('fish') });
    await list.updateComplete;
    await focusControl(list);
    await press(list, '{ArrowUp}{ArrowUp}');
    collect(list);
    collect((await mount(['mammal', 'fish'], { attributes: ' native' })).select);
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
    collect((await mount(['mammal', 'fish'], { attributes: ' variant="slashes"' })).select);
    // A worked example: the option it shows.
    collect((await mount(['mammal', 'fish'], { attributes: ` example="${idOf('fish')}"` })).select);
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

describe('the parts from outside', () => {
  /** A stylesheet in the document, as a host page adds one. */
  function hostStyle(css: string): HTMLStyleElement {
    const style = document.createElement('style');
    style.textContent = css;
    document.head.append(style);
    return style;
  }

  it("Given a select in a scope of the host's own, Then host CSS restyles the listbox and every state of its options through ::part()", async () => {
    const style = hostStyle(`
      astl-select::part(listbox) { padding-block: 5px; }
      astl-select::part(option) { letter-spacing: 1px; }
      astl-select::part(option-active) { letter-spacing: 2px; }
      astl-select::part(option-picked) { letter-spacing: 3px; }
    `);
    try {
      const { select } = await mount(['mammal', 'fish', 'bird']);
      select.setAnswers({ [ID]: idOf('fish') });
      await select.updateComplete;
      await focusControl(select);
      await press(select, '{ArrowDown}{ArrowDown}');
      const listbox = root(select).querySelector('[role="listbox"]') as HTMLElement;
      expect(getComputedStyle(listbox).paddingBlockStart).toBe('5px');
      expect(optionsOf(select).map((o) => getComputedStyle(o).letterSpacing)).toEqual(['1px', '3px', '2px']);
    } finally {
      style.remove();
    }
  });

  it("Given selects in a player, Then host CSS cannot reach their parts (the player mounts them in its own shadow root), and a look's parts can", async () => {
    const style = hostStyle(`
      astl-select::part(listbox) { padding-block: 5px; }
      astl-select::part(option-active) { letter-spacing: 2px; }
    `);
    try {
      const model = (await fixtureModels()).find((m) => m.name === 'select-looks');
      if (model === undefined) throw new Error('no fixture select-looks');
      const mounted = await mountPlayer(model, { locale: 'en', theme: 'light', width: 768 });
      const [notebook, playful] = [...mounted.elements.values()] as SelectElement[];
      const open = async (select: SelectElement) => {
        combobox(select).focus();
        await press(select, '{ArrowDown}{ArrowDown}');
        await settle(mounted);
        const listbox = getComputedStyle(root(select).querySelector('[role="listbox"]') as HTMLElement);
        const active = getComputedStyle(root(select).querySelector('[part~="option-active"]') as HTMLElement);
        return {
          padding: listbox.paddingBlockStart,
          shadow: listbox.boxShadow,
          spacing: active.letterSpacing,
          radius: active.borderStartStartRadius,
        };
      };
      // The document's notebook look leaves the list as drawn; the playful one lifts it and rounds the option in focus.
      expect(await open(notebook as SelectElement)).toEqual({
        padding: '0px',
        shadow: 'none',
        spacing: 'normal',
        radius: '0px',
      });
      expect(await open(playful as SelectElement)).toEqual({
        padding: '0px',
        shadow: expect.stringMatching(/0px 3px 0px/),
        spacing: 'normal',
        radius: '6px',
      });
    } finally {
      style.remove();
    }
  });
});

describe('table-driven: datasets x states x themes, pl and en', () => {
  describeElementMatrix([selectElement], SELECT_DATASETS);
});
