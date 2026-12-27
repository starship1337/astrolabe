/** The board in the whole window, as a card where the page has no room, on a phone, and once nobody draws any more. */
import type { DrawingItem } from '@astl/core/drawing';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cdp, userEvent } from 'vitest/browser';
import { centre, mouse } from '../../../components/src/testing/pointer.js';
import {
  all,
  type BoardHost,
  type BoardSetup,
  boardWindow,
  button,
  click,
  drag,
  drawn,
  find,
  finger,
  focused,
  formulaField,
  keyboard,
  keys,
  mountBoard,
  press,
  settled,
  taken,
  touch,
} from '../testing/board.js';
import {
  expectNoSeriousViolations,
  expectReadableText,
  expectTargetSizes,
  expectVerdictBordersOnly,
} from '../testing/invariants.js';

beforeAll(() => boardWindow());
beforeEach(() => boardWindow());
afterEach(() => {
  vi.restoreAllMocks();
  document.body.replaceChildren();
  document.body.removeAttribute('style');
});

const names = (host: BoardHost, row: string): (string | null)[] =>
  all(host, `[data-row="${row}"] .tool`).map((one) => one.ariaLabel ?? one.textContent.trim());
const boxOf = (host: BoardHost, selector: string): DOMRect =>
  (find(host, selector) as HTMLElement).getBoundingClientRect();
const zoom = (host: BoardHost): string | undefined => find(host, 'output')?.textContent.trim();
/** Which point of the sheet is at this one of the window. */
const under = (host: BoardHost, [x, y]: readonly [x: number, y: number]): readonly number[] => {
  const sheet = boxOf(host, '.sheet');
  const { width } = (find<SVGSVGElement>(host, 'svg.drawing') as SVGSVGElement).viewBox.baseVal;
  return [x - sheet.x, y - sheet.y].map((side) => (side * width) / sheet.width);
};
/** The wheel turned there with Ctrl, as a trackpad's pinch is. */
const pinch = async (
  host: BoardHost,
  [clientX, clientY]: readonly [x: number, y: number],
): Promise<WheelEvent> => {
  const init = { clientX, clientY, deltaY: -140, ctrlKey: true, bubbles: true, cancelable: true };
  const wheel = new WheelEvent('wheel', init);
  find(host, '.view')?.dispatchEvent(wheel);
  await settled(host);
  return wheel;
};

const RECT: DrawingItem = { type: 'rect', at: [100, 100], size: [120, 80] };
const LINE: DrawingItem = { type: 'line', from: [300, 100], to: [400, 100] };
/** As much as an answer may hold, short of a few letters. */
const NEARLY_FULL: readonly DrawingItem[] = Array.from({ length: 48 }, (_, i) => ({
  type: 'text',
  at: [20, 20 + 5 * i],
  text: 'ab '.repeat(666),
  size: [100, 20],
}));

const inWindow = async (setup: BoardSetup = {}): Promise<BoardHost> => {
  const host = await mountBoard(setup);
  await press(host, 'Cały ekran');
  return host;
};
/** Zoomed in, the point of the sheet under the pointer stays under it while it is dragged. */
const moves = async (host: BoardHost): Promise<void> => {
  await pinch(host, [700, 400]);
  const taken = under(host, [700, 400]);
  await mouse('mouseMoved', { x: 700, y: 400 });
  await mouse('mousePressed', { x: 700, y: 400 });
  await mouse('mouseMoved', { x: 650, y: 380 });
  await mouse('mouseMoved', { x: 580, y: 330 });
  await mouse('mouseReleased', { x: 580, y: 330 });
  await settled(host);
  expect(under(host, [580, 330])).toEqual(taken.map((side) => expect.closeTo(side, 0)));
};
/** On a phone: the window's width, less what the page keeps free beside the board. */
const onPhone = async (setup: BoardSetup = {}): Promise<BoardHost> => {
  await boardWindow(390, 760);
  return mountBoard({ width: 358, ...setup });
};

