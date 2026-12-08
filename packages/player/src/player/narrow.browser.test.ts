/**
 * A narrow player (a small phone, larger text) leaves the exercise more of its width. On its own width, whatever the
 * host, the space around its card and inside the card's sides shrinks in two steps; at a phone's width with 100% text
 * nothing changes. The steps follow the text size, so a closed question at 200% text on a 390 px phone keeps a usable
 * width and its options take a press.
 */
import { PRACTICE_POLICY } from '@astl/core';
import { type AstlPlayer, definePlayer } from '@astl/player';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { choiceElement } from '../../../components/src/choice/element.js';
import { CONFORMANCE_SALT, conformanceEngine } from '../../../components/src/testing/fixtures.js';
import { localChecker } from '../../../engine/src/checker.js';

beforeAll(() => {
  definePlayer({ elements: [choiceElement] });
});

afterEach(() => {
  document.body.replaceChildren();
  document.documentElement.style.fontSize = '';
});

const engine = conformanceEngine();

const SOURCE = `<astl-doc lang="en"><astl-page id="p1">
<astl-choice id="q1"><astl-prompt>Which sentence is right?</astl-prompt><astl-option id="a" correct>He goes to school every day.</astl-option><astl-option id="b">He go to school every day.</astl-option></astl-choice>
</astl-page></astl-doc>`;

/** The same question beside a column of text: a view with layouts, which loads the module of styles and layouts. */
const LAID_OUT = `<astl-doc lang="en"><astl-page id="p1"><astl-columns>
<astl-column><p style="color: #1f6f43">Read the sentences first.</p></astl-column>
<astl-column><astl-choice id="q1"><astl-prompt>Which sentence is right?</astl-prompt><astl-option id="a" correct>He goes to school every day.</astl-option><astl-option id="b">He go to school every day.</astl-option></astl-choice></astl-column>
</astl-columns></astl-page></astl-doc>`;

/** The player in a box of `width` (any CSS length), as a host page would give it. */
async function mount(width: string): Promise<AstlPlayer> {
  const compiled = await engine.compile(SOURCE, { salt: CONFORMANCE_SALT });
  if (!compiled.ok) throw new Error(JSON.stringify(compiled.issues));
  const box = document.createElement('div');
  box.style.inlineSize = width;
  const player = document.createElement('astl-player');
  box.append(player);
  document.body.append(box);
  const checker = localChecker(engine, compiled.key, PRACTICE_POLICY);
  await player.load({ view: compiled.view, policy: PRACTICE_POLICY, checker, snapshot: null });
  await player.updateComplete;
  return player;
}

/** The layouts hosts embed a player in, each inside a block of the width under test. */
const LAYOUTS: Readonly<Record<string, (player: HTMLElement) => HTMLElement>> = {
  'a flex column, centred': (player) =>
    wrap('display: flex; flex-direction: column; align-items: center', player),
  'a flex row, with no width, beside an aside': (player) => {
    const aside = document.createElement('aside');
    aside.style.cssText = 'inline-size: 120px; flex: none';
    return wrap('display: flex', aside, player);
  },
  'a grid column sized auto': (player) => wrap('display: grid; grid-template-columns: auto', player),
  'a grid column sized auto, beside 1fr': (player) =>
    wrap('display: grid; grid-template-columns: auto 1fr', player, document.createElement('div')),
  'an inline-block': (player) => wrap('display: inline-block', player),
  'a block, with side margins': (player) => {
    player.style.marginInline = '40px';
    return wrap('', player);
  },
};

function wrap(style: string, ...children: HTMLElement[]): HTMLElement {
  const box = document.createElement('div');
  box.style.cssText = style;
  box.append(...children);
  return box;
}

/** Two frames: what a resize changes applies a frame later. */
const frames = () =>
  new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve(null))));

/** The padding of a part of the player as [block, inline], in px. */
const padding = (player: AstlPlayer, selector: string) => {
  const style = getComputedStyle(player.shadowRoot?.querySelector(selector) as Element);
  return [style.paddingBlockStart, style.paddingInlineStart];
};

