/**
 * Badges (`<astl-badge>`) in the player, drawn by the module of styles (`badgeCss` from the tokens): their shapes, fills
 * and contrast in every theme, larger text, a long one on a phone, a heading's, a passage's copy. The datasets are the
 * fixtures `gap-badges`, `gap-badges-shapes-polish` and `callout-badges`.
 */
import { isSafeUrl, PRACTICE_POLICY } from '@astl/core';
import { type AstlPlayer, definePlayer } from '@astl/player';
import type { Theme } from '@astl/tokens';
import { builtInStyleTemplates, tokens } from '@astl/tokens';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { calloutElement } from '../../../components/src/callout/element.js';
import { gapElement } from '../../../components/src/gap/element.js';
import { markWordsElement } from '../../../components/src/mark-words/element.js';
import { fixtures } from '../../../components/src/testing/fixtures.js';
import { expectNoSeriousViolations } from '../testing/invariants.js';

const id = (name: string) => `k${name.padEnd(16, 'a')}`;
const doc = (body: string) =>
  `<astl-doc format="1" lang="en" dir="ltr"><astl-page id="${id('page')}">${body}</astl-page></astl-doc>`;
const viewOf = (name: string): string => {
  const view = fixtures.find((f) => f.name === name)?.view;
  if (view === undefined || view === null) throw new Error(`No view for ${name}`);
  return view;
};

beforeAll(() => {
  definePlayer({ elements: [gapElement, calloutElement, markWordsElement] });
});

