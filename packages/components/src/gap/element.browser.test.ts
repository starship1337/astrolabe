import {
  type ChangeDetail,
  compareCatalogs,
  createI18n,
  type ElementContext,
  type MessageCatalog,
  PlayerEvent,
} from '@astl/core';
import { playerMessages } from '@astl/player';
import axe from 'axe-core';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { describeElementMatrix, GAP_DATASETS, installTokens } from '../../../player/src/testing/index.js';
import { GapElement, gapElement } from './element.js';
import { gapManifest } from './manifest.js';
import { gapUiMessages } from './ui-messages.js';

const ID = 'kd3fqwertyuiopas';

/** The parts of fraction and formula gaps (answers.browser.test.ts checks them there). */
const TYPED_PARTS = new Set([
  'fraction',
  'numerator',
  'denominator',
  'whole',
  'bar',
  'formula',
  'panel',
  'preview',
  'tabs',
  'tab',
  'palette',
  'key',
]);

beforeAll(() => {
  customElements.define(gapManifest.tag, GapElement);
});

afterEach(() => {
  document.body.replaceChildren();
});

function polish(overrides: Partial<ElementContext> = {}): ElementContext {
  const i18n = createI18n({ catalogs: [...playerMessages, ...gapUiMessages] });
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
    expect(solution.querySelector(':scope > span[aria-hidden="true"]')?.textContent).toBe('ssak');
    expect(solution.querySelector('.astl-vh')?.textContent).toBe('Poprawna odpowiedź: ssak');
    expect(inputOf(gap).getAttribute('aria-describedby')).toBe('verdict solution');
    const parts = [...root.querySelectorAll('[part]')].map((el) => el.getAttribute('part'));
    // The boxes' parts are for variant="boxes" alone, the example's for a worked example, and the fraction's and the
    // formula field's for those types.
    expect(new Set(parts)).toEqual(
      new Set(
        gapManifest.cssParts.filter(
          (part) => !part.startsWith('box') && part !== 'example' && !TYPED_PARTS.has(part),
        ),
      ),
    );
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
    expect(gapElement).toEqual({ manifest: gapManifest, element: GapElement, messages: gapUiMessages });
    const [en, pl] = gapUiMessages as [MessageCatalog, MessageCatalog];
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

  it.each([
    ['in a line of text', 'display: inline-block'],
    ['at a side', 'float: right'],
  ])(
    'Given a field in a block as wide as its content, %s, Then it has its own size there, less only where that block has no room for it, and grows up to its line',
    async (_, place) => {
      installTokens();
      const field = `<astl-gap id="${ID}" v="1" size="24"></astl-gap>`;
      const alone = await mount(field, polish());
      (alone.parentElement as HTMLElement).className = 'astl-test-canvas';
      const whole = width(inputOf(alone));
      document.body.replaceChildren();
      const gap = await mount(
        `Tak: <span style="${place}; box-sizing: border-box; max-inline-size: 100%; padding: 4px 12px">to ${field}!</span>`,
        polish(),
      );
      const block = gap.parentElement as HTMLElement;
      const host = block.parentElement as HTMLElement;
      host.className = 'astl-test-canvas';
      const resize = async (line: number) => {
        host.style.inlineSize = `${line}px`;
        for (let i = 0; i < 4; i++) await new Promise((resolve) => requestAnimationFrame(resolve));
        const [input, box, page] = [inputOf(gap), block, host].map((el) => el.getBoundingClientRect()) as [
          DOMRect,
          DOMRect,
          DOMRect,
        ];
        expect(input.right, `${line} px`).toBeLessThan(box.right - 12);
        expect(box.right, `${line} px`).toBeLessThanOrEqual(page.right + 0.5);
        return { field: input.width, lines: Math.round((box.height - 8) / input.height), block: box.width };
      };
      for (const line of [600, 200, 600]) {
        const { field, lines, block } = await resize(line);
        if (line === 600) expect([Math.round(field), lines]).toEqual([Math.round(whole), 1]);
        else expect(field).toBeGreaterThan(0.75 * block);
      }
      gap.setAnswers({ [ID]: 'x'.repeat(60) });
      await gap.updateComplete;
      const long = await resize(480);
      expect(long.field).toBeGreaterThan(whole + 20);
    },
  );

  it('Given a field in a box that is at a side on a wide page alone, When the page gets wide, Then the field has its own size there too', async () => {
    installTokens();
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(
      '.wide-only { container-type: inline-size } @container (inline-size > 400px) { .wide-only span { float: right } }',
    );
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
    try {
      const field = `<astl-gap id="${ID}" v="1" size="24"></astl-gap>`;
      const gap = await mount(`<span>Tak: ${field}!</span> obok`, polish());
      const host = gap.closest('p') as HTMLElement;
      host.className = 'astl-test-canvas wide-only';
      const resize = async (line: number) => {
        host.style.inlineSize = `${line}px`;
        for (let i = 0; i < 4; i++) await new Promise((resolve) => requestAnimationFrame(resolve));
        return Math.round(width(inputOf(gap)));
      };
      const alone = await resize(390);
      expect(getComputedStyle(gap.parentElement as HTMLElement).float).toBe('none');
      expect(await resize(700)).toBe(alone);
      expect(getComputedStyle(gap.parentElement as HTMLElement).float).toBe('right');
      expect(await resize(390)).toBe(alone);
    } finally {
      document.adoptedStyleSheets = document.adoptedStyleSheets.filter((one) => one !== sheet);
    }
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
      gap.shadowRoot?.querySelector('[part~="solution"] > span[aria-hidden="true"]')?.textContent;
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

describe('astl-gap boxes', () => {
  const boxesOf = (gap: GapElement) => [...(gap.shadowRoot?.querySelectorAll<HTMLElement>('.box') ?? [])];
  const letters = (gap: GapElement) => boxesOf(gap).map((box) => box.textContent?.trim() ?? '');
  const caretBox = (gap: GapElement) => {
    const at = gap.shadowRoot?.querySelector('.at .box') as HTMLElement | null;
    return at === null ? boxesOf(gap).length : Number(at.dataset.index);
  };
  /** A box gap in a paragraph of `width` px, focused by the keyboard. */
  async function boxed(attributes: string, width = 600, context = polish()): Promise<GapElement> {
    installTokens();
    const gap = await mount(
      `Najbliżej Słońca krąży <astl-gap id="${ID}" v="1" variant="boxes" ${attributes}></astl-gap>.`,
      context,
    );
    const host = gap.parentElement as HTMLElement;
    host.className = 'astl-test-canvas';
    host.style.inlineSize = `${width}px`;
    await gap.updateComplete;
    return gap;
  }
  async function focusIn(gap: GapElement) {
    inputOf(gap).focus();
    await gap.updateComplete;
  }
  /** Where an element is, to a tenth of a pixel: the field carries the focus ring, so it must cover its box. */
  const edges = (el: HTMLElement) => {
    const { left, top, right, bottom } = el.getBoundingClientRect();
    return [left, top, right, bottom].map((n) => Math.round(n * 10) / 10);
  };
  // A resize reaches the boxes a frame after the observer reports it: two frames.
  const settle = async (gap: GapElement) => {
    await gap.updateComplete;
    for (let frame = 0; frame < 2; frame++) await new Promise((resolve) => requestAnimationFrame(resolve));
    await gap.updateComplete;
  };

  it('shows one box per character from the view, and one text field named as the gap, the boxes hidden from it', async () => {
    const gap = await boxed('size="8" boxes="7"');
    expect(boxesOf(gap)).toHaveLength(7);
    expect(boxesOf(gap).every((box) => box.getAttribute('aria-hidden') === 'true')).toBe(true);
    const fields = gap.shadowRoot?.querySelectorAll('input, textarea') ?? [];
    expect(fields).toHaveLength(1);
    const input = inputOf(gap);
    expect(input.getAttribute('aria-label')).toBe('Luka 1');
    expect(input.getAttribute('aria-describedby')).toBe('boxes');
    expect(gap.shadowRoot?.getElementById('boxes')?.textContent).toBe('Kratki: 7');
    expect(input.hasAttribute('maxlength')).toBe(false);
    expect(getComputedStyle(gap).display).toBe('inline');
  });

  it('Given seven boxes, When the student types "merkury", Then each box holds one letter and the answer is the word', async () => {
    const gap = await boxed('size="8" boxes="7"');
    const seen = changes(gap);
    await focusIn(gap);
    await userEvent.keyboard('merkury');
    await gap.updateComplete;
    expect(letters(gap)).toEqual(['m', 'e', 'r', 'k', 'u', 'r', 'y']);
    expect(gap.getAnswers()).toEqual({ [ID]: 'merkury' });
    expect(seen.at(-1)).toEqual({ answers: { [ID]: 'merkury' } });
    // The field holds the whole word for screen readers; the last box keeps the caret and the field over it.
    expect(inputOf(gap).value).toBe('merkury');
    expect(caretBox(gap)).toBe(6);
    const field = inputOf(gap).getBoundingClientRect();
    const last = (boxesOf(gap)[6] as HTMLElement).getBoundingClientRect();
    expect([field.left, field.width]).toEqual([last.left, last.width]);
    // Another letter replaces the last one, as in a crossword's last square.
    await userEvent.keyboard('x');
    expect(gap.getAnswers()).toEqual({ [ID]: 'merkurx' });
    expect(caretBox(gap)).toBe(6);
  });

  it('Given "MERKUTY", When the student moves left once, presses Backspace and types "R", Then the boxes hold "MERKURY"', async () => {
    const gap = await boxed('size="8" boxes="7"');
    await focusIn(gap);
    await userEvent.keyboard('MERKUTY{ArrowLeft}{Backspace}R');
    await gap.updateComplete;
    expect(letters(gap).join('')).toBe('MERKURY');
    expect(gap.getAnswers()).toEqual({ [ID]: 'MERKURY' });
  });

  it('Backspace clears and moves back, Delete clears in place, the arrows, Home and End move', async () => {
    const gap = await boxed('size="8" boxes="7"');
    await focusIn(gap);
    await userEvent.keyboard('Mer{Backspace}');
    await gap.updateComplete;
    expect([letters(gap).join(''), caretBox(gap)]).toEqual(['Me', 2]);
    await userEvent.keyboard('{Home}');
    await gap.updateComplete;
    expect(caretBox(gap)).toBe(0);
    await userEvent.keyboard('{Delete}');
    await gap.updateComplete;
    expect([letters(gap).join(''), caretBox(gap)]).toEqual(['e', 0]);
    expect(gap.getAnswers()).toEqual({ [ID]: ' e' });
    await userEvent.keyboard('{End}');
    await gap.updateComplete;
    expect(caretBox(gap)).toBe(2);
    await userEvent.keyboard('{ArrowRight}{ArrowRight}{ArrowLeft}');
    await gap.updateComplete;
    expect(caretBox(gap)).toBe(3);
  });

  it('Given the caret in the first box, When the student pastes "Mars", Then the first four boxes hold M, a, r, s', async () => {
    const gap = await boxed('size="8" boxes="7"');
    await focusIn(gap);
    const paste = new DataTransfer();
    paste.setData('text/plain', 'Mars');
    const event = new InputEvent('beforeinput', {
      inputType: 'insertFromPaste',
      dataTransfer: paste,
      bubbles: true,
      cancelable: true,
      composed: true,
    });
    inputOf(gap).dispatchEvent(event);
    await gap.updateComplete;
    expect(event.defaultPrevented).toBe(true);
    expect(letters(gap)).toEqual(['M', 'a', 'r', 's', '', '', '']);
    expect(caretBox(gap)).toBe(4);
  });

  it('keeps a run per word: the space between words is room between boxes, not a box', async () => {
    const gap = await boxed('size="12" boxes="6 3"');
    await focusIn(gap);
    await userEvent.keyboard('Duży Wóz');
    await gap.updateComplete;
    expect(letters(gap)).toEqual(['D', 'u', 'ż', 'y', '', '', 'W', 'ó', 'z']);
    expect(gap.getAnswers()).toEqual({ [ID]: 'Duży   Wóz' });
    const [sixth, seventh] = [boxesOf(gap)[5], boxesOf(gap)[6]] as [HTMLElement, HTMLElement];
    const room = seventh.getBoundingClientRect().left - sixth.getBoundingClientRect().right;
    const between = boxesOf(gap)[1]?.getBoundingClientRect().left ?? 0;
    expect(room).toBeGreaterThan(between - (boxesOf(gap)[0]?.getBoundingClientRect().right ?? 0) + 4);
    // Restored, the answer goes back into the same boxes; one written another way is typed in.
    gap.setAnswers({ [ID]: 'Wielki Wóz' });
    await gap.updateComplete;
    expect(letters(gap).join('|')).toBe('W|i|e|l|k|i|W|ó|z');
  });

  it('takes digits, a minus sign and the content language decimal comma in number boxes, with a decimal keyboard', async () => {
    const gap = await boxed('type="number" size="4" boxes="4"');
    expect(inputOf(gap).getAttribute('inputmode')).toBe('decimal');
    await focusIn(gap);
    await userEvent.keyboard('-3.x,5');
    await gap.updateComplete;
    expect(gap.getAnswers()).toEqual({ [ID]: '-3,5' });
  });

  it('puts the caret on the box pressed, the field over it with its focus ring', async () => {
    const gap = await boxed('size="8" boxes="7"');
    gap.setAnswers({ [ID]: 'Merkury' });
    await gap.updateComplete;
    await userEvent.click(boxesOf(gap)[2] as HTMLElement);
    await settle(gap);
    expect(gap.shadowRoot?.activeElement).toBe(inputOf(gap));
    expect(caretBox(gap)).toBe(2);
    expect(edges(inputOf(gap))).toEqual(edges(boxesOf(gap)[2] as HTMLElement));
    expect(Number.parseFloat(getComputedStyle(inputOf(gap)).outlineWidth)).toBeGreaterThanOrEqual(2);
    await userEvent.keyboard('X');
    expect(gap.getAnswers()).toEqual({ [ID]: 'MeXkury' });
  });

  it.each([
    ['a picture before the gap', '<svg width="60" height="60" style="vertical-align: middle"></svg> '],
    ["a picture on the text's line", '<svg width="60" height="60"></svg> '],
    ['larger text before the gap', '<span style="font-size: 3em">1.</span> '],
    ['lines far apart', '', 'line-height: 4'],
    ['text from right to left', '<svg width="60" height="60"></svg> ', 'direction: rtl'],
  ])(
    'Given %s, When the student types a letter into each box, Then the focus ring stays on the box at the caret',
    async (_, before, style = '') => {
      // Seven boxes on a line, two runs, and nine that must break between boxes.
      for (const [attributes, width] of [
        ['size="8" boxes="7"', 600],
        ['size="12" boxes="6 3"', 600],
        ['size="10" boxes="9"', 160],
      ] as const) {
        const gap = await boxed(attributes, width);
        const host = gap.parentElement as HTMLElement;
        gap.insertAdjacentHTML('beforebegin', before);
        host.style.cssText += `;${style}`;
        await settle(gap);
        const boxes = boxesOf(gap).length;
        await focusIn(gap);
        for (let i = 0; i < boxes; i++) {
          await settle(gap);
          expect(caretBox(gap)).toBe(i);
          expect(edges(inputOf(gap)), `${attributes}, box ${i + 1}`).toEqual(
            edges(boxesOf(gap)[i] as HTMLElement),
          );
          await userEvent.keyboard('a');
        }
        document.body.replaceChildren();
      }
    },
  );

  it('shows what an input method composes in the boxes, and keeps it when the composition ends', async () => {
    const gap = await boxed('size="8" boxes="7"');
    await focusIn(gap);
    const input = inputOf(gap);
    input.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true, composed: true }));
    input.setRangeText('mer', 0, 0, 'end');
    input.dispatchEvent(
      new InputEvent('input', { inputType: 'insertCompositionText', isComposing: true, bubbles: true }),
    );
    await gap.updateComplete;
    expect(letters(gap).join('')).toBe('mer');
    expect(gap.getAnswers()).toEqual({});
    input.dispatchEvent(
      new CompositionEvent('compositionend', { data: 'mer', bubbles: true, composed: true }),
    );
    await gap.updateComplete;
    expect(gap.getAnswers()).toEqual({ [ID]: 'mer' });
    expect(input.value).toBe('mer    ');
  });

  it('colours every box with the verdict, and shows the solution after them', async () => {
    const gap = await boxed('size="8" boxes="7"');
    gap.setAnswers({ [ID]: 'Mars' });
    gap.feedback = { slots: { [ID]: 'incorrect' }, group: 'incorrect' };
    gap.solution = { [ID]: 'Merkury' };
    await gap.updateComplete;
    expect(boxesOf(gap).every((box) => getComputedStyle(box).borderBlockStartStyle === 'dashed')).toBe(true);
    expect(inputOf(gap).getAttribute('aria-invalid')).toBe('true');
    expect(inputOf(gap).getAttribute('aria-describedby')).toBe('boxes verdict solution');
    expect(gap.shadowRoot?.querySelector('[part="solution"] > span[aria-hidden="true"]')?.textContent).toBe(
      'Merkury',
    );
    const parts = [...(gap.shadowRoot?.querySelectorAll('[part]') ?? [])].map((el) =>
      el.getAttribute('part'),
    );
    expect(new Set(parts)).toEqual(
      new Set(gapManifest.cssParts.filter((part) => part !== 'example' && !TYPED_PARTS.has(part))),
    );
    gap.feedback = { slots: { [ID]: 'correct' }, group: 'correct' };
    await gap.updateComplete;
    expect(boxesOf(gap).every((box) => getComputedStyle(box).borderBlockStartStyle === 'solid')).toBe(true);
  });

  it('is read-only when disabled: focusable, the boxes unchanged by typing', async () => {
    const gap = await boxed('size="8" boxes="7"');
    gap.setAnswers({ [ID]: 'kot' });
    gap.disabled = true;
    await gap.updateComplete;
    const seen = changes(gap);
    expect(inputOf(gap).readOnly).toBe(true);
    await focusIn(gap);
    await userEvent.keyboard('x{Backspace}');
    expect(letters(gap).join('')).toBe('kot');
    expect(seen).toEqual([]);
  });

  it('keeps a box at least 24 px wide at a small font, as in a row of carries, a scratch field lighter', async () => {
    const gap = await boxed('size="1" boxes="1" scratch');
    (gap.parentElement as HTMLElement).style.fontSize = '13px';
    gap.requestUpdate();
    await settle(gap);
    const box = boxesOf(gap)[0] as HTMLElement;
    expect(box.getBoundingClientRect().width).toBeGreaterThanOrEqual(24);
    expect(box.getBoundingClientRect().height).toBeGreaterThanOrEqual(22);
    expect(inputOf(gap).getAttribute('aria-label')).toBe('Pole brudnopisu');
    expect(getComputedStyle(box).backgroundColor).toBe('rgba(0, 0, 0, 0)');
    expect(getComputedStyle(box).borderBlockStartStyle).toBe('solid');
    expect(gap.units()).toEqual({ answered: 0, total: 0 });
  });

  it('fits the line: full boxes while they fit, narrower down to 24 px, then breaking between boxes, never past the page', async () => {
    const width = (gap: GapElement) => (boxesOf(gap)[0] as HTMLElement).getBoundingClientRect().width;
    const rows = (gap: GapElement) =>
      new Set(boxesOf(gap).map((box) => Math.round(box.getBoundingClientRect().top))).size;
    const kept = (gap: GapElement) => gap.shadowRoot?.querySelector('.boxes')?.hasAttribute('data-keep');
    let gap = await boxed('size="8" boxes="7"', 600);
    await settle(gap);
    const em = Number.parseFloat(getComputedStyle(gap).fontSize);
    expect([Math.round(width(gap)), rows(gap), kept(gap)]).toEqual([Math.round(1.6 * em), 1, true]);
    document.body.replaceChildren();
    gap = await boxed('size="12" boxes="10"', 320);
    await settle(gap);
    expect(width(gap)).toBeLessThan(1.6 * em);
    expect(width(gap)).toBeGreaterThanOrEqual(24);
    expect(rows(gap)).toBe(1);
    document.body.replaceChildren();
    gap = await boxed('size="20" boxes="20"', 320);
    await settle(gap);
    expect([kept(gap), Math.round(width(gap))]).toEqual([false, 24]);
    expect(rows(gap)).toBeGreaterThan(1);
    const host = gap.parentElement as HTMLElement;
    expect(host.scrollWidth).toBeLessThanOrEqual(host.clientWidth);
    // Too long for its line, the boxes break between runs first: each word's boxes stay on one line.
    document.body.replaceChildren();
    gap = await boxed('size="20" boxes="7 7"', 320);
    await settle(gap);
    const tops = boxesOf(gap).map((box) => Math.round(box.getBoundingClientRect().top));
    expect(new Set(tops.slice(0, 7)).size).toBe(1);
    expect(new Set(tops.slice(7)).size).toBe(1);
    expect(tops[7]).toBeGreaterThan(tops[0] ?? 0);
    // A first run that must break starts a line of its own.
    document.body.replaceChildren();
    gap = await boxed('size="20" boxes="20"', 320);
    await settle(gap);
    const canvas = (gap.parentElement as HTMLElement).getBoundingClientRect();
    const first = (boxesOf(gap)[0] as HTMLElement).getBoundingClientRect();
    expect(first.left - canvas.left).toBeLessThan(20);
  });

  it('shares the boxes of a run that must break evenly between its lines, never one alone on a line; at the end of its boxes the caret keeps the comma after the gap in view', async () => {
    const rowsOf = (gap: GapElement) => {
      const counts = new Map<number, number>();
      for (const box of boxesOf(gap)) {
        const top = Math.round(box.getBoundingClientRect().top);
        counts.set(top, (counts.get(top) ?? 0) + 1);
      }
      return [...counts.values()];
    };
    for (const width of [280, 300]) {
      const gap = await boxed('size="11" boxes="11"', width);
      // A resize the boxes follow, as on a phone turned or a window narrowed.
      const host = gap.parentElement as HTMLElement;
      host.style.inlineSize = `${width + 40}px`;
      await settle(gap);
      host.style.inlineSize = `${width}px`;
      await settle(gap);
      const rows = rowsOf(gap);
      expect(rows.length, `${width}`).toBeGreaterThan(1);
      expect(Math.max(...rows) - Math.min(...rows), `${width} ${rows.join('+')}`).toBeLessThanOrEqual(1);
      document.body.replaceChildren();
    }

    const gap = await boxed('size="4" boxes="4"', 600);
    gap.setAnswers({ [ID]: 'kota' });
    await focusIn(gap);
    await userEvent.keyboard('{End}');
    await settle(gap);
    const input = inputOf(gap).getBoundingClientRect();
    const field = gap.shadowRoot?.querySelector('.field') as HTMLElement;
    expect(input.right).toBeLessThanOrEqual(field.getBoundingClientRect().right + 0.5);
  });

  it.each([
    ['in a line of text', 'display: inline-block'],
    ['at a side', 'float: right'],
  ])(
    'Given boxes in a block as wide as its content, %s, Then they fit the line that block has, narrower and wide again',
    async (_, place) => {
      installTokens();
      const gap = await mount(
        `Zagadka: <span style="${place}; box-sizing: border-box; max-inline-size: 100%; padding: 4px 12px">planeta <astl-gap id="${ID}" v="1" variant="boxes" size="8" boxes="8"></astl-gap>.</span>`,
        polish(),
      );
      const block = gap.parentElement as HTMLElement;
      const host = block.parentElement as HTMLElement;
      host.className = 'astl-test-canvas';
      const rows = () => new Set(boxesOf(gap).map((box) => Math.round(box.getBoundingClientRect().top))).size;
      const width = () => (boxesOf(gap)[0] as HTMLElement).getBoundingClientRect().width;
      const full = 1.6 * Number.parseFloat(getComputedStyle(gap).fontSize);
      // Room for the word and full boxes, for full boxes on a line of their own, for narrower ones, for half of them.
      for (const [line, lines, size] of [
        [600, 1, full],
        [340, 1, full],
        [290, 1, 24],
        [180, 2, 24],
        [600, 1, full],
      ] as const) {
        host.style.inlineSize = `${line}px`;
        for (let i = 0; i < 2; i++) await settle(gap);
        expect(rows(), `${line} px`).toBe(lines);
        if (size === full) expect(width(), `${line} px`).toBeCloseTo(full, 0);
        else expect(width(), `${line} px`).toBeGreaterThanOrEqual(size);
        const edge = block.getBoundingClientRect().right;
        for (const box of boxesOf(gap))
          expect(box.getBoundingClientRect().right, `${line} px`).toBeLessThan(edge);
        expect(edge, `${line} px`).toBeLessThanOrEqual(host.getBoundingClientRect().right + 0.5);
      }
    },
  );

  it('Given one box in a table cell, When the student types a digit, another and Backspace, Then the ring stays on the box and the columns never move', async () => {
    installTokens();
    // A written multiplication: the table as wide as its page, its columns sized by their content.
    const host = document.createElement('div');
    host.lang = 'pl';
    host.className = 'astl-test-canvas';
    host.style.inlineSize = '420px';
    host.innerHTML = `<table style="inline-size: 100%; border-collapse: collapse; text-align: center; font-size: 22px">
      <tr><td></td><td>1</td><td>2</td><td>3</td></tr>
      <tr><td>×</td><td></td><td>2</td><td>1</td></tr>
      <tr><td></td><td>2</td><td>4</td><td><astl-gap id="${ID}" v="1" variant="boxes" type="number" size="1" boxes="1"></astl-gap></td></tr>
    </table>`;
    const gap = host.querySelector('astl-gap') as GapElement;
    gap.attach(polish());
    document.body.append(host);
    await settle(gap);
    const cells = [...host.querySelectorAll('tr:last-child > td')];
    const layout = () =>
      [...cells, ...boxesOf(gap)].map((el) => {
        const r = el.getBoundingClientRect();
        return [r.left, r.width].map((n) => Math.round(n * 100) / 100).join(' ');
      });
    const idle = layout();
    const steps: [string, string][] = [
      ['{Tab}', ''],
      ['3', '3'],
      ['4', '4'],
      ['{Backspace}', ''],
      ['7', '7'],
    ];
    inputOf(gap).focus();
    for (const [keys, answer] of steps) {
      if (keys !== '{Tab}') await userEvent.keyboard(keys);
      await settle(gap);
      expect(layout(), keys).toEqual(idle);
      expect(gap.getAnswers()[ID] ?? '', keys).toBe(answer);
      expect(caretBox(gap), keys).toBe(0);
      const field = inputOf(gap).getBoundingClientRect();
      const at = (boxesOf(gap)[0] as HTMLElement).getBoundingClientRect();
      expect([field.left, field.width], keys).toEqual([at.left, at.width]);
    }
    inputOf(gap).blur();
    await settle(gap);
    expect(layout()).toEqual(idle);
  });

  it('has no serious accessibility violations, editing or checked, in every theme', async () => {
    for (const theme of ['light', 'dark', 'hc']) {
      const gap = await boxed('size="12" boxes="6 3"');
      (gap.parentElement as HTMLElement).classList.add('astl-theme');
      (gap.parentElement as HTMLElement).dataset.theme = theme;
      gap.setAnswers({ [ID]: 'Duży Wóz' });
      gap.feedback = { slots: { [ID]: 'incorrect' }, group: 'incorrect' };
      gap.solution = { [ID]: 'Wielki Wóz' };
      await gap.updateComplete;
      const results = await axe.run(document.body, { resultTypes: ['violations'] });
      const serious = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
      expect(
        serious.map((v) => `${theme} ${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`),
      ).toEqual([]);
      document.body.replaceChildren();
    }
  });
});

