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
import { dropElement } from '../../../components/src/drop/element.js';
import { gapElement } from '../../../components/src/gap/element.js';
import { selectElement } from '../../../components/src/select/element.js';
import { CONFORMANCE_SALT, conformanceEngine } from '../../../components/src/testing/fixtures.js';
import { wordBankElement } from '../../../components/src/word-bank/element.js';
import { localChecker } from '../../../engine/src/checker.js';

beforeAll(() => {
  definePlayer({ elements: [choiceElement, gapElement, dropElement, selectElement, wordBankElement] });
});

afterEach(() => {
  document.body.replaceChildren();
  document.documentElement.style.fontSize = '';
});

const engine = conformanceEngine();

const SOURCE = `<astl-doc lang="en"><astl-page id="p1">
<astl-choice id="q1"><astl-prompt>Which sentence is right?</astl-prompt><astl-option id="a" correct>He goes to school every day.</astl-option><astl-option id="b">He go to school every day.</astl-option></astl-choice>
</astl-page></astl-doc>`;

/**
 * Content wider than a phone: a table that scrolls in its own box (`data-wide`), an address with no place to break, a
 * picture 1200 px wide, and a question under them.
 */
const WIDE = `<astl-doc lang="en"><astl-page id="p1"><p>Read it at https://example.com/a-very-long-address-with-no-place-to-break-on-a-phone-screen-at-all before you start.</p>
<p><img src="https://example.com/planets.png" alt="The planets in a row" width="1200" height="300"></p>
<table><caption>Planets</caption>
<thead><tr><th scope="col">Planet</th><th scope="col">Day length</th><th scope="col">Year length</th><th scope="col">Diameter</th><th scope="col">Distance from the Sun</th></tr></thead>
<tbody><tr><th scope="row">Venus</th><td>243 Earth days</td><td>225 Earth days</td><td>12 104 kilometres</td><td>108 million kilometres</td></tr>
<tr><th scope="row">Mars</th><td>24 hours and 37 minutes</td><td>687 Earth days</td><td>6 779 kilometres</td><td>228 million kilometres</td></tr></tbody></table>
<astl-choice id="q1"><astl-prompt>Which planet is nearer the Sun?</astl-prompt><astl-option id="a" correct>Venus</astl-option><astl-option id="b">Mars</astl-option></astl-choice>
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

/**
 * Fields glued to the letters of their words, with hints with the question: each word never breaks around its field or
 * its "?" (`words.ts`), a long one only between its letters.
 */
const WORDS = `<astl-doc lang="pl"><astl-page id="p1">
<p>Kot ma bia<astl-gap id="g1" answer="ł"><astl-hint>Jak mówimy: biały?</astl-hint></astl-gap>e łapki, a na tablicy było słowo przyporządkowa<astl-gap id="g2" answer="n"><astl-hint>Jak pan.</astl-hint></astl-gap>ie.</p>
<p>W piórniku mam o<astl-select id="s1"><astl-option id="ly" correct>ł</astl-option><astl-option id="el">l</astl-option><astl-hint>Ołówek.</astl-hint></astl-select>ówek i kredki.</p>
<astl-word-bank id="bank" reuse><astl-word id="ka">ka</astl-word><astl-word id="ki">ki</astl-word></astl-word-bank>
<p>Na deser zjadłem <astl-drop id="d1" answer="ka" bank="bank"></astl-drop>wałek ciasta.</p>
</astl-page></astl-doc>`;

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
  'a float': (player) => {
    player.style.setProperty('float', 'inline-start');
    return wrap('display: flow-root', player);
  },
  "a table's cell": (player) => {
    const table = document.createElement('table');
    table.style.inlineSize = '100%';
    table.insertRow().insertCell().append(player);
    return wrap('', table);
  },
  'a wrapper in a page grid, as a page column': (player) =>
    wrap('display: grid; gap: 20px', wrap('', player), document.createElement('p')),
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
async function expectWidthInLayouts(
  source: string,
  attributes: Readonly<Record<string, string>> = {},
): Promise<void> {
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
        for (const [name, value] of Object.entries(attributes)) player.setAttribute(name, value);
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
        const canvas = player.shadowRoot?.querySelector('.canvas') as HTMLElement;
        expect(canvas.scrollWidth, `${width} px, ${name}: scrolls sideways`).toBeLessThanOrEqual(
          canvas.clientWidth,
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

  it('a view with content wider than its box (a table, an address, a picture): the player never widens past its box', async () => {
    await expectWidthInLayouts(WIDE);
  });

  it('a view with fields glued to letters and their "?": the player never widens past its box, nor scrolls sideways', async () => {
    await expectWidthInLayouts(WORDS, { 'hint-position': 'top' });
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