describe('the whole window', () => {
  it('holds the same board, with the question at hand, and gives it back', async () => {
    const host = await inWindow({ items: [RECT] });
    const dialog = find<HTMLDialogElement>(host, 'dialog');
    expect(dialog?.matches(':modal')).toBe(true);
    expect(dialog?.contains(find(host, '#task'))).toBe(true);
    expect(dialog?.getAttribute('aria-labelledby')).toBe('task');
    const { width, height } = boxOf(host, 'dialog');
    expect([width, height]).toEqual([window.innerWidth, window.innerHeight]);
    expect(focused(host)).toBe(find(host, '.sheet'));
    // The page behind keeps its length.
    expect(host.offsetHeight).toBeGreaterThan(400);
    await press(host, 'Linia');
    await drag(host, [300, 100], [400, 100]);
    await press(host, 'Gotowe');
    expect(find(host, 'dialog')).toBeNull();
    expect(focused(host)).toBe(button(host, 'Cały ekran'));
    expect(drawn(host)).toEqual([RECT, LINE]);
  });

  it('closes on Escape once there is nothing else to let go of', async () => {
    const host = await inWindow({ items: [RECT] });
    await press(host, 'Zaznacz i przesuń');
    await click(host, [100, 140]);
    await keys(host, '{Escape}');
    expect([all(host, '.picked').length, find(host, 'dialog') === null]).toEqual([0, false]);
    await keys(host, '{Escape}');
    expect(find(host, 'dialog')).toBeNull();
  });

  it('keeps its Escape: what listens around the element, a dialog that holds the player, never hears it', async () => {
    const host = await inWindow({ items: [RECT] });
    const heard: string[] = [];
    host.addEventListener('keydown', ({ key }) => heard.push(key));
    await keys(host, '{ArrowUp}', '{Escape}');
    expect([find(host, 'dialog'), heard]).toEqual([null, ['ArrowUp']]);
  });

  it('keeps what is being typed when it opens and when it closes', async () => {
    const host = await mountBoard();
    await press(host, 'Tekst');
    await click(host, [200, 114]);
    await keys(host, 'a');
    await press(host, 'Cały ekran');
    await press(host, 'Tekst');
    await click(host, [300, 114]);
    await keys(host, 'b');
    await press(host, 'Gotowe');
    expect(drawn(host)).toMatchObject([{ text: 'a' }, { text: 'b' }]);
  });

  it('hides the question and shows it again', async () => {
    const host = await inWindow();
    expect(button(host, 'Ukryj treść').getAttribute('aria-expanded')).toBe('true');
    const height = boxOf(host, '.view').height;
    await press(host, 'Ukryj treść');
    expect(find(host, '#task')?.checkVisibility()).toBe(false);
    expect(boxOf(host, '.view').height).toBeGreaterThan(height);
    await press(host, 'Pokaż treść');
    expect(find(host, '#task')?.checkVisibility()).toBe(true);
  });

  it('says what happens on it itself: nothing outside an open window is read', async () => {
    const host = await inWindow({ items: [RECT] });
    await keys(host, '{Control>}a{/Control}');
    await vi.waitFor(() =>
      expect(find(host, 'dialog [aria-live="polite"]')?.textContent).toBe('Zaznaczono 1 element'),
    );
    expect(host.said).toEqual([]);
  });

  it('zooms by its buttons and the wheel with Ctrl, and what is drawn is as large as it was', async () => {
    const host = await inWindow({ items: [RECT] });
    expect(zoom(host)).toBe('100%');
    await press(host, 'Powiększ');
    expect(zoom(host)).toBe('125%');
    await press(host, 'Linia');
    await drag(host, [300, 100], [400, 100]);
    expect(drawn(host)[1]).toEqual(LINE);
    await press(host, 'Pomniejsz');
    expect(zoom(host)).toBe('100%');
    const before = under(host, [700, 400]);
    expect((await pinch(host, [700, 400])).defaultPrevented, 'the page itself does not zoom').toBe(true);
    expect(zoom(host)).toBe('201%');
    // The point under the pointer stays there.
    expect(under(host, [700, 400])).toEqual(before.map((side) => expect.closeTo(side, 0)));
  });

  it('two fingers zoom it and move it, and draw nothing', async () => {
    const host = await inWindow({ items: [RECT] });
    await press(host, 'Linia');
    await touch(host, 'touchStart', [300, 300]);
    await touch(host, 'touchStart', [300, 300], [400, 300]);
    const both = () => touch(host, 'touchMove', [250, 300], [450, 300]);
    expect(await taken(host, both), 'the page itself does not zoom').toEqual([true]);
    await touch(host, 'touchEnd');
    expect(zoom(host)).toBe('200%');
    // Nor does a third one, which only holds the tablet.
    await touch(host, 'touchStart', [300, 300], [400, 300]);
    await touch(host, 'touchStart', [300, 300], [400, 300], [320, 340]);
    await touch(host, 'touchMove', [300, 300], [400, 300], [380, 340]);
    await touch(host, 'touchEnd');
    expect(host.reported).toEqual([]);
    // Around what was under the fingers, which is in sight.
    await finger(host, [300, 300], [400, 300]);
    expect(drawn(host)[1]).toEqual({ type: 'line', from: [300, 300], to: [400, 300] });
  });
});