describe('astl-gap worked example', () => {
  const said = (gap: GapElement) => gap.shadowRoot?.querySelector('.astl-vh')?.textContent;
  const fieldsOf = (gap: GapElement) => gap.shadowRoot?.querySelectorAll('input, textarea, select') ?? [];

  it('Given example="koty", Then it shows the answer by hand on a line, says "Przykład: koty" and holds no answer', async () => {
    installTokens();
    const gap = await mount(`kot – <astl-gap id="${ID}" v="1" example="koty" size="4"></astl-gap>`, polish());
    expect(fieldsOf(gap)).toHaveLength(0);
    const example = gap.shadowRoot?.querySelector('[part~="example"]') as HTMLElement;
    expect(example.textContent).toBe('koty');
    expect(example.getAttribute('aria-hidden')).toBe('true');
    expect(said(gap)).toBe('Przykład: koty');
    expect(getComputedStyle(example).fontFamily).toContain('cursive');
    expect(getComputedStyle(example).borderBlockEndStyle).toBe('solid');
    expect(gap.slotIds).toEqual([]);
    gap.setAnswers({ [ID]: 'psy' });
    await gap.updateComplete;
    expect(gap.getAnswers()).toEqual({});
    expect(gap.units()).toEqual({ answered: 0, total: 0 });
    expect(example.textContent).toBe('koty');
  });

  it('Given a button before and after an example, When the student presses Tab, Then the focus skips the example', async () => {
    const gap = await mount(
      `<button type="button">przed</button> kot – <astl-gap id="${ID}" v="1" example="koty"></astl-gap> <button type="button">po</button>`,
      polish(),
    );
    const [before, after] = (gap.parentElement as HTMLElement).querySelectorAll('button');
    before?.focus();
    await userEvent.tab();
    expect(document.activeElement).toBe(after);
  });

  it('Given variant="boxes" example="the Sun", Then each letter sits in its own box, a run per word, with no field', async () => {
    installTokens();
    const gap = await mount(
      `Nasza gwiazda: <astl-gap id="${ID}" v="1" variant="boxes" example="the Sun" boxes="3 3"></astl-gap>.`,
      polish(),
    );
    expect(fieldsOf(gap)).toHaveLength(0);
    const runs = [...(gap.shadowRoot?.querySelectorAll('.run') ?? [])].map((run) =>
      [...run.querySelectorAll('.box')].map((box) => box.textContent),
    );
    expect(runs).toEqual([
      ['t', 'h', 'e'],
      ['S', 'u', 'n'],
    ]);
    const boxes = [...(gap.shadowRoot?.querySelectorAll<HTMLElement>('.box') ?? [])];
    expect(boxes.every((box) => box.hasAttribute('data-example'))).toBe(true);
    expect(gap.shadowRoot?.querySelector('[part~="boxes"]')?.getAttribute('aria-hidden')).toBe('true');
    expect(said(gap)).toBe('Przykład: the Sun');
    expect(getComputedStyle(boxes[0] as HTMLElement).fontFamily).toContain('cursive');
    const parts = [...(gap.shadowRoot?.querySelectorAll('[part]') ?? [])].flatMap((el) =>
      (el.getAttribute('part') ?? '').split(/\s+/),
    );
    expect(new Set(parts)).toEqual(new Set(['gap', 'boxes', 'example', 'box']));
    expect(gap.getAnswers()).toEqual({});
  });

  it('has no serious accessibility violations, on a line or in boxes, in every theme', async () => {
    for (const theme of ['light', 'dark', 'hc']) {
      installTokens();
      const gap = await mount(
        `kot – <astl-gap id="${ID}" v="1" example="koty"></astl-gap>, planeta: <astl-gap id="kd3fqwertyuiopat" v="1" variant="boxes" example="Saturn" boxes="6"></astl-gap>.`,
        polish(),
      );
      // The theme's own surface behind the text, as in a player.
      (gap.parentElement as HTMLElement).className = 'astl-test-canvas astl-theme';
      (gap.parentElement as HTMLElement).dataset.theme = theme;
      for (const el of (gap.parentElement as HTMLElement).querySelectorAll<GapElement>('astl-gap')) {
        if (el !== gap) el.attach(polish());
        await el.updateComplete;
      }
      const results = await axe.run(document.body, { resultTypes: ['violations'] });
      const serious = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
      expect(
        serious.map((v) => `${theme} ${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`),
      ).toEqual([]);
      document.body.replaceChildren();
    }
  });
});

describe('table-driven: datasets x states x themes, pl and en', () => {
  describeElementMatrix([gapElement], GAP_DATASETS);
});
