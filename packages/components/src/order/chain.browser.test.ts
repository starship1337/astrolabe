/**
 * `<astl-order variant="chain">` in a real browser, for what the fixture matrix does not see: the keyboard from an item
 * and from a box, two taps, a swap, a drag into a box, on to another and back, a finger that holds and one that
 * scrolls, the focus and the announcements, and how the boxes stand in a line, in lines and in a column. The brief's
 * Gherkin scenarios are marked.
 */
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { cdp, page, userEvent } from 'vitest/browser';
import { expectNoSeriousViolations } from '../../../player/src/testing/index.js';
import { centre, click, drag, finger, mouse, tap } from '../testing/pointer.js';
import { OrderElement } from './element.js';
import { orderManifest } from './manifest.js';
import {
  answersOf,
  at,
  describedBy,
  ITEMS,
  type Item,
  idOf,
  type Mounted,
  mount,
  rootOf,
  said,
  view,
} from './testing/mount.js';

const CHAIN = ' variant="chain"';
const LETTERS: readonly Item[] = [...'chtorsi'].map((letter) => [`kletter${letter}`, letter]);
const CORRECT = answersOf('Bread', 'Butter', 'Jam', 'Plate', 'Knife');

beforeAll(async () => {
  if (!customElements.get(orderManifest.tag)) customElements.define(orderManifest.tag, OrderElement);
  await page.viewport(1100, 1400);
});

afterEach(() => {
  document.body.replaceChildren();
});

const all = <E extends HTMLElement>({ order }: Mounted, selector: string) => [
  ...rootOf(order).querySelectorAll<E>(selector),
];
const boxes = (m: Mounted) => all<HTMLButtonElement>(m, 'button[data-box]');
const box = (m: Mounted, n: number) => boxes(m)[n - 1] as HTMLButtonElement;
/** The frame of a box, which takes its colours. */
const frame = (m: Mounted, n: number) => box(m, n).closest('[part~="box"]') as HTMLElement;
const chips = (m: Mounted) => all<HTMLButtonElement>(m, 'button[data-item]');
const chip = (m: Mounted, name: string) =>
  chips(m).find((button) => button.dataset.item === idOf(name)) as HTMLButtonElement;
const bank = (m: Mounted) => rootOf(m.order).querySelector<HTMLElement>('[part~="bank"]');
/** What a button shows: the text of its item, or the number of an empty box. */
const shows = (button: HTMLButtonElement) => {
  const slot = button.querySelector('slot');
  return slot === null
    ? said(button)
    : slot
        .assignedNodes()
        .map((node) => node.textContent)
        .join('');
};
const names = (m: Mounted) => boxes(m).map((button) => button.getAttribute('aria-label'));
/** Where the focus is: the text of an item to place, `box 3`, or nowhere in the task. */
const focus = (m: Mounted) => {
  const active = rootOf(m.order).activeElement as HTMLButtonElement | null;
  return active === null
    ? ''
    : active.dataset.box === undefined
      ? shows(active)
      : `box ${active.dataset.box}`;
};

async function keys(m: Mounted, ...sequence: string[]): Promise<void> {
  for (const key of sequence) await userEvent.keyboard(key);
  await m.order.updateComplete;
}

const settle = async ({ order }: Mounted) => {
  await order.updateComplete;
  await new Promise((resolve) => setTimeout(resolve, 0));
};

