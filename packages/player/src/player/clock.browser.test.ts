/**
 * The time left of a test: in hours, minutes and seconds, at the head of the panel beside the card, over the buttons
 * of the bar on a narrow player, in a bar of its own where a test has neither, and on the screen at every place of the
 * page. Its last five minutes stand out, and the result of a hand-in at zero says that the time is up.
 */
import {
  type AttemptPolicy,
  type Checker,
  type GradeResult,
  PRACTICE_POLICY,
  type SubmitResponse,
  TEST_POLICY,
} from '@astl/core';
import { type AstlPlayer, definePlayer } from '@astl/player';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cdp, page, userEvent } from 'vitest/browser';
import { gapElement } from '../../../components/src/gap/element.js';
import { expectNoSeriousViolations } from '../testing/invariants.js';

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
        (_, k) => `<p>Oblicz: <astl-gap id="${gapId(i + 1, k + 1)}" v="1" size="8"></astl-gap></p>`,
      ).join('') +
      `</astl-page>`,
  ).join('');
const SHEET = `<astl-reference id="${id('formulas')}" label="Wzory"><p>(a + b)² = a² + 2ab + b²</p></astl-reference>`;
const doc = (body: string, attributes = '') =>
  `<astl-doc format="1" lang="pl" dir="ltr"${attributes}>${body}</astl-doc>`;

/** Thirty pages, a list longer than the screen, each page longer than it too. */
const LONG = doc(pages(30, 30));
const LONG_SHEET = doc(pages(30, 30) + SHEET);
const ONE = doc(pages(1, 30));

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

const result: GradeResult = {
  score: 0,
  max: 1,
  correct: false,
  slots: {},
  groups: [],
  pages: {},
  counts: { correct: 0, partial: 0, incorrect: 0, empty: 1, total: 1 },
};
const handedIn: SubmitResponse = {
  result,
  solution: null,
  passed: null,
  submittedAt: '2026-12-21T12:00:00.000Z',
};
const submits = vi.fn(async () => handedIn);
const checker: Checker = { check: async () => ({ result, checksLeft: null }), submit: submits };

beforeAll(() => {
  definePlayer({ elements: [gapElement] });
});

beforeEach(async () => {
  await page.viewport(1280, 800);
});

afterEach(() => {
  vi.useRealTimers();
  document.body.replaceChildren();
  document.body.removeAttribute('style');
  document.documentElement.style.fontSize = '';
  window.scrollTo(0, 0);
  localStorage.clear();
  submits.mockClear();
});

interface MountOptions {
  readonly view?: string;
  /** How long the test has, in ms; none with null. */
  readonly left?: number | null;
  readonly policy?: Partial<AttemptPolicy>;
  readonly attributes?: Readonly<Record<string, string>>;
  /** What the host has under the player, in px. */
  readonly under?: number;
}

async function mount({ view = LONG, left = 3 * HOUR, ...options }: MountOptions = {}): Promise<AstlPlayer> {
  const player = document.createElement('astl-player');
  for (const [name, value] of Object.entries({
    locale: 'pl',
    'page-nav': 'contents',
    ...options.attributes,
  }))
    player.setAttribute(name, value);
  document.body.append(player);
  if (options.under) {
    const under = document.createElement('div');
    under.style.blockSize = `${options.under}px`;
    document.body.append(under);
  }
  const deadline = left === null ? null : new Date(Date.now() + left).toISOString();
  await player.load({ view, policy: { ...TEST_POLICY, deadline, ...options.policy }, checker });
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
const time = (player: AstlPlayer) => $(player, '[role="timer"]');
const clock = (player: AstlPlayer) => $(player, '[part~="timer"]');
const place = (player: AstlPlayer) => $(player, '.root').dataset.contents;
const field = (player: AstlPlayer, onPage: number, line: number) =>
  $(player, `#${gapId(onPage, line)}`).shadowRoot?.querySelector('input') as HTMLInputElement;
const frame = () => new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve)));
const scrollTo = async (top: number) => {
  window.scrollTo(0, top);
  await frame();
};

