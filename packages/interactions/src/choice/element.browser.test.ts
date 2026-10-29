import {
  type ChangeDetail,
  compareCatalogs,
  createI18n,
  type ElementContext,
  type MessageCatalog,
  PlayerEvent,
} from '@astrolabe/core';
import { playerMessages } from '@astrolabe/player';
import axe from 'axe-core';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import {
  CHOICE_DATASETS,
  describeElementMatrix,
  mountDataset,
  settle,
} from '../../../player/src/testing/index.js';
import { ChoiceElement, choiceElement } from './element.js';
import { choiceManifest } from './manifest.js';
import { choiceMessages } from './messages.js';

const ID = 'kx91qwertyuiopas';
const A = 'ka0bqwertyuiopas';
const B = 'k55cqwertyuiopas';
const C = 'kr2mqwertyuiopas';

const view = (attributes = '') =>
  `<astl-choice id="${ID}" v="1"${attributes}><astl-prompt>Które zwierzęta są <em>ssakami</em>?</astl-prompt>` +
  `<astl-option id="${A}">Wydra</astl-option><astl-option id="${B}">Pstrąg</astl-option>` +
  `<astl-option id="${C}">Kret</astl-option></astl-choice>`;

beforeAll(() => {
  customElements.define(choiceManifest.tag, ChoiceElement);
});

afterEach(() => {
  document.body.replaceChildren();
});

function polish(overrides: Partial<ElementContext> = {}): ElementContext {
  const i18n = createI18n({ catalogs: [...playerMessages, ...choiceMessages] });
  return {
    locale: 'pl',
    t: (key, params) => {
      const own = i18n.t('pl', 'astl.choice', key, params);
      return own === key ? i18n.t('pl', 'astl.player', key, params) : own;
    },
    announce: () => {},
    number: 0,
    seed: null,
    ...overrides,
  };
}

async function mount(markup: string, context: ElementContext | null = polish()): Promise<ChoiceElement> {
  const host = document.createElement('div');
  host.lang = 'pl';
  host.innerHTML = markup;
  const choice = host.querySelector('astl-choice') as ChoiceElement;
  if (context) choice.attach(context);
  document.body.append(host);
  await choice.updateComplete;
  return choice;
}

const root = (choice: ChoiceElement) => choice.shadowRoot as ShadowRoot;
const inputs = (choice: ChoiceElement) => [...root(choice).querySelectorAll<HTMLInputElement>('input')];
const optionTexts = (choice: ChoiceElement) =>
  [...root(choice).querySelectorAll<HTMLSlotElement>('slot[data-option]')].map((slot) =>
    slot
      .assignedNodes()
      .map((n) => n.textContent)
      .join(''),
  );

function changes(choice: ChoiceElement): ChangeDetail[] {
  const seen: ChangeDetail[] = [];
  choice.addEventListener(PlayerEvent.change, (e) => seen.push((e as CustomEvent<ChangeDetail>).detail));
  return seen;
}

