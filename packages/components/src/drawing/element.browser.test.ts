/**
 * `<astl-drawing>` in a real player, for what the board's own tests (packages/player/src/board) and the fixture matrix
 * cannot see: the answer it stands for, what the author chose, its question in the page and in the whole window as a
 * screen reader hears it, a hand-in, and a printed page.
 */
import {
  type AttemptPolicy,
  type Checker,
  type PlayerElementApi,
  PRACTICE_POLICY,
  type SubmitRequest,
  TEST_POLICY,
} from '@astl/core';
import { overStyleColor, parseStyleColor, type StyleColor, styleContrast } from '@astl/core/declarations';
import { DRAWING_COLORS, readDrawing } from '@astl/core/drawing';
import { localChecker } from '@astl/engine';
import { type AstlPlayer, definePlayer } from '@astl/player';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { cdp, page, userEvent } from 'vitest/browser';
import { BROKEN, DRAWINGS } from '../../../core/src/testing/drawings.js';
import {
  expectNoSeriousViolations,
  expectReadableText,
  expectTargetSizes,
} from '../../../player/src/testing/invariants.js';
import { conformanceEngine } from '../testing/fixtures.js';
import { named } from '../testing/names.js';
import { drag, type Point } from '../testing/pointer.js';
import { allSeen, stops } from '../testing/ring.js';
import { drawingElement } from './element.js';

beforeAll(async () => {
  definePlayer({ elements: [drawingElement] });
  await page.viewport(1280, 900);
});
afterEach(() => document.body.replaceChildren());

const PROMPT = 'Draw a <em>plan</em> of your room.';
const NAME = 'Draw a plan of your room.';

type Board = HTMLElement &
  Pick<PlayerElementApi, 'openWindow'> & { readonly updateComplete: Promise<unknown> };
interface Mounted {
  readonly player: AstlPlayer;
  readonly submits: SubmitRequest[];
  readonly board: Board;
  readonly root: ShadowRoot;
}

async function mount(attrs = '', policy: AttemptPolicy = PRACTICE_POLICY, after = ''): Promise<Mounted> {
  const engine = conformanceEngine();
  const compiled = await engine.compile(
    `<astl-doc lang="en"><astl-drawing id="room"${attrs}><astl-prompt>${PROMPT}</astl-prompt></astl-drawing>${after}</astl-doc>`,
  );
  if (!compiled.ok) throw new Error(JSON.stringify(compiled.issues));
  const local = localChecker(engine, compiled.key, policy);
  const submits: SubmitRequest[] = [];
  const checker: Checker = {
    check: (request) => local.check(request),
    submit: (request) => {
      submits.push(request);
      return local.submit(request);
    },
  };
  const player = document.createElement('astl-player');
  player.locale = 'en';
  document.body.append(player);
  await player.load({ view: compiled.view, policy, checker, snapshot: null });
  const board = player.shadowRoot?.querySelector('astl-drawing') as unknown as Board;
  const mounted = { player, submits, board, root: board.shadowRoot as ShadowRoot };
  await settled(mounted);
  return mounted;
}

/** After its render, a measured frame and what that changed. */
async function settled({ player, board }: Pick<Mounted, 'player' | 'board'>): Promise<void> {
  for (let i = 0; i < 2; i++) {
    await player.updateComplete;
    await board.updateComplete;
    await new Promise((resolve) => requestAnimationFrame(resolve));
  }
  await board.updateComplete;
}

const sheetOf = (root: ShadowRoot): HTMLElement => root.querySelector('.sheet') as HTMLElement;
/** A point of the sheet, in its units, on the screen: one unit is one px on a sheet as wide as this page. */
function at(root: ShadowRoot, x: number, y: number): Point {
  const box = sheetOf(root).getBoundingClientRect();
  return { x: box.x + x, y: box.y + y };
}
const button = (root: ShadowRoot, name: string): HTMLButtonElement =>
  [...root.querySelectorAll('button')].find(
    (one) => (one.ariaLabel ?? one.textContent.trim()) === name,
  ) as HTMLButtonElement;
