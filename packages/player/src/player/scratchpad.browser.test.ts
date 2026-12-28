/**
 * The scratchpad (`<astl-player scratchpad>`): one drawing board for the whole exercise, beside the card or over the
 * whole window, its button with the table of contents and the reference sheets. Never an answer: only a snapshot has it.
 */
import {
  type Checker,
  type CheckRequest,
  type GradeResult,
  PlayerEvent,
  PRACTICE_POLICY,
  type Snapshot,
  type SubmitRequest,
  TEST_POLICY,
} from '@astl/core';
import { DRAWING_FORMAT, type DrawingItem } from '@astl/core/drawing';
import { type AstlPlayer, definePlayer } from '@astl/player';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cdp, page, userEvent } from 'vitest/browser';
import { choiceElement } from '../../../components/src/choice/element.js';
import { gapElement } from '../../../components/src/gap/element.js';
import type { AstlScratchpad } from '../board/scratchpad.js';
import { all, click, drag, drawn, find, formulaField, keys, press } from '../testing/board.js';
import { expectNoSeriousViolations, expectTargetSizes } from '../testing/invariants.js';

// Opaque ids: `k` + 16 lowercase base32 characters.
const id = (name: string) => `k${name.padEnd(16, 'a')}`;
const letters = (n: number) => String.fromCharCode(97 + Math.floor(n / 26), 97 + (n % 26));
const gapId = (onPage: number, line: number) => id(`gap${letters(onPage)}x${letters(line)}`);

const pages = (count: number, lines = 1) =>
  Array.from(
    { length: count },
    (_, i) =>
      `<astl-page id="${id(`page${letters(i)}`)}" label="Zadanie ${i + 1}">` +
      Array.from(
        { length: lines },
        (_, k) =>
          `<p>${k + 1}. Oblicz w brudnopisie, a wynik wpisz tutaj, najlepiej razem z jednostką: ` +
          `<astl-gap id="${gapId(i + 1, k + 1)}" v="1" size="8"></astl-gap></p>`,
      ).join('') +
      `</astl-page>`,
  ).join('');
const SHEET = `<astl-reference id="${id('formulas')}" label="Wzory"><p>(a + b)² = a² + 2ab + b²</p></astl-reference>`;
const doc = (body: string, attributes = 'lang="pl" dir="ltr"') =>
  `<astl-doc format="1" ${attributes}>${body}</astl-doc>`;

const VIEW = doc(pages(4) + SHEET);
const LONG = doc(pages(4, 40));
const BOOK = doc(pages(4, 40), 'lang="pl" dir="ltr" kind="book"');
const ONE_PAGE = doc(pages(1));

const RECT: DrawingItem = { type: 'rect', at: [100, 100], size: [120, 80] };
const NOTES = JSON.stringify({ format: DRAWING_FORMAT, items: [RECT] });

const result: GradeResult = {
  score: 0,
  max: 1,
  correct: false,
  slots: {},
  groups: [],
  pages: {},
  counts: { correct: 0, partial: 0, incorrect: 0, empty: 4, total: 4 },
};
const checks: CheckRequest[] = [];
const submits: SubmitRequest[] = [];
const checker: Checker = {
  check: async (request) => {
    checks.push(request);
    return { result, checksLeft: null };
  },
  submit: async (request) => {
    submits.push(request);
    return { result, solution: null, passed: false, submittedAt: '2026-12-21T12:00:00.000Z' };
  },
};

beforeAll(() => {
  definePlayer({ elements: [gapElement, choiceElement] });
});

beforeEach(async () => {
  await page.viewport(1280, 900);
});

/** What the browser says of a size observer that changes sizes itself, and any other error of the page. */
const errors: string[] = [];
window.addEventListener('error', ({ message }) => errors.push(message));

afterEach(async () => {
  document.body.replaceChildren();
  document.documentElement.style.fontSize = '';
  document.body.style.zoom = '';
  window.scrollTo(0, 0);
  localStorage.clear();
  checks.length = 0;
  submits.length = 0;
  await new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve)));
  expect(errors.splice(0)).toEqual([]);
});

interface MountOptions {
  readonly view?: string;
  readonly policy?: typeof PRACTICE_POLICY;
  readonly snapshot?: Snapshot | null;
  readonly attributes?: Readonly<Record<string, string | null>>;
  /** Where the player stands: the page itself, or a box a test makes. */
  readonly into?: HTMLElement;
  readonly before?: (player: AstlPlayer) => void;
}

async function mount(options: MountOptions = {}): Promise<AstlPlayer> {
  const player = document.createElement('astl-player');
  const attributes = { locale: 'pl', 'page-nav': 'contents', scratchpad: '', ...options.attributes };
  for (const [name, value] of Object.entries(attributes)) {
    if (value !== null) player.setAttribute(name, value);
  }
  (options.into ?? document.body).append(player);
  options.before?.(player);
  await player.load({
    view: options.view ?? VIEW,
    policy: options.policy ?? { ...PRACTICE_POLICY, checkScope: 'exercise' },
    snapshot: options.snapshot ?? null,
    checker,
  });
  await player.updateComplete;
  return player;
}