/** The clock is whole on the screen, and nothing covers its time. */
function expectInView(player: AstlPlayer, where: string): void {
  const { top, bottom } = clock(player).getBoundingClientRect();
  expect([where, top >= 0, bottom <= innerHeight, bottom - top > 20]).toEqual([where, true, true, true]);
  const shown = time(player).getBoundingClientRect();
  const over = shadow(player).elementFromPoint(shown.left + shown.width / 2, shown.top + shown.height / 2);
  expect([where, over === time(player) || clock(player).contains(over)]).toEqual([where, true]);
}

/** At the top of the page, in its middle and at its end. */
async function expectAlwaysInView(player: AstlPlayer, what: string): Promise<void> {
  const end = document.documentElement.scrollHeight - innerHeight;
  expect([what, end > 300]).toEqual([what, true]);
  for (const top of [0, Math.round(end / 2), end]) {
    await scrollTo(top);
    expectInView(player, `${what}, scrolled ${top} of ${end}`);
  }
}

describe('the time left', () => {
  it('reads in hours, minutes and seconds', async () => {
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
    for (const [left, text] of [
      [3 * HOUR, '3:00:00'],
      [2 * HOUR + 41 * MINUTE + 7_000, '2:41:07'],
      [HOUR, '1:00:00'],
      [HOUR - 1_000, '59:59'],
      [4 * MINUTE + 58_000, '4:58'],
      [5_000, '0:05'],
    ] as const) {
      document.body.replaceChildren();
      const player = await mount({ view: ONE, left });
      expect(time(player).textContent).toBe(text);
    }
  });

  it('has its name and its role, and is never read out every second', async () => {
    const player = await mount();
    const name = time(player).getAttribute('aria-labelledby') ?? '';
    expect($(player, `#${name}`).textContent).toBe('Pozostały czas');
    expect(time(player).closest('[aria-live]')).toBeNull();
    expect($$(player, '[role="timer"]')).toHaveLength(1);
    await expectNoSeriousViolations(player);
  });

  it('is not there in a test without a deadline, in a review and after the hand-in', async () => {
    const free = await mount({ left: null });
    expect([clock(free), time(free)]).toEqual([null, null]);
    document.body.replaceChildren();
    const review = await mount({ policy: { mode: 'review' } });
    expect([clock(review), time(review)]).toEqual([null, null]);
    document.body.replaceChildren();
    const player = await mount({ view: ONE });
    expect(time(player)).not.toBeNull();
    await player.submit();
    expect([clock(player), time(player)]).toEqual([null, null]);
    // The bar it had of its own goes with it.
    expect($(player, '.top-bar')).toBeNull();
  });
});

