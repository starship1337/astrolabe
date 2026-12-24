/**
 * `<astl-order variant="numbers">` in a real browser, for what the fixture matrix does not see: numbers typed out of
 * order, one typed twice, 1 on the way to 12, a number that is no position, what is kept of a restored attempt, the
 * names of the boxes, and pictures side by side. The brief's Gherkin scenarios are marked.
 */
import type { Answers } from '@astl/core';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { expectNoSeriousViolations } from '../../../player/src/testing/index.js';
import { mountPlayer } from '../matrix/testing/player.js';
import { type FixtureModel, fixtureModels } from '../testing/models.js';
import { OrderElement } from './element.js';
import { orderManifest } from './manifest.js';
import {
  answersOf,
  at,
  describedBy,
  IDS,
  ITEMS,
  type Item,
  idOf,
  type Mounted,
  mount,
  rootOf,
  said,
  view,
} from './testing/mount.js';

const NUMBERS = ' variant="numbers"';
/** Twelve items: the first digit of 10, 11 and 12 is a position of its own. */
const TWELVE: readonly Item[] = Array.from({ length: 12 }, (_, k) => [`kitem${k + 1}`, `Item ${k + 1}`]);

beforeAll(async () => {
  if (!customElements.get(orderManifest.tag)) customElements.define(orderManifest.tag, OrderElement);
  await page.viewport(1100, 1400);
});

afterEach(() => {
  document.body.replaceChildren();
});

const fields = (order: OrderElement) => [...rootOf(order).querySelectorAll<HTMLInputElement>('input')];
const values = (order: OrderElement) => fields(order).map((field) => field.value);
const rows = (order: OrderElement) => [...rootOf(order).querySelectorAll<HTMLElement>('[part~="item"]')];
const note = (order: OrderElement) => said(rootOf(order).querySelector('[part~="note"]'));

/** Goes to the box of the item with this id (or text) and presses `keys` one by one. */
async function type({ order }: Mounted, item: string, ...keys: string[]): Promise<void> {
  const id = idOf(item) || item;
  fields(order)
    .find((field) => field.dataset.item === id)
    ?.focus();
  for (const key of keys) await userEvent.keyboard(key);
  await order.updateComplete;
}

