import {
  type ChangeDetail,
  compareCatalogs,
  createI18n,
  type ElementContext,
  type MessageCatalog,
  PlayerEvent,
  type Snapshot,
} from '@astl/core';
import { playerMessages } from '@astl/player';
import axe from 'axe-core';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { cdp, page, userEvent } from 'vitest/browser';
import { describeElementMatrix, installTokens } from '../../../player/src/testing/index.js';
import { press } from '../matrix/testing/keyboard.js';
import { mountPlayer, settle as settlePlayer } from '../matrix/testing/player.js';
import { conformanceEngine } from '../testing/fixtures.js';
import { type FixtureModel, fixtureModels } from '../testing/models.js';
import { swipe } from '../testing/pointer.js';
import { OrderElement, orderElement } from './element.js';
import { orderManifest } from './manifest.js';
import { orderDatasets } from './testing/datasets.js';
import { orderUiMessages } from './ui-messages.js';

const ID = 'kx91qwertyuiopas';
const IDS = [
  'ka0bqwertyuiopas',
  'k55cqwertyuiopas',
  'kr2mqwertyuiopas',
  'kt7dqwertyuiopas',
  'kq4eqwertyuiopas',
] as const;
const NAMES = ['Bread', 'Butter', 'Jam', 'Plate', 'Knife'] as const;
const ITEMS: readonly (readonly [string, string])[] = IDS.map((id, k) => [id, NAMES[k] ?? ''] as const);
const datasets = await orderDatasets();

const view = (attributes = '', items: readonly (readonly [string, string])[] = ITEMS) =>
  `<astl-order id="${ID}" v="1"${attributes}><astl-prompt>Lay the <em>table</em>.</astl-prompt>` +
  `${items.map(([id, text]) => `<astl-item id="${id}">${text}</astl-item>`).join('')}</astl-order>`;

beforeAll(() => {
  if (!customElements.get(orderManifest.tag)) customElements.define(orderManifest.tag, OrderElement);
});

afterEach(async () => {
  document.body.replaceChildren();
  await cdp().send('Emulation.setEmulatedMedia', { features: [] });
});

interface Mounted {
  readonly order: OrderElement;
  readonly announced: string[];
  readonly changes: ChangeDetail[];
}

function context(locale: string, announced: string[]): ElementContext {
  const i18n = createI18n({ catalogs: [...playerMessages, ...orderUiMessages] });
  return {
    locale,
    t: (key, params) => {
      const own = i18n.t(locale, 'astl.order', key, params);
      return own === key ? i18n.t(locale, 'astl.player', key, params) : own;
    },
    announce: (message) => announced.push(message),
    number: 0,
    seed: null,
  };
}

async function mount(markup: string, options: { locale?: string; width?: number } = {}): Promise<Mounted> {
  installTokens();
  const host = document.createElement('div');
  host.className = 'astl-test-canvas astl-theme';
  host.lang = 'en';
  host.dir = 'ltr';
  host.style.inlineSize = `${options.width ?? 480}px`;
  host.innerHTML = markup;
  const order = host.querySelector('astl-order') as OrderElement;
  const announced: string[] = [];
  order.attach(context(options.locale ?? 'en', announced));
  const changes: ChangeDetail[] = [];
  order.addEventListener(PlayerEvent.change, (e) => changes.push((e as CustomEvent<ChangeDetail>).detail));
  document.body.append(host);
  await order.updateComplete;
  return { order, announced, changes };
}

const root = (order: OrderElement) => order.shadowRoot as ShadowRoot;
const buttons = (order: OrderElement) => [...root(order).querySelectorAll<HTMLButtonElement>('button.item')];
const rows = (order: OrderElement) => [...root(order).querySelectorAll<HTMLElement>('.items > .row')];
const shown = (order: OrderElement) => buttons(order).map((b) => b.dataset.item ?? '');
const texts = (order: OrderElement) =>
  [...root(order).querySelectorAll<HTMLSlotElement>('slot[data-item]')].map((slot) =>
    slot
      .assignedNodes()
      .map((n) => n.textContent)
      .join(''),
  );
const focused = (order: OrderElement) =>
  Number((root(order).activeElement as HTMLElement | null)?.dataset.position ?? -1);
