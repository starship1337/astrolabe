/**
 * Music its author wrote (`<astl-music>`) in the player: an image named by its description, drawn from the view with
 * nothing else in it; as large as the text around it and never wider than its place, broken at its bars there; on its
 * line in a sentence; in the inks of its theme; on whole pixels; where a picture stands (a table, a caption, a frame's
 * title, an option, help). In a step and in a bubble: steps.browser.test.ts, bubbles.browser.test.ts. What is drawn
 * where is ../music/sheet.test.ts.
 */
import { isSafeUrl, PRACTICE_POLICY } from '@astl/core';
import { type AstlPlayer, definePlayer } from '@astl/player';
import { afterEach, beforeAll, beforeEach, describe, expect, it, type MockInstance, vi } from 'vitest';
import { cdp, page } from 'vitest/browser';
import { choiceElement } from '../../../components/src/choice/element.js';
import { gapElement } from '../../../components/src/gap/element.js';
import { expectNoOverflow, expectNoSeriousViolations } from '../testing/invariants.js';
import { readContent } from './rows.js';

const id = (name: string) => `k${name.padEnd(16, 'a')}`;
const GAP = `<astl-gap id="${id('gap')}" v="1"></astl-gap>`;

const SONG = `M:3/4
L:1/4
Q:"Calmly" 1/4=80
K:G
"G"DGA|"D"B2A|"C"GEG|"D"F3|
w:1.~Lit-tle fish swims to the big blue sea,
w:2.~Lit-tle ship sails un-der sum-mer skies
"G"DGA|"D"B2A|"D7"G2F|"G"G3|]
w:o-ver waves and home to me.
w:o-ver waves a sea-gull flies.`;
const RHYTHM = 'M:4/4\nL:1/8\nK:C\nB2B2BBB2|BBB2B2z2|]';

const escaped = (value: string) =>
  value.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');
/** Music as the engine's view has it. */
const music = (abc: string, { kind = 'staff', alt = 'A tune', more = '' } = {}) =>
  `<astl-music music="${escaped(abc)}" alt="${alt}"${kind === 'staff' ? '' : ` kind="${kind}"`} ${more}></astl-music>`;
const doc = (body: string, { lang = 'en', dir = 'ltr' } = {}) =>
  `<astl-doc format="1" lang="${lang}" dir="${dir}"><astl-page id="${id('page')}">${body}<p>${GAP}</p></astl-page></astl-doc>`;

const errors: string[] = [];
const report = (event: ErrorEvent) => errors.push(event.message);
/** Everything the page writes in an attribute: a picture with a number that is none in it is drawn wrong, and reported. */
let written: MockInstance<Element['setAttribute']>;

beforeAll(() => {
  definePlayer({ elements: [gapElement, choiceElement] });
});

beforeEach(() => {
  errors.length = 0;
  window.addEventListener('error', report);
  written = vi.spyOn(Element.prototype, 'setAttribute');
});

afterEach(() => {
  window.removeEventListener('error', report);
  document.body.replaceChildren();
  document.body.removeAttribute('style');
  document.documentElement.removeAttribute('style');
  // No loop of an observer that changes what it observes.
  expect(errors).toEqual([]);
  expect(written.mock.calls.filter(([, value]) => /NaN|Infinity/.test(value))).toEqual([]);
  vi.restoreAllMocks();
});

const frames = async (n = 4) => {
  for (let i = 0; i < n; i++) await new Promise((resolve) => requestAnimationFrame(resolve));
};

async function mount(
  view: string,
  { width = 760, theme = 'light' }: { width?: number; theme?: string } = {},
): Promise<AstlPlayer> {
  const player = document.createElement('astl-player');
  player.setAttribute('locale', 'en');
  player.setAttribute('theme', theme);
  player.style.inlineSize = `${width}px`;
  player.style.maxInlineSize = 'none';
  document.body.append(player);
  await player.load({ view, policy: PRACTICE_POLICY, checker: null, snapshot: null });
  await player.updateComplete;
  await frames();
  return player;
}

