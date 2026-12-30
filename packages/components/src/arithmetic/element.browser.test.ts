/**
 * `<astl-arithmetic>` in a real browser, for what the fixture matrix does not see: writing from right to left and on to
 * the next row, the arrow keys, Enter, Home, End and Backspace, the small boxes for carried digits (what they take,
 * where the focus goes, that they are no answers), names, units, a locked sheet, a right-to-left page, a wide sheet on
 * a phone, the whole focus ring at the paper's edges; in a player, a verdict per digit or for the whole, and the small
 * boxes after a reload and a new start.
 */
import { type Answers, type ChangeDetail, PlayerEvent, type Snapshot } from '@astl/core';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { cdp, page, userEvent } from 'vitest/browser';
import {
  elementContext,
  expectNoOverflow,
  installTokens,
  questionCheck,
  TEST_THEMES,
} from '../../../player/src/testing/index.js';
import { press } from '../matrix/testing/keyboard.js';
import { mountPlayer, settle as settlePlayer } from '../matrix/testing/player.js';
import type { ComponentModel } from '../testing/driver.js';
import { type FixtureModel, fixtureModels } from '../testing/models.js';
import { ArithmeticElement, arithmeticElement } from './element.js';
import { arithmeticManifest } from './manifest.js';
import type { ArithmeticModel } from './testing/driver.js';

const models = (await fixtureModels()).filter((m) =>
  m.components.some((c) => c.tag === arithmeticManifest.tag),
);
const byName = (name: string) => models.find((m) => m.name === name) as FixtureModel;

beforeAll(async () => {
  if (!customElements.get(arithmeticManifest.tag))
    customElements.define(arithmeticManifest.tag, ArithmeticElement);
  await page.viewport(1100, 1200);
});

afterEach(() => {
  document.body.replaceChildren();
});

interface Mounted {
  readonly element: ArithmeticElement;
  readonly root: ShadowRoot;
  readonly container: HTMLElement;
  readonly start: HTMLButtonElement;
  readonly component: ComponentModel<ArithmeticModel>;
  readonly changes: Answers[];
}

/** The fixture's first calculation in a `width` px canvas after a button (keyboard walks start there). */
async function mount(
  model: FixtureModel,
  options: { locale?: string; width?: number; theme?: string; dir?: 'ltr' | 'rtl' } = {},
): Promise<Mounted> {
  installTokens();
  const template = document.createElement('template');
  template.innerHTML = model.view;
  const source = template.content.querySelector(arithmeticManifest.tag) as Element;
  const element = document.importNode(source, true) as ArithmeticElement;
  customElements.upgrade(element);
  const context = { locale: options.locale ?? 'en', number: 0, seed: null };
  element.attach(elementContext([arithmeticElement], arithmeticManifest.tag, context, []));
  const changes: Answers[] = [];
  element.addEventListener(PlayerEvent.change, (e) =>
    changes.push((e as CustomEvent<ChangeDetail>).detail.answers),
  );
  // Where the focus goes from the sheet and comes back from: past the page's last stop it depends on the browser.
  const [start, end] = ['start', 'end'].map((name) =>
    Object.assign(document.createElement('button'), { textContent: name }),
  ) as [HTMLButtonElement, HTMLButtonElement];
  const container = document.createElement('div');
  container.className = 'astl-test-canvas astl-theme';
  container.dataset.theme = options.theme ?? 'light';
  container.dir = options.dir ?? 'ltr';
  container.lang = model.metadata.lang;
  container.style.inlineSize = `${options.width ?? 768}px`;
  container.append(element);
  document.body.append(start, container, end);
  await settled(element);
  const component = model.components.find(
    (c) => c.tag === arithmeticManifest.tag,
  ) as ComponentModel<ArithmeticModel>;
  return { element, root: element.shadowRoot as ShadowRoot, container, start, component, changes };
}

