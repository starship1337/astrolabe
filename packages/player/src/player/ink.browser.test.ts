/**
 * Hand-drawn marks (`<astl-ink>`) in the player, on the fixture `gap-ink-shapes`: an SVG in each mark, one shape per
 * line of its text, the same on every render and drawn again when the text reflows; a highlight behind the text; the
 * text read as it is; high contrast.
 */
import { PRACTICE_POLICY } from '@astl/core';
import { type AstlPlayer, definePlayer } from '@astl/player';
import type { Theme } from '@astl/tokens';
import { tokens } from '@astl/tokens';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { gapElement } from '../../../components/src/gap/element.js';
import { fixtures } from '../../../components/src/testing/fixtures.js';
import { expectNoSeriousViolations } from '../testing/invariants.js';

const VIEW = (() => {
  const view = fixtures.find((f) => f.name === 'gap-ink-shapes')?.view;
  if (view === undefined || view === null) throw new Error('No view for gap-ink-shapes');
  return view;
})();

beforeAll(() => {
  definePlayer({ elements: [gapElement] });
});

afterEach(() => {
  document.body.replaceChildren();
});

async function mount(width: number, theme: Theme = 'light'): Promise<AstlPlayer> {
  const player = document.createElement('astl-player');
  player.setAttribute('locale', 'en');
  player.setAttribute('theme', theme);
  player.style.inlineSize = `${width}px`;
  document.body.append(player);
  await player.load({ view: VIEW, policy: PRACTICE_POLICY, checker: null, snapshot: null });
  await player.updateComplete;
  await drawn(player);
  return player;
}

const frames = async (n = 3) => {
  for (let i = 0; i < n; i++) await new Promise((resolve) => requestAnimationFrame(resolve));
};

/** Waits until every mark but the highlight has its drawing. */
async function drawn(player: AstlPlayer): Promise<void> {
  for (let i = 0; i < 40; i++) {
    const marks = inks(player).filter((m) => m.getAttribute('shape') !== 'highlight');
    if (marks.length > 0 && marks.every((m) => m.querySelector('svg.astl-ink path') !== null)) return;
    await frames(1);
  }
}

const inks = (player: AstlPlayer) => [
  ...(player.shadowRoot?.querySelectorAll<HTMLElement>('.canvas astl-ink') ?? []),
];
const ink = (player: AstlPlayer, text: string) =>
  inks(player).find((m) => (m.textContent ?? '').includes(text)) as HTMLElement;
const paths = (mark: HTMLElement) => [...mark.querySelectorAll<SVGPathElement>('svg.astl-ink path')];
const rgb = (hex: string) =>
  `rgb(${[1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16)).join(', ')})`;

describe('hand-drawn marks', () => {
  it('Given each shape, Then the player draws it in the mark, hidden from assistive technology, in its colour', async () => {
    const player = await mount(1024);
    const counts = Object.fromEntries(
      ['addends', 'total', 'units digits', 'a full ten', '55', '27 + 15 = 41'].map((text) => [
        text,
        paths(ink(player, text)).length,
      ]),
    );
    // One stroke for an underline, a wavy one, a circle and a strike, two for a double underline, four for a box, on one
    // line each.
    expect(counts).toEqual({
      addends: 1,
      total: 2,
      'units digits': 1,
      'a full ten': 1,
      '55': 4,
      '27 + 15 = 41': 1,
    });
    for (const mark of inks(player).filter((m) => m.getAttribute('shape') !== 'highlight')) {
      const svg = mark.querySelector('svg.astl-ink') as SVGSVGElement;
      expect(svg.getAttribute('aria-hidden')).toBe('true');
      expect(svg.textContent).toBe('');
    }
    expect(getComputedStyle(paths(ink(player, 'a full ten'))[0] as Element).stroke).toBe(
      rgb(tokens.themes.light['palette-2']),
    );
    expect(getComputedStyle(paths(ink(player, '55'))[0] as Element).stroke).toBe(
      rgb(tokens.themes.light.accent),
    );
    // The text reads as it is; a highlight and a strike keep their meaning.
    const sentence = ink(player, 'a full ten').closest('p') as HTMLElement;
    expect(sentence.textContent?.replace(/\s+/g, ' ').trim()).toBe(
      'Look for pairs that make a full ten: 27 + 13 = 40.',
    );
    expect(ink(player, 'cleverly').getAttribute('role')).toBe('mark');
    expect(ink(player, '27 + 15 = 41').getAttribute('role')).toBe('deletion');
    await expectNoSeriousViolations(player);
  });

  it('Given a highlight, Then its stroke is behind the lower part of the text, line by line, and nothing is drawn', async () => {
    const player = await mount(1024);
    const mark = ink(player, 'cleverly');
    const style = getComputedStyle(mark);
    expect(style.backgroundImage).toMatch(/^linear-gradient/);
    expect(style.backgroundImage).toContain(rgb(tokens.themes.light.note));
    expect(style.boxDecorationBreak).toBe('clone');
    expect(mark.querySelector('svg')).toBeNull();
  });

  it('Given a mark over text that wraps, Then each line gets its shape, drawn again when the text reflows', async () => {
    const player = await mount(320);
    const long = ink(player, 'every line');
    const narrow = paths(long).length;
    expect(narrow).toBe(long.getClientRects().length);
    expect(narrow).toBeGreaterThan(2);
    player.style.inlineSize = '1024px';
    for (let i = 0; i < 40 && paths(long).length === narrow; i++) await frames(1);
    expect(paths(long).length).toBe(long.getClientRects().length);
    expect(paths(long).length).toBeLessThan(narrow);
  });

  it('Given the same view twice, Then each mark is drawn the same', async () => {
    const draw = async () => {
      const player = await mount(1024);
      const all = inks(player).map((m) => paths(m).map((p) => p.getAttribute('d')));
      player.remove();
      return all;
    };
    const first = await draw();
    expect(first.flat().length).toBeGreaterThan(0);
    expect(await draw()).toEqual(first);
  });

  it('Given high contrast, Then the strokes are in the text colour and a highlight is a thick underline', async () => {
    const player = await mount(1024, 'hc');
    const ten = ink(player, 'a full ten');
    expect(getComputedStyle(paths(ten)[0] as Element).stroke).toBe(getComputedStyle(ten).color);
    const highlight = getComputedStyle(ink(player, 'cleverly'));
    expect(highlight.backgroundImage).toBe('none');
    expect(highlight.textDecorationLine).toBe('underline');
  });
});