/** The SVG elements of what is drawn, in order. */
const drawn = (root: ShadowRoot): string[] =>
  [...root.querySelectorAll('.drawing > g > :not(.picked, .grip)')].map((el) => el.localName);

describe('the answer', () => {
  it('is what is drawn, for the element’s own slot; a new start empties the sheet', async () => {
    const mounted = await mount();
    const { player, board, root } = mounted;
    button(root, 'Rectangle').click();
    await drag(at(root, 40, 40), at(root, 160, 100));
    await settled(mounted);
    const value = '{"format":"drawing/1","items":[{"type":"rect","at":[40,40],"size":[120,60]}]}';
    expect(player.getAnswers()).toEqual({ [board.id]: value });
    expect(player.reset()).toBe(true);
    await settled(mounted);
    expect([player.getAnswers(), drawn(root)]).toEqual([{}, []]);
    expect(button(root, 'Undo').ariaDisabled).toBe('true');
  });

  it('set from outside shows as it is', async () => {
    const mounted = await mount();
    const { player, board, root } = mounted;
    player.setAnswers({ [board.id]: DRAWINGS.garden });
    await settled(mounted);
    expect(drawn(root)).toEqual(['rect', 'path', 'text', 'text', 'foreignObject', 'foreignObject']);
    expect(player.getAnswers()).toEqual({ [board.id]: DRAWINGS.garden });
  });

  it('that is no drawing is not taken: what was there stays', async () => {
    const mounted = await mount();
    const { player, board } = mounted;
    player.setAnswers({ [board.id]: DRAWINGS.forces });
    for (const [name, value] of BROKEN.filter(([, broken]) => broken !== '')) {
      player.setAnswers({ [board.id]: value });
      expect(player.getAnswers(), name).toEqual({ [board.id]: DRAWINGS.forces });
    }
  });
});

describe('what the author chose', () => {
  it('is the paper, the height and what the student gets', async () => {
    const plain = await mount();
    expect([sheetOf(plain.root).dataset.paper, sheetOf(plain.root).offsetHeight]).toEqual(['squares', 440]);
    document.body.replaceChildren();
    const { root } = await mount(' paper="dots" rows="12" tools="text draw"');
    expect([sheetOf(root).dataset.paper, sheetOf(root).offsetHeight]).toEqual(['dots', 240]);
    expect([button(root, 'Text') !== undefined, button(root, 'Formula and calculations')]).toEqual([
      true,
      undefined,
    ]);
  });

  it('is a picture under the drawing, with its place kept from the start', async () => {
    const lever = new URL(
      '/packages/components/src/drawing/fixtures/drawing-picture/lever.svg',
      location.href,
    );
    const shown = async (src: URL, size: string): Promise<[string, number[], number]> => {
      document.body.replaceChildren();
      const mounted = await mount(` src="${src}" alt="A plank on a support" ${size} rows="6"`);
      const picture = mounted.root.querySelector('.picture') as HTMLImageElement;
      if (src === lever) await vi.waitFor(() => expect(picture.naturalWidth).toBe(560));
      await settled(mounted);
      const { offsetLeft, offsetTop, offsetWidth, offsetHeight } = picture;
      return [
        picture.alt,
        [offsetLeft, offsetTop, offsetWidth, offsetHeight],
        sheetOf(mounted.root).offsetHeight,
      ];
    };
    // A square from the corner of the sheet, which is higher than its six rows for it. The size the author gives
    // holds whether the picture has come or not: a server that shows the drawing knows no other.
    const place = ['A plank on a support', [20, 20, 480, 240], 280];
    const size = 'width="480" height="240"';
    expect(await shown(new URL('/no-such-picture.svg', location.href), size)).toEqual(place);
    expect(await shown(lever, size)).toEqual(place);
    // Without one, its own.
    expect(await shown(lever, '')).toEqual(['A plank on a support', [20, 20, 560, 280], 320]);
  });
});