const settled = async (element: ArithmeticElement) => {
  await element.updateComplete;
  await new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));
};
type Rooted = Pick<Mounted, 'root'>;
const boxes = (m: Rooted, part: 'box' | 'carry' = 'box') => [
  ...m.root.querySelectorAll<HTMLInputElement>(`[part="${part}"] > input`),
];
/** The boxes of a row to fill, left to right: 0 is the top one. */
const row = (m: Mounted, i: number) => {
  const before = m.component.rows.slice(0, i).reduce((sum, r) => sum + r.slots.length, 0);
  return boxes(m).slice(before, before + (m.component.rows[i]?.slots.length ?? 0));
};
const written = (m: Mounted) =>
  m.component.rows.map((_, i) =>
    row(m, i)
      .map((input) => input.value || '_')
      .join(''),
  );
const small = (m: Rooted) => boxes(m, 'carry').map((input) => input.value || '_');
const slotOf = (m: Mounted, i: number, place: number) => {
  const r = m.component.rows[i];
  return r?.slots[r.places.indexOf(place)] as string;
};
/** Where the focus is, as a screen reader says it, or null outside the sheet. */
const at = (m: Rooted) => m.root.activeElement?.getAttribute('aria-label') ?? null;
const keys = (text: string) => [...text].map((ch) => ({ keys: ch }));
const type = async (m: Mounted, ...steps: Parameters<typeof press>[0]) => {
  await press(steps);
  await settled(m.element);
};
const frame = () => window.frameElement?.getBoundingClientRect() ?? { x: 0, y: 0 };
/** A tap through the DevTools protocol: touch start and end at the centre of `el`. */
async function tap(el: Element): Promise<void> {
  const r = el.getBoundingClientRect();
  const point = { x: r.x + r.width / 2 + frame().x, y: r.y + r.height / 2 + frame().y };
  await cdp().send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] });
  await cdp().send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await new Promise((resolve) => setTimeout(resolve, 50));
}