const idOf = (name: string) => ITEMS.find(([, t]) => t === name)?.[0] ?? '';
/** Answers for an arrangement given as item texts: each item's 1-based position. */
const answersOf = (...names: string[]) =>
  Object.fromEntries(names.map((name, k) => [idOf(name), String(k + 1)]));
/** The correct order of the dataset: the view order. */
const SOLUTION = Object.fromEntries(IDS.map((id, k) => [id, String(k + 1)]));

async function keys(order: OrderElement, ...sequence: string[]) {
  for (const key of sequence) await userEvent.keyboard(key);
  await order.updateComplete;
}

describe('astl-order, vertical list', () => {
  it('slots every item into its position in view order, with one tab stop, and leaves the light DOM as it is', async () => {
    const { order } = await mount(view());
    const before = order.innerHTML;
    expect(order.slotIds).toEqual(IDS);
    expect(shown(order)).toEqual(IDS);
    expect(texts(order)).toEqual(ITEMS.map(([, t]) => t));
    expect(buttons(order).map((b) => b.tabIndex)).toEqual([0, -1, -1, -1, -1]);
    expect(root(order).querySelector('.hint')?.textContent?.trim()).toBe(
      'Put the 5 items in the right order.',
    );
    expect([...root(order).querySelectorAll('.number')].map((n) => n.textContent)).toEqual([
      '1',
      '2',
      '3',
      '4',
      '5',
    ]);
    expect(order.getAnswers()).toEqual({});
    expect(order.units()).toEqual({ answered: 0, total: 1 });
    expect(page.getByRole('button', { name: 'Bread' }).element()).toBe(buttons(order)[0]);
    expect(page.getByRole('group', { name: /Lay the table\./ }).element()).toBe(
      root(order).querySelector('fieldset'),
    );
    const described = (buttons(order)[1]?.getAttribute('aria-describedby') ?? '').split(' ');
    expect(described.map((ref) => root(order).getElementById(ref)?.textContent)).toEqual([
      'Position 2 of 5',
      'Space or Enter picks the item up. Then the arrow keys move it, Space or Enter puts it down and Escape cancels.',
    ]);
    expect(order.innerHTML).toBe(before);
  });

  it('moves an item with the keyboard: Space picks it up, arrows move it, Space puts it down; focus follows and every step is announced', async () => {
    const { order, announced, changes } = await mount(view());
    await userEvent.tab();
    expect(focused(order)).toBe(0);
    await keys(order, '{ArrowDown}');
    expect([focused(order), announced]).toEqual([1, []]);
    const list = root(order).querySelector('.items') as HTMLElement;
    const top = list.getBoundingClientRect().top;
    await keys(order, ' ');
    expect(rows(order)[1]?.hasAttribute('data-lifted')).toBe(true);
    // The hint changes in place: the list does not move.
    const [hint, moving] = [root(order).querySelector('.hint'), root(order).querySelector('.moving')];
    expect([hint, moving].map((el) => getComputedStyle(el as Element).visibility)).toEqual([
      'hidden',
      'visible',
    ]);
    expect(moving?.textContent).toBe('Now choose its new place.');
    expect(list.getBoundingClientRect().top).toBe(top);
    await keys(order, '{ArrowDown}', '{ArrowDown}');
    expect(texts(order)).toEqual(['Bread', 'Jam', 'Plate', 'Butter', 'Knife']);
    expect(focused(order)).toBe(3);
    expect(buttons(order).map((b) => b.tabIndex)).toEqual([-1, -1, -1, 0, -1]);
    expect(changes).toEqual([]);
    await keys(order, ' ');
    expect(announced).toEqual([
      'Picked up “Butter”, position 2 of 5.',
      'Moved “Butter” to position 3 of 5.',
      'Moved “Butter” to position 4 of 5.',
      'Put “Butter” down at position 4 of 5.',
    ]);
    expect(rows(order).some((r) => r.hasAttribute('data-lifted'))).toBe(false);
    expect(order.getAnswers()).toEqual(answersOf('Bread', 'Jam', 'Plate', 'Butter', 'Knife'));
    expect(changes).toEqual([{ answers: answersOf('Bread', 'Jam', 'Plate', 'Butter', 'Knife') }]);
    expect(order.units()).toEqual({ answered: 1, total: 1 });
    // The next move reports only the positions that changed.
    await keys(order, ' ', '{ArrowUp}', ' ');
    expect(changes.at(-1)).toEqual({ answers: { [idOf('Butter')]: '3', [idOf('Plate')]: '4' } });
  });

  it('moves to the ends with Home and End, and stops at the ends', async () => {
    const { order, announced } = await mount(view());
    await userEvent.tab();
    await keys(order, ' ', '{End}');
    expect(texts(order)).toEqual(['Butter', 'Jam', 'Plate', 'Knife', 'Bread']);
    await keys(order, '{ArrowDown}');
    expect(announced.at(-1)).toBe('Moved “Bread” to position 5 of 5.');
    await keys(order, '{Home}', ' ');
    expect(texts(order)).toEqual(['Bread', 'Butter', 'Jam', 'Plate', 'Knife']);
    expect(announced.slice(-2)).toEqual([
      'Moved “Bread” to position 1 of 5.',
      'Put “Bread” down at position 1 of 5.',
    ]);
    // Put down where it was picked up: a deliberate answer, the view order.
    expect(order.getAnswers()).toEqual(answersOf('Bread', 'Butter', 'Jam', 'Plate', 'Knife'));
    // Without an item picked up, Home and End move the focus.
    await keys(order, '{End}');
    expect(focused(order)).toBe(4);
  });

  it('cancels with Escape: the item goes back, nothing is answered or reported', async () => {
    const { order, announced, changes } = await mount(view());
    await userEvent.tab();
    await keys(order, '{ArrowDown}', '{ArrowDown}', ' ', '{ArrowUp}', '{ArrowUp}', '{Escape}');
    expect(texts(order)).toEqual(ITEMS.map(([, t]) => t));
    expect(focused(order)).toBe(2);
    expect(announced.at(-1)).toBe('Move cancelled. “Jam” is back at position 3 of 5.');
    expect([order.getAnswers(), changes]).toEqual([{}, []]);
  });

  it('puts a moved item down when focus leaves the list; an item that did not move just goes back', async () => {
    const after = document.createElement('button');
    after.textContent = 'after';
    const { order, changes } = await mount(view());
    document.body.append(after);
    await userEvent.tab();
    await keys(order, ' ');
    await userEvent.tab();
    await order.updateComplete;
    expect([order.getAnswers(), changes]).toEqual([{}, []]);
    expect(document.activeElement).toBe(after);
    await userEvent.tab({ shift: true });
    await keys(order, ' ', '{ArrowDown}');
    await userEvent.tab();
    await order.updateComplete;
    expect(order.getAnswers()).toEqual(answersOf('Butter', 'Bread', 'Jam', 'Plate', 'Knife'));
    expect(changes).toHaveLength(1);
    // Focus is not pulled back into the list.
    expect(document.activeElement).toBe(after);
  });

  it('moves with two taps or clicks, no dragging needed (WCAG 2.5.7)', async () => {
    const { order, announced, changes } = await mount(view());
    await userEvent.click(buttons(order)[0] as HTMLButtonElement);
    expect(rows(order)[0]?.hasAttribute('data-lifted')).toBe(true);
    await userEvent.click(buttons(order)[3] as HTMLButtonElement);
    await order.updateComplete;
    expect(texts(order)).toEqual(['Butter', 'Jam', 'Plate', 'Bread', 'Knife']);
    expect(announced).toEqual(['Picked up “Bread”, position 1 of 5.', 'Moved “Bread” to position 4 of 5.']);
    expect(changes).toHaveLength(1);
    // A second tap on the picked-up item puts it down where it is.
    await userEvent.click(buttons(order)[1] as HTMLButtonElement);
    await userEvent.click(buttons(order)[1] as HTMLButtonElement);
    await order.updateComplete;
    expect(announced.at(-1)).toBe('Put “Jam” down at position 2 of 5.');
    expect(texts(order)).toEqual(['Butter', 'Jam', 'Plate', 'Bread', 'Knife']);
  });

  it('drags with a pointer, and the click after the drag does not pick the item up again', async () => {
    const { order, announced, changes } = await mount(view());
    await userEvent.dragAndDrop(
      buttons(order)[0] as HTMLButtonElement,
      buttons(order)[2] as HTMLButtonElement,
    );
    await order.updateComplete;
    expect(texts(order)).toEqual(['Butter', 'Jam', 'Bread', 'Plate', 'Knife']);
    expect(announced).toEqual(['Moved “Bread” to position 3 of 5.']);
    expect(changes).toEqual([{ answers: answersOf('Butter', 'Jam', 'Bread', 'Plate', 'Knife') }]);
    expect(rows(order).some((r) => r.hasAttribute('data-lifted'))).toBe(false);
    await userEvent.dragAndDrop(
      buttons(order)[4] as HTMLButtonElement,
      buttons(order)[0] as HTMLButtonElement,
    );
    await order.updateComplete;
    expect(texts(order)).toEqual(['Knife', 'Butter', 'Jam', 'Bread', 'Plate']);
  });

  it('follows a finger from the grip of an item; from the rest of it, and from all of it once locked, the page scrolls', async () => {
    const { order } = await mount(view());
    const part = (selector: string, k: number) => root(order).querySelectorAll(selector)[k] as Element;
    // Moves the browser would scroll with, were they not taken, spend the next tap where it scrolls nothing.
    expect(await swipe(part('.grip', 0), part('.grip', 2))).toEqual([true, true]);
    await order.updateComplete;
    expect(texts(order)).toEqual(['Butter', 'Jam', 'Bread', 'Plate', 'Knife']);
    expect(await swipe(part('.text', 0), part('.text', 2))).not.toContain(true);
    order.disabled = true;
    await order.updateComplete;
    expect(getComputedStyle(part('.grip', 0)).touchAction).toBe('auto');
    expect(await swipe(part('.grip', 0), part('.grip', 2))).not.toContain(true);
    expect(texts(order)).toEqual(['Butter', 'Jam', 'Bread', 'Plate', 'Knife']);
  });

  it('accepts complete arrangements only, and every position set to "" makes it unanswered', async () => {
    const { order, changes } = await mount(view());
    order.setAnswers(answersOf('Knife', 'Plate', 'Jam', 'Butter', 'Bread'));
    await order.updateComplete;
    expect(texts(order)).toEqual(['Knife', 'Plate', 'Jam', 'Butter', 'Bread']);
    // A swap given as two positions merges with the rest.
    order.setAnswers({ [idOf('Knife')]: '2', [idOf('Plate')]: '1' });
    await order.updateComplete;
    expect(texts(order)).toEqual(['Plate', 'Knife', 'Jam', 'Butter', 'Bread']);
    const kept = order.getAnswers();
    // A taken position, positions out of range or not written as the element writes them, a partial clear, and
    // every item at the same position.
    for (const answers of [
      { [idOf('Bread')]: '2' },
      { [idOf('Bread')]: '0' },
      { [idOf('Bread')]: '6' },
      { [idOf('Bread')]: '5.0' },
      { [idOf('Bread')]: '' },
      Object.fromEntries(IDS.map((slot) => [slot, '1'])),
    ]) {
      order.setAnswers(answers);
      expect(order.getAnswers()).toEqual(kept);
    }
    order.setAnswers({ unknownslot: '1' });
    expect(order.getAnswers()).toEqual(kept);
    order.setAnswers(Object.fromEntries(IDS.map((slot) => [slot, ''])));
    await order.updateComplete;
    expect([order.getAnswers(), order.units(), texts(order)]).toEqual([
      {},
      { answered: 0, total: 1 },
      ITEMS.map(([, t]) => t),
    ]);
    expect(changes).toEqual([]);
  });

  it('shows per-position verdicts (icon, word, border) and clears those of moved items on the next move', async () => {
    const { order, changes } = await mount(view());
    order.setAnswers(answersOf('Bread', 'Jam', 'Butter', 'Plate', 'Knife'));
    order.feedback = {
      slots: {
        [idOf('Bread')]: 'correct',
        [idOf('Jam')]: 'incorrect',
        [idOf('Butter')]: 'incorrect',
        [idOf('Plate')]: 'correct',
        [idOf('Knife')]: 'correct',
      },
      group: 'partial',
    };
    await order.updateComplete;
    expect(rows(order).map((r) => r.dataset.verdict)).toEqual([
      'correct',
      'incorrect',
      'incorrect',
      'correct',
      'correct',
    ]);
    expect(rows(order).map((r) => getComputedStyle(r).borderBlockStartStyle)).toEqual([
      'solid',
      'dashed',
      'dashed',
      'solid',
      'solid',
    ]);
    expect(root(order).getElementById('verdict-1')?.textContent).toBe('Not yet');
    expect(buttons(order)[1]?.getAttribute('aria-describedby')).toBe('position-1 verdict-1 instructions');
    expect(rows(order)[1]?.querySelector('svg.astl-verdict-icon')).not.toBeNull();
    expect(root(order).querySelector('.group-verdict')?.textContent?.trim()).toBe('Partly correct');
    // Picking up hides only the verdicts of positions whose item moves.
    await userEvent.click(buttons(order)[1] as HTMLButtonElement);
    await userEvent.keyboard('{ArrowDown}');
    await order.updateComplete;
    expect(rows(order).map((r) => r.dataset.verdict ?? null)).toEqual([
      'correct',
      null,
      null,
      'correct',
      'correct',
    ]);
    await userEvent.keyboard(' ');
    await order.updateComplete;
    expect(changes.at(-1)).toEqual({ answers: { [idOf('Butter')]: '2', [idOf('Jam')]: '3' } });
    expect(order.feedback).toEqual({
      slots: { [idOf('Bread')]: 'correct', [idOf('Plate')]: 'correct', [idOf('Knife')]: 'correct' },
      group: null,
    });
    expect(root(order).querySelector('.group-verdict')).toBeNull();
  });

  it('shows the correct order with the solution, none next to a correct order, and locks when disabled', async () => {
    const { order } = await mount(view());
    order.setAnswers(answersOf('Jam', 'Bread', 'Butter', 'Plate', 'Knife'));
    order.feedback = { slots: {}, group: 'incorrect' };
    order.solution = SOLUTION;
    order.disabled = true;
    await order.updateComplete;
    const solution = root(order).querySelector('[part~="solution"]') as HTMLElement;
    const parts = new Set(
      [...root(order).querySelectorAll('[part]')].flatMap((el) => (el.getAttribute('part') ?? '').split(' ')),
    );
    expect([...parts].sort()).toEqual([...orderManifest.cssParts].sort());
    expect(solution.querySelector('.astl-solution-label')?.textContent?.trim()).toBe('Correct order');
    expect([...solution.querySelectorAll('li')].map((li) => li.dataset.item)).toEqual(IDS);
    expect([...solution.querySelectorAll('li .text')].map((t) => t.textContent?.trim())).toEqual(
      ITEMS.map(([, t]) => t),
    );
    expect(buttons(order).every((b) => b.disabled)).toBe(true);
    await userEvent.click(buttons(order)[0] as HTMLButtonElement, { force: true });
    await order.updateComplete;
    expect(rows(order).some((r) => r.hasAttribute('data-lifted'))).toBe(false);
    order.feedback = { slots: {}, group: 'correct' };
    await order.updateComplete;
    expect(root(order).querySelector('[part~="solution"]')).toBeNull();
  });

  it('copies rich item content into the solution, with its language', async () => {
    const { order } = await mount(
      view('', [
        [IDS[0], '<span lang="de">eins</span> (<em>one</em>)'],
        [IDS[1], '<span lang="de">zwei</span><br>(two)'],
        [IDS[2], '<code>3</code>'],
      ]),
    );
    order.solution = { [IDS[0]]: '2', [IDS[1]]: '1', [IDS[2]]: '3' };
    await order.updateComplete;
    const copies = [...root(order).querySelectorAll('[part~="solution"] li .text')];
    expect(copies.map((c) => c.innerHTML.replace(/<!--[^>]*-->/g, ''))).toEqual([
      '<span><span lang="de">zwei</span><br>(two)</span>',
      '<span><span lang="de">eins</span> (<em>one</em>)</span>',
      '<span><code>3</code></span>',
    ]);
  });
});