describe('astl-choice, single answer', () => {
  it('slots the prompt into the legend and each option into a label with a radio', async () => {
    const choice = await mount(view());
    const before = choice.innerHTML;
    const legend = root(choice).querySelector('legend') as HTMLLegendElement;
    const promptSlot = legend.querySelector('slot') as HTMLSlotElement;
    expect(promptSlot.assignedElements().map((el) => el.localName)).toEqual(['astl-prompt']);
    expect(legend.querySelector('.hint')?.textContent).toBe('Wybierz jedną odpowiedź');
    expect(inputs(choice).map((i) => i.type)).toEqual(['radio', 'radio', 'radio']);
    expect(optionTexts(choice)).toEqual(['Wydra', 'Pstrąg', 'Kret']);
    expect(choice.slotIds).toEqual([ID]);
    // Manual slot assignment leaves the view's light DOM as it was.
    expect(choice.innerHTML).toBe(before);
  });

  it('works with the keyboard: Tab into the group, Space, arrows', async () => {
    const choice = await mount(view());
    const seen = changes(choice);
    await userEvent.tab();
    const [first, second, third] = inputs(choice);
    expect(root(choice).activeElement).toBe(first);
    await userEvent.keyboard(' ');
    expect(first?.checked).toBe(true);
    expect(seen.at(-1)).toEqual({ answers: { [ID]: A } });
    await userEvent.keyboard('{ArrowDown}');
    expect(second?.checked).toBe(true);
    expect(root(choice).activeElement).toBe(second);
    await userEvent.keyboard('{ArrowDown}');
    expect(third?.checked).toBe(true);
    expect(seen.at(-1)).toEqual({ answers: { [ID]: C } });
    expect(choice.getAnswers()).toEqual({ [ID]: C });
    expect(choice.units()).toEqual({ answered: 1, total: 1 });
  });

  it('selects by clicking the option text', async () => {
    const choice = await mount(view());
    await userEvent.click(choice.querySelector(`astl-option[id="${B}"]`) as HTMLElement);
    expect(choice.getAnswers()).toEqual({ [ID]: B });
  });

  it('sets and clears answers without change events', async () => {
    const choice = await mount(view());
    const seen = changes(choice);
    choice.setAnswers({ [ID]: B });
    await choice.updateComplete;
    expect(inputs(choice).map((i) => i.checked)).toEqual([false, true, false]);
    choice.setAnswers({ [ID]: 'kunknownoption00' });
    await choice.updateComplete;
    expect(choice.getAnswers()).toEqual({});
    choice.setAnswers({ [ID]: C });
    choice.setAnswers({ [ID]: '' });
    await choice.updateComplete;
    expect(inputs(choice).some((i) => i.checked)).toBe(false);
    expect(seen).toEqual([]);
  });

  it('shows the group verdict line and the verdict on the picked option', async () => {
    const choice = await mount(view());
    choice.setAnswers({ [ID]: B });
    choice.feedback = { slots: { [ID]: 'incorrect' }, group: 'incorrect' };
    await choice.updateComplete;
    const line = root(choice).querySelector('.group-verdict') as HTMLElement;
    expect(line.getAttribute('part')).toBe('verdict');
    expect(line.textContent?.trim()).toBe('Jeszcze nie');
    expect(line.querySelector('svg')).not.toBeNull();
    const options = [...root(choice).querySelectorAll<HTMLElement>('.option')];
    expect(options.map((o) => o.dataset.verdict ?? null)).toEqual([null, 'incorrect', null]);
    expect(getComputedStyle(options[1] as HTMLElement).borderBlockStartStyle).toBe('dashed');
    expect(inputs(choice)[1]?.getAttribute('aria-describedby')).toBe('verdict-1');
    expect(root(choice).getElementById('verdict-1')?.textContent).toBe('Jeszcze nie');

    await userEvent.click(inputs(choice)[0] as HTMLInputElement);
    expect(choice.feedback).toEqual({ slots: {}, group: null });
    await choice.updateComplete;
    expect(root(choice).querySelector('.group-verdict')).toBeNull();
  });

  it('marks the correct option when the solution is shown, and disables the radios', async () => {
    const choice = await mount(view());
    choice.setAnswers({ [ID]: B });
    choice.solution = { [ID]: A };
    choice.disabled = true;
    await choice.updateComplete;
    const marks = [...root(choice).querySelectorAll('.option')].map(
      (o) => o.querySelector('[part="solution"]')?.textContent?.trim() ?? null,
    );
    expect(marks).toEqual(['poprawna odpowiedź', null, null]);
    expect(inputs(choice)[0]?.getAttribute('aria-describedby')).toBe('solution-0');
    expect(inputs(choice).every((i) => i.disabled)).toBe(true);
    const seen = changes(choice);
    await userEvent.click(choice.querySelector(`astl-option[id="${C}"]`) as HTMLElement);
    expect(choice.getAnswers()).toEqual({ [ID]: B });
    expect(seen).toEqual([]);
  });
});