describe('building a chain', () => {
  it('stands empty boxes joined by arrows over the items to place, all in the Tab order', async () => {
    const m = await mount(view(CHAIN), { width: 708 });
    const before = m.order.innerHTML;
    expect(names(m)).toEqual([
      'Box 1: empty',
      'Box 2: empty',
      'Box 3: empty',
      'Box 4: empty',
      'Box 5: empty',
    ]);
    expect(boxes(m).map(shows)).toEqual(['1', '2', '3', '4', '5']);
    expect(all(m, '[part~="arrow"]')).toHaveLength(4);
    expect(chips(m).map(shows)).toEqual(ITEMS.map(([, name]) => name));
    expect(page.getByRole('group', { name: 'Items to place' }).element()).toBe(bank(m));
    expect(said(rootOf(m.order).querySelector('.hint'))).toBe(
      'Put the items in the boxes, from the first to the last.',
    );
    expect([m.order.getAnswers(), m.order.units()]).toEqual([{}, { answered: 0, total: 5 }]);
    const stops: string[] = [];
    for (let i = 0; i < 10; i++) {
      await userEvent.tab();
      stops.push(focus(m));
    }
    expect(stops).toEqual(['box 1', 'box 2', 'box 3', 'box 4', 'box 5', ...ITEMS.map(([, name]) => name)]);
    expect(describedBy(m.order, chip(m, 'Jam'))).toEqual([
      'Press Space to pick up an item. Then choose a box with the arrow keys and press Enter, or press a box. Escape cancels.',
    ]);
    expect(m.order.innerHTML).toBe(before);
  });

  it('Gherkin: When a keyboard student picks an item, chooses box 3 and presses Enter, Then it is there, announced, and the next item has the focus', async () => {
    const m = await mount(view(CHAIN), { width: 708 });
    chip(m, 'Bread').focus();
    await keys(m, ' ');
    expect(chip(m, 'Bread').getAttribute('aria-pressed')).toBe('true');
    expect(chip(m, 'Bread').querySelector('svg.move')).not.toBeNull();
    await keys(m, '{ArrowRight}', '{ArrowDown}', '{ArrowDown}');
    expect(frame(m, 3).hasAttribute('data-target')).toBe(true);
    await keys(m, '{Enter}');
    expect(m.order.getAnswers()).toEqual(at({ Bread: 3 }));
    expect(m.changes.map(({ answers }) => answers)).toEqual([at({ Bread: 3 })]);
    expect(names(m)[2]).toBe('Box 3: Bread');
    expect(chips(m).map(shows)).toEqual(['Butter', 'Jam', 'Plate', 'Knife']);
    expect(m.announced).toEqual([
      'Picked up “Bread”. Choose a box with the arrow keys and press Enter, or press a box.',
      'Box 1: empty',
      'Box 2: empty',
      'Box 3: empty',
      'Put “Bread” in box 3, 1 of 5 placed',
    ]);
    expect(focus(m)).toBe('Butter');
    // The arrows wrap: one back from the items to place is the last box. The last item leaves the focus on its box.
    await keys(m, ' ', '{ArrowLeft}', '{Enter}');
    expect([m.announced.at(-1), focus(m)]).toEqual(['Put “Butter” in box 5, 2 of 5 placed', 'Jam']);
    await keys(m, ' ', '{Home}', '{ArrowRight}', '{Enter}');
    await keys(m, '{Tab}', ' ', '{ArrowRight}', '{ArrowRight}', '{Enter}');
    expect([m.order.getAnswers(), focus(m)]).toEqual([
      at({ Jam: 1, Knife: 2, Bread: 3, Butter: 5 }),
      'Plate',
    ]);
    await keys(m, ' ', '{End}', '{ArrowLeft}', '{Enter}');
    expect(m.order.units()).toEqual({ answered: 5, total: 5 });
    expect(focus(m)).toBe('box 4');
    expect(said(bank(m))).toBe('Items to place Every item is in a box.');
  });

  it('takes an item from an empty box too: Enter waits, the arrow keys choose, Enter puts it there', async () => {
    const m = await mount(view(CHAIN), { width: 708 });
    m.order.setAnswers(at({ Jam: 1 }));
    await m.order.updateComplete;
    box(m, 2).focus();
    await keys(m, '{Enter}');
    expect(box(m, 2).getAttribute('aria-pressed')).toBe('true');
    await keys(m, '{ArrowDown}', '{ArrowDown}');
    expect(chip(m, 'Butter').closest('[part~="item"]')?.hasAttribute('data-target')).toBe(true);
    // The third item of the view order is in box 1.
    await keys(m, '{ArrowDown}');
    expect(frame(m, 1).hasAttribute('data-target')).toBe(true);
    await keys(m, '{ArrowUp}', '{Enter}');
    expect(m.order.getAnswers()).toEqual(at({ Jam: 1, Butter: 2 }));
    expect(m.announced).toEqual([
      'Box 2 waits for an item: choose one with the arrow keys and press Enter.',
      '“Bread”',
      '“Butter”',
      '“Jam”, in box 1',
      '“Butter”',
      'Put “Butter” in box 2, 2 of 5 placed',
    ]);
    expect(focus(m)).toBe('box 2');
  });

  it('sends the item of a full box back with Enter, and cancels with Escape', async () => {
    const m = await mount(view(CHAIN), { width: 708 });
    m.order.setAnswers(CORRECT);
    await m.order.updateComplete;
    box(m, 4).focus();
    await keys(m, '{Enter}');
    expect(m.changes.map(({ answers }) => answers)).toEqual([at({ Plate: '' })]);
    expect([m.announced, focus(m)]).toEqual([['“Plate” went back to the items to place'], 'box 4']);
    expect(chips(m).map(shows)).toEqual(['Plate']);
    // The same box waits now; Escape leaves it, and an item, as they were.
    await keys(m, '{Enter}', '{ArrowDown}', '{Escape}');
    expect(m.announced.at(-1)).toBe('Box 4 stays as it was.');
    chip(m, 'Plate').focus();
    await keys(m, ' ', '{ArrowDown}', '{Escape}');
    expect(m.announced.at(-1)).toBe('“Plate” stays where it was.');
    expect(rootOf(m.order).querySelector('[aria-pressed="true"], [data-target]')).toBeNull();
    expect(m.changes).toHaveLength(1);
  });

  it('puts an item with two taps, no dragging needed (WCAG 2.5.7); one put on a full box sends the other back', async () => {
    const m = await mount(view(CHAIN), { width: 708 });
    await tap(centre(chip(m, 'Jam')));
    await tap(centre(frame(m, 1), 40, 20));
    await settle(m);
    expect(m.order.getAnswers()).toEqual(at({ Jam: 1 }));
    await tap(centre(chip(m, 'Bread')));
    await tap(centre(frame(m, 1)));
    await settle(m);
    expect(m.order.getAnswers()).toEqual(at({ Bread: 1 }));
    expect(m.changes.at(-1)).toEqual({ answers: at({ Bread: 1, Jam: '' }) });
    expect(m.announced.at(-1)).toBe('Put “Bread” in box 1; “Jam” went back to the items to place');
    // An empty box first, then its item, also one that is in another box.
    await tap(centre(frame(m, 4)));
    await tap(centre(chip(m, 'Knife')));
    await tap(centre(frame(m, 5)));
    await tap(centre(frame(m, 1)));
    await settle(m);
    expect(m.order.getAnswers()).toEqual(at({ Knife: 4, Bread: 5 }));
    // A tap on the tray, off its items, puts a picked item back; a second tap on it does too.
    await tap(centre(chip(m, 'Jam')));
    await tap(centre(rootOf(m.order).querySelector('.bank-label') as Element));
    await tap(centre(chip(m, 'Jam')));
    await tap(centre(chip(m, 'Jam')));
    await settle(m);
    expect(rootOf(m.order).querySelector('[aria-pressed="true"]')).toBeNull();
    expect(m.order.getAnswers()).toEqual(at({ Knife: 4, Bread: 5 }));
  });

  it('drags an item into a box, on to a full one (they change places), and back to the items to place', async () => {
    const m = await mount(view(CHAIN), { width: 708 });
    await drag(centre(chip(m, 'Bread')), centre(frame(m, 2)));
    await settle(m);
    await drag(centre(chip(m, 'Knife')), centre(frame(m, 4)));
    await settle(m);
    expect(m.order.getAnswers()).toEqual(at({ Bread: 2, Knife: 4 }));
    await drag(centre(frame(m, 2)), centre(frame(m, 4), 10, 10));
    await settle(m);
    expect(m.order.getAnswers()).toEqual(at({ Bread: 4, Knife: 2 }));
    expect(m.announced.at(-1)).toBe('Put “Bread” in box 4; “Knife” moved to box 2');
    // Over the arrow after box 2 nothing takes it, and it glides home; over the tray it goes back.
    await drag(centre(frame(m, 4)), centre(all(m, '[part~="arrow"]')[1] as Element));
    await settle(m);
    await Promise.all(
      frame(m, 4)
        .getAnimations()
        .map(({ finished }) => finished),
    );
    expect(m.order.getAnswers()).toEqual(at({ Bread: 4, Knife: 2 }));
    await drag(centre(frame(m, 4)), centre(bank(m) as Element), false);
    await settle(m);
    expect(bank(m)?.hasAttribute('data-over')).toBe(true);
    await mouse('mouseReleased', centre(bank(m) as Element));
    await settle(m);
    expect(m.order.getAnswers()).toEqual(at({ Knife: 2 }));
    expect(rootOf(m.order).querySelector('[data-dragging], [data-over], [aria-pressed="true"]')).toBeNull();
  });

  it('follows a finger that holds an item; one that moves at once scrolls the page', async () => {
    const m = await mount(view(CHAIN), { width: 708 });
    expect(await finger(centre(chip(m, 'Bread')), centre(frame(m, 3)))).not.toContain(true);
    await settle(m);
    expect(m.order.getAnswers()).toEqual({});
    const touch = async (type: 'touchStart' | 'touchMove' | 'touchEnd', el?: Element) => {
      const page = window.frameElement?.getBoundingClientRect();
      const point = el === undefined ? null : centre(el);
      await cdp().send('Input.dispatchTouchEvent', {
        type,
        touchPoints: point === null ? [] : [{ x: point.x + (page?.x ?? 0), y: point.y + (page?.y ?? 0) }],
      });
    };
    await touch('touchStart', chip(m, 'Bread'));
    await new Promise((resolve) => setTimeout(resolve, 350));
    await touch('touchMove', frame(m, 5));
    await touch('touchMove', frame(m, 3));
    await touch('touchEnd');
    await settle(m);
    expect(m.order.getAnswers()).toEqual(at({ Bread: 3 }));
  });

  it('takes a position for one item at a time: the last one given has the box', async () => {
    const m = await mount(view(CHAIN), { width: 708 });
    m.order.setAnswers(at({ Bread: 1, Butter: 1, Jam: 9, Plate: 'x', Knife: 3 }));
    expect(m.order.getAnswers()).toEqual(at({ Butter: 1, Knife: 3 }));
    m.order.setAnswers(at({ Butter: '', Jam: 3 }));
    expect(m.order.getAnswers()).toEqual(at({ Jam: 3 }));
    expect(m.changes).toEqual([]);
  });
});

