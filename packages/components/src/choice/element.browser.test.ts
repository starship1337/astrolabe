import {
  type ChangeDetail,
  compareCatalogs,
  createI18n,
  type ElementContext,
  type MessageCatalog,
  PlayerEvent,
} from '@astl/core';
import { playerMessages } from '@astl/player';
import axe from 'axe-core';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import {
  CHOICE_DATASETS,
  describeElementMatrix,
  installTokens,
  mountDataset,
  settle,
} from '../../../player/src/testing/index.js';
import { ChoiceElement, choiceElement } from './element.js';
import { choiceManifest } from './manifest.js';
import { choiceUiMessages } from './ui-messages.js';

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
  const i18n = createI18n({ catalogs: [...playerMessages, ...choiceUiMessages] });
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
    expect(legend.querySelector('.hint')?.textContent).toBe('Wybierz jedną odpowiedź.');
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
    expect(marks).toEqual(['Poprawna odpowiedź', null, null]);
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
    expect(root(choice).querySelector('.hint')?.textContent).toBe('Wybierz wszystkie poprawne odpowiedzi.');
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
    // The letter is a lettered variant's (row, grid): the list shows every other part.
    expect(parts).toEqual(new Set(choiceManifest.cssParts.filter((part) => part !== 'letter')));
    const row = await mount(view(' variant="row"'));
    expect(root(row).querySelectorAll('[part="letter"]')).toHaveLength(3);
  });
});

/** Three frames: a resize is observed after a frame's layout, and its width applies in the next frame's callbacks. */
const frames = async (element: ChoiceElement) => {
  for (let i = 0; i < 3; i++) await new Promise<void>((done) => requestAnimationFrame(() => done()));
  await element.updateComplete;
};

describe('astl-choice, lettered (row and grid)', () => {
  const four = (attributes: string) =>
    view(attributes).replace(
      '</astl-choice>',
      '<astl-option id="kz7wqwertyuiopas">Bóbr</astl-option></astl-choice>',
    );
  const letters = (choice: ChoiceElement) =>
    [...root(choice).querySelectorAll<HTMLElement>('.letter')].map((letter) => letter.textContent);
  const boxes = (choice: ChoiceElement) =>
    [...root(choice).querySelectorAll<HTMLElement>('.option')].map((o) => o.getBoundingClientRect());

  it('letters the options in their shown order, in the name each is read by, round for one answer and square for several', async () => {
    const row = await mount(four(' variant="row"'));
    expect(letters(row)).toEqual(['A', 'B', 'C', 'D']);
    const [first] = inputs(row);
    // The letter is part of the label, before the option's text ("A Wydra"); the native radio stays, visually hidden,
    // for the keyboard.
    const label = first?.labels?.[0];
    expect(label?.querySelector('.letter')?.textContent).toBe('A');
    expect(label?.querySelector('.letter + .text slot')).not.toBeNull();
    expect(first?.classList.contains('astl-vh')).toBe(true);
    const round = getComputedStyle(root(row).querySelector('.letter') as HTMLElement);
    expect(round.borderTopLeftRadius).toBe('50%');
    expect(Number.parseFloat(round.width)).toBeCloseTo(Number.parseFloat(round.height), 1);
    const several = await mount(four(' variant="grid" multiple'));
    const square = getComputedStyle(root(several).querySelector('.letter') as HTMLElement);
    expect(square.borderTopLeftRadius).not.toBe('50%');
  });

  it('fills the picked letter, and keeps a row on one line that wraps when narrow', async () => {
    installTokens();
    const row = await mount(four(' variant="row"'));
    await userEvent.click(inputs(row)[1]?.labels?.[0] as HTMLElement);
    await row.updateComplete;
    const [unpicked, picked] = [...root(row).querySelectorAll<HTMLElement>('.letter')];
    expect(getComputedStyle(picked as HTMLElement).backgroundColor).not.toBe(
      getComputedStyle(unpicked as HTMLElement).backgroundColor,
    );
    row.style.inlineSize = '40rem';
    await frames(row);
    expect(new Set(boxes(row).map((box) => box.top)).size).toBe(1);
    row.style.inlineSize = '12rem';
    await frames(row);
    expect(new Set(boxes(row).map((box) => box.top)).size).toBeGreaterThan(1);
  });

  it('shows the solution as a tick at the end of its option, on its line: no option grows', async () => {
    installTokens();
    for (const attributes of [' variant="row"', ' variant="grid" multiple']) {
      const choice = await mount(four(attributes));
      choice.style.inlineSize = '40rem';
      await frames(choice);
      const before = boxes(choice).map((box) => Math.round(box.height));
      const multiple = attributes.includes('multiple');
      choice.setAnswers(multiple ? { [B]: 'true' } : { [ID]: B });
      choice.feedback = { slots: multiple ? {} : { [ID]: 'incorrect' }, group: 'incorrect' };
      choice.solution = multiple ? { [A]: 'true', [C]: 'true' } : { [ID]: A };
      await choice.updateComplete;
      expect(
        boxes(choice).map((box) => Math.round(box.height)),
        attributes,
      ).toEqual(before);
      const option = root(choice).querySelector<HTMLElement>('.option');
      const mark = option?.querySelector<HTMLElement>('[part="solution"]');
      // After the option's text, within the option's own box; its words said, not shown.
      const text = option?.querySelector('.text')?.getBoundingClientRect();
      const tick = mark?.getBoundingClientRect();
      const box = option?.getBoundingClientRect();
      expect((tick?.left ?? 0) >= (text?.right ?? 0), attributes).toBe(true);
      expect(
        (tick?.top ?? 0) >= (box?.top ?? 0) && (tick?.bottom ?? 0) <= (box?.bottom ?? 0),
        attributes,
      ).toBe(true);
      expect(mark?.querySelector('.astl-vh')?.textContent, attributes).toBe('Poprawna odpowiedź');
      expect(inputs(choice)[0]?.getAttribute('aria-describedby'), attributes).toBe('solution-0');
      document.body.replaceChildren();
    }
  });

  it('lays a grid out in two columns read down (A and B left, C and D right), in one column in a narrow block', async () => {
    const grid = await mount(four(' variant="grid"'));
    grid.style.inlineSize = '40rem';
    await frames(grid);
    const [a, b, c, d] = boxes(grid);
    expect(a?.left).toBe(b?.left);
    expect(c?.left).toBe(d?.left);
    expect((c?.left ?? 0) > (a?.left ?? 0)).toBe(true);
    expect(a?.top).toBe(c?.top);
    grid.style.inlineSize = '20rem';
    await frames(grid);
    expect(new Set(boxes(grid).map((box) => box.left)).size).toBe(1);
  });
});