const canvas = (player: AstlPlayer) => player.shadowRoot?.querySelector('.canvas') as HTMLElement;
const pieces = (root: ParentNode) => [...root.querySelectorAll<HTMLElement>('astl-music')];
const only = (player: AstlPlayer) => pieces(canvas(player))[0] as HTMLElement;
const svgOf = (el: HTMLElement) => el.shadowRoot?.querySelector('svg') as SVGSVGElement;
const texts = (el: HTMLElement) => [...svgOf(el).querySelectorAll('text')];
/** Pixels of the page to a unit of the picture: ten units are the space between two lines of a staff. */
const unitOf = (el: HTMLElement) => svgOf(el).getScreenCTM()?.a ?? 0;
/** The sizes of everything written in music, in pixels of the page. */
const letters = (el: HTMLElement) =>
  texts(el).map((one) => Number(one.getAttribute('font-size')) * unitOf(el));
/** The clefs of a song, one for each of its lines: the topmost outlines at the left edge. */
const lines = (el: HTMLElement) => {
  const left = svgOf(el).getBoundingClientRect().left;
  return new Set(
    [...svgOf(el).querySelectorAll('path')]
      .map((one) => one.getBoundingClientRect())
      .filter((box) => box.width < 45 && box.height > 40 * unitOf(el) && box.left < left + 12 * unitOf(el))
      .map(({ top }) => Math.round(top)),
  ).size;
};
/** How far anything drawn goes past the picture, in pixels. */
function past(el: HTMLElement): number {
  const box = svgOf(el).getBoundingClientRect();
  return Math.max(
    0,
    ...[...svgOf(el).querySelectorAll('path, text')].map((one) => {
      const { left, right, top, bottom, height } = one.getBoundingClientRect();
      // A letter stands within its line: it has room over it and under it.
      const room = one.localName === 'text' ? height / 3 : 0;
      return Math.max(box.left - left, right - box.right, box.top - top - room, bottom - box.bottom - room);
    }),
  );
}

describe('music in a view', () => {
  it('is an image named by what it shows, with nothing else of what a view may hold', async () => {
    const flag = window as unknown as { notes: number };
    flag.notes = 0;
    const player = await mount(
      doc(
        `<p>${music(SONG, { more: 'onclick="notes++" src="x" class="c" lang="en" drawing="{}" paper="dots" id="x"' }).replace('></', '><img src="x" onerror="notes++" alt="">text</')}</p>`,
      ),
    );
    const shown = only(player);
    expect([...shown.attributes].map(({ name }) => name).sort()).toEqual([
      'alt',
      'aria-label',
      'lang',
      'music',
      'role',
    ]);
    expect(shown.childNodes).toHaveLength(0);
    expect(svgOf(shown).getAttribute('aria-hidden')).toBe('true');
    await expect.element(page.getByRole('img', { name: 'A tune' })).toBeVisible();
    shown.click();
    expect(flag.notes).toBe(0);
    // Its words are text of a picture, not of the page.
    expect(canvas(player).textContent).not.toContain('fish');
    await expectNoSeriousViolations(player);
  });

  it('goes without a notation or without words for it; one that cannot be drawn says what it shows', async () => {
    const player = await mount(
      doc(
        `<p><astl-music alt="No notes"></astl-music><astl-music music="ABc"></astl-music>${music('%', { alt: 'Of a later time' })}</p>`,
      ),
    );
    const [later, ...none] = pieces(canvas(player));
    expect(none).toEqual([]);
    expect(later?.shadowRoot?.textContent).toBe('Of a later time');
    expect(later?.getAttribute('aria-label')).toBe('Of a later time');
    // It is drawn once there is something to draw, and says so again when that goes.
    later?.setAttribute('music', 'K:C\nABc');
    expect(svgOf(later as HTMLElement)).not.toBeNull();
    later?.setAttribute('music', '');
    expect(later?.shadowRoot?.textContent).toBe('Of a later time');
  });

  it('is its description where what draws it did not load', async () => {
    const player = await mount(doc('<p>Words</p>'));
    // The rule for an element that is not defined: this browser has defined it by now.
    const rule = [...(player.shadowRoot?.adoptedStyleSheets ?? [])]
      .flatMap((sheet) => [...sheet.cssRules])
      .find((one) => /astl-music.*:not\(:defined\)/.test(one.cssText));
    expect(rule?.cssText).toContain('content: attr(alt)');
  });
});