describe('writing the result', () => {
  it('[student] Given 245 + 138, When 3, 8, 3 are typed from the right, Then the result reads 383 and each digit went in as one answer', async () => {
    const m = await mount(byName('arithmetic-addition'));
    m.start.focus();
    await type(m, 'Tab');
    expect(at(m)).toBe('Result, ones');
    await type(m, ...keys('3'));
    expect([written(m), at(m)]).toEqual([['__3'], 'Result, tens']);
    await type(m, ...keys('8'));
    expect(m.element.units()).toEqual({ answered: 0, total: 1 });
    await type(m, ...keys('3'));
    // The last box keeps the focus.
    expect([written(m), at(m)]).toEqual([['383'], 'Result, hundreds']);
    expect(m.element.units()).toEqual({ answered: 1, total: 1 });
    expect(m.changes).toEqual([
      { [slotOf(m, 0, 0)]: '3' },
      { [slotOf(m, 0, 1)]: '8' },
      { [slotOf(m, 0, 2)]: '3' },
    ]);
    // One stop: Tab leaves the sheet, and Shift+Tab comes back to the box it left from.
    await type(m, 'Tab');
    expect(at(m)).toBeNull();
    await type(m, 'Shift+Tab');
    expect(at(m)).toBe('Result, hundreds');
  });

  it('[student] Given 34 times 12, When a row is full, Then writing goes on at the ones of the next one', async () => {
    const m = await mount(byName('arithmetic-multiplication'));
    m.start.focus();
    await type(m, 'Tab');
    expect(at(m)).toBe('Partial product 1, ones');
    await type(m, ...keys('86'));
    // The second partial product has its last digit under the tens.
    expect([written(m), at(m)]).toEqual([['68', '__', '___'], 'Partial product 2, tens']);
    await type(m, ...keys('43'));
    expect([written(m), at(m)]).toEqual([['68', '34', '___'], 'Result, ones']);
    await type(m, ...keys('804'));
    expect([written(m), at(m)]).toEqual([['68', '34', '408'], 'Result, hundreds']);
  });

  it('takes digits only, the last one written replacing the one before, also from a phone keyboard', async () => {
    const m = await mount(byName('arithmetic-addition'));
    (row(m, 0)[2] as HTMLInputElement).focus();
    await type(m, { text: 'x' }, { text: '-' }, { text: ' ' }, { text: '.' });
    expect([written(m), at(m), m.changes]).toEqual([['___'], 'Result, ones', []]);
    await type(m, { text: '7' }, 'ArrowRight', { text: '3' });
    expect([written(m), at(m)]).toEqual([['__3'], 'Result, tens']);
    // Several at once, as a paste brings them: the last digit counts.
    await type(m, { text: '18' });
    expect(written(m)).toEqual(['_83']);
    expect(boxes(m).every((input) => input.inputMode === 'numeric')).toBe(true);
  });

  it('moves with the arrows to the nearest box, over printed digits and empty squares', async () => {
    const m = await mount(byName('arithmetic-multiplication'));
    (row(m, 0)[1] as HTMLInputElement).focus();
    await type(m, 'ArrowUp');
    expect(at(m)).toBe('Partial product 1, ones');
    // Under the ones of the first partial product the second has none: the result's are next.
    await type(m, 'ArrowDown');
    expect(at(m)).toBe('Result, ones');
    await type(m, 'ArrowRight');
    expect(at(m)).toBe('Result, ones');
    await type(m, 'ArrowLeft', 'ArrowLeft', 'ArrowLeft');
    expect(at(m)).toBe('Result, hundreds');
    await type(m, 'ArrowUp');
    expect(at(m)).toBe('Partial product 2, hundreds');
    await type(m, 'ArrowRight', 'ArrowRight');
    expect(at(m)).toBe('Partial product 2, tens');
    expect(m.changes).toEqual([]);
  });

  it('goes to the next row with Enter, back with Shift, and to the ends of a row with Home and End', async () => {
    const m = await mount(byName('arithmetic-multiplication'));
    m.start.focus();
    await type(m, 'Tab', 'Enter');
    expect(at(m)).toBe('Partial product 2, tens');
    await type(m, 'Enter');
    expect(at(m)).toBe('Result, ones');
    // No row after the result.
    await type(m, 'Enter');
    expect(at(m)).toBe('Result, ones');
    await type(m, 'Home');
    expect(at(m)).toBe('Result, hundreds');
    await type(m, 'End');
    expect(at(m)).toBe('Result, ones');
    await userEvent.keyboard('{Shift>}{Enter}{/Shift}');
    await settled(m.element);
    expect(at(m)).toBe('Partial product 2, tens');
  });

  it('clears with Backspace, or steps back to the digit written before and clears it, over the end of a row too', async () => {
    const m = await mount(byName('arithmetic-multiplication'));
    m.start.focus();
    await type(m, 'Tab', ...keys('864'));
    expect([written(m), at(m)]).toEqual([['68', '_4', '___'], 'Partial product 2, hundreds']);
    await type(m, 'Backspace');
    expect([written(m), at(m)]).toEqual([['68', '__', '___'], 'Partial product 2, tens']);
    await type(m, 'Backspace');
    expect([written(m), at(m)]).toEqual([['_8', '__', '___'], 'Partial product 1, tens']);
    await type(m, ...keys('5'), 'ArrowUp', 'ArrowLeft', 'Backspace');
    // A box with a digit is cleared where it is.
    expect([written(m), at(m)]).toEqual([['_8', '__', '___'], 'Partial product 1, tens']);
    await type(m, 'Backspace', 'Backspace');
    expect([written(m), at(m)]).toEqual([['__', '__', '___'], 'Partial product 1, ones']);
    expect(m.element.getAnswers()).toEqual({});
  });
});