afterEach(() => {
  definePlayer({ elements: [], urlPolicy: isSafeUrl });
  document.body.replaceChildren();
  document.documentElement.style.removeProperty('font-size');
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
const badges = (player: AstlPlayer) => [...canvas(player).querySelectorAll<HTMLElement>('astl-badge')];
const computed = (el: Element, pseudo?: string) => getComputedStyle(el, pseudo);

const channels = (color: string): [number, number, number, number] => {
  const match = /rgba?\(([\d.]+)[, ]+([\d.]+)[, ]+([\d.]+)(?:[, /]+([\d.]+))?/.exec(color);
  if (match === null) throw new Error(`Not a colour: ${color}`);
  return [
    Number(match[1]),
    Number(match[2]),
    Number(match[3]),
    match[4] === undefined ? 1 : Number(match[4]),
  ];
};
const hex = (value: string): [number, number, number, number] => [
  Number.parseInt(value.slice(1, 3), 16),
  Number.parseInt(value.slice(3, 5), 16),
  Number.parseInt(value.slice(5, 7), 16),
  1,
];
const luminance = ([r, g, b]: readonly number[]): number => {
  const c = (v: number) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * c(r ?? 0) + 0.7152 * c(g ?? 0) + 0.0722 * c(b ?? 0);
};
const contrast = (a: readonly number[], b: readonly number[]): number => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
};

/** The colour behind a badge's text: its own fill, else the card's surface. */
function groundOf(badge: HTMLElement, player: AstlPlayer): number[] {
  const own = channels(computed(badge).backgroundColor);
  return own[3] === 0 ? channels(computed(canvas(player)).backgroundColor) : own;
}

describe('a badge', () => {
  it.each(['light', 'dark'] as const)(
    'Given every shape and fill in %s, Then its text reads at 4.5:1 on what is behind it',
    async (theme) => {
      const player = await mount(viewOf('gap-badges-shapes-polish'), 800, theme);
      const all = badges(player);
      expect(all.length).toBeGreaterThanOrEqual(16);
      for (const badge of all) {
        const text = channels(computed(badge).color);
        expect(contrast(text, groundOf(badge, player)), `${badge.outerHTML}`).toBeGreaterThanOrEqual(4.5);
      }
    },
  );

  it('Given the accent and the built-in looks, Then a solid and a soft badge read at 4.5:1 in light and dark', async () => {
    for (const theme of ['light', 'dark'] as const) {
      const schemes = [tokens.themes[theme], ...builtInStyleTemplates.map((template) => template[theme])];
      for (const scheme of schemes) {
        const accent = scheme?.accent;
        const soft = scheme?.['accent-soft'];
        const surface = scheme?.surface;
        if (accent === undefined || soft === undefined || surface === undefined) continue;
        expect(contrast(hex(surface), hex(accent)), `${theme} surface on accent`).toBeGreaterThanOrEqual(4.5);
        expect(contrast(hex(accent), hex(soft)), `${theme} accent on its soft`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it('Given hc, Then a badge has no fill, and its line and text take the text colour', async () => {
    const player = await mount(viewOf('gap-badges-shapes-polish'), 800, 'hc');
    const ink = channels(computed(canvas(player)).color);
    for (const badge of badges(player)) {
      const style = computed(badge);
      expect(channels(style.backgroundColor)[3], badge.outerHTML).toBe(0);
      expect(channels(style.color).slice(0, 3)).toEqual(ink.slice(0, 3));
      const shape = badge.getAttribute('shape');
      const line =
        shape === 'shield' || shape === 'tag'
          ? computed(badge, '::before').backgroundColor
          : style.borderTopColor;
      expect(channels(line).slice(0, 3), badge.outerHTML).toEqual(ink.slice(0, 3));
    }
  });

  it('Given its shapes, Then a shield and a tag are cut to their shape, their outline a ring of it', async () => {
    const player = await mount(viewOf('gap-badges-shapes-polish'), 800);
    for (const badge of badges(player)) {
      const shape = badge.getAttribute('shape') ?? 'pill';
      const clipped = computed(badge).clipPath;
      const ring = computed(badge, '::before').clipPath;
      if (shape === 'shield' || shape === 'tag') {
        expect(clipped, badge.outerHTML).toMatch(/^polygon/);
        expect(ring, badge.outerHTML).toMatch(/^polygon/);
      } else {
        expect(clipped, badge.outerHTML).toBe('none');
        expect(Number.parseFloat(computed(badge).borderTopWidth)).toBeGreaterThanOrEqual(2);
      }
    }
  });

  it('Given a circle, a square and a shield at 200% root font size, Then they keep their proportions and their text fits', async () => {
    document.documentElement.style.setProperty('font-size', '200%');
    const player = await mount(viewOf('gap-badges-shapes-polish'), 800);
    for (const badge of badges(player)) {
      const box = badge.getBoundingClientRect();
      const shape = badge.getAttribute('shape') ?? 'pill';
      if (shape === 'circle' || shape === 'square') expect(Math.abs(box.width - box.height)).toBeLessThan(1);
      if (shape === 'shield') expect(box.width / box.height).toBeCloseTo(0.88, 1);
      expect(badge.scrollWidth, badge.outerHTML).toBeLessThanOrEqual(badge.clientWidth + 1);
      expect(badge.scrollHeight, badge.outerHTML).toBeLessThanOrEqual(badge.clientHeight + 1);
    }
  });

  it('Given a lesson number in a heading, Then it is larger than a badge in text, and the heading reads as one line of text', async () => {
    const player = await mount(viewOf('gap-badges'), 800);
    const heading = canvas(player).querySelector('h2') as HTMLElement;
    const inHeading = heading.querySelector('astl-badge') as HTMLElement;
    const inText = canvas(player).querySelector('p astl-badge') as HTMLElement;
    expect(Number.parseFloat(computed(inHeading).fontSize)).toBeGreaterThan(
      Number.parseFloat(computed(inText).fontSize),
    );
    expect(heading.textContent?.replace(/\s+/g, ' ').trim()).toBe('7 The planets');
    expect(inHeading.getAttribute('role')).toBeNull();
    expect(inHeading.hasAttribute('id')).toBe(false);
  });

  it('Given a badge in a caption, Then its text is not smaller than the caption', async () => {
    const player = await mount(viewOf('gap-badges'), 800);
    const caption = canvas(player).querySelector('figcaption') as HTMLElement;
    const badge = caption.querySelector('astl-badge') as HTMLElement;
    expect(Number.parseFloat(computed(badge).fontSize)).toBeGreaterThanOrEqual(
      Number.parseFloat(computed(caption).fontSize),
    );
  });

  it('Given a badge longer than its line at 320 px, Then it wraps inside it and the card does not scroll sideways', async () => {
    const long = 'Lesson seven planets and moons';
    const player = await mount(doc(`<p><astl-badge>${long}</astl-badge> after it.</p>`), 320);
    const badge = badges(player)[0] as HTMLElement;
    const line = (badge.parentElement as HTMLElement).getBoundingClientRect();
    expect(badge.getBoundingClientRect().width).toBeLessThanOrEqual(line.width + 0.5);
    expect(badge.getBoundingClientRect().height).toBeGreaterThan(
      Number.parseFloat(computed(badge).fontSize) * 2,
    );
    expect(canvas(player).scrollWidth).toBeLessThanOrEqual(canvas(player).clientWidth);
  });

  it("Given a badge in a passage to mark words in, Then the passage's copy draws it", async () => {
    const view = doc(
      `<astl-mark-words id="${id('mark')}" v="1"><p><astl-badge shape="circle">1</astl-badge> Pick <astl-mark-word id="${id('word')}">one</astl-mark-word> word.</p></astl-mark-words>`,
    );
    const player = await mount(view, 800);
    const element = canvas(player).querySelector('astl-mark-words') as HTMLElement & {
      updateComplete: Promise<boolean>;
    };
    await element.updateComplete;
    const copy = element.shadowRoot?.querySelector('astl-badge') as HTMLElement;
    expect(copy).not.toBeNull();
    const box = copy.getBoundingClientRect();
    expect(Math.abs(box.width - box.height)).toBeLessThan(1);
    expect(computed(copy).borderTopLeftRadius).toBe('50%');
  });

  describe.each([320, 800])('axe at %ipx', (width) => {
    it.each(
      (['light', 'dark', 'hc'] as const).flatMap((theme) =>
        ['gap-badges', 'gap-badges-shapes-polish', 'callout-badges'].map((name) => [name, theme] as const),
      ),
    )('Given %s in %s, Then 0 serious or critical', async (name, theme) => {
      const player = await mount(viewOf(name), width, theme);
      await expectNoSeriousViolations(player);
      expect(canvas(player).scrollWidth).toBeLessThanOrEqual(canvas(player).clientWidth);
    });
  });
});