describe('checked and locked', () => {
  it('marks each box, "no answer" on an empty one, and forgets the mark of an item moved', async () => {
    const m = await mount(view(CHAIN), { width: 708 });
    m.order.setAnswers(at({ Bread: 1, Jam: 2, Butter: 3 }));
    m.order.feedback = {
      slots: { [idOf('Bread')]: 'correct', [idOf('Jam')]: 'incorrect', [idOf('Butter')]: 'incorrect' },
      group: 'partial',
    };
    await m.order.updateComplete;
    const verdicts = () => [1, 2, 3, 4, 5].map((n) => frame(m, n).dataset.verdict ?? null);
    expect(verdicts()).toEqual(['correct', 'incorrect', 'incorrect', 'empty', 'empty']);
    expect([1, 2, 4].map((n) => getComputedStyle(frame(m, n)).borderBlockStartStyle)).toEqual([
      'solid',
      'dashed',
      'dotted',
    ]);
    expect(describedBy(m.order, box(m, 2)).at(-1)).toBe('Not yet');
    expect(describedBy(m.order, box(m, 4)).at(-1)).toBe('No answer');
    // The two wrong ones change places: neither is marked, the right one still is.
    await drag(centre(frame(m, 2)), centre(frame(m, 3)));
    await settle(m);
    expect(verdicts()).toEqual(['correct', null, null, 'empty', 'empty']);
  });

  it('locks: nothing moves, the empty tray is gone, and the correct order reads in one line with its arrows', async () => {
    const m = await mount(view(CHAIN), { width: 708 });
    m.order.setAnswers(answersOf('Jam', 'Bread', 'Butter', 'Plate', 'Knife'));
    m.order.feedback = { slots: {}, group: 'incorrect' };
    m.order.solution = CORRECT;
    m.order.disabled = true;
    await m.order.updateComplete;
    expect(boxes(m).every((button) => button.disabled)).toBe(true);
    await click(centre(frame(m, 1)));
    await drag(centre(frame(m, 1)), centre(frame(m, 2)));
    await settle(m);
    expect([m.changes, bank(m)]).toEqual([[], null]);
    const solution = rootOf(m.order).querySelector('[part~="solution"]') as HTMLElement;
    expect(said(solution)).toBe('Correct order: Bread Butter Jam Plate Knife');
    expect(solution.querySelectorAll('svg:not(.astl-verdict-icon)')).toHaveLength(4);
    const lines = [...solution.querySelectorAll('.astl-solution-label, .text')].map((el) =>
      Math.round(el.getBoundingClientRect().bottom),
    );
    expect(Math.max(...lines) - Math.min(...lines)).toBeLessThan(3);
    // Items left out stay in the tray, to be seen.
    m.order.setAnswers(at({ Plate: '' }));
    await m.order.updateComplete;
    expect(chips(m).map((button) => [shows(button), button.disabled])).toEqual([['Plate', true]]);
    m.order.feedback = { slots: {}, group: 'correct' };
    await m.order.updateComplete;
    expect(rootOf(m.order).querySelector('[part~="solution"]')).toBeNull();
  });
});