const shadow = (player: AstlPlayer) => player.shadowRoot as ShadowRoot;
const $ = <T extends Element = HTMLElement>(player: AstlPlayer, selector: string) =>
  shadow(player).querySelector<T>(selector) as T;
const $$ = <T extends Element = HTMLElement>(player: AstlPlayer, selector: string) => [
  ...shadow(player).querySelectorAll<T>(selector),
];
const box = (player: AstlPlayer, selector: string) => $(player, selector).getBoundingClientRect();
const opener = (player: AstlPlayer) => $<HTMLButtonElement>(player, '.scratchpad-button');
const pad = (player: AstlPlayer) => $<AstlScratchpad>(player, 'astl-scratchpad');
const windowOf = (player: AstlPlayer) => pad(player)?.shadowRoot?.querySelector('dialog') ?? null;
const contentsAt = (player: AstlPlayer) => $(player, '.root').dataset.contents;
/** Where the scratchpad is open. */
const openAt = (player: AstlPlayer) => {
  const over = windowOf(player);
  if (over?.open) return over.getBoundingClientRect().height > 0 ? 'window' : 'nowhere';
  return box(player, '.scratchpad')?.height > 0 ? 'side' : null;
};
const shownPages = (player: AstlPlayer) =>
  $$(player, '.root > .canvas astl-page').flatMap((p, i) => (p.hidden ? [] : [i + 1]));
const field = (player: AstlPlayer, onPage: number, line: number) =>
  $(player, `#${gapId(onPage, line)}`).shadowRoot?.querySelector('input') as HTMLInputElement;

function deepActive(): Element | null {
  let element = document.activeElement;
  while (element?.shadowRoot?.activeElement) element = element.shadowRoot.activeElement;
  return element;
}

/** The player, its scratchpad and the browser's layout at rest. */
async function rest(player: AstlPlayer): Promise<void> {
  for (let i = 0; i < 4; i++) {
    await player.updateComplete;
    await pad(player)?.updateComplete;
    await new Promise((resolve) => requestAnimationFrame(resolve));
  }
}

async function openPad(player: AstlPlayer): Promise<AstlScratchpad> {
  await userEvent.click(opener(player));
  await vi.waitFor(() => expect(deepActive()?.className).toContain('sheet'));
  await rest(player);
  return pad(player);
}

const snapshotWith = (player: AstlPlayer, scratchpad: string): Snapshot =>
  ({ ...player.getSnapshot(), scratchpad }) as Snapshot;