describe('a place with little room', () => {
  it('has the shapes under one button, which shows the one last used', async () => {
    const host = await mountBoard({ width: 640 });
    expect(names(host, 'tools')).not.toContain('Strzałka');
    const shapes = (): HTMLButtonElement => button(host, 'Linie i figury');
    expect(shapes().getAttribute('aria-expanded')).toBe('false');
    await press(host, 'Linie i figury');
    expect(shapes().getAttribute('aria-expanded')).toBe('true');
    expect(names(host, 'shapes')).toEqual(['Linia', 'Strzałka', 'Prostokąt', 'Koło i elipsa', 'Figury']);
    await press(host, 'Strzałka');
    expect([find(host, '[data-row="shapes"]'), shapes().getAttribute('aria-pressed')]).toEqual([
      null,
      'true',
    ]);
    await drag(host, [300, 100], [400, 100]);
    expect(drawn(host)).toEqual([{ ...LINE, type: 'arrow' }]);
    // A press on the sheet folds them.
    await press(host, 'Linie i figury');
    await drag(host, [300, 140], [400, 140]);
    expect(find(host, '[data-row="shapes"]')).toBeNull();
  });

  it('with none at all shows the drawing and a button that opens the window', async () => {
    const host = await onPhone();
    expect(names(host, 'window')).toEqual(['Otwórz tablicę']);
    expect(find(host, '[data-row="tools"]')).toBeNull();
    // Nothing is drawn by a finger that scrolls the page.
    await finger(host, [100, 60], [100, 120]);
    expect(host.value).toBe('');
    await press(host, 'Otwórz tablicę');
    expect(find(host, 'dialog')).not.toBeNull();
    await finger(host, [100, 60], [160, 120]);
    await press(host, 'Gotowe');
    expect(drawn(host)).toHaveLength(1);
    expect(names(host, 'window')).toEqual(['Rysuj i licz dalej']);
    expect(focused(host)).toBe(button(host, 'Rysuj i licz dalej'));
    // The picture opens it too.
    await click(host, [100, 60]);
    expect(find(host, 'dialog')).not.toBeNull();
  });

  it.each(['pl', 'en'])('on the page has every tool in one row, however wide it is (%s)', async (lang) => {
    const tools = ['draw', 'text', 'formula', 'axes'] as const;
    for (const [width, every] of [
      [560, false],
      [667, false],
      [668, true],
      // What a player leaves it that nobody made wider.
      [676, true],
      [900, true],
    ] as const) {
      const host = await mountBoard({ width, lang, tools });
      const bar = boxOf(host, '.bar');
      const last = all(host, '.bar .tool').at(-1)?.getBoundingClientRect();
      expect([width, bar.right - (last?.right ?? 0) >= 4]).toEqual([width, true]);
      expect([width, all(host, '[data-row="tools"] .tool').length]).toEqual([width, every ? 14 : 10]);
      host.remove();
    }
  });

  it.each([
    ['pl', 'Cały ekran', 'Prostokąt'],
    ['en', 'Full window', 'Rectangle'],
  ])(
    'on a tablet held upright has the tools of the whole window in one row, the shapes under their button (%s)',
    async (lang, open, rectangle) => {
      for (const [width, every] of [
        [720, false],
        [768, false],
        [1007, false],
        [1008, true],
      ] as const) {
        await boardWindow(width, 1024);
        const host = await mountBoard({ items: [RECT], lang, tools: ['draw', 'text', 'formula', 'axes'] });
        await press(host, open);
        const bar = boxOf(host, '.bar.top');
        const tools = all(host, '[data-row="tools"] .tool').map((tool) => tool.getBoundingClientRect());
        const rows = new Set(tools.map(({ top, height }) => Math.round(top + height / 2)));
        expect([width, rows.size, Math.max(...tools.map(({ right }) => right)) <= bar.right]).toEqual([
          width,
          1,
          true,
        ]);
        expect([width, names(host, 'tools').includes(rectangle)]).toEqual([width, every]);
        host.remove();
      }
    },
  );

  it('there opens the shapes right under their button', async () => {
    await boardWindow(768, 1024);
    const host = await inWindow();
    await press(host, 'Linie i figury');
    const [opener, shapes] = [button(host, 'Linie i figury'), find(host, '[data-row="shapes"]')].map((one) =>
      (one as HTMLElement).getBoundingClientRect(),
    );
    // Right under it, over the question.
    expect((shapes?.top ?? 0) - (opener?.bottom ?? 0)).toBeLessThan(20);
    expect([(shapes?.left ?? 0) < (opener?.left ?? 0), (shapes?.right ?? 0) > (opener?.right ?? 0)]).toEqual([
      true,
      true,
    ]);
    await expectNoSeriousViolations(host);
    await press(host, 'Prostokąt');
    expect(find(host, '[data-row="shapes"]')).toBeNull();
    await drag(host, [100, 200], [220, 280]);
    expect(drawn(host)).toMatchObject([{ type: 'rect', at: [100, 200], size: [120, 80] }]);
  });

  it('on a phone keeps the tools under the thumb, and the drawing wholly in sight', async () => {
    const host = await onPhone({ items: [RECT, LINE] });
    // The card shows all of it.
    expect(boxOf(host, 'svg.drawing').width).toBeLessThanOrEqual(358);
    await press(host, 'Rysuj i licz dalej');
    const bar = boxOf(host, '[data-row="phone"]');
    expect(bar.bottom).toBe(window.innerHeight);
    expect(bar.top).toBeGreaterThan(boxOf(host, '.view').top);
    expect(names(host, 'phone')).toEqual([
      'Zaznacz i przesuń',
      'Rysuj',
      'Gumka',
      'Linie i figury',
      'Tekst',
      'Wzór i obliczenia',
    ]);
    const view = find(host, '.view') as HTMLElement;
    expect(view.scrollWidth).toBeLessThanOrEqual(view.clientWidth);
  });

  it.each([
    ['pl', ''],
    ['en', ''],
    ['pl', 'Verdana, sans-serif'],
    ['en', 'Verdana, sans-serif'],
  ])(
    'on a phone has the way back in one row with the buttons before it, however wide its face (%s, "%s")',
    async (lang, face) => {
      for (const width of [312, 320, 344, 360, 375, 390, 430]) {
        await boardWindow(width, 700);
        const host = await mountBoard({ width: width - 32, lang });
        if (face !== '') host.style.setProperty('--astl-font-body', face);
        await click(host, [60, 60]);
        const [done, ...others] = all(host, '.bar.top .tool').reverse();
        const at = done?.getBoundingClientRect() ?? new DOMRect();
        expect([width, others.length > 2, at.width >= 44]).toEqual([width, true, true]);
        for (const other of others) {
          const { top, bottom, right } = other.getBoundingClientRect();
          expect([width, other.textContent.trim(), top, bottom]).toEqual([
            width,
            other.textContent.trim(),
            at.top,
            at.bottom,
          ]);
          expect(right).toBeLessThanOrEqual(at.left);
        }
        expect(at.right).toBeLessThanOrEqual(width);
        host.remove();
      }
    },
  );

  it('is as high as a phone’s keyboard leaves of the window, with what is being typed in sight', async () => {
    const host = await onPhone();
    await press(host, 'Otwórz tablicę');
    await press(host, 'Wzór i obliczenia');
    await click(host, [60, 414]);
    await vi.waitFor(() => expect(focused(host)?.className).toBe('formula-input'));
    await keys(host, '1/2');
    const dialog = (): readonly number[] => {
      const { top, bottom } = boxOf(host, 'dialog');
      return [top, bottom];
    };
    expect(dialog()).toEqual([0, 760]);
    await keyboard(host, 0, 440);
    expect(dialog()).toEqual([0, 440]);
    expect(boxOf(host, '.dock').bottom).toBeLessThanOrEqual(440);
    const [view, typed] = [boxOf(host, '.view'), boxOf(host, '.typed')];
    expect(typed.top).toBeGreaterThanOrEqual(view.top);
    expect(typed.bottom).toBeLessThanOrEqual(view.bottom);
    await keyboard(host);
    expect(dialog()).toEqual([0, 760]);
  });

  it('on a phone on its side has a phone’s tools, and over its keyboard the field that is typed in', async () => {
    await boardWindow(844, 390);
    const host = await mountBoard({ width: 800 });
    await press(host, 'Cały ekran');
    expect(boxOf(host, '[data-row="phone"]').bottom).toBe(390);
    await press(host, 'Wzór i obliczenia');
    await click(host, [100, 60]);
    await vi.waitFor(() => expect(focused(host)?.className).toBe('formula-input'));
    await keyboard(host, 0, 170);
    const [bar, field] = [boxOf(host, '.bar.top'), boxOf(host, '.formula-box')];
    expect(field.top).toBeGreaterThan(bar.bottom);
    expect(field.bottom).toBeLessThan(170);
  });

  it('shows a text written low on the sheet over the keyboard and what stands on the corners', async () => {
    const host = await onPhone();
    await press(host, 'Otwórz tablicę');
    await press(host, 'Tekst');
    await click(host, [60, 500]);
    await keyboard(host, 0, 440);
    const [typed, look] = [boxOf(host, '.typing'), boxOf(host, '.corners > div')];
    expect(look.bottom).toBeLessThanOrEqual(boxOf(host, '.view').bottom);
    expect(typed.bottom).toBeLessThan(look.top);
    expect(typed.top).toBeGreaterThanOrEqual(boxOf(host, '.view').top);
  });

  it('shows the line being typed over what stands on the corners, however long the text gets', async () => {
    const host = await onPhone();
    await press(host, 'Otwórz tablicę');
    await press(host, 'Tekst');
    await click(host, [60, 100]);
    await keyboard(host, 0, 440);
    const inSight = (): readonly [number, number] => [
      boxOf(host, '.view').top,
      boxOf(host, '.corners > div').top,
    ];
    for (const line of ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 'k', 'l'])
      await keys(host, `${line}{Enter}`);
    const [top, bottom] = inSight();
    expect(boxOf(host, '.typing').height).toBeGreaterThan(bottom - top);
    expect(boxOf(host, '.typing').bottom).toBeLessThan(bottom);
    expect(boxOf(host, '.typing').bottom).toBeGreaterThan(top + 28);
    // Back in its first line, that one.
    (focused(host) as HTMLTextAreaElement).setSelectionRange(1, 1);
    await keys(host, 'a');
    expect(drawn(host)).toMatchObject([{ text: expect.stringMatching(/^aa\nb/) }]);
    expect(boxOf(host, '.typing').top).toBeGreaterThanOrEqual(top);
    expect(boxOf(host, '.typing').top + 28).toBeLessThan(bottom);
  });

  it('a place that does not show yet has the layout it will most likely show in', async () => {
    const wide = await mountBoard({ hidden: true });
    expect(find(wide, '.card')).toBeNull();
    // The card of a player takes 760 px, its padding and its border with it.
    expect(find<SVGSVGElement>(wide, 'svg.drawing')?.viewBox.baseVal.width).toBe(692);
    expect(find(await onPhone({ hidden: true }), '.card')).not.toBeNull();
  });

  it('a place that has shrunk under someone’s hand keeps what they had begun', async () => {
    const host = await mountBoard();
    await press(host, 'Tekst');
    await click(host, [200, 114]);
    await keys(host, 'a');
    (host.parentElement as HTMLElement).style.setProperty('inline-size', '358px');
    await vi.waitFor(() => expect(names(host, 'window')).toEqual(['Rysuj i licz dalej']));
    (host.parentElement as HTMLElement).style.setProperty('inline-size', '900px');
    await vi.waitFor(() => expect(names(host, 'window')).toEqual(['Cały ekran']));
    expect(drawn(host)).toMatchObject([{ text: 'a' }]);
    expect(find(host, '.typing')).toBeNull();
  });
});