describe('the small boxes for carried digits', () => {
  it('[student] Given an addition with small boxes, When 1 is carried over the tens, Then it is no answer, and writing goes on where it was', async () => {
    const m = await mount(byName('arithmetic-whole'));
    m.start.focus();
    await type(m, 'Tab', ...keys('5'));
    expect(at(m)).toBe('Result, tens');
    await type(m, 'ArrowUp');
    expect(at(m)).toBe('Small box, tens');
    await type(m, ...keys('1'));
    expect([small(m), written(m), at(m)]).toEqual([['1'], ['__5'], 'Result, tens']);
    expect(m.element.getAnswers()).toEqual({ [slotOf(m, 0, 0)]: '5' });
    // The player hears of it, with no answer in the event.
    expect(m.changes).toEqual([{ [slotOf(m, 0, 0)]: '5' }, {}]);
    expect(m.element.getUiState()).toEqual({ 1: '1' });
    await type(m, ...keys('21'));
    expect([written(m), m.element.units()]).toEqual([['125'], { answered: 1, total: 1 }]);
  });

  it('[student] in a subtraction a small box takes two digits: 1 waits for the second, any other goes back at once', async () => {
    const m = await mount(byName('arithmetic-subtraction'), { locale: 'pl' });
    expect(boxes(m, 'carry').map((input) => input.getAttribute('aria-label'))).toEqual([
      'Kratka pomocnicza, setki',
      'Kratka pomocnicza, dziesiątki',
      'Kratka pomocnicza, jedności',
    ]);
    m.start.focus();
    await type(m, 'Tab');
    expect(at(m)).toBe('Wynik, jedności');
    await type(m, 'ArrowUp', ...keys('1'));
    expect([small(m), at(m)]).toEqual([['_', '_', '1'], 'Kratka pomocnicza, jedności']);
    await type(m, ...keys('3'));
    expect([small(m), at(m)]).toEqual([['_', '_', '13'], 'Wynik, jedności']);
    await type(m, ...keys('6'), 'ArrowUp', ...keys('9'));
    expect([small(m), written(m), at(m)]).toEqual([['_', '9', '13'], ['__6'], 'Wynik, dziesiątki']);
    // Pressed again it is written over, a letter changes nothing, and Backspace clears it, staying there.
    await userEvent.click(boxes(m, 'carry')[2] as HTMLInputElement);
    await type(m, { text: 'x' });
    expect([small(m), at(m)]).toEqual([['_', '9', '13'], 'Kratka pomocnicza, jedności']);
    await userEvent.click(boxes(m, 'carry')[1] as HTMLInputElement);
    await type(m, 'Backspace');
    expect([small(m), at(m)]).toEqual([['_', '_', '13'], 'Kratka pomocnicza, dziesiątki']);
    // Enter goes back to the result as well, with nothing written.
    await type(m, 'Enter');
    expect(at(m)).toBe('Wynik, dziesiątki');
    expect(m.element.getAnswers()).toEqual({ [slotOf(m, 0, 0)]: '6' });
  });

  it('takes a tap anywhere in its square, not only on the small box', async () => {
    const m = await mount(byName('arithmetic-whole'));
    const input = boxes(m, 'carry')[0] as HTMLInputElement;
    const box = input.parentElement as HTMLElement;
    const square = box.parentElement as HTMLElement;
    const entry = input.getBoundingClientRect();
    expect(entry.width).toBeGreaterThan(44);
    expect(entry.height).toBeGreaterThan(44);
    expect(Math.abs(entry.width - square.getBoundingClientRect().width)).toBeLessThanOrEqual(1);
    expect(box.getBoundingClientRect().height).toBeLessThan(30);
    await tap(input);
    await settled(m.element);
    expect(at(m)).toBe('Small box, tens');
    // The digit stands in the middle of the small box, under the empty part of the square.
    await type(m, ...keys('1'));
    const range = Number.parseFloat(getComputedStyle(input).paddingBlockStart);
    const middle = entry.top + range + (entry.height - range) / 2;
    const own = box.getBoundingClientRect();
    expect(middle).toBeCloseTo(own.top + own.height / 2, 0);
  });

  it('gives back what the boxes hold and takes it again, less what fits none of them', async () => {
    const m = await mount(byName('arithmetic-subtraction'));
    m.element.setUiState({ 0: '13', 1: '9', 2: '4' });
    await settled(m.element);
    expect(small(m)).toEqual(['4', '9', '13']);
    expect(m.element.getUiState()).toEqual({ 0: '13', 1: '9', 2: '4' });
    m.element.setUiState({ 0: '123', 1: 9, 2: 'x', 7: '1' });
    await settled(m.element);
    expect(small(m)).toEqual(['_', '_', '_']);
    m.element.setUiState({ 0: '3' });
    m.element.setUiState(['1']);
    m.element.setUiState(null);
    await settled(m.element);
    expect(small(m)).toEqual(['_', '_', '3']);
    expect(m.changes).toEqual([]);
  });
});

