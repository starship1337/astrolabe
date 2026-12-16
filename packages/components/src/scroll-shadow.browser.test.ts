/**
 * The boxes of the built-ins that scroll sideways (a crossword's grid, a word search's, a timeline's axis) on a page
 * with paper, in the player, by what a reader sees: the pixels each box paints over the page itself, its content
 * hidden. Beside a grid that fits, none: the paper shows. Where the grid is wider than the player, a shadow at each
 * side with more to see, on the paper, and nowhere else, in light and dark, also right to left.
 */
import { PRACTICE_POLICY } from '@astl/core';
import { type AstlPlayer, definePlayer } from '@astl/player';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { localChecker } from '../../engine/src/checker.js';
import { crosswordElement } from './crossword/element.js';
import { CONFORMANCE_SALT, conformanceEngine } from './testing/fixtures.js';
import { timelineElement } from './timeline/element.js';
import { wordSearchElement } from './word-search/element.js';

const engine = conformanceEngine();

/** A crossword in a grid and in rows, a word search and a timeline that fit a phone. */
const FITS = `<astl-crossword id="grid" rows="3" columns="5"><astl-prompt>Solve it.</astl-prompt>
<astl-crossword-word id="goat" answer="GOAT" row="0" column="0" direction="across">It has horns.</astl-crossword-word>
<astl-crossword-word id="owl" answer="OWL" row="0" column="1" direction="down">It hunts at night.</astl-crossword-word></astl-crossword>
<astl-crossword id="rows" layout="rows" keyword="auto"><astl-prompt>Solve it.</astl-prompt>
<astl-crossword-word id="duck" answer="DUCK" key="3">It says quack.</astl-crossword-word>
<astl-crossword-word id="toad" answer="TOAD" key="3">A cousin of the frog.</astl-crossword-word></astl-crossword>
<astl-word-search id="search"><astl-prompt>Find the farm animals.</astl-prompt>
<astl-search-word id="cow">cow</astl-search-word><astl-search-word id="pig">pig</astl-search-word></astl-word-search>
<astl-timeline id="axis" kind="year" min="0" max="400" step="100"><astl-prompt>Put each event at its year.</astl-prompt>
<astl-timeline-event id="first">The first event</astl-timeline-event><astl-timeline-event id="second">The second event</astl-timeline-event>
<astl-timeline-slot id="y100" at="100" answer="first"></astl-timeline-slot><astl-timeline-slot id="y300" at="300" answer="second"></astl-timeline-slot></astl-timeline>`;

/** The same four, each wider than a phone. */
const WIDE = `<astl-crossword id="grid" rows="3" columns="16"><astl-prompt>Solve it.</astl-prompt>
<astl-crossword-word id="hippo" answer="HIPPOPOTAMUS" row="0" column="2" direction="across">It lives in a river.</astl-crossword-word>
<astl-crossword-word id="pig" answer="PIG" row="0" column="4" direction="down">It is pink.</astl-crossword-word></astl-crossword>
<astl-crossword id="rows" layout="rows"><astl-prompt>Solve it.</astl-prompt>
<astl-crossword-word id="hippos" answer="HIPPOPOTAMUSES" key="1">They live in a river.</astl-crossword-word>
<astl-crossword-word id="otter" answer="OTTER" key="2">It swims on its back.</astl-crossword-word></astl-crossword>
<astl-word-search id="search" size="18"><astl-prompt>Find the animals.</astl-prompt>
<astl-search-word id="hippopotamus">hippopotamus</astl-search-word><astl-search-word id="otters">otter</astl-search-word></astl-word-search>
<astl-timeline id="axis" kind="number" min="0" max="80" step="1" labels="5"><astl-prompt>Put each number in its place.</astl-prompt>
<astl-timeline-event id="a">thirteen</astl-timeline-event><astl-timeline-event id="b">sixty-nine</astl-timeline-event>
<astl-timeline-slot id="y13" at="13" answer="a"></astl-timeline-slot><astl-timeline-slot id="y69" at="69" answer="b"></astl-timeline-slot></astl-timeline>`;