describe('a keyboard over the page', () => {
  /** On a tablet, with a sheet that goes on below the window. */
  const onTablet = async (): Promise<BoardHost> => {
    await boardWindow(800, 1000);
    return mountBoard({ width: 760, rows: 90 });
  };

  it('leaves the tools and the formula field in sight, and over the field the way to the whole window', async () => {
    const host = await onTablet();
    const overDock = (): number => boxOf(host, '.dock').top - boxOf(host, '.corners > div').bottom;
    await press(host, 'Wzór i obliczenia');
    await click(host, [60, 814]);
    await vi.waitFor(() => expect(focused(host)?.className).toBe('formula-input'));
    await keys(host, '1/2');
    expect([boxOf(host, '.bar').top, boxOf(host, '.dock').bottom]).toEqual([0, 1000]);
    expect(overDock()).toBe(10);
    await keyboard(host, 80, 560);
    expect([boxOf(host, '.bar').top, boxOf(host, '.dock').bottom]).toEqual([80, 640]);
    expect(overDock()).toBe(10);
    await keyboard(host);
    expect([boxOf(host, '.bar').top, boxOf(host, '.dock').bottom]).toEqual([0, 1000]);
  });

  it('leaves what a text can be set to in sight too, and a text begun as low stands over it', async () => {
    const host = await onTablet();
    await press(host, 'Tekst');
    const corner = (): DOMRect => boxOf(host, '.corners > div');
    expect(boxOf(host, '.sheet').top + 834).toBeGreaterThan(corner().top);
    await click(host, [400, 834]);
    expect(boxOf(host, '.typing').bottom).toBeLessThan(corner().top);
    for (const line of ['a', 'b', 'c', 'd', 'e']) await keys(host, `${line}{Enter}`);
    expect(boxOf(host, '.typing').bottom).toBeLessThan(corner().top);
    await keyboard(host, 0, 560);
    expect(corner().bottom).toBe(550);
  });

  it('moves nothing of a board nobody is typing on', async () => {
    const host = await onTablet();
    const bar = boxOf(host, '.bar').top;
    const corners = boxOf(host, '.corners > div').bottom;
    const field = document.createElement('input');
    document.body.prepend(field);
    field.focus();
    const shift = field.getBoundingClientRect().height;
    await keyboard(host, 80, 560);
    expect(boxOf(host, '.bar').top).toBeCloseTo(bar + shift, -1);
    expect(boxOf(host, '.corners > div').bottom).toBe(corners);
  });
});

