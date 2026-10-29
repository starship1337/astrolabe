import {
  type ChangeDetail,
  compareCatalogs,
  createI18n,
  type ElementContext,
  type MessageCatalog,
  PlayerEvent,
} from '@astrolabe/core';
import { playerMessages } from '@astrolabe/player';
import axe from 'axe-core';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { describeElementMatrix, GAP_DATASETS, installTokens } from '../../../player/src/testing/index.js';
import { GapElement, gapElement } from './element.js';
import { gapManifest } from './manifest.js';
import { gapMessages } from './messages.js';

const ID = 'kd3fqwertyuiopas';

beforeAll(() => {
  customElements.define(gapManifest.tag, GapElement);
});

afterEach(() => {
  document.body.replaceChildren();
});

function polish(overrides: Partial<ElementContext> = {}): ElementContext {
  const i18n = createI18n({ catalogs: [...playerMessages, ...gapMessages] });
  return {
    locale: 'pl',
    t: (key, params) => {
      const own = i18n.t('pl', 'astl.gap', key, params);
      return own === key ? i18n.t('pl', 'astl.player', key, params) : own;
    },
    announce: () => {},
    number: 1,
    seed: null,
    ...overrides,
  };
}

async function mount(markup: string, context?: ElementContext): Promise<GapElement> {
  const host = document.createElement('p');
  host.lang = 'pl';
  host.innerHTML = markup;
  const gap = host.querySelector('astl-gap') as GapElement;
  if (context) gap.attach(context);
  document.body.append(host);
  await gap.updateComplete;
  return gap;
}

// The text field: an <input> while editable, a <textarea readonly> when locked (both are part "input").
const inputOf = (gap: GapElement) => gap.shadowRoot?.querySelector('[part~="input"]') as HTMLInputElement;

function changes(gap: GapElement): ChangeDetail[] {
  const seen: ChangeDetail[] = [];
  gap.addEventListener(PlayerEvent.change, (e) => seen.push((e as CustomEvent<ChangeDetail>).detail));
  return seen;
}