describe('astl-order, horizontal row', () => {
  it('wraps the items in a row; ArrowRight moves on in left-to-right text', async () => {
    const { order, announced } = await mount(view(' variant="horizontal"'), { width: 260 });
    const boxes = rows(order).map((r) => r.getBoundingClientRect());
    expect(new Set(boxes.map((b) => Math.round(b.top))).size).toBeGreaterThan(1);
    expect((boxes[1]?.left ?? 0) > (boxes[0]?.left ?? 0)).toBe(true);
    expect(root(order).querySelectorAll('.number')).toHaveLength(0);
    await userEvent.tab();
    await keys(order, '{ArrowRight}', ' ', '{ArrowRight}', '{ArrowDown}', ' ');
    expect(texts(order)).toEqual(['Bread', 'Jam', 'Butter', 'Plate', 'Knife']);
    expect(announced).toEqual([
      'Picked up “Butter”, position 2 of 5.',
      'Moved “Butter” to position 3 of 5.',
      'Put “Butter” down at position 3 of 5.',
    ]);
  });

  it('follows a finger from anywhere on an item; once locked, the page scrolls from it', async () => {
    const { order } = await mount(view(' variant="horizontal"'));
    expect(await swipe(buttons(order)[0] as Element, buttons(order)[2] as Element)).toEqual([true, true]);
    await order.updateComplete;
    expect(texts(order)).toEqual(['Butter', 'Jam', 'Bread', 'Plate', 'Knife']);
    order.disabled = true;
    await order.updateComplete;
    expect(getComputedStyle(buttons(order)[0] as Element).touchAction).toBe('auto');
  });

  it('does not move with Up and Down in a row (they are the list keys)', async () => {
    const { order, announced } = await mount(view(' variant="horizontal"'));
    await userEvent.tab();
    await keys(order, ' ', '{ArrowDown}');
    expect(announced).toEqual(['Picked up “Bread”, position 1 of 5.']);
    expect(texts(order)[0]).toBe('Bread');
  });
});