describe('a page that enlarges itself', () => {
  /** As a host's larger text does it: everything a quarter larger, the px of the styles too. */
  const larger = async (width: number, height: number, setup: BoardSetup = {}): Promise<BoardHost> => {
    await boardWindow(width, height);
    document.body.style.setProperty('zoom', '1.25');
    return mountBoard({ width: width / 1.25 - 32, ...setup });
  };
  const edges = (host: BoardHost, selector: string): readonly number[] => {
    const { left, top, right, bottom } = boxOf(host, selector);
    return [left, top, right, bottom].map(Math.round);
  };

  it('has a window as large as the screen, on a phone with the tools at its bottom', async () => {
    const host = await larger(390, 760, { items: [{ ...RECT, size: [300, 80] }] });
    await press(host, 'Rysuj i licz dalej');
    expect(edges(host, 'dialog')).toEqual([0, 0, 390, 760]);
    const [tools, look, bar] = ['[data-row="phone"]', '.corners > div', '.bar.top'].map((part) =>
      boxOf(host, part),
    ) as [DOMRect, DOMRect, DOMRect];
    expect([tools.bottom, look.bottom < tools.top, tools.left >= 0, tools.right <= 390]).toEqual([
      760,
      true,
      true,
      true,
    ]);
    // Its buttons in one row, as in a phone's narrow window, and the drawing wholly in sight.
    expect(bar.height).toBeLessThan(2 * 44 * 1.25);
    const view = find(host, '.view') as HTMLElement;
    expect(view.scrollWidth).toBeLessThanOrEqual(view.clientWidth);
  });

  it('keeps every tool on the narrowest phone, each as wide as a finger', async () => {
    const host = await larger(320, 640, { tools: ['draw', 'text', 'formula', 'axes'] });
    await press(host, 'Otwórz tablicę');
    const tools = all(host, '[data-row="phone"] .tool').map((tool) => tool.getBoundingClientRect());
    expect(tools).toHaveLength(7);
    expect([tools[0]?.left, tools.at(-1)?.right].map((side) => Math.round(side ?? -1))).toEqual([5, 315]);
    for (const { width } of tools) expect(width).toBeGreaterThanOrEqual(44);
  });

  it('shows a text written low on the sheet over a phone’s keyboard and two rows of what it can be set to', async () => {
    const host = await larger(390, 760);
    await press(host, 'Otwórz tablicę');
    await press(host, 'Tekst');
    expect(boxOf(host, '.corners > div').height).toBeGreaterThan(2 * 44 * 1.25);
    await click(host, [60, 280]);
    await keyboard(host, 0, 440);
    expect(edges(host, 'dialog')).toEqual([0, 0, 390, 440]);
    expect(boxOf(host, '.typing').bottom).toBeLessThan(boxOf(host, '.corners > div').top);
    expect(boxOf(host, '.typing').top).toBeGreaterThanOrEqual(boxOf(host, '.view').top);
  });

  it('has the tools of a phone where no more fits', async () => {
    const host = await larger(820, 1000);
    await press(host, 'Cały ekran');
    expect([names(host, 'phone').length, names(host, 'tools')]).toEqual([
      6,
      ['Ukryj treść', 'Cofnij', 'Ponów', 'Wyczyść tablicę', 'Gotowe'],
    ]);
  });

  it('draws under the pointer, zooms around it and moves with it', async () => {
    const host = await larger(1280, 800, { items: [RECT] });
    await press(host, 'Cały ekran');
    expect(edges(host, 'dialog')).toEqual([0, 0, 1280, 800]);
    await press(host, 'Linia');
    await drag(host, [300, 100], [400, 100]);
    expect(drawn(host)[1]).toEqual(LINE);
    const before = under(host, [700, 400]);
    await pinch(host, [700, 400]);
    expect(under(host, [700, 400])).toEqual(before.map((side) => expect.closeTo(side, 0)));
    host.locked = true;
    await settled(host);
    await press(host, 'Cały ekran');
    await moves(host);
  });

  it('keeps the tools and the formula field in sight over a keyboard', async () => {
    const host = await larger(1000, 1000, { rows: 90 });
    await press(host, 'Wzór i obliczenia');
    await click(host, [60, 614]);
    await vi.waitFor(() => expect(focused(host)?.className).toBe('formula-input'));
    await keyboard(host, 80, 560);
    expect([edges(host, '.bar')[1], edges(host, '.dock')[3]]).toEqual([80, 640]);
  });
});