/** A timeline whose boxes stand on floors, as they would meet on one: how many is fitted to its width, and its height. */
const FLOORS = `<astl-timeline id="floors" kind="year" min="0" max="1200" step="50" labels="4"><astl-prompt>Put each event at its year.</astl-prompt>
<astl-timeline-event id="one">One</astl-timeline-event><astl-timeline-event id="two">Two</astl-timeline-event>
<astl-timeline-event id="three">Three</astl-timeline-event><astl-timeline-event id="four">Four</astl-timeline-event>
<astl-timeline-slot id="y100" at="100" answer="one"></astl-timeline-slot><astl-timeline-slot id="y200" at="200" answer="two"></astl-timeline-slot>
<astl-timeline-slot id="y350" at="350" answer="three"></astl-timeline-slot><astl-timeline-slot id="y600" at="600" answer="four"></astl-timeline-slot></astl-timeline>`;

/** The widest a shadow may be, in px: the paper beside it stays as it is. */
const SHADOW = 12;

/** Two frames: what a resize changes applies a frame later. */
const frames = () =>
  new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve(null))));

async function play(
  content: string,
  width: number,
  { theme = 'light', lang = 'en' }: { theme?: 'light' | 'dark'; lang?: string } = {},
): Promise<AstlPlayer> {
  const source = `<astl-doc lang="${lang}" paper="squares"><astl-page id="p1">${content}</astl-page></astl-doc>`;
  const compiled = await engine.compile(source, { salt: CONFORMANCE_SALT });
  if (!compiled.ok) throw new Error(JSON.stringify(compiled.issues));
  const player = document.createElement('astl-player') as AstlPlayer;
  player.setAttribute('locale', 'en');
  player.setAttribute('theme', theme);
  player.style.inlineSize = `${width}px`;
  document.body.append(player);
  await player.load({
    view: compiled.view,
    policy: PRACTICE_POLICY,
    checker: localChecker(engine, compiled.key, PRACTICE_POLICY),
    snapshot: null,
  });
  await player.updateComplete;
  await frames();
  return player;
}

/** The boxes that scroll, by what they hold. */
function boxes(player: AstlPlayer): ReadonlyMap<string, HTMLElement> {
  const canvas = player.shadowRoot?.querySelector('.canvas') as HTMLElement;
  const at = (element: string, nth: number, box: string) =>
    canvas.querySelectorAll(element)[nth]?.shadowRoot?.querySelector(box) as HTMLElement;
  return new Map([
    ['a crossword in a grid', at('astl-crossword', 0, '.field')],
    ['a crossword in rows', at('astl-crossword', 1, '.field')],
    ['a word search', at('astl-word-search', 0, '.field')],
    ['a timeline', at('astl-timeline', 0, '.scroller')],
  ]);
}

