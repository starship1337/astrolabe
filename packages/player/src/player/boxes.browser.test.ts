/**
 * Frames (`<astl-box>`) in the player, drawn by the module of styles (`boxCss` from the tokens): a region named by its
 * title's words (a picture's alt), no landmark without one; each title place and variant at 320, 768 and 1280 px in
 * every theme without overflow, a raised title clear of what is above it; the text on a filled title at 4.5:1; a long
 * title wrapping on a phone; the Check rows of its questions inside it; axe. The datasets are the fixtures
 * `gap-box-title-places`, `choice-box-columns-polish`, `gap-box-in-column` and `crossword-box`.
 */
import { BOX_ICONS, isSafeUrl, PRACTICE_POLICY } from '@astl/core';
import { type AstlPlayer, definePlayer } from '@astl/player';
import type { Theme } from '@astl/tokens';
import { BOX_ICON_PATHS } from '@astl/tokens';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import { choiceElement } from '../../../components/src/choice/element.js';
import { crosswordElement } from '../../../components/src/crossword/element.js';
import { gapElement } from '../../../components/src/gap/element.js';
import {
  compileFixture,
  conformanceEngine,
  fixtures,
  getFixture,
} from '../../../components/src/testing/fixtures.js';
import { localChecker } from '../../../engine/src/checker.js';
import { expectNoSeriousViolations } from '../testing/invariants.js';

const engine = conformanceEngine();
const id = (name: string) => `k${name.padEnd(16, 'a')}`;
const doc = (body: string) =>
  `<astl-doc format="1" lang="en" dir="ltr"><astl-page id="${id('page')}">${body}</astl-page></astl-doc>`;
const viewOf = (name: string): string => {
  const view = fixtures.find((f) => f.name === name)?.view;
  if (view === undefined || view === null) throw new Error(`No view for ${name}`);
  return view;
};

beforeAll(() => {
  definePlayer({ elements: [gapElement, choiceElement, crosswordElement] });
});

afterEach(() => {
  definePlayer({ elements: [], urlPolicy: isSafeUrl });
  document.body.replaceChildren();
});

async function mount(view: string, width: number, theme: Theme = 'light'): Promise<AstlPlayer> {
  const player = document.createElement('astl-player');
  player.setAttribute('locale', 'en');
  player.setAttribute('theme', theme);
  player.style.inlineSize = `${width}px`;
  document.body.append(player);
  await player.load({ view, policy: PRACTICE_POLICY, checker: null, snapshot: null });
  await player.updateComplete;
  return player;
}

const canvas = (player: AstlPlayer) => player.shadowRoot?.querySelector('.canvas') as HTMLElement;
const boxes = (player: AstlPlayer) => [...canvas(player).querySelectorAll<HTMLElement>('astl-box')];
const titleOf = (box: HTMLElement) =>
  box.querySelector<HTMLElement>(':scope > astl-box-title') as HTMLElement;