describe('a board nobody draws on any more', () => {
  it('goes with the pointer in the whole window', async () => {
    const host = await mountBoard({ items: [RECT], locked: true });
    await press(host, 'Cały ekran');
    await moves(host);
  });

  it('shows the drawing with nothing to press but the whole window', async () => {
    const host = await mountBoard({ items: [RECT], locked: true });
    expect(all(host, '.tool').map((one) => one.textContent.trim())).toEqual(['Cały ekran']);
    expect(find(host, '.sheet')?.getAttribute('role')).toBe('group');
    await drag(host, [100, 140], [200, 200]);
    expect(host.reported).toEqual([]);
    await press(host, 'Cały ekran');
    expect(names(host, 'tools')).toEqual(['Ukryj treść', 'Gotowe']);
    await keys(host, 'l', ' ', '{Delete}', '{Control>}a{/Control}');
    await drag(host, [100, 140], [200, 200]);
    expect(host.reported).toEqual([]);
    await keys(host, '{Escape}');
    expect(find(host, 'dialog')).toBeNull();
  });

  it('is so at once when the answer is handed in, with what was being typed on it', async () => {
    const host = await inWindow();
    await press(host, 'Tekst');
    await click(host, [200, 114]);
    await keys(host, 'a');
    host.locked = true;
    await settled(host);
    expect([find(host, 'dialog'), find(host, '.typing')]).toEqual([null, null]);
    expect(drawn(host)).toMatchObject([{ text: 'a' }]);
    expect(find(host, '.drawing text')?.textContent).toBe('a');
    expect(all(host, '.tool').map((one) => one.textContent.trim())).toEqual(['Cały ekran']);
  });
});

describe('the answer', () => {
  it('given from outside replaces the drawing, and there is nothing to undo', async () => {
    const host = await mountBoard();
    await press(host, 'Linia');
    await drag(host, [300, 100], [400, 100]);
    host.value = JSON.stringify({ format: 'drawing/1', items: [RECT] });
    await settled(host);
    expect(all(host, 'svg.drawing > g > *')).toHaveLength(1);
    expect(button(host, 'Cofnij').getAttribute('aria-disabled')).toBe('true');
    host.value = '';
    await settled(host);
    expect(all(host, 'svg.drawing > g > *')).toHaveLength(0);
    // Set, not drawn: nothing is reported.
    expect(host.reported).toHaveLength(1);
  });

  it('that would grow too long stays as it was, and the student is told what to do', async () => {
    const host = await mountBoard({ items: NEARLY_FULL });
    const before = host.value;
    await press(host, 'Tekst');
    await click(host, [600, 114]);
    await keys(host, 'a');
    expect(drawn(host)).toHaveLength(49);
    await userEvent.fill(find(host, '.typing > textarea') as Element, 'b'.repeat(2000));
    await settled(host);
    expect(find(host, '.notice')?.textContent).toMatch(/^Na tablicy nie ma już miejsca/);
    expect(host.said.at(-1)).toMatch(/^Na tablicy nie ma już miejsca/);
    // What did not fit is not in the field either.
    expect(find<HTMLTextAreaElement>(host, '.typing > textarea')?.value).toBe('a');
    await keys(host, '{Backspace}');
    expect([host.value === before, find(host, '.notice')]).toEqual([true, null]);
  });
});

describe('a tool with nothing to do', () => {
  it('is grey under forced colours too', async () => {
    const host = await mountBoard();
    const probe = document.body.appendChild(document.createElement('span'));
    probe.style.color = 'GrayText';
    await cdp().send('Emulation.setEmulatedMedia', {
      features: [{ name: 'forced-colors', value: 'active' }],
    });
    try {
      const [grey, undo, eraser] = [probe, button(host, 'Cofnij'), button(host, 'Gumka')].map(
        (one) => getComputedStyle(one).color,
      );
      expect(undo).toBe(grey);
      expect(eraser).not.toBe(grey);
    } finally {
      await cdp().send('Emulation.setEmulatedMedia', { features: [] });
    }
  });
});