describe('the room of music', () => {
  it('is as wide as its notes ask for; in a narrow place it breaks at its bars', async () => {
    const player = await mount(doc(`<p>${music(SONG)}</p>`), { width: 1280 });
    const shown = only(player);
    const place = canvas(player).querySelector('p') as HTMLElement;
    const natural = shown.getBoundingClientRect().width;
    expect(natural).toBeLessThan(place.getBoundingClientRect().width);
    expect(lines(shown)).toBe(2);
    const font = Number.parseFloat(getComputedStyle(shown).fontSize);
    // The words are as large as the text around, the staff is two and a half of its lines high.
    expect(Math.max(...letters(shown))).toBeCloseTo(font, -1);
    const found = [];
    for (const width of [natural - 20, natural / 1.8, natural / 3, 200]) {
      place.style.inlineSize = `${width}px`;
      await frames();
      expect(shown.getBoundingClientRect().width).toBeLessThanOrEqual(width + 0.5);
      expect(shown.getBoundingClientRect().width).toBeGreaterThan(width * 0.8);
      expect(Math.min(...letters(shown))).toBeGreaterThanOrEqual(11);
      expect(past(shown)).toBeLessThanOrEqual(2);
      found.push(lines(shown));
    }
    expect(found[0]).toBeLessThanOrEqual(4);
    expect(found).toEqual([...found].sort((a, b) => a - b));
    expect(found.at(-1)).toBeGreaterThanOrEqual(7);
    place.style.inlineSize = '';
    await frames();
    expect(shown.getBoundingClientRect().width).toBeCloseTo(natural, 0);
  });

  it.each([
    [320, 100],
    [768, 100],
    [1280, 100],
    [390, 200],
    [1280, 200],
  ])('a song with its words fits a page %i pixels wide, text %i%% as large', async (width, size) => {
    document.documentElement.style.fontSize = `${size}%`;
    const player = await mount(doc(`<p>${music(SONG)}</p><p>${music(RHYTHM, { kind: 'rhythm' })}</p>`), {
      width,
    });
    expectNoOverflow(player);
    for (const el of pieces(canvas(player))) {
      const place = el.parentElement as HTMLElement;
      expect(el.getBoundingClientRect().right).toBeLessThanOrEqual(place.getBoundingClientRect().right + 0.5);
      expect(past(el)).toBeLessThanOrEqual(2);
      // The words over the notes, and the numbers, are a little smaller than those under them, never too small.
      expect(Math.min(99, ...letters(el))).toBeGreaterThanOrEqual(11);
    }
    // The words under the notes are at least 14 pixels large.
    expect(Math.max(...letters(only(player)))).toBeGreaterThanOrEqual(14);
  });

  it('is drawn smaller where its notes cannot be broken, however narrow its place is', async () => {
    const player = await mount(
      doc(`<p>${music(`L:1/16\nK:C\n${'c'.repeat(32)}|\nw:${'strength '.repeat(32)}`)}</p>`),
      { width: 360 },
    );
    const shown = only(player);
    const place = shown.parentElement as HTMLElement;
    expect(shown.getBoundingClientRect().width).toBeCloseTo(place.getBoundingClientRect().width, 0);
    expect(past(shown)).toBeLessThanOrEqual(2);
    expectNoOverflow(player);
  });

  it('has the lines of its staff on whole pixels, all as far from each other', async () => {
    for (const size of [100, 118, 137, 200]) {
      document.documentElement.style.fontSize = `${size}%`;
      const player = await mount(doc(`<p>${music(SONG)}</p>`));
      const space = unitOf(only(player)) * 10 * devicePixelRatio;
      expect(space).toBeCloseTo(Math.round(space), 2);
      const { x, y } = svgOf(only(player)).getBoundingClientRect();
      expect([x, y].every(Number.isFinite)).toBe(true);
      player.remove();
    }
  });

  it('has the width its author gave it: its lines go on to the end of that', async () => {
    const player = await mount(
      doc(`<p>${music(RHYTHM, { kind: 'rhythm', more: 'style="width: 90%"' })}</p><p>${music(RHYTHM)}</p>`),
    );
    const [wide, own] = pieces(canvas(player)) as [HTMLElement, HTMLElement];
    const column = (wide.parentElement as HTMLElement).clientWidth;
    expect(wide.getBoundingClientRect().width).toBeCloseTo(column * 0.9, 0);
    const right = Math.max(
      ...[...svgOf(wide).querySelectorAll('path')].map((one) => one.getBoundingClientRect().right),
    );
    expect(right).toBeCloseTo(wide.getBoundingClientRect().right, -0.5);
    expect(own.getBoundingClientRect().width).toBeLessThan(column * 0.9);
    // Larger only in its lines, not in its notes.
    expect(unitOf(wide)).toBeCloseTo(unitOf(own), 3);
  });

  it('settles where its own height changes its width, as a scroll bar does', async () => {
    const player = await mount(doc(`<p>${music('M:4/4\nL:1/8\nK:C\nBBBBBBBB|]', { kind: 'rhythm' })}</p>`));
    const shown = only(player);
    const place = shown.parentElement as HTMLElement;
    const highAt = async (width: number) => {
      place.style.inlineSize = `${width}px`;
      // Not as one that goes back to where it was.
      await new Promise((resolve) => setTimeout(resolve, 1));
      await frames(3);
      return shown.getBoundingClientRect().height;
    };
    // A width at which it is so high that a bar comes, with which it is less high, so that the bar goes.
    let [width, between] = [0, 0];
    for (let at = Math.round(shown.getBoundingClientRect().width); at > 100 && width === 0; at -= 4) {
      const [high, low] = [await highAt(at), await highAt(at - 15)];
      if (low < high - 3) [width, between] = [at, (low + high) / 2];
    }
    expect(width).toBeGreaterThan(0);
    let drawn = 0;
    const drawing = new MutationObserver(() => drawn++);
    drawing.observe(svgOf(shown), { childList: true });
    const bar = new ResizeObserver(() => {
      const { height } = shown.getBoundingClientRect();
      requestAnimationFrame(() => {
        place.style.inlineSize = `${height > between ? width - 15 : width}px`;
      });
    });
    bar.observe(shown);
    await new Promise((resolve) => setTimeout(resolve, 450));
    bar.disconnect();
    drawing.disconnect();
    expect(drawn).toBeLessThan(6);
  });
});

