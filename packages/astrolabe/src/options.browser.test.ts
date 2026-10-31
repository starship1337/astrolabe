/** `@astrolabe/astrolabe/player` with options: each option replaces its default and is never merged with it. */
import { afterEach, expect, it } from 'vitest';
import { gapElement } from '../../components/src/gap/element.js';
import { tokens } from '../../tokens/src/index.js';
import { createSourceCompiler } from './engine.js';
import { type AstlPlayer, definePlayer } from './player.js';

const SOURCE = `<astl-doc lang="pl" style-template="notebook">
  <p>Lis to <astl-gap id="g1" answer="ssak"></astl-gap>.</p>
  <astl-choice id="q1">
    <astl-prompt>Kto pływa?</astl-prompt>
    <astl-option id="a" correct>Pstrąg</astl-option>
    <astl-option id="b">Kret</astl-option>
  </astl-choice>
</astl-doc>`;

afterEach(() => {
  document.body.replaceChildren();
});

it('registers only the elements and looks it is given', async () => {
  definePlayer({ elements: [gapElement], styleTemplates: [], compileSource: createSourceCompiler() });
  const holder = document.createElement('div');
  holder.innerHTML = `<astl-player locale="pl" theme="light">${SOURCE}</astl-player>`;
  const player = holder.querySelector('astl-player') as AstlPlayer;
  const ready = new Promise((resolve) => player.addEventListener('astl-ready', resolve, { once: true }));
  document.body.append(holder);
  await ready;
  await player.updateComplete;
  const root = player.shadowRoot as ShadowRoot;
  expect(root.querySelector('.canvas astl-gap')).toBeInstanceOf(gapElement.element);
  // No choice element: the question becomes the "unsupported" notice.
  expect(customElements.get('astl-choice')).toBeUndefined();
  expect(root.querySelectorAll('.canvas [role="note"]')).toHaveLength(1);
  // No built-in looks: the document's notebook look is unknown here, so the base tokens stay.
  const canvas = getComputedStyle(root.querySelector('.root') as Element)
    .getPropertyValue('--astl-canvas')
    .trim();
  expect(canvas).toBe(tokens.themes.light.canvas);
});