describe('the clock beside the card', () => {
  for (const [what, options] of [
    ['the contents', {}],
    ['the contents and a scratchpad', { attributes: { scratchpad: '' } }],
    ['the contents and sheets', { view: LONG_SHEET }],
    ['the contents, sheets and a scratchpad', { view: LONG_SHEET, attributes: { scratchpad: '' } }],
  ] as const) {
    it(`stands at the head of the panel with ${what}, on the screen all down the page`, async () => {
      for (const under of [0, 64, 500]) {
        document.body.replaceChildren();
        await scrollTo(0);
        const player = await mount({ ...options, under });
        await expect.poll(() => place(player)).toBe('side');
        const panel = box(player, '.contents');
        const head = clock(player).getBoundingClientRect();
        expect($(player, '.contents').contains(clock(player))).toBe(true);
        expect(head.top - panel.top).toBeLessThanOrEqual(2);
        expect([head.left - panel.left <= 2, panel.right - head.right <= 2]).toEqual([true, true]);
        // What the panel held stays whole under it: the list scrolls by itself, its first row in view.
        const first = $(player, '.contents-item').getBoundingClientRect();
        expect(first.top).toBeGreaterThanOrEqual(head.bottom);
        expect(panel.bottom).toBeLessThanOrEqual(innerHeight);
        await expectAlwaysInView(player, `${what}, ${under} px under the player`);
      }
    });
  }

  it('leaves the list its own scroll, and the panel as it was when the time is over', async () => {
    const player = await mount();
    await expect.poll(() => place(player)).toBe('side');
    const list = $(player, '.contents-scroll');
    expect(list.scrollHeight).toBeGreaterThan(list.clientHeight + 200);
    list.scrollTop = 150;
    await player.submit();
    expect(clock(player)).toBeNull();
    expect($(player, '.contents-scroll')).toBe(list);
    expect(list.scrollTop).toBe(150);
    expect(box(player, '.contents-scroll').top - box(player, '.contents').top).toBeLessThanOrEqual(2);
  });

  it('stays in view on a short screen, where the rest of the panel scrolls under it', async () => {
    await page.viewport(900, 360);
    for (const options of [
      {},
      { attributes: { scratchpad: '' } },
      { view: LONG_SHEET, attributes: { scratchpad: '' } },
    ] as const) {
      document.body.replaceChildren();
      await scrollTo(0);
      const player = await mount({ ...options, under: 64 });
      await expect.poll(() => place(player)).toBe('side');
      await expectAlwaysInView(player, JSON.stringify(Object.keys(options)));
      await scrollTo(0);
      // The last row and what stands under the list are within reach.
      const last = $$(player, '.contents-item').at(-1) as HTMLElement;
      last.scrollIntoView({ block: 'nearest' });
      await frame();
      expect(last.getBoundingClientRect().bottom).toBeLessThanOrEqual(innerHeight);
      expect(last.getBoundingClientRect().top).toBeGreaterThanOrEqual(box(player, '[part~="timer"]').bottom);
      const foot = $(player, '.contents-foot > button');
      if (foot === null) continue;
      foot.scrollIntoView({ block: 'nearest' });
      await frame();
      expect(foot.getBoundingClientRect().bottom).toBeLessThanOrEqual(innerHeight);
    }
  });

  it('keeps clear of a row that takes the focus under it', async () => {
    // With as much of the host's page under the player as the screen holds, the end of it takes the panel's top off.
    const player = await mount({ under: 500 });
    await expect.poll(() => place(player)).toBe('side');
    const rows = $$<HTMLButtonElement>(player, '.contents-item');
    rows.at(-1)?.focus({ preventScroll: true });
    await scrollTo(document.documentElement.scrollHeight);
    expect(box(player, '.contents').top).toBeLessThan(-200);
    for (let n = rows.length - 2; n >= 0; n--) {
      await userEvent.keyboard('{Shift>}{Tab}{/Shift}');
      await frame();
      const row = rows[n] as HTMLButtonElement;
      expect(shadow(player).activeElement).toBe(row);
      expect([n, row.getBoundingClientRect().top >= box(player, '[part~="timer"]').bottom]).toEqual([
        n,
        true,
      ]);
    }
  });

  it('goes over the card with the buttons where the scratchpad opens beside it', async () => {
    await page.viewport(1400, 800);
    const player = await mount({ attributes: { scratchpad: '' }, under: 64 });
    await expect.poll(() => place(player)).toBe('side');
    await userEvent.click($(player, '.scratchpad-button'));
    await expect.poll(() => place(player)).toBe('drawer');
    expect(clock(player).closest('.top-bar')).not.toBeNull();
    await expectAlwaysInView(player, 'beside the scratchpad');
  });
});