describe('music in a sentence', () => {
  it('stands on its line of text, which is no higher for it', async () => {
    const words =
      'one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen';
    const player = await mount(
      doc(
        `<p>${words}</p><p>${words.replace('four', music('M:3/4', { kind: 'inline', alt: 'three four' }))}</p>` +
          `<p>${words.replace('four', music('L:1/4\nK:C\nB B/B/ B2 z', { kind: 'inline', alt: 'notes' }))}</p>`,
      ),
      { width: 400 },
    );
    const [plain, metre, notes] = [...canvas(player).querySelectorAll<HTMLElement>('p')] as [
      HTMLElement,
      HTMLElement,
      HTMLElement,
    ];
    const lineOf = (el: HTMLElement) => {
      const range = document.createRange();
      range.selectNodeContents(el);
      return new Set([...range.getClientRects()].map(({ bottom }) => Math.round(bottom))).size;
    };
    expect(lineOf(plain)).toBeGreaterThan(1);
    const high = Number.parseFloat(getComputedStyle(plain).lineHeight);
    for (const { height } of [plain, metre, notes].map((one) => one.getBoundingClientRect()))
      expect(Math.abs(height - Math.round(height / high) * high)).toBeLessThan(0.5);
    // The number over the line is as high over it as the one under it is under it: half a capital letter.
    const font = Number.parseFloat(getComputedStyle(metre).fontSize);
    const range = document.createRange();
    range.selectNodeContents(metre.firstChild as Node);
    const { top, bottom } = range.getBoundingClientRect();
    const box = svgOf(pieces(metre)[0] as HTMLElement).getBoundingClientRect();
    expect((box.top + box.bottom) / 2).toBeCloseTo((top + bottom) / 2, -0.7);
    expect(box.height).toBeGreaterThan(font);
    expect(box.height).toBeLessThan(font * 1.7);
    await expect.element(page.getByRole('img', { name: 'three four' })).toBeVisible();
  });

  it('shrinks to its place and never breaks', async () => {
    const player = await mount(
      doc(`<p>Clap: ${music(`L:1/4\nK:C\n${'B B/B/ '.repeat(20)}`, { kind: 'inline' })}.</p>`),
      { width: 320 },
    );
    const shown = only(player);
    expect(svgOf(shown).getBoundingClientRect().width).toBeLessThanOrEqual(
      (shown.parentElement as HTMLElement).clientWidth + 0.5,
    );
    const heads = [...svgOf(shown).querySelectorAll('path')].filter((one) => one.getBBox().height < 10);
    expect(new Set(heads.map((one) => Math.round(one.getBoundingClientRect().top))).size).toBe(1);
    expectNoOverflow(player);
  });
});