describe('typing numbers', () => {
  it('leaves the items where they stand, each with a box named by it, and answers nothing yet', async () => {
    const { order } = await mount(view(NUMBERS));
    const before = order.innerHTML;
    expect(fields(order).map((field) => field.dataset.item)).toEqual(IDS);
    expect(ITEMS.map(([, name]) => page.getByRole('textbox', { name }).element())).toEqual(fields(order));
    expect(said(rootOf(order).querySelector('.hint'))).toBe('Type the numbers from 1 to 5.');
    expect(page.getByRole('group', { name: /Lay the table\./ }).element()).toBe(
      rootOf(order).querySelector('fieldset'),
    );
    expect(rootOf(order).querySelector('button')).toBeNull();
    expect([order.getAnswers(), order.units(), note(order)]).toEqual([{}, { answered: 0, total: 5 }, '']);
    expect(order.innerHTML).toBe(before);
  });

  it('Gherkin: When the student types 2, 1, 4, 3 and 5, Then the answers are those of a list put in that order', async () => {
    const numbers = await mount(view(NUMBERS));
    // One Tab from box to box.
    fields(numbers.order)[0]?.focus();
    for (const [k, number] of ['2', '1', '4', '3', '5'].entries()) {
      if (k > 0) await userEvent.tab();
      await userEvent.keyboard(number);
    }
    await numbers.order.updateComplete;
    // Butter, Bread, Knife... as a list: the first item one place down, then the third.
    const list = await mount(view());
    list.order.shadowRoot?.querySelector<HTMLButtonElement>('button.item')?.focus();
    for (const key of [' ', '{ArrowDown}', ' ', '{ArrowDown}', ' ', '{ArrowDown}', ' '])
      await userEvent.keyboard(key);
    await list.order.updateComplete;
    expect(numbers.order.getAnswers()).toEqual(list.order.getAnswers());
    expect(numbers.order.getAnswers()).toEqual(answersOf('Butter', 'Bread', 'Plate', 'Jam', 'Knife'));
    expect(numbers.order.units()).toEqual({ answered: 5, total: 5 });
    // One change for each number, nothing announced, and no item has moved.
    expect(numbers.changes.map(({ answers }) => answers)).toEqual([
      at({ Bread: 2 }),
      at({ Butter: 1 }),
      at({ Jam: 4 }),
      at({ Plate: 3 }),
      at({ Knife: 5 }),
    ]);
    expect(numbers.announced).toEqual([]);
    expect(fields(numbers.order).map((field) => field.dataset.item)).toEqual(IDS);
  });

  it('Gherkin: When the student types 1 twice, Then neither item is answered, and a note says so until it is put right', async () => {
    const m = await mount(view(NUMBERS));
    await type(m, 'Bread', '1');
    await type(m, 'Jam', '1');
    expect(values(m.order)).toEqual(['1', '', '1', '', '']);
    expect(m.order.getAnswers()).toEqual({});
    expect(m.order.units()).toEqual({ answered: 0, total: 5 });
    expect(m.changes.map(({ answers }) => answers)).toEqual([at({ Bread: 1 }), at({ Bread: '' })]);
    expect(note(m.order)).toBe('Number 1 is typed more than once.');
    expect(m.announced).toEqual(['Number 1 is typed more than once.']);
    const [bread, butter, jam] = fields(m.order);
    expect([bread, butter, jam].map((field) => describedBy(m.order, field))).toEqual([
      ['Number 1 is typed more than once.'],
      [],
      ['Number 1 is typed more than once.'],
    ]);
    // A second pair joins the first in one sentence.
    await type(m, 'Butter', '3');
    await type(m, 'Knife', '3');
    expect(note(m.order)).toBe('Numbers 1 and 3 are typed more than once.');
    await type(m, 'Knife', '{Backspace}');
    await type(m, 'Jam', '2');
    expect([note(m.order), m.order.getAnswers()]).toEqual(['', at({ Bread: 1, Butter: 3, Jam: 2 })]);
  });

  it('lets 1 grow into 12 before it takes the number from the item that has it', async () => {
    const m = await mount(view(NUMBERS, TWELVE));
    await type(m, 'kitem4', '1');
    await type(m, 'kitem7', '1');
    expect([m.order.getAnswers(), note(m.order)]).toEqual([{ kitem4: '1' }, '']);
    await userEvent.keyboard('2');
    await m.order.updateComplete;
    expect([m.order.getAnswers(), note(m.order)]).toEqual([{ kitem4: '1', kitem7: '12' }, '']);
    expect(m.changes.map(({ answers }) => answers)).toEqual([{ kitem4: '1' }, { kitem7: '12' }]);
    // Left at 1, the number is done: two items have it.
    await type(m, 'kitem9', '1');
    expect(note(m.order)).toBe('');
    await userEvent.tab();
    await m.order.updateComplete;
    expect(m.order.getAnswers()).toEqual({ kitem7: '12' });
    expect([note(m.order), m.announced]).toEqual([
      'Number 1 is typed more than once.',
      ['Number 1 is typed more than once.'],
    ]);
  });

  it('keeps a number that is no position, with a note which numbers count, and takes digits only', async () => {
    const m = await mount(view(NUMBERS));
    await type(m, 'Bread', '7');
    expect([values(m.order)[0], m.order.getAnswers(), m.changes]).toEqual(['7', {}, []]);
    expect([note(m.order), m.announced]).toEqual([
      'Only the numbers from 1 to 5 count.',
      ['Only the numbers from 1 to 5 count.'],
    ]);
    await type(m, 'Butter', 'x', '-', '2', '.');
    expect([values(m.order)[1], m.order.getAnswers()]).toEqual(['2', at({ Butter: 2 })]);
    // Both kinds of trouble, one after the other.
    await type(m, 'Jam', '2');
    expect(note(m.order)).toBe('Number 2 is typed more than once. Only the numbers from 1 to 5 count.');
    await type(m, 'Bread', '0');
    expect(values(m.order)[0]).toBe('0');
  });

  it('puts a new digit in the place of the old one, wherever the cursor is', async () => {
    const m = await mount(view(NUMBERS));
    await type(m, 'Bread', '2', '4');
    expect(m.order.getAnswers()).toEqual(at({ Bread: 4 }));
    await type(m, 'Bread', '{Home}', '3');
    expect([values(m.order)[0], m.order.getAnswers()]).toEqual(['3', at({ Bread: 3 })]);
    // Coming back to a box selects its number: the next one takes its place, also a longer one.
    const long = await mount(view(NUMBERS, TWELVE));
    await type(long, 'kitem1', '1', '1');
    await type(long, 'kitem2', '3');
    await type(long, 'kitem1', '5');
    expect(long.order.getAnswers()).toEqual({ kitem1: '5', kitem2: '3' });
  });

  it('takes a position for one item at a time, and empties the box of what is none', async () => {
    const { order } = await mount(view(NUMBERS));
    order.setAnswers(at({ Jam: 2, Knife: '04', Bread: 'x', Plate: 9 }));
    await order.updateComplete;
    expect([values(order), order.getAnswers()]).toEqual([['', '', '2', '', '4'], at({ Jam: 2, Knife: 4 })]);
    order.setAnswers({ ...at({ Jam: '', Plate: 1 }), unknown: '3' });
    await order.updateComplete;
    expect([values(order), order.getAnswers()]).toEqual([['', '', '', '1', '4'], at({ Plate: 1, Knife: 4 })]);
  });

  it('gives back the numbers that are no answer after a reload, and changes no answer with them', async () => {
    const first = await mount(view(NUMBERS));
    await type(first, 'Bread', '1');
    await type(first, 'Jam', '1');
    await type(first, 'Butter', '7');
    await type(first, 'Plate', '2');
    const [answers, state] = [first.order.getAnswers(), first.order.getUiState()];
    expect([answers, state]).toEqual([at({ Plate: 2 }), at({ Bread: 1, Jam: 1, Butter: 7 })]);
    const again = async (saved: Answers) => {
      const { order } = await mount(view(NUMBERS));
      order.setAnswers(answers);
      order.setUiState(saved);
      await order.updateComplete;
      return [values(order), order.getAnswers(), note(order)];
    };
    const both = 'Number 1 is typed more than once. Only the numbers from 1 to 5 count.';
    expect(await again(state as Answers)).toEqual([['1', '7', '1', '2', ''], answers, both]);
    // Of another attempt, or not ours: a number that would change an answer stays out.
    for (const other of [at({ Knife: 2 }), at({ Knife: 3 }), { [idOf('Knife')]: 4 } as unknown as Answers])
      expect(await again(other)).toEqual([['', '', '', '2', ''], answers, '']);
  });
});

