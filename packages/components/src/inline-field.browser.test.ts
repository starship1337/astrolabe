/**
 * A field in running text with letters after it in its word: given the end of its word (`wordEnd`), a gap and a select
 * draw their verdict and solution there, hidden from screen readers, and keep the words those read (the control's
 * description) in their own shadow root, visually hidden; without it they draw them right after the control.
 */
import { createI18n, type ElementContext, type MessageCatalog } from '@astl/core';
import { playerMessages } from '@astl/player';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { GapElement } from './gap/element.js';
import { gapManifest } from './gap/manifest.js';
import { gapUiMessages } from './gap/ui-messages.js';
import type { InlineFieldElement } from './inline-field.js';
import { SelectElement } from './select/element.js';
import { selectManifest } from './select/manifest.js';
import { selectUiMessages } from './select/ui-messages.js';

const GAP = 'kd3fqwertyuiopas';
const SELECT = 'kq7lqwertyuiopas';

beforeAll(() => {
  customElements.define(gapManifest.tag, GapElement);
  customElements.define(selectManifest.tag, SelectElement);
});

afterEach(() => {
  document.body.replaceChildren();
});

function polish(namespace: string, catalogs: readonly MessageCatalog[]): ElementContext {
  const i18n = createI18n({ catalogs: [...playerMessages, ...catalogs] });
  return {
    locale: 'pl',
    t: (key, params) => {
      const own = i18n.t('pl', namespace, key, params);
      return own === key ? i18n.t('pl', 'astl.player', key, params) : own;
    },
    announce: () => {},
    number: 1,
    seed: null,
  };
}

/** `markup` in a paragraph, its field given the paragraph's empty span as the end of its word when `atEnd`. */
async function mount(
  markup: string,
  context: ElementContext,
  atEnd: boolean,
): Promise<{ field: InlineFieldElement; end: HTMLElement }> {
  const line = document.createElement('p');
  line.lang = 'pl';
  line.innerHTML = markup;
  const field = line.querySelector('astl-gap, astl-select') as InlineFieldElement;
  const end = line.querySelector('span') as HTMLElement;
  if (atEnd) field.wordEnd = end;
  field.attach(context);
  document.body.append(line);
  await field.updateComplete;
  return { field, end };
}

const shown = (root: ShadowRoot | null | undefined, part: string) =>
  [...(root?.querySelectorAll(`[part~="${part}"]`) ?? [])].filter((el) => el.closest('.astl-vh') === null);

describe('a field given the end of its word', () => {
  for (const [name, markup, context, id, answer] of [
    [
      'a gap',
      `bia<astl-gap id="${GAP}" size="2"></astl-gap>e<span></span>`,
      polish('astl.gap', gapUiMessages),
      GAP,
      'ł',
    ],
    [
      'a select',
      `bia<astl-select id="${SELECT}"><astl-option id="ly">ł</astl-option><astl-option id="el">l</astl-option></astl-select>e<span></span>`,
      polish('astl.select', selectUiMessages),
      SELECT,
      'ł',
    ],
  ] as const) {
    it(`${name}: draws its verdict and solution there, hidden from screen readers, their words kept on its control`, async () => {
      const { field, end } = await mount(markup, context, true);
      field.feedback = { slots: { [id]: 'incorrect' }, group: 'incorrect' };
      field.solution = { [id]: name === 'a gap' ? answer : 'ly' };
      await field.updateComplete;
      const drawing = end.shadowRoot?.firstElementChild as HTMLElement;
      expect(drawing.getAttribute('aria-hidden')).toBe('true');
      expect(shown(end.shadowRoot, 'verdict')).toHaveLength(1);
      expect(shown(end.shadowRoot, 'solution').map((el) => el.textContent?.includes(answer))).toEqual([true]);
      // In the field nothing shows after its control; screen readers get the same words as ever.
      expect(shown(field.shadowRoot, 'verdict')).toHaveLength(0);
      expect(shown(field.shadowRoot, 'solution')).toHaveLength(0);
      const control = field.shadowRoot?.querySelector('[aria-describedby]') as HTMLElement;
      expect(control.getAttribute('aria-describedby')).toBe('verdict solution');
      expect(field.shadowRoot?.getElementById('verdict')?.textContent?.trim()).toBe('Jeszcze nie');
      expect(field.shadowRoot?.getElementById('solution')?.textContent).toContain(
        `Poprawna odpowiedź: ${answer}`,
      );
      // Cleared (the student changed the answer): nothing is drawn there any more.
      field.feedback = null;
      field.solution = null;
      await field.updateComplete;
      expect(end.shadowRoot?.textContent?.trim()).toBe('');
    });

    it(`${name}: without it, draws them right after its control, as ever`, async () => {
      const { field, end } = await mount(markup, context, false);
      field.feedback = { slots: { [id]: 'incorrect' }, group: 'incorrect' };
      await field.updateComplete;
      expect(end.shadowRoot).toBeNull();
      expect(shown(field.shadowRoot, 'verdict')).toHaveLength(1);
    });
  }
});