describe('axes on it', () => {
  /** Axes set with the keyboard, and what is typed next: nothing goes to a field a board without graphs has not. */
  async function type(attrs: string, name: string, formula: string) {
    const mounted = await mount(attrs);
    const { player, board, root } = mounted;
    button(root, name).click();
    sheetOf(root).focus();
    await userEvent.keyboard('{ArrowRight}{ArrowRight}{Enter}');
    await board.updateComplete;
    if (formula !== '') {
      expect(root.activeElement?.className).toBe('formula-input');
      await userEvent.keyboard(formula);
    }
    await settled(mounted);
    return { mounted, items: readDrawing(player.getAnswers()[board.id] ?? '') };
  }

  it('are a tool of any board, and draw the graph of a formula where the author wants that', async () => {
    const by = { from: -4, to: 4, square: 0.5 };
    // The nearest place to the cursor where they are whole.
    const axes = { type: 'axes', at: [200, 200], x: by, y: by };
    const hand = await type('', 'Axes', '');
    expect([hand.items, drawn(hand.mounted.root)]).toEqual([[axes], ['g']]);
    expect(hand.mounted.root.querySelector('.formula-input')).toBeNull();
    document.body.replaceChildren();
    const { mounted, items } = await type(' graphs', 'Axes and graph', '2x+1');
    expect(items).toMatchObject([{ type: 'axes', graphs: [{ latex: '2x+1', color: 'blue' }] }]);
    expect(mounted.root.querySelectorAll('.drawing [stroke-width="2.75"]')).toHaveLength(1);
  });

  it('are shown once the element is complete, their numbers as the content writes them', async () => {
    const mounted = await mount();
    const { player, board, root } = mounted;
    player.setAnswers({ [board.id]: DRAWINGS.wave });
    await board.updateComplete;
    const texts = [...root.querySelectorAll('.drawing text')].map((one) => one.textContent);
    expect(texts.filter((one) => one.includes('π'))).toEqual(['−π', '−π/2', 'π/2', 'π']);
    expect(player.getAnswers()).toEqual({ [board.id]: DRAWINGS.wave });
  });
});

describe('figures on it', () => {
  /** A triangle in each colour, filled, with an angle named in it. */
  const TINTED = JSON.stringify({
    format: 'drawing/3',
    items: DRAWING_COLORS.map((color, i) => ({
      type: 'polygon',
      points: [
        [40 + 180 * i, 300],
        [200 + 180 * i, 300],
        [120 + 180 * i, 140],
      ],
      angles: ['40°'],
      fill: true,
      color,
    })),
  });
  const colour = (value: string): StyleColor => {
    const read = parseStyleColor(value);
    if (read === null) throw new Error(`no colour: ${value}`);
    return read;
  };

  it.each([
    ['light', 4.5],
    ['dark', 4.5],
    ['hc', 7],
  ] as const)('can be read and pressed, %s', async (theme, least) => {
    const mounted = await mount();
    const { player, board, root } = mounted;
    player.setAttribute('theme', theme);
    player.setAnswers({ [board.id]: TINTED });
    await vi.waitFor(() => expect(drawn(root)).toHaveLength(DRAWING_COLORS.length));
    // A letter on the tint of its own colour, on the paper.
    const paper = colour(getComputedStyle(root.querySelector('.board') as Element).backgroundColor);
    for (const label of root.querySelectorAll('.drawing text')) {
      const { fill, fillOpacity } = getComputedStyle(label.parentElement?.firstElementChild as Element);
      const [red, green, blue] = colour(fill);
      const ground = overStyleColor([red, green, blue, Number(fillOpacity)], paper);
      const contrast = styleContrast(colour(getComputedStyle(label).fill), ground);
      expect([Number(fillOpacity) < 1, contrast >= least], `${contrast}`).toEqual([true, true]);
    }
    const check = async (): Promise<void> => {
      await settled(mounted);
      await expectNoSeriousViolations(player);
      expectReadableText(root);
      expectTargetSizes(root);
    };
    button(root, 'Figures').click();
    await check();
    button(root, 'Cone').click();
    await drag(at(root, 800, 100), at(root, 920, 260));
    await check();
  });

  it('show which one is in hand in forced colours', async () => {
    await cdp().send('Emulation.setEmulatedMedia', {
      features: [{ name: 'forced-colors', value: 'active' }],
    });
    try {
      const mounted = await mount();
      button(mounted.root, 'Figures').click();
      await settled(mounted);
      const ground = (name: string): string => getComputedStyle(button(mounted.root, name)).backgroundColor;
      expect(ground('Triangle')).toBe(ground('Figures'));
      expect(ground('Triangle')).not.toBe(ground('Cone'));
    } finally {
      await cdp().send('Emulation.setEmulatedMedia', { features: [] });
    }
  });
});