describe('astl-choice, multiple answers', () => {
  it('uses checkboxes, one flag slot per option, toggled with Tab and Space', async () => {
    const choice = await mount(view(' multiple'));
    const seen = changes(choice);
    expect(inputs(choice).map((i) => i.type)).toEqual(['checkbox', 'checkbox', 'checkbox']);
    expect(choice.slotIds).toEqual([A, B, C]);
    expect(root(choice).querySelector('.hint')?.textContent).toBe('Wybierz wszystkie poprawne odpowiedzi');
    await userEvent.tab();
    await userEvent.keyboard(' ');
    await userEvent.tab();
    await userEvent.tab();
    await userEvent.keyboard(' ');
    expect(choice.getAnswers()).toEqual({ [A]: 'true', [C]: 'true' });
    expect(seen).toEqual([{ answers: { [A]: 'true' } }, { answers: { [C]: 'true' } }]);
    await userEvent.keyboard(' ');
    expect(seen.at(-1)).toEqual({ answers: { [C]: '' } });
    expect(choice.getAnswers()).toEqual({ [A]: 'true' });
    expect(choice.units()).toEqual({ answered: 1, total: 1 });
  });

  it('sets flags and shows per-option verdicts, the group verdict and the solution', async () => {
    const choice = await mount(view(' multiple'));
    choice.setAnswers({ [A]: 'true', [B]: 'true', kunknownoption00: 'true' });
    await choice.updateComplete;
    expect(choice.getAnswers()).toEqual({ [A]: 'true', [B]: 'true' });
    choice.setAnswers({ [B]: '' });
    choice.setAnswers({ [B]: 'true' });
    choice.feedback = { slots: { [A]: 'correct', [B]: 'incorrect' }, group: 'partial' };
    choice.solution = { [A]: 'true', [C]: 'true' };
    await choice.updateComplete;
    const options = [...root(choice).querySelectorAll<HTMLElement>('.option')];
    expect(options.map((o) => o.dataset.verdict ?? null)).toEqual(['correct', 'incorrect', null]);
    expect(options.map((o) => o.hasAttribute('data-solution'))).toEqual([true, false, true]);
    expect(root(choice).querySelector('.group-verdict')?.textContent?.trim()).toBe('Częściowo dobrze');
    expect(getComputedStyle(options[0] as HTMLElement).borderBlockStartStyle).toBe('solid');
    const parts = new Set([...root(choice).querySelectorAll('[part]')].map((el) => el.getAttribute('part')));
    expect(parts).toEqual(new Set(choiceManifest.cssParts));
  });
});

describe('astl-choice, shuffle', () => {
  it('keeps the view order without a seed or without the shuffle attribute', async () => {
    expect(optionTexts(await mount(view(' shuffle')))).toEqual(['Wydra', 'Pstrąg', 'Kret']);
    document.body.replaceChildren();
    expect(optionTexts(await mount(view(), polish({ seed: 'attempt-1' })))).toEqual([
      'Wydra',
      'Pstrąg',
      'Kret',
    ]);
  });

  it('reorders options per seed, stable for the same seed and element id', async () => {
    const orders = new Map<string, string>();
    for (const seed of ['s1', 's2', 's3', 's4', 's5', 's6']) {
      const first = optionTexts(await mount(view(' shuffle multiple'), polish({ seed })));
      document.body.replaceChildren();
      const again = await mount(view(' shuffle multiple'), polish({ seed }));
      expect(optionTexts(again)).toEqual(first);
      expect([...first].sort()).toEqual(['Kret', 'Pstrąg', 'Wydra']);
      // Slot ids follow the rendered (reading) order.
      const ids = { Wydra: A, Pstrąg: B, Kret: C } as Record<string, string>;
      expect(again.slotIds).toEqual(first.map((text) => ids[text]));
      document.body.replaceChildren();
      orders.set(seed, first.join(','));
    }
    expect(new Set(orders.values()).size).toBeGreaterThan(1);
  });
});