describe('the scratchpad beside the card', () => {
  it('opens from the foot of the contents, whole on the screen, one board for every page, and closes back', async () => {
    const player = await mount();
    await expect.poll(() => contentsAt(player)).toBe('side');
    const foot = $(player, '.contents-foot');
    expect(foot.contains(opener(player))).toBe(true);
    expect([opener(player).textContent?.trim(), opener(player).ariaExpanded]).toEqual(['Brudnopis', 'false']);
    // Nothing of the board until it opens.
    expect(pad(player)).toBeNull();
    await expectNoSeriousViolations(player);

    const board = await openPad(player);
    expect([openAt(player), contentsAt(player)]).toEqual(['side', 'drawer']);
    expect(opener(player).ariaExpanded).toBe('true');
    expect($(player, `#${opener(player).getAttribute('aria-controls')}`)).toBe($(player, '.scratchpad'));
    const [card, side] = [box(player, '.root > .canvas'), box(player, '.scratchpad')];
    expect(side.left).toBeGreaterThanOrEqual(card.right + 20);
    expect(card.width).toBeCloseTo(side.width, 0);
    expect(side.top).toBeGreaterThanOrEqual(0);
    expect(side.bottom).toBeLessThanOrEqual(innerHeight);
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(document.documentElement.clientWidth);
    expect($(player, '.scratchpad').textContent).toContain('Jeden na całe ćwiczenie, tylko dla ciebie.');
    await expectNoSeriousViolations(player);
    expectTargetSizes(shadow(player), 'the player beside its scratchpad');

    await drag(board, [100, 100], [200, 160]);
    expect(drawn(board)).toMatchObject([{ type: 'pen' }]);
    player.goTo(2);
    await rest(player);
    expect(shownPages(player)).toEqual([3]);
    expect([openAt(player), pad(player), drawn(board).length]).toEqual(['side', board, 1]);

    await userEvent.click($(player, '[aria-label="Zamknij brudnopis"]'));
    await rest(player);
    expect([openAt(player), contentsAt(player)]).toEqual([null, 'side']);
    expect(deepActive()).toBe(opener(player));

    // As it was left, with its steps back.
    await openPad(player);
    expect(drawn(pad(player)).length).toBe(1);
    await press(pad(player), 'Cofnij');
    expect(drawn(pad(player))).toEqual([]);
    // Its own button closes it too.
    await userEvent.click(opener(player));
    await rest(player);
    expect(openAt(player)).toBeNull();
    expect(deepActive()).toBe(opener(player));
  });

  it('comes whole onto the screen where the player starts lower on the page', async () => {
    const before = document.createElement('p');
    before.style.setProperty('block-size', '500px');
    document.body.append(before);
    const player = await mount();
    await openPad(player);
    const { top, bottom } = box(player, '.scratchpad');
    expect([openAt(player), top >= 0, bottom <= innerHeight]).toEqual(['side', true, true]);
  });

  it('puts what is being typed on the board when it closes', async () => {
    const player = await mount();
    const board = await openPad(player);
    await keys(board, 't');
    await click(board, [100, 114]);
    await keys(board, '12 kg');
    await userEvent.click($(player, '[aria-label="Zamknij brudnopis"]'));
    await rest(player);
    expect(drawn(board)).toMatchObject([{ type: 'text', text: '12 kg' }]);
  });

  it('stays in sight while the page scrolls, level with the buttons over the card, and ends with the player', async () => {
    const player = await mount({ view: LONG });
    const after = document.createElement('p');
    after.style.setProperty('block-size', '1200px');
    document.body.append(after);
    await openPad(player);
    window.scrollTo(0, 1500);
    await rest(player);
    expect(box(player, '.scratchpad').top).toBe(8);
    expect(box(player, '.scratchpad-button').top).toBe(8);
    expect(box(player, '.scratchpad').bottom).toBeLessThanOrEqual(innerHeight);
    window.scrollTo(0, document.documentElement.scrollHeight);
    await rest(player);
    expect(box(player, '.scratchpad').bottom).toBeLessThanOrEqual(player.getBoundingClientRect().bottom - 16);
  });

  for (const zoom of [1, 1.25]) {
    it(`keeps what the student reads where it is on the screen as it opens and closes, in a page zoomed ${zoom} times`, async () => {
      await page.viewport(1280 * zoom, 900);
      document.body.style.zoom = String(zoom);
      const player = await mount({ view: LONG });
      await expect.poll(() => contentsAt(player)).toBe('side');
      window.scrollTo(0, 1600);
      await rest(player);
      // What is at the top of the screen: the next line starts under the buttons that come with the scratchpad.
      const line = $$(player, 'astl-page:not([hidden]) > p').find(
        (p) => p.getBoundingClientRect().bottom > 0,
      );
      const top = () => Math.round(line?.getBoundingClientRect().top ?? 0);
      const before = top();
      await openPad(player);
      expect(openAt(player)).toBe('side');
      expect(Math.abs(top() - before)).toBeLessThanOrEqual(1);
      await userEvent.click($(player, '[aria-label="Zamknij brudnopis"]'));
      await rest(player);
      expect(Math.abs(top() - before)).toBeLessThanOrEqual(1);

      // What they are at goes before what is at the top.
      const input = field(player, 1, 24);
      input.focus();
      await rest(player);
      const at = () => Math.round(input.getBoundingClientRect().top);
      const seen = at();
      await openPad(player);
      expect(Math.abs(at() - seen)).toBeLessThanOrEqual(1);
    });

    it(`keeps it there in a part of the page that scrolls by itself, in a page zoomed ${zoom} times`, async () => {
      await page.viewport(1280 * zoom, 900);
      document.body.style.zoom = String(zoom);
      const into = document.createElement('div');
      into.style.cssText = 'block-size: 600px; overflow-y: auto;';
      document.body.append(into);
      const player = await mount({ view: LONG, into });
      const input = field(player, 1, 24);
      input.focus();
      await rest(player);
      expect(into.scrollTop).toBeGreaterThan(300);
      const at = () => Math.round(input.getBoundingClientRect().top);
      const before = at();
      await openPad(player);
      expect([openAt(player), Math.abs(at() - before) <= 1]).toEqual(['side', true]);
    });
  }

  it('leaves of two pages the one the student is at, and shows both again when it closes', async () => {
    await page.viewport(1600, 900);
    const player = await mount({ view: BOOK });
    await expect.poll(() => shownPages(player)).toEqual([1, 2]);
    const input = field(player, 2, 24);
    input.focus();
    await rest(player);
    const seen = input.getBoundingClientRect().top;
    await openPad(player);
    expect([openAt(player), shownPages(player), player.page]).toEqual(['side', [2], 1]);
    expect(Math.abs(input.getBoundingClientRect().top - seen)).toBeLessThanOrEqual(1);
    // No room for two pages now: no switch either.
    expect($(player, '.views')).toBeNull();
    expect(player.matches(':state(spread-fits)')).toBe(false);
    await userEvent.click(opener(player));
    await rest(player);
    expect(shownPages(player)).toEqual([1, 2]);
    expect(deepActive()).toBe(opener(player));
  });

  it('shows the first of two pages where the student only goes forward: the next is their own step', async () => {
    await page.viewport(1600, 900);
    const player = await mount({ view: BOOK, policy: { ...TEST_POLICY, navigation: 'linear' } });
    await expect.poll(() => shownPages(player)).toEqual([1, 2]);
    field(player, 2, 24).focus();
    await rest(player);
    const at = window.scrollY;
    expect(at).toBeGreaterThan(300);
    await openPad(player);
    expect([shownPages(player), player.page]).toEqual([[1], 0]);
    // What they were at is gone with its page: nothing to hold, so the page does not move.
    expect(Math.abs(window.scrollY - at)).toBeLessThanOrEqual(1);
    await userEvent.click(opener(player));
    await rest(player);
    expect(shownPages(player)).toEqual([1, 2]);
  });

  it('takes the room a host gives the player while it is open, and says so with a state', async () => {
    const style = document.createElement('style');
    style.textContent =
      '.column { inline-size: 820px; margin-inline: auto } .column:has(astl-player:state(scratchpad)) { inline-size: 1200px }';
    const column = document.createElement('div');
    column.className = 'column';
    document.body.append(style, column);
    const player = await mount({ view: LONG, into: column });
    expect(player.matches(':state(scratchpad)')).toBe(false);
    window.scrollTo(0, 1600);
    await rest(player);
    // The first line that is wholly on the screen: the one the window's edge cuts may wrap anew above it.
    const line = $$(player, 'astl-page:not([hidden]) > p').find((p) => p.getBoundingClientRect().top >= 0);
    const seen = line?.getBoundingClientRect().top ?? Number.NaN;
    await openPad(player);
    expect([openAt(player), player.matches(':state(scratchpad)')]).toEqual(['side', true]);
    expect(player.clientWidth).toBe(1200);
    // Where it was before the player grew.
    expect(Math.abs((line?.getBoundingClientRect().top ?? 0) - seen)).toBeLessThanOrEqual(1);
    await userEvent.click(opener(player));
    await rest(player);
    expect(player.matches(':state(scratchpad)')).toBe(false);
    expect(player.clientWidth).toBe(820);
  });

  // `::part(player)` is how a host takes away the player's own space, for a card level with the page around it.
  for (const [space, padding, block, inline] of [
    ["the player's own", null, 16, 16],
    ['none', '0', 0, 0],
    ['more at the sides', '8px 40px', 8, 40],
  ] as const) {
    it(`stands level with the card and as wide, inside the space around them: ${space}`, async () => {
      const style = document.createElement('style');
      if (padding !== null) style.textContent = `astl-player::part(player) { padding: ${padding} }`;
      document.body.append(style);
      for (const width of [1400, 1800]) {
        await page.viewport(width, 900);
        const player = await mount();
        await openPad(player);
        const [all, card, side] = [
          player.getBoundingClientRect(),
          box(player, '.root > .canvas'),
          box(player, '.scratchpad'),
        ];
        // All the room there is, else both in the middle of it.
        const edge = Math.max(inline, (all.width - 760 - 24 - 760) / 2);
        const places = {
          start: card.left - all.left,
          between: side.left - card.right,
          end: all.right - side.right,
          difference: card.width - side.width,
          top: side.top - all.top,
        };
        const expected = { start: edge, between: 24, end: edge, difference: 0, top: block };
        for (const [at, value] of Object.entries(places)) {
          expect(value, `${at} at ${width} px`).toBeCloseTo(expected[at as keyof typeof expected], 0);
        }
        expect(all.bottom - side.bottom).toBeGreaterThanOrEqual(block);
        player.remove();
      }
    });
  }

  it('marks the content as narrow while the card beside it is, and lets it go again', async () => {
    await page.viewport(1040, 900);
    const player = await mount({ attributes: { 'page-nav': 'bar' } });
    const tight = () => $(player, '.root > .canvas').hasAttribute('data-tight');
    await rest(player);
    expect(tight()).toBe(false);
    await openPad(player);
    expect([openAt(player), tight()]).toEqual(['side', true]);
    await userEvent.click($(player, '[aria-label="Zamknij brudnopis"]'));
    await rest(player);
    expect([openAt(player), tight()]).toEqual([null, false]);
  });

  it('stays open in a player that is hidden for a while', async () => {
    const player = await mount();
    const { board } = await openPad(player);
    const sheet = deepActive();
    player.style.display = 'none';
    await rest(player);
    expect([player.clientWidth, player.matches(':state(scratchpad)')]).toEqual([0, true]);
    player.style.display = '';
    await rest(player);
    expect([openAt(player), board.whole, contentsAt(player)]).toEqual(['side', false, 'drawer']);
    expect(shadow(player).contains(pad(player)) && pad(player).shadowRoot?.contains(sheet)).toBe(true);
  });

  it('goes on in the whole window when the player gets too narrow at work, else closes', async () => {
    const player = await mount();
    const board = await openPad(player);
    await drag(board, [100, 100], [200, 160]);
    await page.viewport(800, 900);
    await expect.poll(() => openAt(player)).toBe('window');
    expect(player.matches(':state(scratchpad)')).toBe(false);
    expect(drawn(board).length).toBe(1);
    await userEvent.keyboard('{Escape}');
    await expect.poll(() => openAt(player)).toBeNull();
    expect(deepActive()).toBe(opener(player));

    await page.viewport(1280, 900);
    await rest(player);
    await openPad(player);
    field(player, 1, 1).focus();
    await page.viewport(800, 900);
    await expect.poll(() => openAt(player)).toBeNull();
    expect(deepActive()).toBe(field(player, 1, 1));
  });

  it('goes over the whole window from the board, and back beside the card', async () => {
    const player = await mount();
    const board = await openPad(player);
    await press(board, 'Cały ekran');
    expect(openAt(player)).toBe('window');
    await userEvent.keyboard('{Escape}');
    await rest(player);
    expect([openAt(player), opener(player).ariaExpanded]).toEqual(['side', 'true']);

    // In a player too narrow for both by now it stays, wherever the focus is.
    await press(board, 'Cały ekran');
    (deepActive() as HTMLElement).blur();
    await page.viewport(800, 900);
    await rest(player);
    expect(openAt(player)).toBe('window');
  });

  it('is no taller than the screen in a page that enlarges itself', async () => {
    await page.viewport(1600, 900);
    document.body.style.zoom = '1.25';
    const player = await mount({ view: LONG });
    await openPad(player);
    expect(openAt(player)).toBe('side');
    const { top, bottom } = box(player, '.scratchpad');
    expect([top >= 0, bottom <= innerHeight]).toEqual([true, true]);
  });

  it('stands on the left of the card right to left', async () => {
    const { runtime } = await import('../runtime.js');
    const catalogs = [...runtime.catalogs];
    // No right-to-left UI ships yet: a host's own catalog brings one.
    runtime.catalogs.push({ namespace: 'astl.player', locale: 'ar', messages: { 'nav.next': 'التالي' } });
    runtime.version++;
    try {
      const player = await mount({
        view: doc(pages(2), 'lang="ar" dir="rtl"'),
        attributes: { locale: 'ar' },
      });
      await openPad(player);
      expect([openAt(player), $(player, '.root').dir]).toEqual(['side', 'rtl']);
      expect(box(player, '.scratchpad').right).toBeLessThanOrEqual(box(player, '.root > .canvas').left - 20);
      expect(box(player, '.scratchpad').left).toBeGreaterThanOrEqual(0);
    } finally {
      runtime.catalogs.splice(0, runtime.catalogs.length, ...catalogs);
      runtime.version++;
    }
  });
});