describe('astl-choice, opinion', () => {
  it('asks for an opinion in its own hint, for one answer or several', async () => {
    const hint = (choice: ChoiceElement) => root(choice).querySelector('.hint')?.textContent?.trim();
    expect(hint(await mount(view(' opinion')))).toBe(
      'Wybierz odpowiedź, która pasuje do Ciebie. Tu nie ma złych odpowiedzi.',
    );
    expect(hint(await mount(view(' opinion multiple')))).toBe(
      'Wybierz wszystkie odpowiedzi, które pasują do Ciebie. Tu nie ma złych odpowiedzi.',
    );
  });

  it('keeps the pick as its answer, in the shape of a question', async () => {
    const choice = await mount(view(' opinion'));
    await userEvent.click(inputs(choice)[2]?.labels?.[0] as HTMLElement);
    expect(choice.getAnswers()).toEqual({ [ID]: C });
    expect(choice.units()).toEqual({ answered: 1, total: 1 });
    expect(root(choice).querySelector('[data-verdict]')).toBeNull();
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
      messages: choiceUiMessages,
    });
    const [en, pl] = choiceUiMessages as [MessageCatalog, MessageCatalog];
    expect(compareCatalogs(en, pl)).toEqual([]);
  });
});

describe('astl-choice, cards', () => {
  const cards = (multiple = '') =>
    view(`${multiple} variant="cards"`).replace(
      '</astl-choice>',
      `<astl-option id="kz7dqwertyuiopas">Jeż</astl-option></astl-choice>`,
    );
  const columns = (choice: ChoiceElement) =>
    getComputedStyle(root(choice).querySelector('.options') as Element).gridTemplateColumns.split(' ').length;
  const rows = (choice: ChoiceElement) => [...root(choice).querySelectorAll<HTMLElement>('[part~="option"]')];

  it('shows the options as cards: several columns when there is room, one in a narrow column', async () => {
    installTokens();
    const wide = await mount(cards());
    (wide.parentElement as HTMLElement).style.inlineSize = '760px';
    expect(columns(wide)).toBeGreaterThanOrEqual(3);
    const tops = rows(wide).map((row) => Math.round(row.getBoundingClientRect().top));
    expect(new Set(tops).size).toBeLessThan(tops.length);
    // Cards in a row are equally tall; every card is a 44px+ target.
    const first = rows(wide).filter((row) => Math.round(row.getBoundingClientRect().top) === tops[0]);
    expect(new Set(first.map((row) => Math.round(row.getBoundingClientRect().height))).size).toBe(1);
    expect(Math.min(...rows(wide).map((row) => row.getBoundingClientRect().height))).toBeGreaterThanOrEqual(
      88,
    );
    (wide.parentElement as HTMLElement).style.inlineSize = '280px';
    expect(columns(wide)).toBe(1);
    expect((wide.parentElement as HTMLElement).scrollWidth).toBeLessThanOrEqual(280);
    // One column: list-height rows, still 44px targets, not tiles.
    const heights = rows(wide).map((row) => row.getBoundingClientRect().height);
    expect(Math.min(...heights)).toBeGreaterThanOrEqual(44);
    expect(Math.max(...heights)).toBeLessThan(88);
  });

  it('keeps the list semantics and keyboard: one radio group, arrows move and pick', async () => {
    const choice = await mount(cards());
    const seen = changes(choice);
    await userEvent.tab();
    const [first, second] = inputs(choice);
    expect(inputs(choice).map((i) => [i.type, i.name])).toEqual(Array(4).fill(['radio', 'choice']));
    await userEvent.keyboard(' ');
    await userEvent.keyboard('{ArrowDown}');
    expect([first?.checked, second?.checked, root(choice).activeElement]).toEqual([false, true, second]);
    expect(seen.at(-1)).toEqual({ answers: { [ID]: B } });
  });

  it('keeps checkboxes square and radios round, however round the corners of a theme or template', async () => {
    installTokens();
    const host = document.createElement('div');
    host.style.setProperty('--astl-radius-s', '20px');
    host.innerHTML = cards(' multiple') + cards().replace(`id="${ID}"`, 'id="kq3rqwertyuiopas"');
    document.body.append(host);
    const [multiple, single] = [...host.querySelectorAll<ChoiceElement>('astl-choice')];
    await Promise.all([multiple?.updateComplete, single?.updateComplete]);
    const radius = (choice: ChoiceElement | undefined) =>
      getComputedStyle(root(choice as ChoiceElement).querySelector('input') as Element)
        .borderStartStartRadius;
    expect(radius(multiple)).toBe('6px');
    expect(radius(single)).toBe('50%');
  });

  it('shows the same verdict cues as the list: icon, word and border style per card', async () => {
    const choice = await mount(cards(' multiple'));
    choice.setAnswers({ [A]: 'true', [B]: 'true' });
    choice.feedback = { slots: { [A]: 'correct', [B]: 'incorrect' }, group: 'partial' };
    await choice.updateComplete;
    const [right, wrong] = rows(choice);
    expect([right?.dataset.verdict, getComputedStyle(right as Element).borderBlockStartStyle]).toEqual([
      'correct',
      'solid',
    ]);
    expect([wrong?.dataset.verdict, getComputedStyle(wrong as Element).borderBlockStartStyle]).toEqual([
      'incorrect',
      'dashed',
    ]);
    expect(wrong?.querySelector('.astl-verdict svg')).not.toBeNull();
    expect(wrong?.querySelector('.astl-verdict .astl-vh')?.textContent).toBe('Jeszcze nie');
  });
});

