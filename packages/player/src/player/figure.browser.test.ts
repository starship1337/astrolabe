/**
 * Figures their author drew (`<astl-figure>`) in the player: an image named by its description, drawn from the view with
 * nothing else in it; as large as it was drawn and never wider than its place, its letters and numbers at least 12
 * pixels there; in the inks of its theme and the language of its place; on paper; where a picture stands (a table, a
 * caption, a frame's title, a step, an option, help).
 */
import { isSafeUrl, PRACTICE_POLICY } from '@astl/core';
import { readDrawing } from '@astl/core/drawing';
import { type AstlPlayer, definePlayer } from '@astl/player';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import { choiceElement } from '../../../components/src/choice/element.js';
import { gapElement } from '../../../components/src/gap/element.js';
import { DRAWINGS } from '../../../core/src/testing/drawings.js';
import { expectNoSeriousViolations } from '../testing/invariants.js';
import { readContent } from './rows.js';

const id = (name: string) => `k${name.padEnd(16, 'a')}`;
const GAP = `<astl-gap id="${id('gap')}" v="1"></astl-gap>`;

const escaped = (value: string) => value.replaceAll('&', '&amp;').replaceAll('"', '&quot;');
/** A figure as the engine's view has it. */
const figure = (name: string, more = '') =>
  `<astl-figure drawing="${escaped((DRAWINGS as Readonly<Record<string, string>>)[name] ?? name)}" alt="A ${name}" ${more}></astl-figure>`;
const doc = (body: string, lang = 'en') =>
  `<astl-doc format="1" lang="${lang}" dir="ltr"><astl-page id="${id('page')}">${body}<p>${GAP}</p></astl-page></astl-doc>`;

const errors: string[] = [];
const report = (event: ErrorEvent) => errors.push(event.message);

beforeAll(() => {
  definePlayer({ elements: [gapElement, choiceElement] });
});

beforeEach(() => {
  errors.length = 0;
  window.addEventListener('error', report);
});

afterEach(() => {
  window.removeEventListener('error', report);
  document.body.replaceChildren();
  document.body.removeAttribute('style');
  // No loop of an observer that changes what it observes.
  expect(errors).toEqual([]);
});

const frames = async (n = 3) => {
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
  document.body.append(player);
  await player.load({ view, policy: PRACTICE_POLICY, checker: null, snapshot: null });
  await player.updateComplete;
  await frames();
  return player;
}

const canvas = (player: AstlPlayer) => player.shadowRoot?.querySelector('.canvas') as HTMLElement;
const figures = (root: ParentNode) => [...root.querySelectorAll<HTMLElement>('astl-figure')];
const only = (player: AstlPlayer) => figures(canvas(player))[0] as HTMLElement;
const svgOf = (el: HTMLElement) => el.shadowRoot?.querySelector('svg') as SVGSVGElement;

/** The sizes of everything written in a figure, in pixels of the screen. */
const letters = (el: HTMLElement): number[] =>
  [...svgOf(el).querySelectorAll<SVGGraphicsElement>('text, foreignObject')].map(
    (one) => Number.parseFloat(getComputedStyle(one).fontSize) * (one.getScreenCTM()?.a ?? 0),
  );
/** How much longer the texts of a figure are here than where it was drawn, in pixels: two machines, two faces. */
function longer(el: HTMLElement): number {
  const texts = (readDrawing(el.getAttribute('drawing') ?? '') ?? []).filter((item) => item.type === 'text');
  return Math.max(
    0,
    ...texts.map(({ text, size }) => {
      const drawn = [...svgOf(el).querySelectorAll('text')].find(
        ({ textContent }) => textContent === text.replaceAll('\n', ''),
      ) as SVGTextElement;
      return (
        (drawn.getBBox().width - (size as readonly [number, number])[0]) * (drawn.getScreenCTM()?.a ?? 0)
      );
    }),
  );
}
/** How far a figure goes past the picture that shows it, in pixels. */
function past(el: HTMLElement): number {
  const box = svgOf(el).getBoundingClientRect();
  return Math.max(
    0,
    ...[...svgOf(el).querySelectorAll('path, text, line, circle, ellipse, rect, foreignObject > *')].map(
      (one) => {
        const { left, right, top, bottom, height } = one.getBoundingClientRect();
        // A letter stands within its line: it has room over it and under it.
        const room = one.localName === 'text' ? height / 5 : 0;
        return Math.max(box.left - left, right - box.right, box.top - top - room, bottom - box.bottom - room);
      },
    ),
  );
}

