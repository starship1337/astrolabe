/**
 * The cards of the editor's column that a host may place itself (`<astl-inspector>`, `<astl-issues>`, `<astl-preview>`)
 * take less padding when narrow, from their own width, and keep the width they had in any layout: a size container
 * would take none from its content in a centred flex column, a flex row, a grid column sized auto or an inline-block.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { installTokens } from '../../player/src/testing/dom.js';
import { defineAuthoringElements } from './define.js';
import { authoringFor, settle } from './testing/kit.js';
import { createTextareaAdapter } from './textarea.js';

afterEach(() => {
  document.body.replaceChildren();
  document.documentElement.style.fontSize = '';
});

const SOURCE =
  '<astl-doc lang="en"><p>She <astl-gap id="g1" answer="plays"></astl-gap> tennis.</p></astl-doc>';

function wrap(style: string, ...children: HTMLElement[]): HTMLElement {
  const box = document.createElement('div');
  box.style.cssText = style;
  box.append(...children);
  return box;
}

const LAYOUTS: Readonly<Record<string, (card: HTMLElement) => HTMLElement>> = {
  'a flex column, centred': (card) =>
    wrap('display: flex; flex-direction: column; align-items: center', card),
  'a flex row, with no width, beside an aside': (card) => {
    const aside = document.createElement('aside');
    aside.style.cssText = 'inline-size: 120px; flex: none';
    return wrap('display: flex', aside, card);
  },
  'a grid column sized auto': (card) => wrap('display: grid; grid-template-columns: auto', card),
  'a grid column sized auto, beside 1fr': (card) =>
    wrap('display: grid; grid-template-columns: auto 1fr', card, document.createElement('div')),
  'an inline-block': (card) => wrap('display: inline-block', card),
  'a block, with side margins': (card) => {
    card.style.marginInline = '40px';
    return wrap('', card);
  },
};

/** A card of `tag` with the authoring and an adapter, inside a block of `width` px holding `layout`. */
async function mount(tag: string, width: number, layout: (card: HTMLElement) => HTMLElement) {
  installTokens();
  defineAuthoringElements();
  const textarea = document.createElement('textarea');
  textarea.value = SOURCE;
  const card = document.createElement(tag) as HTMLElement & { authoring: unknown; adapter: unknown };
  card.authoring = authoringFor('en');
  card.adapter = createTextareaAdapter(textarea);
  const frame = document.createElement('div');
  frame.style.inlineSize = `${width}px`;
  frame.append(layout(card));
  document.body.append(textarea, frame);
  await settle({ elements: [card as never] });
  await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve(null))));
  return { card, frame };
}

const padding = (card: HTMLElement) => {
  const style = getComputedStyle(card.shadowRoot?.querySelector('.kit') as Element);
  return [style.paddingBlockStart, style.paddingInlineStart];
};

describe('a card of the editor column', () => {
  it('takes the width it had in the layouts hosts place it in: never none, never past its box, no observer loop', async () => {
    const loops: string[] = [];
    const onError = (event: ErrorEvent) => {
      if (event.message.includes('ResizeObserver')) loops.push(event.message);
    };
    window.addEventListener('error', onError);
    try {
      for (const tag of ['astl-inspector', 'astl-issues', 'astl-preview']) {
        for (const width of [800, 300]) {
          for (const [name, layout] of Object.entries(LAYOUTS)) {
            const { card, frame } = await mount(tag, width, layout);
            const box = card.getBoundingClientRect();
            expect(box.width, `${tag}, ${width} px, ${name}`).toBeGreaterThanOrEqual(150);
            expect(box.right, `${tag}, ${width} px, ${name}`).toBeLessThanOrEqual(
              frame.getBoundingClientRect().right + 0.5,
            );
            document.body.replaceChildren();
          }
        }
      }
    } finally {
      window.removeEventListener('error', onError);
    }
    expect(loops).toEqual([]);
  });

  it('takes less padding when narrow, in two steps, from its own width in the root font size', async () => {
    for (const tag of ['astl-inspector', 'astl-issues', 'astl-preview']) {
      // A 390 px phone's column (358 px, 22.4rem) keeps its padding; 20rem and under, 0.5rem; 13rem and under, 0.25rem at its sides.
      for (const [width, expected] of [
        [358, ['16px', '16px']],
        [320, ['8px', '8px']],
        [208, ['8px', '4px']],
      ] as const) {
        const { card } = await mount(tag, width, (box) => wrap('', box));
        expect(padding(card), `${tag}, ${width} px`).toEqual(expected);
        document.body.replaceChildren();
      }
      // The same column at 200% text: the second step, also when the text size changes after it is shown.
      const { card } = await mount(tag, 358, (box) => wrap('', box));
      document.documentElement.style.fontSize = '200%';
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve(null))));
      expect(padding(card), `${tag}, 358 px at 200%`).toEqual(['16px', '8px']);
      document.documentElement.style.fontSize = '';
      document.body.replaceChildren();
    }
  });
});