describe('the tooltips', () => {
  const tip = (host: BoardHost): HTMLElement | null => find(host, '.tip:popover-open');

  it('say what a button does and its key, on a mouse’s hover', async () => {
    const host = await mountBoard();
    await userEvent.hover(button(host, 'Strzałka'));
    await vi.waitFor(() => expect(tip(host)).not.toBeNull());
    expect([tip(host)?.firstChild?.textContent, find(host, '.tip kbd')?.textContent]).toEqual([
      'Strzałka',
      'S',
    ]);
    // Over its button, and gone with a press.
    expect(boxOf(host, '.tip').bottom).toBeLessThanOrEqual(
      button(host, 'Strzałka').getBoundingClientRect().top,
    );
    await press(host, 'Strzałka');
    expect(tip(host)).toBeNull();
  });

  it('come with the keyboard’s focus, over the whole window too, and go with Escape', async () => {
    const host = await mountBoard();
    button(host, 'Rysuj').focus();
    await keys(host, '{ArrowRight}');
    expect(tip(host)?.firstChild?.textContent).toBe('Gumka');
    await keys(host, '{Escape}');
    expect([tip(host), focused(host)]).toEqual([null, button(host, 'Gumka')]);
    await press(host, 'Cały ekran');
    button(host, 'Ukryj treść').focus();
    await keys(host, '{ArrowRight}');
    expect(tip(host)?.firstChild?.textContent).toBe('Zaznacz i przesuń');
    const { x, y } = boxOf(host, '.tip');
    expect((host.renderRoot as ShadowRoot).elementFromPoint(x + 3, y + 3)).toBe(tip(host));
    // The first Escape takes away the tooltip alone, the next one closes the window.
    await keys(host, '{Escape}');
    expect([tip(host), find(host, 'dialog[open]') !== null]).toEqual([null, true]);
    await keys(host, '{Escape}');
    expect(find(host, 'dialog[open]')).toBeNull();
  });

  it('wait for a mouse to move: a button that comes under one at rest shows none, nor one just pressed', async () => {
    const host = await mountBoard();
    await press(host, 'Cały ekran');
    const { x, y } = centre(button(host, 'Strzałka'));
    await keys(host, '{Escape}');
    await mouse('mouseMoved', { x, y });
    button(host, 'Cały ekran').focus();
    await keys(host, '{Enter}');
    await settled(host);
    expect([find(host, 'dialog[open]') !== null, tip(host)]).toEqual([true, null]);
    await mouse('mouseMoved', { x: x + 2, y });
    expect(tip(host)?.firstChild?.textContent).toBe('Strzałka');
    await press(host, 'Strzałka');
    await mouse('mouseMoved', { x: x + 1, y });
    expect(tip(host)).toBeNull();
    await mouse('mouseMoved', { x, y: y + 300 });
    await mouse('mouseMoved', { x, y });
    expect(tip(host)?.firstChild?.textContent).toBe('Strzałka');
  });
});