describe('looks', () => {
  const way = (m: Mounted) => rootOf(m.order).querySelector<HTMLElement>('.links')?.dataset.way;
  const places = (m: Mounted) => [1, 2, 3, 4, 5].map((n) => frame(m, n).getBoundingClientRect());
  /** The boxes in each line, from the top. */
  const lines = (m: Mounted) => {
    const tops = boxes(m).map((_, k) => Math.round(frame(m, k + 1).getBoundingClientRect().top));
    return [...new Set(tops)].map((top) => tops.filter((other) => other === top).length);
  };

  it('stands five words in one line where they fit and in a column on a phone, the arrows between them', async () => {
    const wide = await mount(view(CHAIN), { width: 708 });
    expect([way(wide), lines(wide)]).toEqual(['line', [5]]);
    const [first, second] = places(wide) as [DOMRect, DOMRect];
    const [arrow] = all(wide, '[part~="arrow"]').map((el) => el.getBoundingClientRect()) as [DOMRect];
    expect([arrow.left >= first.right - 1, arrow.right <= second.left + 1]).toEqual([true, true]);
    const phone = await mount(view(CHAIN), { width: 290 });
    expect([way(phone), lines(phone)]).toEqual(['column', [1, 1, 1, 1, 1]]);
    const [top, next] = places(phone) as [DOMRect, DOMRect];
    const [down] = all(phone, '[part~="arrow"]').map((el) => el.getBoundingClientRect()) as [DOMRect];
    expect([down.top >= top.bottom - 1, down.bottom <= next.top + 1]).toEqual([true, true]);
    expect(top.width).toBe(phone.order.getBoundingClientRect().width);
  });

  it('stands the letters of a word in even lines on a phone, with an arrow at the end of a line', async () => {
    const m = await mount(view(CHAIN, LETTERS), { width: 290 });
    expect([way(m), lines(m)]).toEqual(['lines', [3, 3, 1]]);
    expect(all(m, '[part~="arrow"]')).toHaveLength(6);
    const edge = m.order.getBoundingClientRect().right;
    expect(all(m, '[part~="arrow"]').every((el) => el.getBoundingClientRect().right <= edge + 1)).toBe(true);
  });

  it('follows the width it is given, and keeps what stands in the boxes', async () => {
    const m = await mount(view(CHAIN), { width: 708 });
    m.order.setAnswers(CORRECT);
    (m.order.closest('.astl-theme') as HTMLElement).style.inlineSize = '290px';
    await expect.poll(() => way(m)).toBe('column');
    expect([lines(m), m.order.getAnswers()]).toEqual([[1, 1, 1, 1, 1], CORRECT]);
  });

  it('measures its words again once a face has loaded, which widens them and not the room', async () => {
    const m = await mount(view(CHAIN), { width: 708 });
    // The first width it hears of comes a frame or two after the mount, and measures too.
    for (let i = 0; i < 3; i++) await new Promise((resolve) => requestAnimationFrame(resolve));
    // As a wider face does: no width that is followed changes with it.
    m.order.style.fontSize = '2rem';
    await settle(m);
    expect(lines(m)).toEqual([5]);
    document.fonts.dispatchEvent(new Event('loadingdone'));
    await settle(m);
    expect(lines(m)).toEqual([3, 2]);
  });

  it('runs from the right in right-to-left text, its arrows turned', async () => {
    const m = await mount(view(CHAIN), { width: 708, dir: 'rtl' });
    const [first, second] = places(m) as [DOMRect, DOMRect];
    expect(first.left).toBeGreaterThan(second.right);
    const arrow = rootOf(m.order).querySelector('[part~="arrow"] > svg') as Element;
    expect(getComputedStyle(arrow).scale).toBe('-1 1');
    // The arrow keys go the way the boxes stand.
    chip(m, 'Bread').focus();
    await keys(m, ' ', '{ArrowLeft}', '{Enter}');
    expect(m.order.getAnswers()).toEqual(at({ Bread: 1 }));
  });

  it('has no serious accessibility violations with an item picked, a box waiting, verdicts and the solution', async () => {
    const m = await mount(view(CHAIN), { width: 708 });
    const host = m.order.closest('.astl-theme') as HTMLElement;
    await expectNoSeriousViolations(host);
    chip(m, 'Bread').focus();
    await keys(m, ' ', '{ArrowDown}');
    await expectNoSeriousViolations(host);
    await keys(m, '{Enter}');
    box(m, 2).focus();
    await keys(m, '{Enter}', '{ArrowDown}');
    await expectNoSeriousViolations(host);
    await keys(m, '{Escape}');
    m.order.feedback = { slots: { [idOf('Bread')]: 'incorrect' }, group: 'partial' };
    m.order.solution = CORRECT;
    m.order.disabled = true;
    await m.order.updateComplete;
    await expectNoSeriousViolations(host);
  });
});