describe('astl-gap', () => {
  it('renders an input in running text with the content language and no typing aids', async () => {
    const gap = await mount(`Lis to <astl-gap id="${ID}" v="1" size="8"></astl-gap>.`);
    const input = inputOf(gap);
    // Inline: part of the sentence, so widths refer to the line and a following full stop stays attached.
    expect(getComputedStyle(gap).display).toBe('inline');
    expect(input.type).toBe('text');
    expect(input.size).toBe(8);
    expect(input.lang).toBe('pl');
    expect(input.getAttribute('spellcheck')).toBe('false');
    expect(input.getAttribute('autocomplete')).toBe('off');
    expect(input.getAttribute('autocapitalize')).toBe('off');
    expect(input.getAttribute('autocorrect')).toBe('off');
    expect(input.hasAttribute('inputmode')).toBe(false);
    expect(gap.slotIds).toEqual([ID]);
    // Without a player: the default English context.
    expect(input.getAttribute('aria-label')).toBe('Gap');
  });

  it('uses a decimal keyboard for number gaps and the numbered label from the context', async () => {
    const gap = await mount(`<astl-gap id="${ID}" v="1" type="number"></astl-gap>`, polish({ number: 3 }));
    const input = inputOf(gap);
    expect(input.inputMode).toBe('decimal');
    expect(input.getAttribute('aria-label')).toBe('Luka 3');
    gap.attach(polish({ number: 0 }));
    await gap.updateComplete;
    expect(input.getAttribute('aria-label')).toBe('Luka');
  });

  it('takes keyboard input and reports every change', async () => {
    const gap = await mount(`<astl-gap id="${ID}" v="1"></astl-gap>`, polish());
    const seen = changes(gap);
    await userEvent.tab();
    expect(gap.shadowRoot?.activeElement).toBe(inputOf(gap));
    await userEvent.keyboard('ssak');
    expect(inputOf(gap).value).toBe('ssak');
    expect(seen.at(-1)).toEqual({ answers: { [ID]: 'ssak' } });
    expect(seen).toHaveLength(4);
    expect(gap.getAnswers()).toEqual({ [ID]: 'ssak' });
    expect(gap.units()).toEqual({ answered: 1, total: 1 });
    await userEvent.keyboard('{Backspace>4/}');
    expect(seen.at(-1)).toEqual({ answers: { [ID]: '' } });
    expect(gap.getAnswers()).toEqual({});
    expect(gap.units()).toEqual({ answered: 0, total: 1 });
  });

  it('sets answers without change events and ignores other slots', async () => {
    const gap = await mount(`<astl-gap id="${ID}" v="1"></astl-gap>`, polish());
    const seen = changes(gap);
    gap.setAnswers({ [ID]: 'kot', kother0000000000: 'x' });
    await gap.updateComplete;
    expect(inputOf(gap).value).toBe('kot');
    gap.setAnswers({ kother0000000000: 'y' });
    await gap.updateComplete;
    expect(inputOf(gap).value).toBe('kot');
    gap.setAnswers({ [ID]: '' });
    await gap.updateComplete;
    expect(inputOf(gap).value).toBe('');
    expect(seen).toEqual([]);
  });

  it('shows verdicts with icon, hidden word and border style, and clears its own verdict on edit', async () => {
    const gap = await mount(`<astl-gap id="${ID}" v="1"></astl-gap>`, polish());
    gap.setAnswers({ [ID]: 'ryba' });
    gap.feedback = { slots: { [ID]: 'incorrect' }, group: 'incorrect' };
    await gap.updateComplete;
    const input = inputOf(gap);
    const root = gap.shadowRoot as ShadowRoot;
    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(input.getAttribute('aria-describedby')).toBe('verdict');
    const word = root.getElementById('verdict') as HTMLElement;
    expect(word.textContent).toBe('Jeszcze nie');
    expect(word.classList.contains('astl-vh')).toBe(true);
    expect(root.querySelector('[part="verdict"] svg')).not.toBeNull();
    expect(getComputedStyle(input).borderBlockStartStyle).toBe('dashed');

    gap.feedback = { slots: { [ID]: 'correct' }, group: 'correct' };
    await gap.updateComplete;
    expect(input.hasAttribute('aria-invalid')).toBe(false);
    expect(root.getElementById('verdict')?.textContent).toBe('Dobrze');
    expect(getComputedStyle(input).borderBlockStartStyle).toBe('solid');

    input.focus();
    await userEvent.keyboard('y');
    await gap.updateComplete;
    expect(gap.feedback).toEqual({ slots: {}, group: null });
    expect(root.getElementById('verdict')).toBeNull();
    expect(input.hasAttribute('aria-describedby')).toBe(false);
  });

  it('falls back to the group verdict for an empty gap', async () => {
    const gap = await mount(`<astl-gap id="${ID}" v="1"></astl-gap>`, polish());
    gap.feedback = { slots: {}, group: 'empty' };
    await gap.updateComplete;
    expect(gap.shadowRoot?.getElementById('verdict')?.textContent).toBe('Brak odpowiedzi');
    expect(getComputedStyle(inputOf(gap)).borderBlockStartStyle).toBe('dotted');
  });

  it('shows the solution next to the input, described for screen readers', async () => {
    const gap = await mount(`<astl-gap id="${ID}" v="1"></astl-gap>`, polish());
    gap.setAnswers({ [ID]: 'ryba' });
    gap.feedback = { slots: { [ID]: 'incorrect' }, group: 'incorrect' };
    gap.solution = { [ID]: 'ssak' };
    await gap.updateComplete;
    const root = gap.shadowRoot as ShadowRoot;
    const solution = root.getElementById('solution') as HTMLElement;
    expect(solution.getAttribute('part')).toBe('solution');
    expect(solution.querySelector('[aria-hidden="true"]')?.textContent).toBe('ssak');
    expect(solution.querySelector('.astl-vh')?.textContent).toBe('Poprawna odpowiedź: ssak');
    expect(inputOf(gap).getAttribute('aria-describedby')).toBe('verdict solution');
    const parts = [...root.querySelectorAll('[part]')].map((el) => el.getAttribute('part'));
    expect(new Set(parts)).toEqual(new Set(gapManifest.cssParts));
  });

  it('is read-only when disabled', async () => {
    const gap = await mount(`<astl-gap id="${ID}" v="1"></astl-gap>`, polish());
    gap.setAnswers({ [ID]: 'kot' });
    gap.disabled = true;
    await gap.updateComplete;
    const seen = changes(gap);
    const input = inputOf(gap);
    expect(input.readOnly).toBe(true);
    await userEvent.tab();
    expect(gap.shadowRoot?.activeElement).toBe(input);
    await userEvent.keyboard('x');
    expect(input.value).toBe('kot');
    expect(seen).toEqual([]);
  });

  it('has no serious accessibility violations', async () => {
    const gap = await mount(`Lis to <astl-gap id="${ID}" v="1"></astl-gap>.`, polish());
    gap.setAnswers({ [ID]: 'ryba' });
    gap.feedback = { slots: { [ID]: 'incorrect' }, group: 'incorrect' };
    gap.solution = { [ID]: 'ssak' };
    await gap.updateComplete;
    const results = await axe.run(document.body, { resultTypes: ['violations'] });
    const serious = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
    expect(serious.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
  });

  it('registers with its manifest and complete catalogs', () => {
    expect(gapElement).toEqual({ manifest: gapManifest, element: GapElement, messages: gapMessages });
    const [en, pl] = gapMessages as [MessageCatalog, MessageCatalog];
    expect(compareCatalogs(en, pl)).toEqual([]);
  });
});

describe('astl-gap width', () => {
  const width = (el: Element) => el.getBoundingClientRect().width;

  it('keeps its size while a short answer is typed and grows so a longer one is never cut off', async () => {
    installTokens();
    const gap = await mount(`<astl-gap id="${ID}" v="1" size="4"></astl-gap>`, polish());
    const input = inputOf(gap);
    const rest = width(input);
    input.focus();
    await userEvent.keyboard('ab');
    expect(width(input)).toBe(rest);
    await userEvent.keyboard('{Backspace>2/}pstrąg');
    expect(input.value).toBe('pstrąg');
    expect(input.scrollWidth).toBeLessThanOrEqual(input.clientWidth);
    expect(width(input)).toBeGreaterThan(rest);
  });

  it('grows up to 40 characters and never past the line', async () => {
    installTokens();
    const forty = width(inputOf(await mount(`<astl-gap id="${ID}" v="1" size="40"></astl-gap>`, polish())));
    document.body.replaceChildren();
    const gap = await mount(`<astl-gap id="${ID}" v="1" size="4"></astl-gap>`, polish());
    gap.setAnswers({ [ID]: '0'.repeat(80) });
    await gap.updateComplete;
    expect(width(inputOf(gap))).toBeLessThanOrEqual(forty + 1);
    const line = gap.parentElement as HTMLElement;
    line.style.inlineSize = '200px';
    expect(width(gap)).toBeLessThanOrEqual(200);
    expect(line.scrollWidth).toBeLessThanOrEqual(line.clientWidth);
  });

  it('falls back to a size attribute that follows the answer without field-sizing support', async () => {
    installTokens();
    const supports = vi.spyOn(CSS, 'supports').mockReturnValue(false);
    const gap = await mount(`<astl-gap id="${ID}" v="1" size="4"></astl-gap>`, polish());
    supports.mockRestore();
    const input = inputOf(gap);
    expect([input.classList.contains('fit'), input.size]).toEqual([false, 4]);
    input.focus();
    await userEvent.keyboard('pstrąg');
    expect(input.size).toBe(7);
    expect(input.scrollWidth).toBeLessThanOrEqual(input.clientWidth);
    gap.setAnswers({ [ID]: 'x'.repeat(80) });
    await gap.updateComplete;
    expect(input.size).toBe(40);
  });
});

describe('astl-gap variants', () => {
  const width = (el: Element) => el.getBoundingClientRect().width;

  it('resizable grows past 40 characters up to the line, and never gets narrower than its size', async () => {
    installTokens();
    const forty = await mount(`<astl-gap id="${ID}" v="1" size="40"></astl-gap>`, polish());
    (forty.parentElement as HTMLElement).style.inlineSize = '900px';
    const cap = width(inputOf(forty));
    document.body.replaceChildren();
    const gap = await mount(`<astl-gap id="${ID}" v="1" size="8" variant="resizable"></astl-gap>`, polish());
    const line = gap.parentElement as HTMLElement;
    line.style.inlineSize = '900px';
    const rest = width(inputOf(gap));
    gap.setAnswers({ [ID]: 'the quick brown fox jumps over the lazy dog and runs away' });
    await gap.updateComplete;
    expect(width(inputOf(gap))).toBeGreaterThan(cap + 1);
    expect(inputOf(gap).scrollWidth).toBeLessThanOrEqual(inputOf(gap).clientWidth);
    gap.setAnswers({ [ID]: 'x'.repeat(200) });
    await gap.updateComplete;
    expect(width(gap)).toBeLessThanOrEqual(900);
    line.style.inlineSize = '200px';
    expect(width(gap)).toBeLessThanOrEqual(200);
    expect(line.scrollWidth).toBeLessThanOrEqual(line.clientWidth);
    gap.setAnswers({ [ID]: 'a' });
    line.style.inlineSize = '900px';
    await gap.updateComplete;
    expect(width(inputOf(gap))).toBe(rest);
  });

  it('inline (the default, also when unknown) stops at 40 characters', async () => {
    installTokens();
    const widths: number[] = [];
    for (const variant of ['', ' variant="inline"', ' variant="fancy"']) {
      document.body.replaceChildren();
      const gap = await mount(`<astl-gap id="${ID}" v="1" size="8"${variant}></astl-gap>`, polish());
      (gap.parentElement as HTMLElement).style.inlineSize = '900px';
      gap.setAnswers({ [ID]: 'x'.repeat(200) });
      await gap.updateComplete;
      widths.push(width(inputOf(gap)));
    }
    expect(new Set(widths).size).toBe(1);
  });

  it('resizable without field-sizing shows a long locked answer in full, on as many rows as it needs', async () => {
    installTokens();
    const supports = vi.spyOn(CSS, 'supports').mockReturnValue(false);
    const gap = await mount(`<astl-gap id="${ID}" v="1" size="8" variant="resizable"></astl-gap>`, polish());
    supports.mockRestore();
    (gap.parentElement as HTMLElement).style.inlineSize = '900px';
    gap.setAnswers({
      [ID]: 'the quick brown fox jumps over the lazy dog, then naps in the warm afternoon sun',
    });
    gap.disabled = true;
    await gap.updateComplete;
    const field = inputOf(gap) as unknown as HTMLTextAreaElement;
    expect([field.localName, field.cols, field.rows]).toEqual(['textarea', 40, 2]);
    expect(field.scrollHeight).toBeLessThanOrEqual(field.clientHeight + 1);
  });

  it('resizable falls back to a size that follows the answer past 40 without field-sizing support', async () => {
    installTokens();
    const supports = vi.spyOn(CSS, 'supports').mockReturnValue(false);
    const gap = await mount(`<astl-gap id="${ID}" v="1" size="4" variant="resizable"></astl-gap>`, polish());
    supports.mockRestore();
    gap.setAnswers({ [ID]: 'x'.repeat(80) });
    await gap.updateComplete;
    expect(inputOf(gap).size).toBe(81);
  });
});

describe('astl-gap locked answers and solutions', () => {
  it('shows a locked answer written on a line, in full and wrapped, not as a box to type in', async () => {
    installTokens();
    const gap = await mount(`<astl-gap id="${ID}" v="1" size="4"></astl-gap>`, polish());
    const line = gap.parentElement as HTMLElement;
    line.style.inlineSize = '200px';
    gap.setAnswers({ [ID]: 'the quick brown fox jumps over the lazy dog' });
    gap.disabled = true;
    await gap.updateComplete;
    const field = inputOf(gap);
    expect([field.localName, field.readOnly, field.value]).toEqual([
      'textarea',
      true,
      'the quick brown fox jumps over the lazy dog',
    ]);
    const style = getComputedStyle(field);
    expect([style.borderInlineStartColor, style.backgroundColor, style.borderBlockEndStyle]).toEqual([
      'rgba(0, 0, 0, 0)',
      'rgba(0, 0, 0, 0)',
      'solid',
    ]);
    expect(field.scrollWidth).toBeLessThanOrEqual(field.clientWidth);
    expect(field.scrollHeight).toBeLessThanOrEqual(field.clientHeight + 1);
    expect(field.getBoundingClientRect().width).toBeLessThanOrEqual(200);
    expect(line.scrollWidth).toBeLessThanOrEqual(line.clientWidth);
  });

  it('shows the solution for a wrong or empty answer, never next to a correct one', async () => {
    const gap = await mount(`<astl-gap id="${ID}" v="1"></astl-gap>`, polish());
    const solution = () =>
      gap.shadowRoot?.querySelector('[part~="solution"] [aria-hidden="true"]')?.textContent;
    gap.solution = { [ID]: 'ssak' };
    gap.setAnswers({ [ID]: 'ssak' });
    gap.feedback = { slots: { [ID]: 'correct' }, group: 'correct' };
    await gap.updateComplete;
    expect(solution()).toBeUndefined();
    gap.setAnswers({ [ID]: 'ryba' });
    gap.feedback = { slots: { [ID]: 'incorrect' }, group: 'incorrect' };
    await gap.updateComplete;
    expect(solution()).toBe('ssak');
    gap.setAnswers({ [ID]: '' });
    gap.feedback = { slots: {}, group: 'empty' };
    await gap.updateComplete;
    expect(solution()).toBe('ssak');
  });
});

describe('table-driven: datasets x states x themes, pl and en', () => {
  describeElementMatrix([gapElement], GAP_DATASETS);
});