describe('a figure in a view', () => {
  it('is an image named by what it shows, with nothing else of what a view may hold', async () => {
    const flag = window as unknown as { figures: number };
    flag.figures = 0;
    const player = await mount(
      doc(
        `<p>${figure('triangle', 'onclick="figures++" src="x" class="c" lang="en" id="x"').replace('></', '><img src="x" onerror="figures++" alt="">text</')}</p>`,
      ),
    );
    const shown = only(player);
    expect([...shown.attributes].map(({ name }) => name).sort()).toEqual([
      'alt',
      'aria-label',
      'drawing',
      'lang',
      'role',
    ]);
    expect(shown.childNodes).toHaveLength(0);
    expect(svgOf(shown).getAttribute('aria-hidden')).toBe('true');
    await expect.element(page.getByRole('img', { name: 'A triangle' })).toBeVisible();
    shown.click();
    expect(flag.figures).toBe(0);
    await expectNoSeriousViolations(player);
  });

  it('goes without a drawing or without words for it; one that cannot be drawn says what it shows', async () => {
    const player = await mount(
      doc(
        `<p><astl-figure alt="No drawing"></astl-figure><astl-figure drawing="${escaped(DRAWINGS.lines)}">` +
          `</astl-figure><astl-figure drawing="{&quot;format&quot;:&quot;drawing/99&quot;}" alt="Of a later time"></astl-figure></p>`,
      ),
    );
    const [later, ...none] = figures(canvas(player));
    expect(none).toEqual([]);
    expect(later?.shadowRoot?.textContent).toBe('Of a later time');
    expect(later?.getAttribute('aria-label')).toBe('Of a later time');
  });

  it('is its description where what draws it did not load', async () => {
    const player = await mount(doc('<p>Words</p>'));
    // The rule for an element that is not defined: this browser has defined it by now.
    const rule = [...(player.shadowRoot?.adoptedStyleSheets ?? [])]
      .flatMap((sheet) => [...sheet.cssRules])
      .find((one) => /astl-figure[^{]*:not\(:defined\)/.test(one.cssText));
    expect(rule?.cssText).toContain('content: attr(alt)');
  });
});

describe('the room of a figure', () => {
  it.each(Object.keys(DRAWINGS))(
    '%s: as it was drawn; in a narrow place its letters can still be read',
    async (name) => {
      const player = await mount(doc(`<p>${figure(name)}</p>`), { width: 1400 });
      player.style.maxInlineSize = 'none';
      const shown = only(player);
      const place = canvas(player).querySelector('p') as HTMLElement;
      const natural = shown.getBoundingClientRect();
      expect(natural.width).toBeCloseTo(svgOf(shown).viewBox.baseVal.width, 0);
      expect(past(shown)).toBeLessThanOrEqual(1 + longer(shown));
      for (const width of [340, 260]) {
        place.style.inlineSize = `${width}px`;
        await frames();
        expect(shown.getBoundingClientRect().width).toBeCloseTo(Math.min(width, natural.width), 0);
        expect(Math.min(...letters(shown), 99)).toBeGreaterThanOrEqual(12);
        expect(past(shown)).toBeLessThanOrEqual(1 + longer(shown));
      }
      place.style.inlineSize = '';
      await frames();
      expect(svgOf(shown).viewBox.baseVal.width).toBeCloseTo(natural.width, 0);
    },
  );
});

describe('the look of a figure', () => {
  const inkOf = (el: HTMLElement) => getComputedStyle(svgOf(el).querySelector('text') as Element).fill;

  it('is in the ink of its theme, on the ground of its place', async () => {
    const inks = [];
    for (const theme of ['light', 'dark', 'hc']) {
      const player = await mount(doc(`<p>${figure('sketch')}</p>`), { theme });
      const shown = only(player);
      expect(inkOf(shown)).toBe(getComputedStyle(canvas(player)).color);
      expect(getComputedStyle(shown).backgroundColor).toBe('rgba(0, 0, 0, 0)');
      inks.push(inkOf(shown));
      player.remove();
    }
    expect(new Set(inks).size).toBe(3);
  });

  it('writes its numbers in the language of its place, in a component too', async () => {
    const digits = (el: HTMLElement) => [...svgOf(el).querySelectorAll('text')].map((one) => one.textContent);
    const halves = JSON.stringify({
      format: 'drawing/3',
      items: [{ type: 'axes', at: [60, 40], x: { from: 0, to: 1, square: 0.1 } }],
    });
    const player = await mount(
      doc(
        `<p>${figure(halves)}<span lang="en">${figure(halves)}</span></p>` +
          `<astl-choice id="${id('choice')}" v="1"><astl-option id="${id('opta')}">${figure(halves)}</astl-option>` +
          `<astl-option id="${id('optb')}">B</astl-option></astl-choice>`,
        'pl',
      ),
    );
    const [polish, english, option] = figures(canvas(player));
    expect(digits(polish as HTMLElement)).toContain('0,2');
    expect(digits(english as HTMLElement)).toContain('0.2');
    // A copy a component keeps in its own root is drawn again there.
    const root = player.shadowRoot?.querySelector('astl-choice')?.shadowRoot as ShadowRoot;
    const copy = option?.cloneNode(true) as HTMLElement;
    root.append(copy);
    expect(digits(copy)).toContain('0,2');
    expect(copy.getAttribute('aria-label')).toBe(option?.getAttribute('alt'));
  });

  it('stands on the squares of its paper, where it stood on the sheet', async () => {
    const player = await mount(
      doc(
        ['plain', 'squares', 'lines', 'dots', 'marble']
          .map((one) => figure('triangle', `paper="${one}"`))
          .join(''),
      ),
      { width: 1400 },
    );
    const papers = figures(canvas(player)).map((el) => {
      const [under] = svgOf(el).children;
      const { x, y, width, height } = svgOf(el).viewBox.baseVal;
      return { under: under?.querySelector('path')?.getAttribute('stroke'), sides: [x, y, width, height] };
    });
    expect(papers.map(({ under }) => under)).toEqual([
      expect.not.stringContaining('--rule'),
      'var(--rule)',
      'var(--rule)',
      'var(--rule)',
      expect.not.stringContaining('--rule'),
    ]);
    const [plain = [], ...ruled] = papers.slice(0, 4).map(({ sides }) => sides);
    for (const sides of ruled) {
      expect(sides.map((side) => side % 20)).toEqual([0, 0, 0, 0]);
      // Less than a square more at each side; ruled paper goes by two.
      const more = [0, 1].map((i) => (sides[i + 2] as number) - (plain[i + 2] as number));
      expect(Math.min(...more)).toBeGreaterThanOrEqual(0);
      expect(more[0]).toBeLessThan(40);
    }
    // Its lines are those of the sheet: every second square from the top of it.
    expect((ruled[1]?.[1] as number) % 40).toBe(0);
  });

  it('is drawn anew when it changes, and as it was where it moves', async () => {
    const player = await mount(doc(`<p>${figure('triangle')}</p><p>End</p>`));
    const shown = only(player);
    const names = () => [...svgOf(shown).querySelectorAll('text')].map((one) => one.textContent);
    expect(names()).toContain('A');
    shown.setAttribute('drawing', DRAWINGS.sketch);
    shown.setAttribute('alt', 'A curve');
    expect(names()).toEqual(['0', 'x', 'y']);
    expect(shown.getAttribute('aria-label')).toBe('A curve');
    const { width } = shown.getBoundingClientRect();
    canvas(player).querySelector('p:last-of-type')?.append(shown);
    await frames();
    expect(names()).toEqual(['0', 'x', 'y']);
    expect(shown.getBoundingClientRect().width).toBe(width);
  });
});

describe('a figure where a picture stands', () => {
  it('shrinks in a table as a picture does, and takes the width its author gave it', async () => {
    const player = await mount(
      doc(
        `<table><tbody><tr>${`<td>${figure('triangle')}</td>`.repeat(4)}</tr></tbody></table>` +
          `<p>${figure('sketch', 'style="width: 50%"')}</p><p>${figure('lines', 'style="width: 35%"')}</p>`,
      ),
      { width: 700 },
    );
    const all = figures(canvas(player));
    const table = canvas(player).querySelector('table') as HTMLElement;
    const scrolls = table.parentElement as HTMLElement;
    expect(scrolls.scrollWidth).toBeLessThanOrEqual(scrolls.clientWidth);
    const widths = all.slice(0, 4).map((el) => Math.round(el.getBoundingClientRect().width));
    expect(new Set(widths).size).toBe(1);
    expect(widths[0]).toBeGreaterThan(100);
    const [half, third] = all.slice(4) as [HTMLElement, HTMLElement];
    const column = (half.parentElement as HTMLElement).clientWidth;
    for (const [el, part] of [
      [half, 0.5],
      [third, 0.35],
    ] as const) {
      expect(el.getBoundingClientRect().width).toBeCloseTo(column * part, 0);
      expect(svgOf(el).getBoundingClientRect().width).toBeCloseTo(column * part, 0);
    }
    expect(Math.min(...letters(third))).toBeGreaterThanOrEqual(12);
  });

  it('has a caption under it, floats, and names the frame whose title it is', async () => {
    const player = await mount(
      doc(
        `<figure>${figure('triangle')}<figcaption>Fig. 1</figcaption></figure>` +
          `<astl-box title-place="tab"><astl-box-title>${figure('sketch')}</astl-box-title><p>Words</p></astl-box>` +
          `<p>${figure('sketch', 'style="float: right"')}Words beside it.</p>`,
      ),
    );
    const [captioned, titled, floating] = figures(canvas(player)) as [HTMLElement, HTMLElement, HTMLElement];
    const caption = canvas(player).querySelector('figcaption') as HTMLElement;
    expect(caption.getBoundingClientRect().top).toBeGreaterThanOrEqual(
      captioned.getBoundingClientRect().bottom,
    );
    await expect.element(page.getByRole('region', { name: 'A sketch' })).toBeVisible();
    // On a filled title a figure brings its own ground: its ink is the page's.
    expect(getComputedStyle(titled).backgroundColor).not.toBe('rgba(0, 0, 0, 0)');
    const words = floating.parentElement as HTMLElement;
    expect(floating.getBoundingClientRect().right).toBeCloseTo(words.getBoundingClientRect().right, 0);
  });

  it('opens a step as its picture, whole in the ring', async () => {
    const player = await mount(
      doc(
        `<astl-steps variant="pictures"><astl-step><astl-step-title>Draw</astl-step-title><p>${figure('triangle')}</p>` +
          `<p>Words</p></astl-step><astl-step><astl-step-title>Cut</astl-step-title><figure>${figure('sketch')}</figure>` +
          `</astl-step></astl-steps>`,
      ),
    );
    for (const el of figures(canvas(player))) {
      const { width, height } = el.getBoundingClientRect();
      expect(width).toBeCloseTo(height, 0);
      expect(width).toBeLessThan(200);
      expect(getComputedStyle(el).borderTopLeftRadius).toBe('50%');
      const inner = svgOf(el).getBoundingClientRect();
      expect(Math.hypot(inner.width, inner.height)).toBeLessThanOrEqual(width + 1);
      // Never more than four times as large as they were drawn: that is nearly enough here.
      expect(Math.min(...letters(el))).toBeGreaterThan(11);
    }
  });

  it('brings its own ground to the title of a step, which is filled', async () => {
    const step = `<astl-step><astl-step-title>${figure('sketch')} Cut</astl-step-title><p>Words</p></astl-step>`;
    const player = await mount(doc(`<astl-steps variant="strip">${step}</astl-steps>`));
    const title = canvas(player).querySelector('astl-step-title') as HTMLElement;
    const [ground, fill] = [only(player), title].map((el) => getComputedStyle(el).backgroundColor);
    expect(ground).toBe('rgb(255, 255, 255)');
    expect(fill).not.toBe(ground);
  });

  it('comes in help, whose view may have none', async () => {
    const player = await mount(doc('<p>Words</p>'));
    const help = readContent(
      `<p>See ${figure('triangle', 'onclick="alert(1)"')}</p><astl-gap></astl-gap>`,
      isSafeUrl,
    );
    expect(help.querySelector('astl-gap')).toBeNull();
    canvas(player).append(help);
    const [shown] = figures(help) as [HTMLElement];
    await vi.waitFor(() => expect(svgOf(shown)).not.toBeNull());
    expect(shown.hasAttribute('onclick')).toBe(false);
  });
});