describe('the scratchpad over the whole window', () => {
  it('opens on a narrow player, closes to its button, and moves nothing behind it', async () => {
    await page.viewport(390, 844);
    const player = await mount({ view: LONG });
    window.scrollTo(0, 700);
    await rest(player);
    const board = await openPad(player);
    expect([openAt(player), $(player, '.root').dataset.scratchpad]).toEqual(['window', undefined]);
    expect(windowOf(player)?.ariaLabel).toBe('Brudnopis');
    // The window covers what the panel says beside the card: it says whose it is itself.
    const name = windowOf(player)?.querySelector('.name') as HTMLElement;
    expect([...name.children].map(({ textContent }) => textContent)).toEqual([
      'Brudnopis',
      'Tylko dla ciebie',
    ]);
    expect(windowOf(player)?.getBoundingClientRect().width).toBe(390);
    await expectNoSeriousViolations(player);
    await drag(board, [100, 100], [200, 160]);
    await press(board, 'Gotowe');
    await rest(player);
    expect(openAt(player)).toBeNull();
    expect(deepActive()).toBe(opener(player));
    expect(window.scrollY).toBe(700);
    expect(drawn(board).length).toBe(1);
  });

  it('says in a test that it is not graded, in one row with its buttons on any phone, however wide its face', async () => {
    for (const [locale, title, note] of [
      ['pl', 'Brudnopis', 'Bez oceny'],
      ['en', 'Scratchpad', 'Not graded'],
    ] as const) {
      for (const face of ['', 'Verdana, sans-serif']) {
        await page.viewport(390, 844);
        const player = await mount({ policy: TEST_POLICY, attributes: { locale } });
        if (face !== '') player.style.setProperty('--astl-font-body', face);
        const button = $(player, '.scratchpad-button');
        await userEvent.click(button);
        await vi.waitFor(() => expect(openAt(player)).toBe('window'));
        const bar = windowOf(player)?.querySelector('.bar.top') as HTMLElement;
        const [name, ...buttons] = [
          bar.querySelector('.name'),
          ...bar.querySelectorAll('.tool'),
        ] as HTMLElement[];
        expect([...(name?.children ?? [])].map(({ textContent }) => textContent)).toEqual([title, note]);
        for (const width of [312, 320, 344, 360, 375, 390, 430]) {
          await page.viewport(width, 844);
          await rest(player);
          const at = `${locale} ${face} ${width}`;
          const [first, ...others] = [name, ...buttons].map((el) =>
            (el as HTMLElement).getBoundingClientRect(),
          );
          // Beside each other, none of them cut or on another.
          let end = first?.right ?? 0;
          for (const box of others) {
            expect([at, box.top < (first?.bottom ?? 0), box.left >= end - 0.5]).toEqual([at, true, true]);
            end = box.right;
          }
          expect([at, end <= width]).toEqual([at, true]);
          const cut = [...(name?.children ?? [])].filter((el) => el.scrollWidth > el.clientWidth + 1);
          expect([at, cut.length]).toEqual([at, 0]);
        }
        player.remove();
      }
    }
  });

  it('turns no page under it, nor from it beside the card', async () => {
    const player = await mount({ attributes: { 'page-keys': 'page' } });
    const board = await openPad(player);
    await userEvent.keyboard('{ArrowRight}');
    expect(player.page).toBe(0);
    await press(board, 'Cały ekran');
    (deepActive() as HTMLElement).blur();
    await userEvent.keyboard('{ArrowRight}');
    expect(player.page).toBe(0);
  });

  it('says in it how much time is left, and closes on the result when the time runs out', async () => {
    await page.viewport(390, 844);
    const deadline = new Date(Date.now() + 62_000).toISOString();
    const player = await mount({ policy: { ...TEST_POLICY, deadline } });
    await openPad(player);
    await expect
      .poll(() => windowOf(player)?.querySelector('.live')?.textContent, { timeout: 5_000 })
      .toBe('Została 1 minuta');
    expect($(player, '.root > .live').textContent).toBe('');

    document.body.replaceChildren();
    const next = await mount({
      policy: { ...TEST_POLICY, deadline: new Date(Date.now() + 2_500).toISOString() },
    });
    await openPad(next);
    await expect.poll(() => next.state, { timeout: 5_000 }).toBe('submitted');
    await expect.poll(() => openAt(next)).toBeNull();
    await expect.poll(() => deepActive()).toBe($(next, '.result'));
  });
});