/** In each layout hosts embed a player in, at 800 and 300 px: never none, never past its box, no observer loop. */
async function expectWidthInLayouts(source: string): Promise<void> {
  const compiled = await engine.compile(source, { salt: CONFORMANCE_SALT });
  if (!compiled.ok) throw new Error(JSON.stringify(compiled.issues));
  const loops: string[] = [];
  const onError = (event: ErrorEvent) => {
    if (event.message.includes('ResizeObserver')) loops.push(event.message);
  };
  window.addEventListener('error', onError);
  try {
    for (const width of [800, 300]) {
      for (const [name, layout] of Object.entries(LAYOUTS)) {
        const frame = document.createElement('div');
        frame.style.inlineSize = `${width}px`;
        const player = document.createElement('astl-player') as AstlPlayer;
        frame.append(layout(player));
        document.body.append(frame);
        const checker = localChecker(engine, compiled.key, PRACTICE_POLICY);
        await player.load({ view: compiled.view, policy: PRACTICE_POLICY, checker, snapshot: null });
        await player.updateComplete;
        await frames();
        const box = player.getBoundingClientRect();
        // A size container would take no width from its content here: none at all in four of these layouts.
        expect(box.width, `${width} px, ${name}`).toBeGreaterThanOrEqual(150);
        expect(box.right, `${width} px, ${name}`).toBeLessThanOrEqual(
          frame.getBoundingClientRect().right + 0.5,
        );
        frame.remove();
      }
    }
  } finally {
    window.removeEventListener('error', onError);
  }
  expect(loops).toEqual([]);
}

describe('a narrow player', () => {
  it('takes the width it had in the layouts hosts embed it in: never none, never past its box, no observer loop', async () => {
    await expectWidthInLayouts(SOURCE);
  });

  it('a view with layouts too: its canvas is measured, not a size container (which took the player to 12 px)', async () => {
    await expectWidthInLayouts(LAID_OUT);
  });

  it('marks its canvas tight at 30rem of room or less, as its tasks, floats and margins follow', async () => {
    const compiled = await engine.compile(LAID_OUT, { salt: CONFORMANCE_SALT });
    if (!compiled.ok) throw new Error(JSON.stringify(compiled.issues));
    const frame = document.createElement('div');
    frame.style.inlineSize = '1000px';
    const player = document.createElement('astl-player') as AstlPlayer;
    frame.append(player);
    document.body.append(frame);
    const checker = localChecker(engine, compiled.key, PRACTICE_POLICY);
    await player.load({ view: compiled.view, policy: PRACTICE_POLICY, checker, snapshot: null });
    await player.updateComplete;
    await frames();
    const canvas = player.shadowRoot?.querySelector('.canvas') as HTMLElement;
    expect(canvas.hasAttribute('data-tight')).toBe(false);
    frame.style.inlineSize = '400px';
    await frames();
    expect(canvas.hasAttribute('data-tight')).toBe(true);
    frame.style.inlineSize = '900px';
    await frames();
    expect(canvas.hasAttribute('data-tight')).toBe(false);
  });

  it('keeps its padding from 18rem up: a 390 px phone in the editor (20.25rem) or on a page (22.4rem), and 1280', async () => {
    for (const width of ['324px', '358px', '1212px']) {
      const player = await mount(width);
      expect(padding(player, '.root'), width).toEqual(['16px', '16px']);
      expect(padding(player, '.canvas'), width).toEqual(['24px', '24px']);
      document.body.replaceChildren();
    }
  });

  it('at 18rem and under: half the space around its card, half of 1.5rem inside its sides', async () => {
    for (const width of ['18rem', '15rem']) {
      const player = await mount(width);
      expect(padding(player, '.root'), width).toEqual(['8px', '8px']);
      // Only the sides: the card keeps its space above and below.
      expect(padding(player, '.canvas'), width).toEqual(['24px', '12px']);
      document.body.replaceChildren();
    }
  });

  it('at 12rem and under: the card at its sides, a quarter rem inside them', async () => {
    const player = await mount('12rem');
    expect(padding(player, '.root')).toEqual(['8px', '0px']);
    expect(padding(player, '.canvas')).toEqual(['24px', '4px']);
  });

  it('follows the text size: at 200% a closed question on a 390 px phone keeps a usable width, and an option takes a press', async () => {
    document.documentElement.style.fontSize = '200%';
    // 390 px less the page's sides, as in the examples: 11.2rem at 200%.
    const player = await mount('358px');
    expect(padding(player, '.root')).toEqual(['16px', '0px']);
    expect(padding(player, '.canvas')).toEqual(['48px', '8px']);
    const canvas = player.shadowRoot?.querySelector('.canvas') as HTMLElement;
    expect(canvas.scrollWidth).toBeLessThanOrEqual(canvas.clientWidth);
    const option = canvas.querySelector('astl-option') as HTMLElement;
    const size = Number.parseFloat(getComputedStyle(option).fontSize);
    // Room for a word such as "school" on a line: it measured under one letter before.
    expect(option.getBoundingClientRect().width / size).toBeGreaterThanOrEqual(4);
    await userEvent.click(option);
    const choice = canvas.querySelector('astl-choice') as HTMLElement;
    const checked = [...(choice.shadowRoot?.querySelectorAll('input') ?? [])].filter(
      (input) => input.checked,
    );
    expect(checked).toHaveLength(1);
  });
});