async function pixels(box: HTMLElement): Promise<ImageData> {
  const png = await page.elementLocator(box).screenshot({ base64: true, save: false });
  const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${png}`)).blob());
  const context = new OffscreenCanvas(image.width, image.height).getContext('2d');
  context?.drawImage(image, 0, 0);
  return context?.getImageData(0, 0, image.width, image.height) as ImageData;
}

/**
 * Whether a box paints anything over the page at its left and at its right, its content hidden; what it paints is no
 * wider than a shadow. A level or two apart is the same colour: the paper's lines round so between two pictures.
 */
async function painted(box: HTMLElement, what: string): Promise<{ left: boolean; right: boolean }> {
  const content = [...box.children] as HTMLElement[];
  for (const child of content) child.style.setProperty('visibility', 'hidden');
  const own = await pixels(box);
  const style = box.getAttribute('style') ?? '';
  box.style.setProperty('background', 'none');
  const bare = await pixels(box);
  box.setAttribute('style', style);
  for (const child of content) child.style.removeProperty('visibility');
  const columns = Array.from({ length: own.width }, (_, x) => x).filter((x) =>
    Array.from({ length: own.height }, (_, y) => (y * own.width + x) * 4).some((i) =>
      [0, 1, 2].some((c) => Math.abs((own.data[i + c] as number) - (bare.data[i + c] as number)) > 2),
    ),
  );
  expect(
    columns.filter((x) => x >= SHADOW && x < own.width - SHADOW),
    `${what}: painted past a shadow`,
  ).toEqual([]);
  return {
    left: columns.some((x) => x < SHADOW),
    right: columns.some((x) => x >= own.width - SHADOW),
  };
}

beforeAll(async () => {
  definePlayer({ elements: [crosswordElement, wordSearchElement, timelineElement] });
  await page.viewport(900, 2600);
});

afterEach(() => {
  document.body.replaceChildren();
});

describe('a box that scrolls sideways, on paper', () => {
  it.each([
    [848, 'light'],
    [390, 'light'],
    [390, 'dark'],
  ] as const)(
    'Given grids that fit a player %d px wide, in %s, Then the paper shows at both sides of each',
    async (width, theme) => {
      const player = await play(FITS, width, { theme });
      for (const [what, box] of boxes(player)) {
        expect(box.scrollWidth, what).toBeLessThanOrEqual(box.clientWidth);
        expect(await painted(box, what), what).toEqual({ left: false, right: false });
      }
    },
  );

  it.each(['light', 'dark'] as const)(
    'Given grids wider than a phone, in %s, Then each has a shadow at the side with more to see, at both between, and at no other',
    async (theme) => {
      const player = await play(WIDE, 390, { theme });
      for (const [what, box] of boxes(player)) {
        const more = box.scrollWidth - box.clientWidth;
        expect(more, what).toBeGreaterThan(2 * SHADOW);
        const at = async (left: number) => {
          box.scrollLeft = left;
          await frames();
          return painted(box, `${what}, scrolled by ${left} px`);
        };
        expect(await at(0), what).toEqual({ left: false, right: true });
        expect(await at(more / 2), what).toEqual({ left: true, right: true });
        expect(await at(more), what).toEqual({ left: true, right: false });
      }
    },
  );

  it('Given a page read from right to left, Then the shadows change sides with it', async () => {
    const player = await play(WIDE, 390, { lang: 'he' });
    for (const [what, box] of boxes(player)) {
      expect(getComputedStyle(box).direction, what).toBe('rtl');
      expect(await painted(box, what), what).toEqual({ left: true, right: false });
      box.scrollLeft = box.clientWidth - box.scrollWidth;
      await frames();
      expect(await painted(box, what), what).toEqual({ left: false, right: true });
    }
  });

  it('Given grids fitted to each new width, and a timeline whose boxes take more floors, Then no ResizeObserver loop', async () => {
    const loops: string[] = [];
    const onError = (event: ErrorEvent) => loops.push(event.message);
    window.addEventListener('error', onError);
    const player = await play(FLOORS + WIDE, 390);
    const axis = player.shadowRoot?.querySelector('astl-timeline')?.shadowRoot?.querySelector('.axis');
    const heights = new Set<number | undefined>();
    for (const width of [390, 880, 620, 500, 430, 340, 300, 880]) {
      player.style.inlineSize = `${width}px`;
      await frames();
      heights.add(axis?.clientHeight);
    }
    window.removeEventListener('error', onError);
    expect(heights.size, 'heights of the axis').toBeGreaterThan(2);
    expect(loops).toEqual([]);
  });

  it('Given a new text size on the page, Then the shadows follow it, also where the box stays as wide', async () => {
    const root = document.documentElement;
    try {
      const player = await play(FITS, 848);
      const shown = async () => {
        await frames();
        await frames();
        return [...boxes(player)].map(([what, box]) => {
          const more = box.scrollWidth > box.clientWidth + SHADOW;
          expect(getComputedStyle(box).backgroundSize, what).toBe(`0px 100%, ${more ? SHADOW : 0}px 100%`);
          return more;
        });
      };
      expect(await shown()).toEqual([false, false, false, false]);
      root.style.fontSize = '200%';
      expect(await shown()).toContain(true);
      root.style.fontSize = '';
      expect(await shown()).toEqual([false, false, false, false]);
    } finally {
      root.style.fontSize = '';
    }
  });

  it('Given a player that gets wider, then moves in its page, Then the shadows follow, with no ResizeObserver loop', async () => {
    const loops: string[] = [];
    const onError = (event: ErrorEvent) => loops.push(event.message);
    window.addEventListener('error', onError);
    const player = await play(WIDE, 390);
    const shown = async () => {
      await frames();
      await frames();
      return Promise.all([...boxes(player)].map(async ([, box]) => getComputedStyle(box).backgroundSize));
    };
    const narrow = await shown();
    player.style.inlineSize = '880px';
    const wide = await shown();
    for (const box of boxes(player).values()) expect(box.scrollWidth).toBeLessThanOrEqual(box.clientWidth);
    expect(new Set(wide).size).toBe(1);
    expect(wide).not.toEqual(narrow);
    const frame = document.createElement('div');
    document.body.append(frame);
    frame.append(player);
    player.style.inlineSize = '390px';
    expect(await shown()).toEqual(narrow);
    window.removeEventListener('error', onError);
    expect(loops).toEqual([]);
  });
});