describe('what is on the scratchpad', () => {
  it('is no answer: no change, no page answered, nothing in a check or a hand-in', async () => {
    const changes = vi.fn();
    const player = await mount({
      before: (one) => one.addEventListener(PlayerEvent.change, changes),
    });
    await drag(await openPad(player), [100, 100], [200, 160]);
    expect(changes).not.toHaveBeenCalled();
    expect([player.state, player.getAnswers()]).toEqual(['ready', {}]);
    await player.check();
    await player.submit();
    expect(checks.length + submits.length).toBe(2);
    expect(JSON.stringify([checks, submits])).not.toContain('drawing/1');
  });

  it('may be axes with graphs, each drawn from its formula, beside the card and over the whole window', async () => {
    for (const [width, at] of [
      [1280, 'side'],
      [390, 'window'],
    ] as const) {
      await page.viewport(width, 844);
      const player = await mount();
      const board = await openPad(player);
      expect(openAt(player)).toBe(at);
      await press(board, 'Układ współrzędnych i wykres');
      await click(board, [180, 240]);
      // The field for a formula is there with the axes, and takes what is typed.
      await formulaField(board);
      await userEvent.keyboard('y=2x+1');
      await press(board, 'Dodaj wykres');
      await formulaField(board);
      await userEvent.keyboard('y=x^2');
      await vi.waitFor(() =>
        expect(drawn(board)).toMatchObject([
          { type: 'axes', graphs: [{ latex: 'y=2x+1' }, { latex: 'y=x^{2}' }] },
        ]),
      );
      await vi.waitFor(() =>
        expect(all(board, 'svg.drawing path[stroke-width="2.75"]').length).toBeGreaterThanOrEqual(2),
      );
      await expectNoSeriousViolations(player);
      expectTargetSizes(board.shadowRoot as ShadowRoot, `the panel of the axes, ${at}`);
      expect(player.getSnapshot()?.scratchpad).toBe(board.value);
      player.remove();
    }
  });

  it('may be axes to draw a graph on by hand, where the document leaves it to the student', async () => {
    const view = doc(pages(4), 'lang="pl" dir="ltr" scratchpad-graphs="off"');
    const board = await openPad(await mount({ view }));
    await keys(board, 'u');
    await click(board, [240, 240]);
    expect(drawn(board)).toMatchObject([{ type: 'axes', at: [240, 240] }]);
    await userEvent.click(find(board, '[data-row="look"] .words') as HTMLElement);
    await vi.waitFor(() => expect(find(board, '.dock.axes')).not.toBeNull());
    expect(find(board, '.formula-input')).toBeNull();
    expect(all(board, '.dock.axes .chip').map((chip) => chip.textContent?.trim())).toEqual([
      'Liczby na osiach',
    ]);
  });

  it('goes with the snapshot, and comes back from it', async () => {
    const snapshots: Snapshot[] = [];
    const player = await mount({
      before: (one) =>
        one.addEventListener(PlayerEvent.snapshot, (event) =>
          snapshots.push((event as CustomEvent<Snapshot>).detail),
        ),
    });
    expect(player.getSnapshot()).not.toHaveProperty('scratchpad');
    const board = await openPad(player);
    await drag(board, [100, 100], [200, 160]);
    await expect.poll(() => snapshots.at(-1)?.scratchpad, { timeout: 3_000 }).toBe(board.value);
    expect(player.getSnapshot()?.scratchpad).toBe(board.value);

    document.body.replaceChildren();
    const next = await mount({ snapshot: snapshots.at(-1) as Snapshot });
    expect(next.getSnapshot()?.scratchpad).toBe(board.value);
    expect(drawn(await openPad(next))).toEqual(drawn(board));
  });

  it('stays in the browser with persist, also with no answer yet', async () => {
    const player = await mount({ attributes: { persist: '' } });
    const board = await openPad(player);
    await drag(board, [100, 100], [200, 160]);
    await expect.poll(() => localStorage.length, { timeout: 3_000 }).toBeGreaterThan(0);
    document.body.replaceChildren();
    const next = await mount({ attributes: { persist: '' } });
    expect(drawn(await openPad(next))).toEqual(drawn(board));
  });

  it('goes with "Start over", and one step back brings it again', async () => {
    const player = await mount();
    await player.load({ view: VIEW, snapshot: snapshotWith(player, NOTES), checker });
    await player.updateComplete;
    expect(player.reset()).toBe(true);
    await player.updateComplete;
    // Before it opened there is nothing to step back to.
    expect(player.getSnapshot()).not.toHaveProperty('scratchpad');
    const board = await openPad(player);
    expect(drawn(board)).toEqual([]);

    await drag(board, [100, 100], [200, 160]);
    const notes = drawn(board);
    expect(player.reset()).toBe(true);
    await rest(player);
    expect([drawn(board), openAt(player)]).toEqual([[], 'side']);
    expect(player.getSnapshot()).not.toHaveProperty('scratchpad');
    await press(board, 'Cofnij');
    expect(drawn(board)).toEqual(notes);
    expect(player.getSnapshot()?.scratchpad).toBe(board.value);
  });

  it('is there to work on after a hand-in and in a review', async () => {
    const player = await mount({ policy: TEST_POLICY });
    await player.submit();
    await player.updateComplete;
    expect(player.state).toBe('submitted');
    const board = await openPad(player);
    await drag(board, [100, 100], [200, 160]);
    expect(player.getSnapshot()?.scratchpad).toBe(board.value);
  });

  it('is left out of another view, and stays through a change of the policy', async () => {
    const player = await mount({ snapshot: null });
    const board = await openPad(player);
    await drag(board, [100, 100], [200, 160]);
    const { value } = board;
    player.policy = { ...PRACTICE_POLICY, checkScope: 'interaction' };
    await expect.poll(() => pad(player)).toBeNull();
    await expect.poll(() => player.state).toBe('ready');
    const snapshot = player.getSnapshot();
    expect(snapshot?.scratchpad).toBe(value);
    for (const kept of [null, snapshot]) {
      await player.load({ view: ONE_PAGE, snapshot: kept, checker });
      expect(player.getSnapshot()).not.toHaveProperty('scratchpad');
    }
  });
});

