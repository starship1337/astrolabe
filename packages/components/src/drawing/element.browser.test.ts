/**
 * `<astl-drawing>` in a real player, for what the board's own tests (packages/player/src/board) and the fixture matrix
 * cannot see: the answer it stands for, what the author chose, its question in the page and in the whole window as a
 * screen reader hears it, a hand-in, and a printed page.
 */
import {
  type AttemptPolicy,
  type Checker,
  PRACTICE_POLICY,
  type SubmitRequest,
  TEST_POLICY,
} from '@astl/core';
import { readDrawing } from '@astl/core/drawing';
import { localChecker } from '@astl/engine';
import { type AstlPlayer, definePlayer } from '@astl/player';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { cdp, page, userEvent } from 'vitest/browser';
import { BROKEN, DRAWINGS } from '../../../core/src/testing/drawings.js';
import { conformanceEngine } from '../testing/fixtures.js';
import { drag, type Point } from '../testing/pointer.js';
import { drawingElement } from './element.js';

beforeAll(async () => {
  definePlayer({ elements: [drawingElement] });
  await page.viewport(1280, 900);
});
afterEach(() => document.body.replaceChildren());

const PROMPT = 'Draw a <em>plan</em> of your room.';
const NAME = 'Draw a plan of your room.';

type Board = HTMLElement & { readonly updateComplete: Promise<unknown> };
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

/** The names the browser gives assistive tech for the nodes of a role on this page. */
async function named(role: string): Promise<string[]> {
  interface Frames {
    readonly frame: { readonly id: string; readonly url: string };
    readonly childFrames?: readonly Frames[];
  }
  interface Nodes {
    readonly nodes: readonly { readonly role?: { value: string }; readonly name?: { value: string } }[];
  }
  const flat = (tree: Frames): Frames['frame'][] => [tree.frame, ...(tree.childFrames ?? []).flatMap(flat)];
  const { frameTree } = (await cdp().send('Page.getFrameTree')) as { frameTree: Frames };
  const frameId = flat(frameTree).find((frame) => frame.url === location.href)?.id;
  const { nodes } = (await cdp().send('Accessibility.getFullAXTree', {
    ...(frameId === undefined ? {} : { frameId }),
  })) as Nodes;
  return nodes.filter((node) => node.role?.value === role).map((node) => node.name?.value ?? '');
}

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
    const bar = player.shadowRoot?.querySelector('.reference-bar') as HTMLElement;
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
    await vi.waitFor(() => expect(player.shadowRoot?.querySelector('.reference-bar')).toBeNull());
    window.scrollTo(0, scrollY + board.getBoundingClientRect().top + 300);
    await vi.waitFor(() => expect([Math.round(tools().top), tools().height > 0]).toEqual([0, true]));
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
