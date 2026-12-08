/**
 * Turning to a page lays out what is on it with no ResizeObserver loop, at a desktop's width and a phone's: a true or
 * false (wide at 36rem or more), a picture to drag labels onto (its fields on the picture or in a list), a match with
 * lines (narrow at 30rem or less). Each changed its layout inside its own observer's delivery when its page was shown;
 * the player's height changed there, which the player's own observers of its width (the contents, the book's view)
 * follow, and the browser skipped those and reported a loop on window, which a host's error monitoring catches. A
 * player shown from hidden follows its width the same way.
 */
import { PRACTICE_POLICY } from '@astl/core';
import { type AstlPlayer, definePlayer } from '@astl/player';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { choiceElement } from '../../../components/src/choice/element.js';
import { imageDropElement } from '../../../components/src/image-drop/element.js';
import { matchElement } from '../../../components/src/match/element.js';
import { CONFORMANCE_SALT, conformanceEngine, getFixture } from '../../../components/src/testing/fixtures.js';
import { trueFalseElement } from '../../../components/src/true-false/element.js';
import { localChecker } from '../../../engine/src/checker.js';

beforeAll(() => {
  definePlayer({ elements: [choiceElement, trueFalseElement, imageDropElement, matchElement] });
});

afterEach(() => {
  document.body.replaceChildren();
});

const engine = conformanceEngine();

/** A fixture's element, out of its document. */
const element = (id: string, tag: string) => {
  const found = getFixture(id).source.match(new RegExp(`<${tag}[\\s\\S]*</${tag}>`));
  if (found === null) throw new Error(`no ${tag} in ${id}`);
  return found[0];
};

const SOURCE = `<astl-doc lang="en">
<astl-page id="page-start" label="Start"><astl-choice id="q1"><astl-prompt>Which sentence is right?</astl-prompt><astl-option id="a" correct>He goes to school every day.</astl-option><astl-option id="b">He go to school every day.</astl-option></astl-choice></astl-page>
<astl-page id="page-statements" label="True or false">${element('true-false/true-false-basic', 'astl-true-false')}</astl-page>
<astl-page id="page-drop" label="Planets">${element('image-drop/image-drop-crowded', 'astl-image-drop')}</astl-page>
<astl-page id="page-match" label="Trades">${element('match/match-lines-long-words', 'astl-match')}</astl-page>
</astl-doc>`;

/** The player in a box, as a host page gives it. */
async function mount(box: HTMLElement): Promise<AstlPlayer> {
  const compiled = await engine.compile(SOURCE, { salt: CONFORMANCE_SALT });
  if (!compiled.ok) throw new Error(JSON.stringify(compiled.issues));
  const player = document.createElement('astl-player');
  player.setAttribute('locale', 'en');
  box.append(player);
  document.body.append(box);
  const checker = localChecker(engine, compiled.key, PRACTICE_POLICY);
  await player.load({ view: compiled.view, policy: PRACTICE_POLICY, checker, snapshot: null });
  await player.updateComplete;
  return player;
}

const frames = (n = 2) =>
  new Promise<void>((resolve) => {
    const next = (left: number) => (left === 0 ? resolve() : requestAnimationFrame(() => next(left - 1)));
    next(n);
  });

/** The loops reported on window while `run` runs. */
async function loopsDuring(run: () => Promise<void>): Promise<string[]> {
  const loops: string[] = [];
  const onError = (event: ErrorEvent) => {
    if (event.message.includes('ResizeObserver')) loops.push(event.message);
  };
  window.addEventListener('error', onError);
  try {
    await run();
  } finally {
    window.removeEventListener('error', onError);
  }
  return loops;
}

describe('a page turned to', () => {
  for (const [width, height] of [
    [1280, 900],
    [390, 844],
  ] as const) {
    it(`lays out a true or false, a picture to drag onto and a match with lines with no ResizeObserver loop at ${width} px`, async () => {
      await page.viewport(width, height);
      const player = await mount(document.createElement('div'));
      await frames(3);
      const shown: string[] = [];
      const loops = await loopsDuring(async () => {
        for (const index of [1, 2, 3, 0, 1]) {
          await player.goTo(index);
          await frames(4);
          const visible = [
            ...(player.shadowRoot as ShadowRoot).querySelectorAll<HTMLElement>('astl-page'),
          ].find((one) => !one.hidden);
          shown.push(visible?.getAttribute('label') ?? '');
        }
      });
      expect(shown).toEqual(['True or false', 'Planets', 'Trades', 'Start', 'True or false']);
      expect(loops).toEqual([]);
      // Each laid out for its width once shown: the true or false wide on a desktop, the match narrow on a phone.
      const root = player.shadowRoot as ShadowRoot;
      const wide = root.querySelector('astl-true-false')?.shadowRoot?.querySelector('.statements[data-wide]');
      expect(wide !== null && wide !== undefined).toBe(width === 1280);
      const narrow = root.querySelector('astl-match')?.shadowRoot?.querySelector('.board[data-narrow]');
      expect(narrow !== null && narrow !== undefined).toBe(width === 390);
    });
  }
});

describe('a player shown from hidden', () => {
  it('follows its width with no ResizeObserver loop, at a phone width and a desktop one', async () => {
    await page.viewport(1280, 900);
    for (const width of ['360px', '1000px']) {
      const box = document.createElement('div');
      box.style.inlineSize = width;
      box.style.display = 'none';
      const player = await mount(box);
      await frames(2);
      const loops = await loopsDuring(async () => {
        box.style.removeProperty('display');
        await frames(4);
        await player.goTo(1);
        await frames(4);
      });
      expect(loops, width).toEqual([]);
      box.remove();
    }
  });
});