describe('names, a locked sheet, directions', () => {
  it('names the calculation and each box by its row and place, in the UI language', async () => {
    const m = await mount(byName('arithmetic-long'), { locale: 'pl' });
    expect(m.root.querySelector('[part~="grid"]')?.getAttribute('aria-label')).toBe(
      '1234567 razy 89, sposobem pisemnym',
    );
    expect(row(m, 0)[0]?.getAttribute('aria-label')).toBe('Iloczyn częściowy 1, cyfra 8 od prawej');
    expect(row(m, 0)[1]?.getAttribute('aria-label')).toBe('Iloczyn częściowy 1, miliony');
    expect(row(m, 2).at(-1)?.getAttribute('aria-label')).toBe('Wynik, jedności');
    const en = await mount(byName('arithmetic-subtraction'), { locale: 'en' });
    expect(en.root.querySelector('[part~="grid"]')?.getAttribute('aria-label')).toBe(
      '503 minus 167, written in columns',
    );
  });

  it('keeps a locked sheet readable and walkable, but never changes it', async () => {
    const m = await mount(byName('arithmetic-subtraction'));
    m.element.setAnswers({ [slotOf(m, 0, 0)]: '6' });
    m.element.setUiState({ 0: '13' });
    m.element.disabled = true;
    await settled(m.element);
    m.start.focus();
    await type(
      m,
      'Tab',
      ...keys('9'),
      'Backspace',
      'ArrowUp',
      ...keys('2'),
      'Backspace',
      'Enter',
      'ArrowLeft',
    );
    expect([written(m), small(m), at(m)]).toEqual([['__6'], ['_', '_', '13'], 'Result, tens']);
    expect(m.changes).toEqual([]);
  });

  it('keeps the paper left to right on a right-to-left page: the ones at the right, ArrowLeft to the tens', async () => {
    const m = await mount(byName('arithmetic-addition'), { dir: 'rtl' });
    const [hundreds, tens, ones] = row(m, 0).map((input) => input.getBoundingClientRect().left);
    expect(hundreds).toBeLessThan(tens as number);
    expect(tens).toBeLessThan(ones as number);
    m.start.focus();
    await type(m, 'Tab', 'ArrowLeft');
    expect(at(m)).toBe('Result, tens');
    await type(m, ...keys('8'));
    expect([written(m), at(m)]).toEqual([['_8_'], 'Result, hundreds']);
  });
});

/** How far the focus ring of the box with the focus reaches past it, and the sides where the field cuts it. */
const cut = (m: Mounted) => {
  const box = m.root.activeElement?.parentElement as HTMLElement;
  const style = getComputedStyle(box);
  expect(style.outlineStyle, 'a focus ring').not.toBe('none');
  const reach = Number.parseFloat(style.outlineOffset) + Number.parseFloat(style.outlineWidth);
  const r = box.getBoundingClientRect();
  const field = m.root.querySelector('.field') as HTMLElement;
  const shown = field.getBoundingClientRect();
  const [left, top] = [shown.left + field.clientLeft, shown.top + field.clientTop];
  const past = {
    left: left - (r.left - reach),
    top: top - (r.top - reach),
    right: r.right + reach - (left + field.clientWidth),
    bottom: r.bottom + reach - (top + field.clientHeight),
  };
  return Object.entries(past)
    .filter(([, px]) => px > 0.5)
    .map(([side, px]) => `${side} ${px.toFixed(1)}px`);
};