describe('astl-order, looks and motion', () => {
  it('marks a picked-up item without colour in hc: a bar, bold text and a move icon instead of the grip', async () => {
    const { order } = await mount(view());
    (order.closest('.astl-theme') as HTMLElement).dataset.theme = 'hc';
    await userEvent.click(buttons(order)[1] as HTMLButtonElement);
    await order.updateComplete;
    const [rest, lifted] = rows(order);
    const style = (el: Element | null | undefined, pseudo?: string) =>
      getComputedStyle(el as Element, pseudo);
    expect([style(lifted, '::before').inlineSize, style(lifted?.querySelector('.text')).fontWeight]).toEqual([
      '6px',
      '700',
    ]);
    expect(style(rest, '::before').content).toBe('none');
    expect(style(lifted).boxShadow).not.toBe('none');
    expect(lifted?.querySelector('.grip path')).not.toBeNull();
    expect(rest?.querySelector('.grip circle')).not.toBeNull();
  });

  it('has no transitions with reduced motion', async () => {
    await cdp().send('Emulation.setEmulatedMedia', {
      features: [{ name: 'prefers-reduced-motion', value: 'reduce' }],
    });
    const { order } = await mount(view());
    expect(getComputedStyle(rows(order)[0] as HTMLElement).transitionDuration).toBe('0s');
  });

  it('keeps the verdict icon on the first line of a long item', async () => {
    const long =
      'The Sun warms the water of seas, lakes and rivers, and some of it turns into invisible water vapour that rises high above the ground.';
    const { order } = await mount(
      view('', [
        [IDS[0], long],
        [IDS[1], 'Clouds'],
        [IDS[2], 'Rain'],
      ]),
      { width: 320 },
    );
    order.setAnswers({ [IDS[0]]: '1', [IDS[1]]: '2', [IDS[2]]: '3' });
    order.feedback = { slots: { [IDS[0]]: 'incorrect', [IDS[1]]: 'incorrect' }, group: 'incorrect' };
    await order.updateComplete;
    const row = rows(order)[0] as HTMLElement;
    const icon = row.querySelector('.astl-verdict-icon')?.getBoundingClientRect();
    const text = row.querySelector('.text')?.getBoundingClientRect();
    const line = Number.parseFloat(getComputedStyle(row.querySelector('.text') as Element).lineHeight);
    expect(text && text.height > 2 * line).toBe(true);
    expect((icon?.bottom ?? 0) - (text?.top ?? 0)).toBeLessThanOrEqual(line + 4);
  });

  it('has no serious accessibility violations while an item is picked up, with verdicts and a solution', async () => {
    const { order } = await mount(view());
    order.setAnswers(answersOf('Jam', 'Bread', 'Butter', 'Plate', 'Knife'));
    order.feedback = { slots: { [IDS[0]]: 'incorrect', [IDS[1]]: 'incorrect' }, group: 'partial' };
    order.solution = SOLUTION;
    await userEvent.click(buttons(order)[3] as HTMLButtonElement);
    await order.updateComplete;
    const results = await axe.run(document.body, { resultTypes: ['violations'] });
    const serious = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
    expect(serious.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
  });

  it('registers with its manifest and complete catalogs', () => {
    expect(orderElement).toEqual({
      manifest: orderManifest,
      element: OrderElement,
      messages: orderUiMessages,
    });
    const [en, pl] = orderUiMessages as [MessageCatalog, MessageCatalog];
    expect(compareCatalogs(en, pl)).toEqual([]);
  });
});

describe('astl-order in the player', () => {
  const engine = conformanceEngine();
  let basic: FixtureModel;

  beforeAll(async () => {
    basic = (await fixtureModels()).find((m) => m.name === 'order-basic') as FixtureModel;
  });

  it('restores a partly ordered list after a reload (persist), shows it the same and checks it the same', async () => {
    const key = `astl:snapshot:${basic.viewHash}`;
    localStorage.removeItem(key);
    const options = { locale: 'en', theme: 'light' as const, width: 768, persist: true };
    const first = await mountPlayer(basic, options);
    const element = [...first.elements.values()][0] as OrderElement;
    // From the start button: Tab to the list, move the first item one place down.
    first.start.focus();
    await press(['Tab', 'Space', 'ArrowDown', 'Space']);
    await settlePlayer(first);
    const answers = first.player.getAnswers();
    const order = shown(element);
    expect(Object.keys(answers)).toHaveLength(5);
    const graded = engine.grade(basic.key, answers);
    expect(graded.groups[0]?.verdict).toBe('partial');
    const snapshot = first.player.getSnapshot() as Snapshot;
    expect(snapshot.answers).toEqual(answers);
    document.body.replaceChildren(); // disconnecting flushes the pending snapshot

    const second = await mountPlayer(basic, options);
    const restored = [...second.elements.values()][0] as OrderElement;
    expect(second.player.getAnswers()).toEqual(answers);
    expect(shown(restored)).toEqual(order);
    expect(second.player.state).toBe('active');
    const result = await second.player.check();
    await settlePlayer(second);
    expect(result?.result).toEqual(graded);
    // Each position shows the verdict of the item placed there.
    expect(rows(restored).map((r) => r.dataset.verdict ?? null)).toEqual(
      order.map((item) => graded.slots[item] ?? null),
    );
    localStorage.removeItem(key);
  });

  it('announces moves through the player live region in the UI locale', async () => {
    const mounted = await mountPlayer(basic, { locale: 'pl', theme: 'dark', width: 390 });
    mounted.start.focus();
    await press(['Tab', 'Space']);
    await settlePlayer(mounted);
    const live = mounted.root.querySelector('.live') as HTMLElement;
    await expect.poll(() => live.textContent).toBe('Podniesiono „Let the dough rise”, pozycja 1 z 5.');
    await press(['ArrowDown']);
    await expect.poll(() => live.textContent).toBe('Przeniesiono „Let the dough rise” na pozycję 2 z 5.');
  });
});

describe('table-driven: fixture datasets x states x themes, pl and en', () => {
  it('covers every valid order fixture: both variants, 3 (the smallest), 5 and 10 items', () => {
    const sizes = new Set(datasets.flatMap((d) => d.elements.map((e) => e.slotIds.length)));
    for (const n of [3, 5, 10]) expect(sizes.has(n)).toBe(true);
    expect(Math.min(...sizes)).toBe(3);
    expect(datasets.some((d) => d.markup.includes('variant="horizontal"'))).toBe(true);
  });
  describeElementMatrix([orderElement], datasets);
});