describe('the question', () => {
  it('names the board on the page, and with it the whole window, shown there or not', async () => {
    const mounted = await mount();
    const { board, root } = mounted;
    expect(await named('application')).toEqual([NAME]);
    button(root, 'Full window').click();
    await settled(mounted);
    const prompt = board.querySelector('astl-prompt') as HTMLElement;
    expect([await named('application'), await named('dialog'), prompt.checkVisibility()]).toEqual([
      [NAME],
      [NAME],
      true,
    ]);
    button(root, 'Hide the question').click();
    await settled(mounted);
    expect([await named('application'), await named('dialog'), prompt.checkVisibility()]).toEqual([
      [NAME],
      [NAME],
      false,
    ]);
    button(root, 'Done').click();
    await settled(mounted);
    expect([await named('application'), prompt.checkVisibility()]).toEqual([[NAME], true]);
  });

  it('stands closer to its tools in the whole window than on the page', async () => {
    const mounted = await mount();
    const prompt = (): string =>
      getComputedStyle(mounted.root.querySelector('.prompt') as Element).marginBlockEnd;
    expect(prompt()).toBe('12px');
    button(mounted.root, 'Full window').click();
    await settled(mounted);
    expect(prompt()).toBe('0px');
  });
});

describe('its tools', () => {
  afterEach(() => page.viewport(1280, 900));

  it('stay in sight while a high sheet scrolls, under the bar of a player that keeps its own there', async () => {
    await page.viewport(780, 600);
    const sheet = '<astl-reference id="areas" label="Areas"><p>a times b</p></astl-reference>';
    const { player, board, root } = await mount(' rows="50"', PRACTICE_POLICY, sheet);
    player.pageNav = 'contents';
    await player.updateComplete;
    const bar = player.shadowRoot?.querySelector('.top-bar') as HTMLElement;
    const tools = () => root.querySelector('[data-row="tools"]')?.getBoundingClientRect() ?? new DOMRect();
    const line = button(root, 'Line');
    window.scrollTo(0, scrollY + board.getBoundingClientRect().top + 300);
    await vi.waitFor(() => {
      expect(bar.getBoundingClientRect().top).toBe(0);
      expect(bar.offsetHeight).toBeGreaterThan(0);
      expect(tools().top).toBeCloseTo(bar.getBoundingClientRect().bottom, 0);
    });
    const { x, y, width } = line.getBoundingClientRect();
    expect(root.elementFromPoint(x + width / 2, y + 2)?.closest('button')).toBe(line);
    // The whole window has nothing over them.
    button(root, 'Full window').click();
    await vi.waitFor(() => expect(root.querySelector('dialog [data-row="tools"]')).not.toBeNull());
    await vi.waitFor(() => expect(tools().top).toBe(0));
    button(root, 'Done').click();
    // Nor has a wide player, with its sheets beside the page.
    await page.viewport(1280, 600);
    await vi.waitFor(() => expect(player.shadowRoot?.querySelector('.top-bar')).toBeNull());
    window.scrollTo(0, scrollY + board.getBoundingClientRect().top + 300);
    await vi.waitFor(() => expect([Math.round(tools().top), tools().height > 0]).toEqual([0, true]));
  });
});

describe('the focus', () => {
  afterEach(() => page.viewport(1280, 900));

  it.each([
    [1280, ['Select and move', 'application', 'Main colour', 'Full window'], 'Zoom out'],
    [320, ['Open the board'], 'Select and move'],
  ])('is seen at every stop at %ipx, on the page and in the whole window', async (width, stopsOf, last) => {
    await page.viewport(width, 844);
    const mounted = await mount();
    const { root } = mounted;
    expect(await stops(root)).toEqual(allSeen(...stopsOf));
    button(root, stopsOf.at(-1) as string).click();
    await settled(mounted);
    expect(await stops(root)).toEqual(allSeen('Hide the question', 'application', 'Main colour', last));
  });
});