describe('the button of the scratchpad', () => {
  it('stands alone over a card with no contents and no sheets, wide and narrow', async () => {
    const player = await mount({ view: ONE_PAGE });
    for (const width of [1280, 390]) {
      await page.viewport(width, 844);
      await rest(player);
      expect($$(player, '.contents-bar button').map((el) => el.textContent?.trim())).toEqual(['Brudnopis']);
      expect(contentsAt(player)).toBe('drawer');
      expect($(player, '.contents-drawer')).toBeNull();
    }
  });

  it('stands over the page bar where the pages show in it', async () => {
    const player = await mount({ view: doc(pages(4)), attributes: { 'page-nav': 'bar' } });
    expect($$(player, '.contents-bar button').map((el) => el.textContent?.trim())).toEqual(['Brudnopis']);
    expect($$(player, '.header .segment').length).toBe(4);
    await openPad(player);
    expect(openAt(player)).toBe('side');
  });

  it('follows page-nav, at the foot of the contents or in the bar', async () => {
    const player = await mount({ view: doc(pages(4)) });
    await expect.poll(() => contentsAt(player)).toBe('side');
    player.pageNav = 'bar';
    await expect.poll(() => contentsAt(player)).toBe('drawer');
    expect($(player, '.top-bar').contains(opener(player))).toBe(true);
    player.pageNav = 'contents';
    await expect.poll(() => contentsAt(player)).toBe('side');
    expect($(player, '.contents-foot').contains(opener(player))).toBe(true);
  });

  it('stays in sight under a long list of pages, which scrolls by itself; on a low screen the whole panel does', async () => {
    await page.viewport(1280, 700);
    const player = await mount({ view: doc(pages(30)) });
    await expect.poll(() => contentsAt(player)).toBe('side');
    const last = () => $$(player, '.contents-item').at(-1)?.getBoundingClientRect().bottom ?? 0;
    expect(box(player, '.contents-foot').bottom).toBeLessThanOrEqual(innerHeight);
    expect(last()).toBeGreaterThan(innerHeight);
    $(player, '.contents-scroll').scrollTop = 10_000;
    expect(last()).toBeLessThanOrEqual(box(player, '.contents-foot').top);

    await page.viewport(1280, 400);
    await rest(player);
    $(player, '.contents-side').scrollTop = 10_000;
    expect(last()).toBeLessThanOrEqual(box(player, '.contents-foot').top);
    expect(box(player, '.contents-foot').bottom).toBeLessThanOrEqual(innerHeight);
  });

  it.each([
    ['pl', ['Spis treści 24 z 24', 'Materiały', 'Brudnopis']],
    ['en', ['Contents 24 of 24', 'Reference', 'Scratchpad']],
  ])(
    'stands on one row with the contents and the sheets, at any width and text size, every name whole (%s)',
    async (locale, names) => {
      const player = await mount({ view: doc(pages(24) + SHEET), attributes: { locale } });
      player.goTo(23);
      const wrong: string[] = [];
      const inside = (inner: DOMRect, outer: DOMRect) =>
        inner.left >= outer.left &&
        inner.right <= outer.right &&
        inner.top >= outer.top &&
        inner.bottom <= outer.bottom;
      for (const [rem, widths] of [
        [16, [320, 344, 360, 375, 390, 412, 430, 480, 511, 512, 513, 600, 780]],
        [32, [320, 390, 480, 640, 960, 1030]],
      ] as const) {
        document.documentElement.style.fontSize = `${rem}px`;
        for (const width of widths) {
          await page.viewport(width, 844);
          await rest(player);
          const at = `${width} px, ${rem} px letters`;
          const row = $$(player, '.top-buttons > button');
          expect(row.map((el) => el.textContent?.replace(/\s+/g, ' ').trim())).toEqual(names);
          const boxes = row.map((el) => el.getBoundingClientRect());
          if (new Set(boxes.map(({ top }) => top)).size > 1) wrong.push(`${at}: on several rows`);
          if ((boxes.at(-1)?.right ?? 0) > width) wrong.push(`${at}: wider than the player`);
          if (document.documentElement.scrollWidth > width) wrong.push(`${at}: the page scrolls sideways`);
          for (const [i, el] of row.entries()) {
            const button = boxes[i] as DOMRect;
            if (Math.min(button.width, button.height) < 44) wrong.push(`${at}: button ${i + 1} is small`);
            for (const span of el.querySelectorAll(
              '.contents-button > span:not(.top-line), .contents-icon',
            )) {
              const part = span.getBoundingClientRect();
              const free = Math.min(part.left - button.left, button.right - part.right);
              if (part.width > 0 && (free < 5 || !inside(part, button))) {
                wrong.push(`${at}: button ${i + 1} is cut, ${free} px`);
              }
            }
          }
          // The counter shows whole or not at all: its line wraps where it has no room.
          const [line, counter] = ['.top-line', '.top-line > .contents-counter'].map((one) =>
            box(player, one),
          );
          if (line && counter && counter.top < line.bottom && !inside(counter, boxes[0] as DOMRect)) {
            wrong.push(`${at}: the counter is cut`);
          }
        }
      }
      expect(wrong).toEqual([]);
    },
  );

  it('keeps the counter of the contents on a phone', async () => {
    await page.viewport(390, 844);
    const player = await mount();
    await expect.poll(() => contentsAt(player)).toBe('drawer');
    await rest(player);
    const [line, counter] = [box(player, '.top-line'), box(player, '.top-line > .contents-counter')];
    expect(counter.top).toBeLessThan(line.bottom);
    expectTargetSizes(shadow(player), 'the bar');
  });

  it('comes also where the host asks for it, or for the contents, while the view loads', async () => {
    for (const scratchpad of [true, false]) {
      let load = () => {};
      const digest = crypto.subtle.digest.bind(crypto.subtle);
      const held = vi.spyOn(crypto.subtle, 'digest').mockImplementation(async (algorithm, data) => {
        await new Promise<void>((resolve) => {
          load = resolve;
        });
        return digest(algorithm, data);
      });
      const loading = mount({ view: doc(pages(4)), attributes: { scratchpad: null, 'page-nav': null } });
      await vi.waitFor(() => expect(held).toHaveBeenCalled());
      held.mockRestore();
      const player = document.querySelector('astl-player') as AstlPlayer;
      player.scratchpad = scratchpad;
      player.pageNav = 'contents';
      await player.updateComplete;
      load();
      await loading;
      await rest(player);
      expect([scratchpad, opener(player)?.textContent?.trim()]).toEqual([
        scratchpad,
        scratchpad ? 'Brudnopis' : undefined,
      ]);
      expect([contentsAt(player), $$(player, '.contents-item').length]).toEqual(['side', 4]);
      player.remove();
    }
  });

  it('comes and goes with the attribute at once, and what is on the scratchpad stays', async () => {
    const player = await mount({ view: doc(pages(4)), attributes: { scratchpad: null } });
    await expect.poll(() => contentsAt(player)).toBe('side');
    expect(opener(player)).toBeNull();
    expect($(player, '.contents-foot')).toBeNull();
    player.scratchpad = true;
    await expect.poll(() => opener(player)).not.toBeNull();
    const board = await openPad(player);
    await drag(board, [100, 100], [200, 160]);
    player.scratchpad = false;
    await expect.poll(() => opener(player)).toBeNull();
    expect([pad(player), player.matches(':state(scratchpad)'), contentsAt(player)]).toEqual([
      null,
      false,
      'side',
    ]);
    expect(player.getSnapshot()?.scratchpad).toBe(board.value);
    player.scratchpad = true;
    await expect.poll(() => opener(player)).not.toBeNull();
    expect(drawn(await openPad(player))).toEqual(drawn(board));
  });

  for (const theme of ['light', 'dark', 'hc'] as const) {
    it(`tells that it is open in the ${theme} theme, not by colour alone, and has no serious violations`, async () => {
      const player = await mount({ attributes: { theme } });
      await openPad(player);
      const fill = (el: Element) => getComputedStyle(el).backgroundColor;
      expect(fill(opener(player))).not.toBe(fill($(player, '.reference-button')));
      expect(opener(player).ariaExpanded).toBe('true');
      await expectNoSeriousViolations(player);
    });
  }

  it('prints the exercise as wide as the paper, without the scratchpad', async () => {
    const player = await mount();
    await openPad(player);
    await cdp().send('Emulation.setEmulatedMedia', { media: 'print' });
    try {
      expect(box(player, '.scratchpad').height).toBe(0);
      expect(box(player, '.root > .canvas').width).toBe(760);
    } finally {
      await cdp().send('Emulation.setEmulatedMedia', { media: '' });
    }
  });
});