describe('the clock over the card', () => {
  it('stands over the buttons of a narrow player, and stays with them', async () => {
    for (const [width, options] of [
      [390, {}],
      [390, { view: LONG_SHEET, attributes: { scratchpad: '' } }],
      [320, { view: LONG_SHEET, attributes: { scratchpad: '' } }],
    ] as const) {
      await page.viewport(width, 700);
      document.body.replaceChildren();
      await scrollTo(0);
      const player = await mount({ ...options, under: 64 });
      await expect.poll(() => place(player)).toBe('drawer');
      const buttons = box(player, '.top-buttons');
      const line = clock(player).getBoundingClientRect();
      expect(line.bottom).toBeLessThanOrEqual(buttons.top);
      expect([Math.round(line.left), Math.round(line.right)]).toEqual([
        Math.round(buttons.left),
        Math.round(buttons.right),
      ]);
      await expectAlwaysInView(player, `${width} px, ${Object.keys(options)}`);
      expect(document.documentElement.scrollWidth).toBe(document.documentElement.clientWidth);
    }
  });

  it('has a bar of its own in a test with nothing else to hold it', async () => {
    for (const options of [{ view: ONE }, { attributes: { 'page-nav': 'bar' } }]) {
      for (const width of [390, 1280]) {
        await page.viewport(width, 700);
        document.body.replaceChildren();
        await scrollTo(0);
        const player = await mount({ ...options, under: 64 });
        const line = clock(player).getBoundingClientRect();
        expect(line.bottom).toBeLessThanOrEqual(box(player, '.canvas').top);
        // No button and no list come with it.
        expect($$(player, '.top-bar button, .contents-list')).toEqual([]);
        await expectAlwaysInView(player, `${width} px, ${JSON.stringify(Object.keys(options))}`);
        await expectNoSeriousViolations(player);
      }
    }
  });

  it('keeps clear of a field that takes the focus under it', async () => {
    await page.viewport(390, 500);
    const player = await mount({ view: ONE });
    await scrollTo(0);
    field(player, 1, 30).focus();
    await frame();
    for (let line = 29; line > 20; line--) {
      await userEvent.keyboard('{Shift>}{Tab}{/Shift}');
      await frame();
      expect(shadow(player).activeElement).toBe($(player, `#${gapId(1, line)}`));
      expect(field(player, 1, line).getBoundingClientRect().top).toBeGreaterThanOrEqual(
        box(player, '.top-bar').bottom,
      );
    }
  });

  it('keeps its time in large text on a phone, where its words give way', async () => {
    await page.viewport(320, 640);
    for (const size of ['', '200%']) {
      document.documentElement.style.fontSize = size;
      document.body.replaceChildren();
      const player = await mount({ view: LONG_SHEET, attributes: { scratchpad: '' } });
      await expect.poll(() => place(player)).toBe('drawer');
      await frame();
      const line = clock(player).getBoundingClientRect();
      const shown = time(player).getBoundingClientRect();
      expect([size, shown.left >= line.left, shown.right <= line.right + 0.5]).toEqual([size, true, true]);
      expect(time(player).scrollWidth).toBeLessThanOrEqual(time(player).clientWidth + 1);
      // Its words are whole in the line before the time, or not in it: never cut.
      const words = $(player, '#timer-label').getBoundingClientRect();
      const room = box(player, '.clock-words');
      expect([size, words.top >= room.bottom - 1]).toEqual([size, size !== '']);
      if (size === '') expect(words.right).toBeLessThanOrEqual(room.right);
      // One line of it, whatever the size.
      expect(line.height).toBeLessThan(2.5 * Number.parseFloat(getComputedStyle(time(player)).fontSize));
      expect(document.documentElement.scrollWidth).toBe(document.documentElement.clientWidth);
      await expectNoSeriousViolations(player);
    }
  });

  it('asks a grid of the host for no more room than its time takes', async () => {
    await page.viewport(320, 640);
    document.documentElement.style.fontSize = '150%';
    document.body.style.display = 'grid';
    for (const left of [null, 3 * HOUR]) {
      document.body.replaceChildren();
      const player = await mount({ view: LONG_SHEET, left });
      await expect.poll(() => place(player)).toBe('drawer');
      await frame();
      expect([left, document.documentElement.scrollWidth]).toEqual([
        left,
        document.documentElement.clientWidth,
      ]);
    }
  });

  it('takes no room from two pages side by side', async () => {
    await page.viewport(1500, 800);
    const book = doc(pages(4, 10), ' kind="book"');
    for (const nav of ['bar', 'contents']) {
      const spreads = [];
      for (const left of [null, HOUR]) {
        document.body.replaceChildren();
        const player = await mount({ view: book, left, attributes: { 'page-nav': nav } });
        await expect.poll(() => $$(player, 'astl-page:not([hidden])').length).toBe(2);
        spreads.push([place(player) === 'side', Math.round(box(player, '.canvas').width)]);
        if (left !== null) await expect.poll(() => clock(player)?.closest('.top-bar')).not.toBeNull();
      }
      expect([nav, spreads[1]]).toEqual([nav, spreads[0]]);
    }
  });
});