describe('the look of music', () => {
  const inkOf = (el: Element | undefined) => getComputedStyle(el as Element).fill;

  it('is in the ink of its theme, its chords in the quieter one, on the ground of its place', async () => {
    const inks = [];
    for (const theme of ['light', 'dark', 'hc']) {
      const player = await mount(doc(`<p>${music(SONG)}</p>`), { theme });
      const shown = only(player);
      const ink = getComputedStyle(canvas(player)).color;
      expect(inkOf(svgOf(shown).querySelector('path') as Element)).toBe(ink);
      expect(inkOf(texts(shown).find(({ textContent }) => textContent === 'fish'))).toBe(ink);
      const chord = inkOf(texts(shown).find(({ textContent }) => textContent === 'D7'));
      expect(chord).not.toBe(ink);
      expect(getComputedStyle(shown).backgroundColor).toBe('rgba(0, 0, 0, 0)');
      inks.push(ink, chord);
      player.remove();
    }
    expect(new Set(inks).size).toBe(6);
  });

  it('is in the colours of the system where those are forced', async () => {
    const client = cdp() as unknown as { send(method: string, params: object): Promise<void> };
    const force = (value: string) =>
      client.send('Emulation.setEmulatedMedia', { features: [{ name: 'forced-colors', value }] });
    await force('active');
    try {
      const player = await mount(doc(`<p>${music(SONG)}</p>`));
      const probe = document.createElement('span');
      probe.style.color = 'CanvasText';
      document.body.append(probe);
      const system = getComputedStyle(probe).color;
      const drawn = [...svgOf(only(player)).querySelectorAll('path, text')];
      expect(new Set(drawn.map(inkOf))).toEqual(new Set([system]));
    } finally {
      await force('none');
    }
  });

  it('is written in the letters of its place, and reads from the left in a language that does not', async () => {
    const player = await mount(doc(`<p>${music(SONG)}</p>`, { lang: 'ar', dir: 'rtl' }));
    const shown = only(player);
    expect(getComputedStyle(texts(shown)[0] as Element).fontFamily).toBe(
      getComputedStyle(canvas(player)).fontFamily,
    );
    const at = (word: string) =>
      texts(shown)
        .find(({ textContent }) => textContent === word)
        ?.getBoundingClientRect().left ?? 0;
    expect(at('fish')).toBeLessThan(at('swims'));
    expect(past(shown)).toBeLessThanOrEqual(2);
  });

  it('is drawn anew when it changes, when its faces have loaded, and as it was where it moves', async () => {
    const player = await mount(doc(`<p>${music(SONG)}</p><p>End</p>`));
    const shown = only(player);
    const said = () => texts(shown).map((one) => one.textContent);
    expect(said()).toContain('fish');
    shown.setAttribute('music', 'K:C\n"Am"ABc');
    shown.setAttribute('alt', 'Another tune');
    expect(said()).toEqual(['Am']);
    expect(shown.getAttribute('aria-label')).toBe('Another tune');
    const { width } = shown.getBoundingClientRect();
    canvas(player).querySelector('p:last-of-type')?.append(shown);
    await frames();
    expect(said()).toEqual(['Am']);
    expect(shown.getBoundingClientRect().width).toBe(width);
    const [before] = svgOf(shown).children;
    document.fonts.dispatchEvent(new Event('loadingdone'));
    expect(svgOf(shown).children[0]).not.toBe(before);
    // Not one that is off the page.
    shown.remove();
    const [kept] = svgOf(shown).children;
    document.fonts.dispatchEvent(new Event('loadingdone'));
    expect(svgOf(shown).children[0]).toBe(kept);
  });

  it('waits for its component to put its content in place, and is drawn before that is seen', async () => {
    await mount(doc(music(SONG)));
    const late = async (frame: number) => {
      const component = document.createElement('div');
      const root = component.attachShadow({ mode: 'open' });
      component.innerHTML = music(RHYTHM, { kind: 'rhythm' });
      document.body.append(component);
      const [shown] = pieces(component) as [HTMLElement];
      if (frame > 0) await frames(frame);
      expect(svgOf(shown).childElementCount).toBe(0);
      root.append(document.createElement('slot'));
      return svgOf(shown);
    };
    // As the built-in components do: a moment after it is on the page, still before the browser draws that.
    await new Promise((resolve) => setTimeout(resolve));
    const soon = await late(0);
    await frames(1);
    const { width } = soon.getBoundingClientRect();
    expect(width).toBeGreaterThan(200);
    // And one that takes its time.
    const later = await late(3);
    await frames();
    expect(later.getBoundingClientRect().width).toBeCloseTo(width, 0);
  });

  it('fits when it shows after it was hidden, and when the text around it grows', async () => {
    const player = await mount(doc(`<p>${music(SONG)}</p>`), { width: 1000 });
    const shown = only(player);
    const place = shown.parentElement as HTMLElement;
    place.style.display = 'none';
    await frames();
    place.style.inlineSize = '300px';
    await frames();
    place.style.display = '';
    await frames();
    expect(shown.getBoundingClientRect().width).toBeLessThanOrEqual(300.5);
    expect(lines(shown)).toBeGreaterThan(2);
    place.style.inlineSize = '';
    await frames();
    const small = Math.max(...letters(shown));
    place.style.fontSize = '200%';
    await frames();
    expect(Math.max(...letters(shown)) / small).toBeCloseTo(2, 0);
  });
});

