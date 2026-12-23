/** A board that fills its place, as a scratchpad beside a card does, and one its element opens and closes itself. */
import type { DrawingItem } from '@astl/core/drawing';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cdp } from 'vitest/browser';
import {
  all,
  type BoardHost,
  boardWindow,
  button,
  click,
  drag,
  drawn,
  find,
  finger,
  keyboard,
  keys,
  mountBoard,
  onSheet,
  press,
  settled,
  touch,
} from '../testing/board.js';
import { expectNoSeriousViolations, expectTargetSizes } from '../testing/invariants.js';

beforeAll(() => boardWindow());
beforeEach(() => boardWindow());
afterEach(() => {
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

const focused = (host: BoardHost): Element | null => (host.renderRoot as ShadowRoot).activeElement;
const part = (host: BoardHost, selector: string): HTMLElement => find(host, selector) as HTMLElement;
const boxOf = (host: BoardHost, selector: string): DOMRect => part(host, selector).getBoundingClientRect();

/** The tool a key takes in hand: in a narrow place the shapes are under one button. */
const take = async (host: BoardHost, key: string): Promise<void> => {
  await onSheet(host);
  await keys(host, key);
};

const RECT: DrawingItem = { type: 'rect', at: [100, 100], size: [120, 80] };
/** Lower than a place 500 px high shows. */
const LOW: DrawingItem = { type: 'rect', at: [100, 700], size: [120, 80] };

const inPlace = (items: readonly DrawingItem[] = [], width = 568): Promise<BoardHost> =>
  mountBoard({ items, width, fills: 500 });

describe('a board that fills its place', () => {
  it('is as large as its place, and its sheet as what its tools leave', async () => {
    const host = await inPlace();
    const board = boxOf(host, '.board');
    expect([board.width, board.height]).toEqual([568, 500]);
    const view = part(host, '.view');
    expect(part(host, '.sheet').offsetHeight).toBe(view.clientHeight);
    expect(view.scrollHeight).toBe(view.clientHeight);
    expect(boxOf(host, '.view').bottom).toBeCloseTo(board.bottom - 2, 0);
  });

  it('has room to draw in however narrow it is, its name for assistive tech and no question', async () => {
    const host = await inPlace([], 540);
    expect(find(host, '.card')).toBeNull();
    expect(find(host, '#task')).toBeNull();
    expect(part(host, '.sheet').ariaLabel).toBe('Brudnopis');
    await drag(host, [100, 100], [200, 160]);
    expect(drawn(host)).toMatchObject([{ type: 'pen' }]);
    await expectNoSeriousViolations(host);
    expectTargetSizes(host.renderRoot as ShadowRoot, 'a filled place');
  });

  it('scrolls a longer sheet under tools that stay, and draws where the pointer is', async () => {
    const host = await inPlace([LOW]);
    const view = part(host, '.view');
    // Four squares under the lowest item.
    expect(part(host, '.sheet').offsetHeight).toBe(860);
    const bar = boxOf(host, '.bar').top;
    view.scrollTop = 300;
    await settled(host);
    expect(boxOf(host, '.bar').top).toBe(bar);
    await press(host, 'Zaznacz i przesuń');
    await drag(host, [100, 740], [140, 640]);
    expect(drawn(host)).toEqual([{ ...LOW, at: [140, 600] }]);
  });

  it('keeps the keyboard cursor in sight as it goes down', async () => {
    const host = await inPlace([LOW]);
    await onSheet(host);
    await keys(host, 'L', ...Array.from({ length: 30 }, () => '{ArrowDown}'));
    const view = part(host, '.view');
    expect(view.scrollTop).toBeGreaterThan(0);
    const cursor = part(host, '.cursor').getBoundingClientRect();
    expect(cursor.bottom).toBeLessThanOrEqual(view.getBoundingClientRect().bottom);
  });

  it('shows the whole width of what was drawn on a wider sheet', async () => {
    const host = await inPlace([{ type: 'rect', at: [900, 100], size: [100, 80] }]);
    const sheet = boxOf(host, '.sheet');
    const drawing = part(host, 'svg.drawing rect').getBoundingClientRect();
    expect(sheet.width).toBeLessThanOrEqual(568);
    expect(drawing.right).toBeLessThanOrEqual(sheet.right);
    // It still fills the place.
    expect(part(host, '.sheet').offsetHeight).toBeGreaterThanOrEqual(part(host, '.view').clientHeight - 1);
    await take(host, 'L');
    await drag(host, [100, 100], [300, 100]);
    expect(drawn(host).at(-1)).toEqual({ type: 'line', from: [100, 100], to: [300, 100] });
  });

  it('draws with one finger and moves its sheet with two', async () => {
    await cdp().send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
    try {
      const host = await inPlace([LOW]);
      await take(host, 'L');
      await finger(host, [100, 100], [300, 100]);
      expect(drawn(host)).toHaveLength(2);
      const view = part(host, '.view');
      expect(view.scrollTop).toBe(0);
      await touch(host, 'touchStart', [100, 300], [200, 300]);
      await touch(host, 'touchMove', [100, 290], [200, 290]);
      await touch(host, 'touchEnd');
      expect(view.scrollTop).toBeCloseTo(10, 0);
      expect(part(host, 'svg.drawing').getBoundingClientRect().width).toBeCloseTo(view.clientWidth, 0);
      expect(drawn(host)).toHaveLength(2);
    } finally {
      await cdp().send('Emulation.setTouchEmulationEnabled', { enabled: false });
    }
  });

  it('has its formula field at its own end, and shows it where that lies below the window', async () => {
    const above = document.createElement('div');
    above.style.setProperty('block-size', '600px');
    document.body.append(above);
    const host = await inPlace();
    await take(host, 'W');
    window.scrollTo(0, 0);
    expect(boxOf(host, '.board').bottom).toBeGreaterThan(window.innerHeight);
    await click(host, [60, 60]);
    await vi.waitFor(() => expect(focused(host)?.className).toBe('formula-input'));
    await settled(host);
    const field = part(host, '.formula-input').getBoundingClientRect();
    expect(field.bottom).toBeLessThanOrEqual(window.innerHeight);
    expect(boxOf(host, '.dock').bottom).toBeCloseTo(boxOf(host, '.board').bottom - 2, 0);
    // A keyboard on the screen: the page scrolls it, and the place keeps its parts where they are.
    const [bar, dock] = [boxOf(host, '.bar').top, boxOf(host, '.dock').bottom];
    await keyboard(host, 100, 500);
    expect([boxOf(host, '.bar').top, boxOf(host, '.dock').bottom]).toEqual([bar, dock]);
  });

  it('opens over the whole window under its name, and comes back into its place', async () => {
    const host = await inPlace([RECT]);
    await press(host, 'Cały ekran');
    const dialog = part(host, 'dialog');
    expect(dialog.ariaLabel).toBe('Brudnopis');
    expect(part(host, '.bar.top .name').textContent).toBe('Brudnopis');
    expect(find(host, '.strip')).toBeNull();
    expect(all(host, '.bar.top button').some((one) => /treść/i.test(one.textContent))).toBe(false);
    await take(host, 'L');
    await drag(host, [300, 100], [400, 100]);
    await press(host, 'Gotowe');
    expect(find(host, 'dialog')).toBeNull();
    expect(focused(host)).toBe(button(host, 'Cały ekran'));
    expect(host.closed).toBe(1);
    expect(drawn(host)).toHaveLength(2);
    expect(boxOf(host, '.board').height).toBe(500);
    expect(part(host, '.sheet').offsetHeight).toBe(part(host, '.view').clientHeight);
  });
});

describe('a board its element opens', () => {
  it('opens over the whole window from a place with no size, and says when the student closed it', async () => {
    const host = await mountBoard({ items: [RECT], width: 0, fills: 0 });
    host.board.open();
    await settled(host);
    expect(part(host, 'dialog').matches(':modal')).toBe(true);
    expect(host.board.whole).toBe(true);
    expect(focused(host)).toBe(find(host, '.sheet'));
    expect(boxOf(host, '.sheet').width).toBe(window.innerWidth);
    await take(host, 'L');
    await drag(host, [300, 100], [400, 100]);
    expect(drawn(host).at(-1)).toEqual({ type: 'line', from: [300, 100], to: [400, 100] });
    await keys(host, '{Escape}');
    expect([host.board.whole, host.closed]).toEqual([false, 1]);
  });

  it('closes, keeping what is being typed', async () => {
    const host = await inPlace();
    host.board.open();
    await settled(host);
    await press(host, 'Tekst');
    await drag(host, [200, 114], [201, 114]);
    await keys(host, 'a');
    host.board.close();
    await settled(host);
    expect(find(host, 'dialog')).toBeNull();
    expect(drawn(host)).toMatchObject([{ type: 'text', text: 'a' }]);
  });

  it('is emptied in one step, which the student can take back', async () => {
    const host = await inPlace([RECT, LOW]);
    host.board.clear();
    await settled(host);
    expect(host.value).toBe('');
    expect(host.said).toEqual([]);
    await press(host, 'Cofnij');
    expect(drawn(host)).toEqual([RECT, LOW]);
  });

  it('takes the focus on its sheet', async () => {
    const host = await inPlace();
    host.board.focus();
    await settled(host);
    expect(focused(host)).toBe(find(host, '.sheet'));
  });
});