describe('everyone can use it', () => {
  const tools = ['draw', 'text', 'formula', 'axes'] as const;
  /** Axes with a graph, on a board on the page or in its window. */
  const graph = async (host: BoardHost, x: number): Promise<BoardHost> => {
    await press(host, 'Układ współrzędnych i wykres');
    await click(host, [x, 200]);
    await formulaField(host);
    await keys(host, 'x^2-1');
    return host;
  };
  /** Two of them, the second one nowhere on the axes. */
  const lost = async (host: BoardHost, x: number, scales: string): Promise<BoardHost> => {
    await graph(host, x);
    await press(host, scales);
    await press(host, 'Jednostki π');
    await press(host, 'Dodaj wykres');
    await formulaField(host);
    await keys(host, 'x+50');
    expect(find(host, '.lost')).not.toBeNull();
    return host;
  };
  const cases: readonly (readonly [string, () => Promise<BoardHost>])[] = [
    ['on the page, empty', () => mountBoard()],
    [
      'with something picked',
      async () => {
        const host = await mountBoard({ items: [RECT, LINE] });
        await press(host, 'Zaznacz i przesuń');
        await click(host, [100, 140]);
        return host;
      },
    ],
    [
      'while a text is typed',
      async () => {
        const host = await mountBoard({ items: [RECT] });
        await press(host, 'Tekst');
        await click(host, [300, 114]);
        await keys(host, 'a');
        return host;
      },
    ],
    [
      'while a formula is typed',
      async () => {
        const host = await mountBoard({ items: [RECT] });
        await press(host, 'Wzór i obliczenia');
        await click(host, [300, 114]);
        await vi.waitFor(() => expect(focused(host)?.className).toBe('formula-input'));
        await keys(host, '1/2');
        return host;
      },
    ],
    [
      'while a graph is typed',
      async () => lost(await mountBoard({ tools, graphs: true }), 400, 'Osie 1 kratka = 0,5'),
    ],
    [
      'while axes are set',
      async () => {
        const host = await graph(await mountBoard({ tools, graphs: true }), 400);
        await press(host, 'Osie 1 kratka = 0,5');
        return host;
      },
    ],
    ['in the whole window', () => inWindow({ items: [RECT] })],
    ['as a card', () => onPhone({ items: [RECT] })],
    [
      'on a phone',
      async () => {
        const host = await onPhone({ items: [RECT] });
        await press(host, 'Rysuj i licz dalej');
        return host;
      },
    ],
    [
      'on the narrowest phone, with a formula',
      async () => {
        await boardWindow(320, 640);
        const host = await mountBoard({ width: 320 });
        await press(host, 'Otwórz tablicę');
        await press(host, 'Wzór i obliczenia');
        await click(host, [40, 114]);
        await vi.waitFor(() => expect(focused(host)?.className).toBe('formula-input'));
        await keys(host, '1/2');
        return host;
      },
    ],
    [
      'on the narrowest phone, with every tool',
      async () => {
        await boardWindow(320, 640);
        const host = await mountBoard({ width: 320, tools });
        await press(host, 'Otwórz tablicę');
        expect(names(host, 'phone')).toHaveLength(7);
        return host;
      },
    ],
    [
      'on the narrowest phone, while axes are set',
      async () => {
        await boardWindow(320, 640);
        const host = await mountBoard({ width: 320, tools, graphs: true });
        await press(host, 'Otwórz tablicę');
        await graph(host, 160);
        await press(host, 'Osie 1 kratka = 1');
        return host;
      },
    ],
    [
      'on the narrowest phone, with a graph outside its axes',
      async () => {
        await boardWindow(320, 640);
        const host = await mountBoard({ width: 320, tools, graphs: true });
        await press(host, 'Otwórz tablicę');
        return lost(host, 160, 'Osie 1 kratka = 1');
      },
    ],
    ['once handed in', () => mountBoard({ items: [RECT], locked: true })],
  ];
  it.each(cases)('%s', async (_, make) => {
    const host = await make();
    const root = host.renderRoot as ShadowRoot;
    await expectNoSeriousViolations(host);
    expectTargetSizes(root);
    // The dock is the formula field's own, with an index in a sign's button.
    for (const part of all(host, '.board > :not(.dock)')) expectReadableText(part);
    expectVerdictBordersOnly(root);
    // Nothing reaches past the window or its box, and no button is cut.
    const box = (find(host, '.board') as HTMLElement).getBoundingClientRect();
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(window.innerWidth);
    for (const tool of all(host, '.tool').filter((one) => one.checkVisibility())) {
      const { left, right } = tool.getBoundingClientRect();
      expect(left, tool.ariaLabel ?? tool.textContent).toBeGreaterThanOrEqual(box.left);
      expect(right, tool.ariaLabel ?? tool.textContent).toBeLessThanOrEqual(box.right);
    }
  });

  it('with the tool in use and the way back as easy to see under the pointer as without it', async () => {
    const host = await inWindow();
    const colours = (name: string): string[] => {
      const { backgroundColor, color } = getComputedStyle(button(host, name));
      return [backgroundColor, color];
    };
    for (const name of ['Rysuj', 'Gotowe']) {
      const [fill, ink] = colours(name);
      expect(fill, name).not.toBe(ink);
      await userEvent.hover(button(host, name));
      expect(button(host, name).matches(':hover'), name).toBe(true);
      expect(colours(name), name).toEqual([fill, ink]);
    }
  });

  it('covers no more of an empty sheet with its words than they take, line by line', async () => {
    const host = await mountBoard({ width: 230 });
    const line = document.createRange();
    line.selectNodeContents(find(host, '.hint strong > span') as HTMLElement);
    const words = [...line.getClientRects()];
    const patches = [...(find(host, '.hint strong > span') as HTMLElement).getClientRects()];
    expect(words.length).toBeGreaterThan(1);
    expect(patches.map((patch, i) => Math.round(patch.width - (words[i]?.width ?? 0)))).toEqual(
      words.map(() => 20),
    );
  });

  it('with its own words in the language of the page around, the question and the drawing in theirs', async () => {
    const host = await mountBoard({ lang: 'pl', content: 'en' });
    const langs = (...selectors: string[]): (string | undefined)[] =>
      selectors.map((one) => find(host, one)?.closest<HTMLElement>('[lang]')?.lang);
    expect(langs('.tool', '.hint', '#board-is', '.sheet')).toEqual(['pl', 'pl', 'pl', 'en']);
    await userEvent.hover(button(host, 'Linia'));
    await vi.waitFor(() => expect(find(host, '.tip')?.lang).toBe('pl'));
    await press(host, 'Cały ekran');
    expect(langs('.tool', '.live', '.strip', '.sheet')).toEqual(['pl', 'pl', 'en', 'en']);
    // The page's language and the content's may change while the window is open.
    host.setup = { lang: 'en', content: 'pl' };
    await settled(host);
    expect(langs('.tool', '.live', '.strip', '.sheet')).toEqual(['en', 'en', 'pl', 'pl']);
    expect(button(host, 'Done').checkVisibility()).toBe(true);
  });

  it('with nothing that moves by itself, for whom it is too much', async () => {
    await cdp().send('Emulation.setEmulatedMedia', {
      features: [{ name: 'prefers-reduced-motion', value: 'reduce' }],
    });
    try {
      const host = await mountBoard();
      await press(host, 'Wzór i obliczenia');
      await click(host, [300, 114]);
      expect(getComputedStyle(find(host, '.typed') as Element, '::after').animationName).toBe('none');
    } finally {
      await cdp().send('Emulation.setEmulatedMedia', { features: [] });
    }
  });
});