describe('music where a picture stands', () => {
  it('fits a cell of a table, stands over a caption, floats, and names the frame whose title it is', async () => {
    const player = await mount(
      doc(
        `<table><tbody><tr>${`<td>${music(RHYTHM, { kind: 'rhythm' })}</td>`.repeat(3)}</tr></tbody></table>` +
          `<figure>${music(SONG)}<figcaption>Fig. 1</figcaption></figure>` +
          `<astl-box title-place="tab"><astl-box-title>${music('M:3/4', { kind: 'inline', alt: 'Three four' })}</astl-box-title><p>Words</p></astl-box>` +
          `<p>${music(RHYTHM, { kind: 'rhythm', more: 'style="float: right; width: 40%"' })}Words beside it.</p>`,
      ),
      { width: 700 },
    );
    const table = canvas(player).querySelector('table') as HTMLElement;
    const scrolls = table.parentElement as HTMLElement;
    expect(scrolls.scrollWidth).toBeLessThanOrEqual(scrolls.clientWidth);
    const all = pieces(canvas(player));
    expect(Math.min(...all.slice(0, 3).map((el) => el.getBoundingClientRect().width))).toBeGreaterThan(100);
    const [captioned, titled, floating] = all.slice(3) as [HTMLElement, HTMLElement, HTMLElement];
    const caption = canvas(player).querySelector('figcaption') as HTMLElement;
    expect(caption.getBoundingClientRect().top).toBeGreaterThanOrEqual(
      captioned.getBoundingClientRect().bottom,
    );
    await expect.element(page.getByRole('region', { name: 'Three four' })).toBeVisible();
    // On a filled title music brings its own ground: its ink is the page's.
    expect(getComputedStyle(titled).backgroundColor).not.toBe('rgba(0, 0, 0, 0)');
    const words = floating.parentElement as HTMLElement;
    expect(floating.getBoundingClientRect().right).toBeCloseTo(words.getBoundingClientRect().right, 0);
    expect(floating.getBoundingClientRect().width).toBeCloseTo(words.clientWidth * 0.4, 0);
  });

  it('keeps each bar whole in a cell: a table without the room scrolls, and one on paper fits the page', async () => {
    const tune = music('M:2/4\nL:1/4\nK:C\nCD|E/2F/2G|');
    const table = `<table><tbody><tr><th scope="row">Wednesday</th><td>${tune}</td><td>${tune}</td></tr></tbody></table>`;
    const player = await mount(doc(table), { width: 320 });
    await frames(8);
    const scrolls = canvas(player).querySelector('table')?.parentElement as HTMLElement;
    expect(scrolls.scrollWidth).toBeGreaterThan(scrolls.clientWidth);
    expectNoOverflow(player);
    for (const el of pieces(canvas(player))) {
      expect(lines(el)).toBeLessThanOrEqual(2);
      expect(past(el)).toBeLessThanOrEqual(2);
      const cell = (el.parentElement as HTMLElement).getBoundingClientRect();
      expect(el.getBoundingClientRect().right).toBeLessThanOrEqual(cell.right);
    }
    player.style.inlineSize = '1280px';
    await frames(8);
    expect(scrolls.scrollWidth).toBeLessThanOrEqual(scrolls.clientWidth);
    expect(pieces(canvas(player)).map(lines)).toEqual([1, 1]);
    player.style.inlineSize = '320px';
    await frames(8);
    const { height } = only(player).getBoundingClientRect();
    try {
      await cdp().send('Emulation.setEmulatedMedia', { media: 'print' });
      expect(scrolls.scrollWidth).toBeLessThanOrEqual(scrolls.clientWidth);
      // Before it is drawn anew, as on paper, where it never is: as a picture there is, smaller.
      expect(only(player).getBoundingClientRect().height).toBeLessThan(height);
    } finally {
      await cdp().send('Emulation.setEmulatedMedia', { media: '' });
    }
  });

  it('is one picture where its height is limited, which shrinks as an image does', async () => {
    const player = await mount(doc(`<p>${music(SONG)}</p>`));
    const shown = only(player);
    shown.style.setProperty('--astl-picture-height', '64px');
    await frames();
    const { width, height } = svgOf(shown).getBoundingClientRect();
    expect(height).toBeCloseTo(64, 0);
    const box = svgOf(shown).viewBox.baseVal;
    expect(width / height).toBeCloseTo(box.width / box.height, 1);
    expect(past(shown)).toBeLessThanOrEqual(2);
  });

  it('comes in help, whose view may have none', async () => {
    const player = await mount(doc('<p>Words</p>'));
    const help = readContent(
      `<p>See ${music(SONG, { more: 'onclick="alert(1)"' })}</p><astl-gap></astl-gap>`,
      isSafeUrl,
    );
    expect(help.querySelector('astl-gap')).toBeNull();
    canvas(player).append(help);
    const [shown] = pieces(help) as [HTMLElement];
    await vi.waitFor(() => expect(svgOf(shown)).not.toBeNull());
    expect(shown.hasAttribute('onclick')).toBe(false);
  });
});