describe('the whole window, opened by a host', () => {
  it('has the focus on the sheet, and says when it is closed, whatever closes it', async () => {
    for (const [how, close] of [
      ['its button', async ({ root }: Mounted) => button(root, 'Done').click()],
      ['Escape', () => userEvent.keyboard('{Escape}')],
      ['a hand-in', ({ player }: Mounted) => player.submit()],
      ['its element gone from the page', async ({ player }: Mounted) => player.remove()],
    ] as const) {
      const mounted = await mount();
      const { board, root } = mounted;
      let closed = 0;
      // Whoever asks while it is open waits for the same end.
      for (let i = 0; i < 2; i++) void board.openWindow?.().then(() => closed++);
      await settled(mounted);
      expect([root.querySelector('.window')?.matches(':modal'), closed], how).toEqual([true, 0]);
      expect(root.activeElement, how).toBe(sheetOf(root));
      await close(mounted);
      await settled(mounted);
      expect([root.querySelector('.window'), closed], how).toEqual([null, 2]);
    }
  });

  it('draws the graph of a formula typed for axes, which the student is to draw by hand', async () => {
    const mounted = await mount();
    const { board, player, root } = mounted;
    void board.openWindow?.();
    await settled(mounted);
    button(root, 'Axes and graph').click();
    sheetOf(root).focus();
    await userEvent.keyboard('{ArrowRight}{ArrowRight}{Enter}');
    await board.updateComplete;
    await userEvent.keyboard('2x+1');
    await settled(mounted);
    const items = () => readDrawing(player.getAnswers()[board.id] ?? '');
    expect(items()).toMatchObject([{ type: 'axes', graphs: [{ latex: '2x+1' }] }]);
    button(root, 'Done').click();
    await settled(mounted);
    // Back on the page it is the student's board.
    expect(button(root, 'Axes')).toBeDefined();
    expect(items()).toMatchObject([{ type: 'axes', graphs: [{ latex: '2x+1' }] }]);
  });
});

describe('a formula', () => {
  it('has its field once the element is complete, with whatever module it comes in', async () => {
    const mounted = await mount();
    const { board, root } = mounted;
    button(root, 'Formula and calculations').click();
    sheetOf(root).focus();
    await userEvent.keyboard('{ArrowRight}{Enter}');
    await board.updateComplete;
    expect(root.activeElement?.className).toBe('formula-input');
    await userEvent.keyboard('1/2');
    await settled(mounted);
    expect(readDrawing(mounted.player.getAnswers()[board.id] ?? '')).toMatchObject([
      { type: 'formula', at: [80, 80], latex: '\\frac{1}{2}' },
    ]);
  });
});

describe('handed in', () => {
  it('goes to the teacher as it is, and is shown with nothing to change and no verdict', async () => {
    const mounted = await mount('', TEST_POLICY);
    const { player, submits, board, root } = mounted;
    player.setAnswers({ [board.id]: DRAWINGS.experiment });
    await player.submit();
    await settled(mounted);
    expect(submits.map((request) => request.answers)).toEqual([{ [board.id]: DRAWINGS.experiment }]);
    expect([...root.querySelectorAll('button')].map((one) => one.textContent.trim())).toEqual([
      'Full window',
    ]);
    expect(drawn(root)).toEqual(['path', 'path', 'ellipse', 'ellipse', 'foreignObject']);
    expect(root.querySelector('.astl-verdict')).toBeNull();
  });
});

describe('printed', () => {
  it('has the question and the drawing alone', async () => {
    const mounted = await mount();
    const { player, board, root } = mounted;
    player.setAnswers({ [board.id]: DRAWINGS.garden });
    await settled(mounted);
    await cdp().send('Emulation.setEmulatedMedia', { media: 'print' });
    try {
      expect([...root.querySelectorAll('button')].filter((one) => one.checkVisibility())).toEqual([]);
      expect(sheetOf(root).checkVisibility()).toBe(true);
      expect(board.querySelector('astl-prompt')?.checkVisibility()).toBe(true);
    } finally {
      await cdp().send('Emulation.setEmulatedMedia', { media: '' });
    }
  });
});