describe('checked and locked', () => {
  it('marks each item, says "no answer" where there is none, and forgets the mark of a number changed', async () => {
    const m = await mount(view(NUMBERS));
    m.order.setAnswers(at({ Bread: 1, Butter: 3, Jam: 2 }));
    m.order.feedback = {
      slots: { [idOf('Bread')]: 'correct', [idOf('Butter')]: 'incorrect', [idOf('Jam')]: 'incorrect' },
      group: 'partial',
    };
    await m.order.updateComplete;
    const verdicts = () => rows(m.order).map((row) => row.dataset.verdict ?? null);
    expect(verdicts()).toEqual(['correct', 'incorrect', 'incorrect', 'empty', 'empty']);
    expect(rows(m.order).map((row) => getComputedStyle(row).borderBlockStartStyle)).toEqual([
      'solid',
      'dashed',
      'dashed',
      'dotted',
      'dotted',
    ]);
    expect(fields(m.order).map((field) => field.getAttribute('aria-invalid'))).toEqual([
      null,
      'true',
      'true',
      null,
      null,
    ]);
    expect(fields(m.order).map((field) => describedBy(m.order, field))).toEqual([
      ['Correct'],
      ['Not yet'],
      ['Not yet'],
      ['No answer'],
      ['No answer'],
    ]);
    await type(m, 'Butter', '2');
    // Both have 2 now: the mark of neither holds.
    expect(verdicts()).toEqual(['correct', 'empty', 'empty', 'empty', 'empty']);
    await type(m, 'Jam', '3');
    expect(verdicts()).toEqual(['correct', null, null, 'empty', 'empty']);
  });

  it('locks the boxes with their numbers readable, and shows the correct order numbered', async () => {
    const m = await mount(view(NUMBERS));
    m.order.setAnswers(answersOf('Jam', 'Bread', 'Butter', 'Plate', 'Knife'));
    m.order.feedback = { slots: {}, group: 'incorrect' };
    m.order.solution = answersOf('Bread', 'Butter', 'Jam', 'Plate', 'Knife');
    m.order.disabled = true;
    await m.order.updateComplete;
    expect(fields(m.order).every((field) => field.readOnly && !field.disabled)).toBe(true);
    await type(m, 'Bread', '5');
    expect([values(m.order), m.changes]).toEqual([['2', '3', '1', '4', '5'], []]);
    const solution = rootOf(m.order).querySelector('[part~="solution"]') as HTMLElement;
    expect(said(solution)).toBe('Correct order 1 Bread 2 Butter 3 Jam 4 Plate 5 Knife');
  });
});