describe('astl-choice, accessibility and registration', () => {
  it('has no serious accessibility violations', async () => {
    const choice = await mount(view(' multiple'));
    choice.setAnswers({ [A]: 'true', [B]: 'true' });
    choice.feedback = { slots: { [A]: 'correct', [B]: 'incorrect' }, group: 'partial' };
    choice.solution = { [A]: 'true', [C]: 'true' };
    await choice.updateComplete;
    const results = await axe.run(document.body, { resultTypes: ['violations'] });
    const serious = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
    expect(serious.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
  });

  it('names each control by its slotted option text and the group by the prompt', async () => {
    const choice = await mount(view());
    const [first, second] = inputs(choice);
    expect(page.getByRole('radio', { name: 'Wydra' }).element()).toBe(first);
    expect(page.getByRole('radio', { name: 'Pstrąg' }).element()).toBe(second);
    expect(page.getByRole('group', { name: /Które zwierzęta są ssakami\?/ }).element()).toBe(
      root(choice).querySelector('fieldset'),
    );
  });

  it('registers with its manifest and complete catalogs', () => {
    expect(choiceElement).toEqual({
      manifest: choiceManifest,
      element: ChoiceElement,
      messages: choiceMessages,
    });
    const [en, pl] = choiceMessages as [MessageCatalog, MessageCatalog];
    expect(compareCatalogs(en, pl)).toEqual([]);
  });
});

describe('astl-choice locked and selected', () => {
  it('paints locked controls at full contrast and marks selection with a bar and bold text in hc', async () => {
    const dataset = CHOICE_DATASETS.find((d) => d.name === 'multiple') as (typeof CHOICE_DATASETS)[number];
    const mounted = await mountDataset(dataset, {
      registrations: [choiceElement],
      locale: 'pl',
      theme: 'hc',
    });
    const [choice] = mounted.elements;
    const [cased] = dataset.elements;
    if (choice === undefined || cased === undefined) throw new Error('no choice');
    const picked = cased.slotIds[0] as string;
    choice.setAnswers({ [picked]: 'true' });
    choice.disabled = true;
    await settle(mounted.elements);
    const root = choice.shadowRoot as ShadowRoot;
    const style = (el: Element | null, pseudo?: string) => getComputedStyle(el as Element, pseudo);
    const checked = root.querySelector('input:checked');
    const unchecked = root.querySelector('input:not(:checked)');
    expect([style(checked).backgroundColor, style(checked).borderBlockStartColor]).toEqual([
      'rgb(0, 0, 0)',
      'rgb(0, 0, 0)',
    ]);
    expect([style(unchecked).backgroundColor, style(unchecked).borderBlockStartColor]).toEqual([
      'rgb(255, 255, 255)',
      'rgb(0, 0, 0)',
    ]);
    expect((checked as HTMLInputElement).disabled).toBe(true);
    const selected = root.querySelector('[part~="option"][data-selected]');
    const other = root.querySelector('[part~="option"]:not([data-selected])');
    expect([style(selected, '::before').inlineSize, style(selected).borderBlockStartStyle]).toEqual([
      '6px',
      'solid',
    ]);
    expect(style(other, '::before').content).toBe('none');
    expect(style(selected?.querySelector('.text') ?? null).fontWeight).toBe('700');
  });

  it('shows one indicator on a correct pick: its verdict, not also the solution mark', async () => {
    const choice = await mount(view(' multiple'));
    choice.setAnswers({ [A]: 'true', [B]: 'true' });
    choice.feedback = { slots: { [A]: 'correct', [B]: 'incorrect' }, group: 'partial' };
    choice.solution = { [A]: 'true', [C]: 'true' };
    await choice.updateComplete;
    const rows = [...root(choice).querySelectorAll<HTMLElement>('[part~="option"]')];
    expect(
      rows.map((row) => [row.querySelector('[part~="solution"]') !== null, row.dataset.verdict ?? null]),
    ).toEqual([
      [false, 'correct'],
      [false, 'incorrect'],
      [true, null],
    ]);
  });
});

describe('table-driven: datasets x states x themes, pl and en', () => {
  describeElementMatrix([choiceElement], CHOICE_DATASETS);
});