const channels = (color: string): [number, number, number] => {
  const match = /rgba?\(([\d.]+)[, ]+([\d.]+)[, ]+([\d.]+)/.exec(color);
  if (match === null) throw new Error(`Not a colour: ${color}`);
  return [Number(match[1]), Number(match[2]), Number(match[3])];
};
const luminance = ([r, g, b]: readonly number[]): number => {
  const c = (v: number) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * c(r ?? 0) + 0.7152 * c(g ?? 0) + 0.0722 * c(b ?? 0);
};
const contrast = (a: string, b: string): number => {
  const [hi, lo] = [luminance(channels(a)), luminance(channels(b))].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
};

describe('a frame in the player', () => {
  it('is a region named by its title, never by its tag; its icon and tag in the title row; no landmark without a title', async () => {
    const player = await mount(viewOf('gap-box-title-places'), 1024);
    const names = ['Work with the text', 'Remember', '3 Review', 'Project'];
    for (const [i, name] of names.entries()) {
      const region = page.getByRole('region', { name, exact: true }).element();
      expect(region).toBe(boxes(player)[i]);
    }
    const first = titleOf(boxes(player)[0] as HTMLElement);
    expect([...first.children].map((child) => child.localName)).toEqual(['svg', 'span', 'astl-box-tag']);
    const plain = await mount(doc('<astl-box><p>No title here.</p></astl-box>'), 1024);
    const box = boxes(plain)[0] as HTMLElement;
    expect(box.hasAttribute('role')).toBe(false);
    expect(box.hasAttribute('aria-labelledby')).toBe(false);
  });

  it('holds a figure as a page does', async () => {
    const player = await mount(
      doc(
        '<astl-box><astl-box-title>Look</astl-box-title><figure><img src="https://example.org/planet.png" alt="A planet">' +
          '<figcaption>The red planet</figcaption></figure></astl-box>',
      ),
      1024,
    );
    const figure = boxes(player)[0]?.querySelector('figure');
    expect(figure?.querySelector('img')?.getAttribute('alt')).toBe('A planet');
    expect(figure?.querySelector('figcaption')?.textContent).toBe('The red planet');
  });

  it('is named by the alt of a picture that is its title', async () => {
    await mount(viewOf('choice-box-columns-polish'), 1024);
    expect(page.getByRole('region', { name: 'Praca ze źródłem', exact: true }).elements()).toHaveLength(1);
  });

  it('draws an icon for every icon the format names', () => {
    for (const icon of BOX_ICONS) expect(BOX_ICON_PATHS[icon], icon).toMatch(/^M/);
  });

  for (const theme of ['light', 'dark', 'hc'] as const) {
    it(`has each title place without overflow at 320, 768 and 1280 px, its raised title clear of what is above (${theme})`, async () => {
      for (const width of [320, 768, 1280]) {
        const player = await mount(viewOf('gap-box-title-places'), width, theme);
        const sheet = canvas(player);
        expect(sheet.scrollWidth, `${width}`).toBeLessThanOrEqual(sheet.clientWidth);
        let above = -Infinity;
        for (const box of boxes(player)) {
          const frame = box.getBoundingClientRect();
          const title = titleOf(box).getBoundingClientRect();
          const place = box.getAttribute('title-place') ?? 'inside';
          expect(title.left, `${place} at ${width}`).toBeGreaterThanOrEqual(
            sheet.getBoundingClientRect().left,
          );
          expect(title.right, `${place} at ${width}`).toBeLessThanOrEqual(frame.right + 0.5);
          if (place === 'inside') expect(title.top).toBeGreaterThan(frame.top);
          else expect(title.top, `${place} at ${width}`).toBeLessThan(frame.top);
          // Clear of the frame above it.
          expect(Math.min(title.top, frame.top), `${place} at ${width}`).toBeGreaterThanOrEqual(above);
          above = frame.bottom;
        }
        player.remove();
      }
    });
  }

  for (const theme of ['light', 'dark'] as const) {
    it(`has its words at 4.5:1 or more on a filled title (${theme})`, async () => {
      const player = await mount(viewOf('gap-box-title-places'), 1024, theme);
      for (const box of boxes(player).filter((one) =>
        ['pill', 'tab'].includes(one.getAttribute('title-place') ?? ''),
      )) {
        const style = getComputedStyle(titleOf(box));
        expect(
          contrast(style.color, style.backgroundColor),
          box.getAttribute('title-place') ?? '',
        ).toBeGreaterThanOrEqual(4.5);
      }
    });
  }

  it('wraps a long pill or tab title on a phone, growing down into the frame', async () => {
    const long = 'A rather long title that cannot fit on one line of a phone';
    const player = await mount(
      doc(
        `<p>Before.</p><astl-box title-place="pill"><astl-box-title>${long}</astl-box-title><p>One.</p></astl-box>` +
          `<astl-box title-place="tab"><astl-box-title>${long}</astl-box-title><p>Two.</p></astl-box>`,
      ),
      320,
    );
    const sheet = canvas(player);
    expect(sheet.scrollWidth).toBeLessThanOrEqual(sheet.clientWidth);
    const before = (sheet.querySelector('p') as HTMLElement).getBoundingClientRect();
    for (const box of boxes(player)) {
      const title = titleOf(box).getBoundingClientRect();
      const line = Number.parseFloat(getComputedStyle(titleOf(box)).lineHeight);
      // More than one line, inside the sheet, below the text above it.
      expect(title.height).toBeGreaterThan(line * 1.5);
      expect(title.right).toBeLessThanOrEqual(sheet.getBoundingClientRect().right);
      expect(title.top).toBeGreaterThanOrEqual(before.bottom);
    }
  });

  it('keeps its icon beside the words of the title at every width: they wrap there, never to a line under it', async () => {
    const places = ['inside', 'border', 'pill', 'tab'];
    const titles = [
      'Remember',
      'Remember: a sentence starts with a capital',
      'Work in pairs: talk about the weather today',
    ];
    const player = await mount(
      doc(
        places
          .flatMap((place) =>
            titles.flatMap((title) => [
              `<astl-box title-place="${place}" icon="star"><astl-box-title>${title}</astl-box-title><p>One.</p></astl-box>`,
              `<astl-box title-place="${place}" icon="star"><astl-box-title>${title}</astl-box-title><astl-box-tag>worksheet</astl-box-tag><p>Two.</p></astl-box>`,
            ]),
          )
          .join(''),
      ),
      1024,
    );
    const rows = boxes(player).map((box) => {
      const title = titleOf(box);
      const [icon, text, tag] = [...title.children] as [SVGSVGElement, HTMLElement, HTMLElement | undefined];
      // What the words take on one line, as they do at this width.
      return { box, title, icon, text, tag, words: text.getBoundingClientRect().width };
    });
    for (let width = 300; width <= 560; width += 4) {
      player.style.inlineSize = `${width}px`;
      for (const { box, title, icon, text, tag, words } of rows) {
        const [i, t] = [icon.getBoundingClientRect(), text.getBoundingClientRect()];
        const style = getComputedStyle(title);
        const line = Number.parseFloat(style.lineHeight);
        const end = title.getBoundingClientRect().right - Number.parseFloat(style.paddingRight);
        const at = `${box.getAttribute('title-place')}, ${text.textContent} at ${width}`;
        // The words start a gap after the icon, which stands in the middle of their lines.
        expect(t.left - i.right, at).toBeCloseTo(8, 0);
        expect(Math.abs((i.top + i.bottom) / 2 - (t.top + t.bottom) / 2), at).toBeLessThan(1);
        expect(t.right, at).toBeLessThanOrEqual(end + 0.5);
        // They break only without the room for one line: a short title keeps to it, a raised one, no wider than it, too.
        if (t.height > line * 1.5) expect(words, at).toBeGreaterThan(end - t.left - 0.5);
        else expect(t.width, at).toBeCloseTo(words, 0);
        // The tag is on their line while both fit there, else on the next.
        if (tag === undefined) continue;
        const g = tag.getBoundingClientRect();
        const spare = end - t.left - (t.width + 8 + g.width);
        if (Math.abs(spare) > 1) expect(g.top < t.bottom - 1, at).toBe(spare > 0);
      }
    }
  });

  it("keeps the Check of a frame's question inside the frame, after its block", async () => {
    const compiled = await compileFixture(getFixture('gap/gap-box-title-places'));
    if (!compiled.ok) throw new Error('does not compile');
    const player = document.createElement('astl-player');
    player.setAttribute('locale', 'en');
    player.style.inlineSize = '1024px';
    document.body.append(player);
    await player.load({
      view: compiled.view,
      policy: PRACTICE_POLICY,
      checker: localChecker(engine, compiled.key, PRACTICE_POLICY),
      snapshot: null,
    });
    await player.updateComplete;
    const checksIn = (box: Element) => [...box.querySelectorAll('button[part~="check-button"]')];
    // The rows come with the module of help, a moment after the view.
    await vi.waitFor(() => expect(checksIn(canvas(player)).length).toBeGreaterThan(0));
    for (const box of boxes(player)) expect(checksIn(box), titleOf(box).textContent ?? '').toHaveLength(1);
    expect(checksIn(canvas(player)).filter((one) => one.closest('astl-box') === null)).toEqual([]);
  });

  for (const theme of ['light', 'dark', 'hc'] as const) {
    it(`passes axe with a crossword and columns in frames (${theme})`, async () => {
      const player = await mount(viewOf('crossword-box'), 1024, theme);
      await expectNoSeriousViolations(player);
      const columns = await mount(viewOf('choice-box-columns-polish'), 1024, theme);
      await expectNoSeriousViolations(columns);
      const places = await mount(viewOf('gap-box-title-places'), 1024, theme);
      await expectNoSeriousViolations(places);
    });
  }
});