describe('the last five minutes', () => {
  const look = (player: AstlPlayer) => {
    const line = getComputedStyle(clock(player));
    return {
      ground: line.backgroundColor,
      ink: getComputedStyle(time(player)).color,
      edge: line.outlineStyle === 'none' ? 0 : Number.parseFloat(line.outlineWidth),
    };
  };

  for (const theme of ['light', 'dark', 'hc']) {
    it(`stand out in the ${theme} theme${theme === 'hc' ? ', with an edge' : ''}`, async () => {
      for (const width of [1280, 390]) {
        await page.viewport(width, 800);
        const looks = [];
        for (const left of [HOUR, 4 * MINUTE]) {
          document.body.replaceChildren();
          const player = await mount({ view: doc(pages(2)), left, attributes: { theme } });
          await expect.poll(() => place(player)).toBe(width === 1280 ? 'side' : 'drawer');
          looks.push(look(player));
          await expectNoSeriousViolations(player);
        }
        const [before, last] = looks as [ReturnType<typeof look>, ReturnType<typeof look>];
        expect(last.ink).not.toBe(before.ink);
        expect(before.edge).toBe(0);
        if (theme === 'hc') expect(last.edge).toBeGreaterThanOrEqual(2);
        else expect(last.ground).not.toBe(before.ground);
      }
    });
  }

  it('have an edge in forced colours', async () => {
    await cdp().send('Emulation.setEmulatedMedia', {
      features: [{ name: 'forced-colors', value: 'active' }],
    });
    try {
      const player = await mount({ left: 4 * MINUTE });
      await expect.poll(() => place(player)).toBe('side');
      expect(look(player).edge).toBeGreaterThanOrEqual(2);
    } finally {
      await cdp().send('Emulation.setEmulatedMedia', { features: [] });
    }
  });

  it('begin as the clock gets there', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] });
    const player = await mount({ view: ONE, left: 5 * MINUTE + 2_000 });
    const before = look(player);
    await vi.advanceTimersByTimeAsync(1_000);
    await player.updateComplete;
    expect([time(player).textContent, look(player)]).toEqual(['5:01', before]);
    await vi.advanceTimersByTimeAsync(1_000);
    await player.updateComplete;
    expect(time(player).textContent).toBe('5:00');
    expect(look(player)).not.toEqual(before);
  });
});

describe('the end of the time', () => {
  const OVER = 'Czas minął. Twoje odpowiedzi zostały oddane.';
  const lines = (player: AstlPlayer) =>
    [...$(player, '.result').children].map((el) => el.textContent?.replace(/\s+/g, ' ').trim());

  it('hands the test in, and the result says under its title that the time is up', async () => {
    const player = await mount({ left: 1_500 });
    await expect.poll(() => player.state, { timeout: 5_000 }).toBe('submitted');
    await player.updateComplete;
    expect(submits).toHaveBeenCalledTimes(1);
    expect(lines(player).slice(0, 2)).toEqual(['Wynik', OVER]);
    expect(clock(player)).toBeNull();
    await expectNoSeriousViolations(player);
  });

  it('says so to a student who comes back after it', async () => {
    const player = await mount({ view: ONE, left: -HOUR });
    await expect.poll(() => player.state, { timeout: 5_000 }).toBe('submitted');
    await player.updateComplete;
    expect(lines(player)[1]).toBe(OVER);
  });

  it('says nothing of it after a hand-in by the student, or with a result the host gives', async () => {
    const player = await mount({ view: ONE });
    await player.submit();
    await player.updateComplete;
    expect(lines(player)).not.toContain(OVER);
    document.body.replaceChildren();
    const given = document.createElement('astl-player');
    given.setAttribute('locale', 'pl');
    given.response = handedIn;
    document.body.append(given);
    await given.load({
      view: ONE,
      policy: { ...TEST_POLICY, deadline: new Date(Date.now() - HOUR).toISOString() },
      checker,
    });
    await given.updateComplete;
    expect(lines(given)[0]).toBe('Wynik');
    expect(lines(given)).not.toContain(OVER);
  });

  it('says it in a practice and in English too, and where the host keeps the score to itself', async () => {
    submits.mockResolvedValueOnce({ ...handedIn, result: null });
    const quiet = await mount({ view: ONE, left: 0, attributes: { locale: 'en' } });
    await expect.poll(() => quiet.state, { timeout: 5_000 }).toBe('submitted');
    await quiet.updateComplete;
    expect(lines(quiet)[1]).toBe('Time is up. Your answers have been handed in.');
    document.body.replaceChildren();
    const practice = await mount({
      view: ONE,
      left: 0,
      policy: { ...PRACTICE_POLICY, deadline: new Date().toISOString() },
    });
    await expect.poll(() => practice.state, { timeout: 5_000 }).toBe('submitted');
    await practice.updateComplete;
    expect(lines(practice)[1]).toBe(OVER);
  });
});