describe('the paper', () => {
  it('has squares of 46 px where there is room, the digits of all rows one under the other', async () => {
    const m = await mount(byName('arithmetic-multiplication'));
    const middle = (el: Element | undefined) => {
      const r = (el as Element).getBoundingClientRect();
      return Math.round(r.left + r.width / 2);
    };
    const printed = [...m.root.querySelectorAll('[part~="digit"]')];
    // 3 4 over 1 2: the tens in one column, with the tens of every row.
    const tens = [printed[0], printed[2], row(m, 0)[0], row(m, 1)[1], row(m, 2)[1]].map(middle);
    expect(new Set(tens).size, `${tens}`).toBe(1);
    const square = m.root.querySelector('.square') as HTMLElement;
    expect(square.getBoundingClientRect().width).toBeCloseTo(46, 0);
    // The thick line lies on the paper's own line, under the second number.
    const rule = (m.root.querySelector('.rule') as HTMLElement).getBoundingClientRect();
    const second = (printed[2] as Element).getBoundingClientRect();
    expect(Math.abs((rule.top + rule.bottom) / 2 - second.bottom)).toBeLessThanOrEqual(1);
  });

  it('on a phone narrows its squares to 27 px, no less, then scrolls inside its own box, each box coming all into view with its ring', async () => {
    const m = await mount(byName('arithmetic-long'), { width: 200 });
    expectNoOverflow(m.container);
    const field = m.root.querySelector('.field') as HTMLElement;
    expect(field.scrollWidth).toBeGreaterThan(field.clientWidth);
    for (const input of boxes(m)) {
      const square = input.closest('.square') as HTMLElement;
      expect(square.getBoundingClientRect().width).toBeCloseTo(27, 0);
      expect(input.parentElement?.getBoundingClientRect().width).toBeGreaterThanOrEqual(24);
      expect(input.getBoundingClientRect().width).toBeGreaterThanOrEqual(24);
      expect(input.getBoundingClientRect().height).toBeGreaterThanOrEqual(24);
      expect(Number.parseFloat(getComputedStyle(input).fontSize)).toBeGreaterThanOrEqual(14);
    }
    m.start.focus();
    await type(m, 'Tab');
    // Its writing starts at the right: the sheet scrolls there.
    expect(cut(m)).toEqual([]);
    for (let i = 0; i < 7; i++) {
      await type(m, 'ArrowLeft');
      expect([at(m), cut(m)]).toEqual([expect.stringContaining('Partial product 1'), []]);
    }
  });

  it.each(TEST_THEMES.flatMap((theme) => (['ltr', 'rtl'] as const).map((dir) => [theme, dir] as const)))(
    '[keyboard student] sees the whole focus ring of every box (%s, %s)',
    async (theme, dir) => {
      const cuts: string[] = [];
      for (const [name, width] of [
        ['arithmetic-subtraction', 768],
        ['arithmetic-long', 320],
        ['arithmetic-long', 768],
      ] as const) {
        const m = await mount(byName(name), { width, theme, dir });
        for (const input of [...boxes(m), ...boxes(m, 'carry')]) {
          input.focus();
          cuts.push(...cut(m).map((side) => `${name} at ${width} px, ${at(m)}: ${side}`));
        }
        document.body.replaceChildren();
      }
      expect(cuts).toEqual([]);
    },
  );
});