describe('astl-choice, pictures in options', () => {
  // A square picture that needs no network.
  const PIXEL = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 4 4"><rect width="4" height="4"/></svg>')}`;
  const picture = (alt: string, size = 96) =>
    `<img src="${PIXEL}" alt="${alt}" width="${size}" height="${size}">`;
  const pictures = (variant: string) =>
    `<astl-choice id="${ID}" v="1" variant="${variant}"><astl-prompt>Które zwierzę miauczy?</astl-prompt>` +
    `<astl-option id="${A}">${picture('Kot')}</astl-option>` +
    `<astl-option id="${B}">${picture('', 48)} Pies</astl-option>` +
    `<astl-option id="${C}">Ryba</astl-option></astl-choice>`;

  it('Given a choice option with only a picture of a cat (alt "Kot"), Then the option\'s accessible name is "Kot"', async () => {
    const choice = await mount(pictures('cards'));
    expect(page.getByRole('radio', { name: 'Kot' }).element()).toBe(inputs(choice)[0]);
    // A decorative picture next to a label adds nothing to the name.
    expect(page.getByRole('radio', { name: 'Pies' }).element()).toBe(inputs(choice)[1]);
    const results = await axe.run(document.body, { resultTypes: ['violations'] });
    expect(results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')).toEqual([]);
  });

  it('in cards, puts each picture on a line of its own above the label after it, one height per row', async () => {
    installTokens();
    // The player's content rule (packages/player/src/player/styles.ts), which a slotted option's property feeds.
    const content = document.createElement('style');
    content.textContent = 'img { display: var(--astl-picture-display, inline); max-inline-size: 100%; }';
    document.head.append(content);
    try {
      const choice = await mount(pictures('cards'));
      (choice.parentElement as HTMLElement).style.inlineSize = '760px';
      const [kot, pies] = [...choice.querySelectorAll('astl-option')] as [HTMLElement, HTMLElement];
      expect(getComputedStyle(kot).getPropertyValue('--astl-picture-display')).toBe('block');
      const image = (pies.querySelector('img') as HTMLElement).getBoundingClientRect();
      const range = document.createRange();
      range.selectNodeContents(pies.lastChild as Node);
      expect(range.getBoundingClientRect().top).toBeGreaterThanOrEqual(image.bottom - 1);
      const boxes = [...root(choice).querySelectorAll('[part~="option"]')].map((o) =>
        o.getBoundingClientRect(),
      );
      expect(new Set(boxes.map((box) => Math.round(box.top))).size).toBe(1);
      expect(new Set(boxes.map((box) => Math.round(box.height))).size).toBe(1);
      document.body.replaceChildren();
      // The list keeps pictures in the line of text.
      const list = await mount(pictures('list'));
      const option = list.querySelector('astl-option') as Element;
      expect(getComputedStyle(option).getPropertyValue('--astl-picture-display')).toBe('');
    } finally {
      content.remove();
    }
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