describe('looks', () => {
  let pictures: FixtureModel;

  beforeAll(async () => {
    pictures = (await fixtureModels()).find((m) => m.name === 'order-numbers-pictures') as FixtureModel;
  });

  it.each([
    [1280, 4],
    [390, 2],
  ])(
    'at %i px stands pictures alone %i in a row, each over its box and named by its alt text',
    async (width, columns) => {
      const mounted = await mountPlayer(pictures, { locale: 'en', theme: 'light', width });
      const order = [...mounted.elements.values()][0] as OrderElement;
      const boxes = rows(order).map((row) => row.getBoundingClientRect());
      expect(new Set(boxes.map((box) => Math.round(box.left))).size).toBe(columns);
      for (const [i, img] of [...order.querySelectorAll('img')].entries()) {
        const [picture, box] = [img, fields(order)[i] as HTMLInputElement].map((el) =>
          el.getBoundingClientRect(),
        ) as [DOMRect, DOMRect];
        expect(box.top).toBeGreaterThanOrEqual(picture.bottom);
        expect(Math.abs(box.left + box.width / 2 - (picture.left + picture.width / 2))).toBeLessThan(1);
        expect(page.getByRole('textbox', { name: img.alt, exact: true }).element()).toBe(fields(order)[i]);
      }
    },
  );

  it('keeps a long text beside its box, which stands on its first line, and the mark at the end of that line', async () => {
    const long = 'On Saturday morning Ola found a note under the door, with only one line on it.';
    const { order } = await mount(view(NUMBERS, [[IDS[0], long], ...ITEMS.slice(1)]), { width: 320 });
    order.setAnswers({ [IDS[0]]: '2' });
    order.feedback = { slots: { [IDS[0]]: 'incorrect' }, group: 'partial' };
    await order.updateComplete;
    const row = rows(order)[0] as HTMLElement;
    const [box, text, mark] = ['.digits', '.text', '.astl-verdict-icon'].map((part) =>
      (row.querySelector(part) as Element).getBoundingClientRect(),
    ) as [DOMRect, DOMRect, DOMRect];
    expect(text.height).toBeGreaterThan(2 * box.height);
    expect(text.left).toBeGreaterThan(box.right);
    const middle = box.top + box.height / 2;
    expect(Math.abs(mark.top + mark.height / 2 - middle)).toBeLessThan(2);
    expect(mark.left).toBeGreaterThan(text.right);
  });

  it('has no serious accessibility violations with a note, and with verdicts and the solution', async () => {
    const m = await mount(view(NUMBERS));
    const host = m.order.closest('.astl-theme') as HTMLElement;
    await type(m, 'Bread', '1');
    await type(m, 'Jam', '1');
    await expectNoSeriousViolations(host);
    m.order.feedback = { slots: { [idOf('Plate')]: 'incorrect' }, group: 'partial' };
    m.order.solution = answersOf('Bread', 'Butter', 'Jam', 'Plate', 'Knife');
    m.order.disabled = true;
    await m.order.updateComplete;
    await expectNoSeriousViolations(host);
  });
});