describe('in a player', () => {
  const inPlayer = async (name: string, options: { snapshot?: Snapshot } = {}) => {
    const model = byName(name);
    const mounted = await mountPlayer(model, { locale: 'en', theme: 'light', width: 768, ...options });
    const element = mounted.root.querySelector(arithmeticManifest.tag) as ArithmeticElement;
    const component = model.components[0] as ComponentModel<ArithmeticModel>;
    return { mounted, m: { element, root: element.shadowRoot as ShadowRoot, component } as Mounted };
  };
  const verdicts = (m: Mounted) => boxes(m).map((input) => input.parentElement?.dataset.verdict ?? null);
  const check = async ({ mounted, m }: Awaited<ReturnType<typeof inPlayer>>) => {
    await userEvent.click(questionCheck(mounted.root));
    await vi.waitFor(() => expect(m.element.feedback).not.toBeNull());
    await settlePlayer(mounted);
  };

  it('[student] per digit: one digit wrong is marked, the others are right; writing it again clears its mark alone', async () => {
    const played = await inPlayer('arithmetic-addition');
    const { mounted, m } = played;
    (row(m, 0)[2] as HTMLInputElement).focus();
    // The carried ten forgotten: 373.
    await press(keys('373'));
    await check(played);
    expect(verdicts(m)).toEqual(['correct', 'incorrect', 'correct']);
    const [right, wrong] = [row(m, 0)[0], row(m, 0)[1]] as HTMLInputElement[];
    const border = (input: HTMLInputElement | undefined) =>
      getComputedStyle(input?.parentElement as HTMLElement).borderBlockStartStyle;
    expect([border(right), border(wrong)]).toEqual(['solid', 'dashed']);
    expect(wrong?.getAttribute('aria-invalid')).toBe('true');
    const said = (input: HTMLInputElement | undefined) =>
      m.root.getElementById(input?.getAttribute('aria-describedby') ?? '')?.textContent?.trim();
    expect([said(right), said(wrong)]).toEqual(['Correct', 'Not yet']);
    expect(m.root.querySelector('.group-verdict')?.textContent?.trim()).toBe('Partly correct');
    wrong?.focus();
    await press(keys('8'));
    await settlePlayer(mounted);
    expect(verdicts(m)).toEqual(['correct', null, 'correct']);
    expect(m.root.querySelector('.group-verdict')).toBeNull();
  });

  it('[student] per digit: a box left empty is marked as one with no answer, dotted, not as a mistake', async () => {
    const played = await inPlayer('arithmetic-addition');
    const { m } = played;
    (row(m, 0)[2] as HTMLInputElement).focus();
    await press(keys('38'));
    await check(played);
    expect(verdicts(m)).toEqual(['empty', 'correct', 'correct']);
    const box = row(m, 0)[0]?.parentElement as HTMLElement;
    expect(getComputedStyle(box).borderBlockStartStyle).toBe('dotted');
    expect(box.querySelector('.astl-verdict')?.textContent?.trim()).toBe('No answer');
    expect(row(m, 0)[0]?.hasAttribute('aria-invalid')).toBe(false);
  });

  it('[student] as a whole: the calculation is right or not, and no digit says which one is wrong', async () => {
    const played = await inPlayer('arithmetic-whole');
    const { m } = played;
    (row(m, 0)[2] as HTMLInputElement).focus();
    await press(keys('511'));
    await check(played);
    expect(verdicts(m)).toEqual([null, null, null]);
    expect(m.root.querySelector('.group-verdict')?.textContent?.trim()).toBe('Not yet');
  });

  it('[student] keeps a digit carried after the last answer through a reload, its verdicts too, and starts over with empty boxes', async () => {
    const played = await inPlayer('arithmetic-whole');
    const { mounted, m } = played;
    const snapshots: Snapshot[] = [];
    mounted.player.addEventListener(PlayerEvent.snapshot, (event) =>
      snapshots.push((event as CustomEvent<Snapshot>).detail),
    );
    (row(m, 0)[2] as HTMLInputElement).focus();
    await press(keys('5'));
    await check(played);
    expect(m.element.feedback?.group).toBe('incorrect');
    // The digit's snapshot, and the check's, go before the small box is written.
    await vi.waitFor(() => expect(snapshots.at(-1)?.checks).toBe(1));
    const before = snapshots.length;
    (row(m, 0)[1] as HTMLInputElement).focus();
    await press(['ArrowUp', ...keys('1')]);
    await settlePlayer(mounted);
    // What is carried is no answer: the verdict stays.
    expect(m.element.feedback?.group).toBe('incorrect');
    await vi.waitFor(() => expect(snapshots.length).toBeGreaterThan(before));
    const snapshot = snapshots.at(-1) as Snapshot;
    expect(snapshot).toMatchObject({
      answers: { [slotOf(m, 0, 0)]: '5' },
      ui: { [m.component.id]: { 1: '1' } },
    });
    mounted.host.remove();

    const again = await inPlayer('arithmetic-whole', { snapshot });
    expect([written(again.m), small(again.m)]).toEqual([['__5'], ['1']]);
    again.mounted.player.reset();
    await settlePlayer(again.mounted);
    expect([written(again.m), small(again.m)]).toEqual([['___'], ['_']]);
  });

  it('[student] after the hand-in shows each row that differs as it should be, by its name', async () => {
    const { mounted, m } = await inPlayer('arithmetic-multiplication');
    (row(m, 0)[1] as HTMLInputElement).focus();
    await press(keys('8643803'));
    await settlePlayer(mounted);
    expect(written(m)).toEqual(['68', '34', '308']);
    m.element.solution = Object.fromEntries(
      m.component.rows.flatMap((r, i) => r.slots.map((slot, k) => [slot, ['68', '34', '408'][i]?.[k] ?? ''])),
    );
    await settled(m.element);
    const lines = () =>
      [...m.root.querySelectorAll('[part~="solution"]')].map((p) =>
        p.textContent?.replace(/\s+/g, ' ').trim(),
      );
    expect(lines()).toEqual(['Correct answer: 408']);
    m.element.setAnswers({ [slotOf(m, 1, 1)]: '' });
    await settled(m.element);
    expect(lines()).toEqual(['Partial product 2: 34', 'Correct answer: 408']);
  });
});
