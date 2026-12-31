/**
 * `<astl-crossword>` in a real browser, for what the fixture matrix does not see: typing along a word, the arrow keys,
 * Space, Backspace, Tab and Enter between clues, pressing (and tapping) squares and clues, names and announcements, a
 * locked grid, units, a wide grid on a phone, the whole focus ring of squares at the grid's edges (themes, both
 * directions); in a player, a verdict per word and what an edit leaves. The brief's Gherkin scenarios are marked.
 */
import { type Answers, type ChangeDetail, PlayerEvent } from '@astl/core';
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
import { CrosswordElement, crosswordElement } from './element.js';
import { crosswordManifest } from './manifest.js';
import type { CrosswordModel } from './testing/driver.js';

const models = (await fixtureModels()).filter((m) =>
  m.components.some((c) => c.tag === crosswordManifest.tag),
);
const byName = (name: string) => models.find((m) => m.name === name) as FixtureModel;

beforeAll(async () => {
  if (!customElements.get(crosswordManifest.tag))
    customElements.define(crosswordManifest.tag, CrosswordElement);
  await page.viewport(1100, 1400);
});

afterEach(() => {
  document.body.replaceChildren();
});

interface Mounted {
  readonly element: CrosswordElement;
  readonly root: ShadowRoot;
  readonly container: HTMLElement;
  readonly start: HTMLButtonElement;
  readonly component: ComponentModel<CrosswordModel>;
  readonly announced: string[];
  readonly changes: Answers[];
}

/**
 * The fixture's first crossword in a `width` px canvas (in a theme, a direction) after a button (keyboard walks start
 * there), attached like a player.
 */
async function mount(
  model: FixtureModel,
  options: { locale?: string; width?: number; theme?: string; dir?: 'ltr' | 'rtl' } = {},
): Promise<Mounted> {
  installTokens();
  const template = document.createElement('template');
  template.innerHTML = model.view;
  const source = template.content.querySelector(crosswordManifest.tag) as Element;
  const element = document.importNode(source, true) as CrosswordElement;
  customElements.upgrade(element);
  const announced: string[] = [];
  const context = { locale: options.locale ?? 'en', number: 0, seed: null };
  element.attach(elementContext([crosswordElement], crosswordManifest.tag, context, announced));
  const changes: Answers[] = [];
  element.addEventListener(PlayerEvent.change, (e) =>
    changes.push((e as CustomEvent<ChangeDetail>).detail.answers),
  );
  const start = document.createElement('button');
  start.textContent = 'start';
  const container = document.createElement('div');
  container.className = 'astl-test-canvas astl-theme';
  container.dataset.theme = options.theme ?? 'light';
  container.dir = options.dir ?? 'ltr';
  container.lang = model.metadata.lang;
  container.style.inlineSize = `${options.width ?? 768}px`;
  container.append(element);
  document.body.append(start, container);
  await settled(element);
  const component = model.components.find(
    (c) => c.tag === crosswordManifest.tag,
  ) as ComponentModel<CrosswordModel>;
  return { element, root: element.shadowRoot as ShadowRoot, container, start, component, announced, changes };
}

const settled = async (element: CrosswordElement) => {
  await element.updateComplete;
  await new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));
};
const word = (m: Mounted, number: number, direction: 'across' | 'down') =>
  m.component.words.find(
    (w) => w.number === number && w.direction === direction,
  ) as CrosswordModel['words'][number];
const input = (m: Mounted, square: number) =>
  m.root.querySelector(`input[data-cell="${square}"]`) as HTMLInputElement;
/** The square with the focus, or null. */
const at = (m: Mounted) => {
  const active = m.root.activeElement as HTMLElement | null;
  return active?.dataset.cell === undefined ? null : Number(active.dataset.cell);
};
const letters = (m: Mounted, squares: readonly number[]) => squares.map((sq) => input(m, sq).value).join('');
/** A square's box: it holds the input, and draws the input's focus ring (an outline outside the box). */
const square = (m: Mounted, sq: number) => input(m, sq).parentElement as HTMLElement;
/** How far the focus ring of the square with the focus reaches past its box. */
const ringReach = (m: Mounted) => {
  const style = getComputedStyle(square(m, at(m) ?? -1));
  expect(style.outlineStyle, 'a focus ring').not.toBe('none');
  return Number.parseFloat(style.outlineOffset) + Number.parseFloat(style.outlineWidth);
};
/**
 * The sides where the square with the focus, or its focus ring, passes the edge of what the field shows: the field
 * scrolls, so it clips.
 */
const cut = (m: Mounted, what: 'square' | 'ring') => {
  const reach = what === 'ring' ? ringReach(m) : 0;
  const r = square(m, at(m) ?? -1).getBoundingClientRect();
  const field = m.root.querySelector('.field') as HTMLElement;
  const box = field.getBoundingClientRect();
  const [left, top] = [box.left + field.clientLeft, box.top + field.clientTop];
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
const clue = (m: Mounted, number: number, direction: 'across' | 'down') =>
  m.root.getElementById(word(m, number, direction).id) as HTMLElement;
const frame = () => window.frameElement?.getBoundingClientRect() ?? { x: 0, y: 0 };
/** A tap through the DevTools protocol: touch start and end at the centre of `el`. */
async function tap(el: Element): Promise<void> {
  const r = el.getBoundingClientRect();
  const point = { x: r.x + r.width / 2 + frame().x, y: r.y + r.height / 2 + frame().y };
  await cdp().send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] });
  await cdp().send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await new Promise((resolve) => setTimeout(resolve, 50));
}

// crossword-animals, 6 rows by 5 columns (square = row x 5 + column):
//   C A T . .     1 across CAT 0 1 2, 4 across DEER 16 17 18 19
//   . . I . .     2 down TIGER 2 7 12 17 22, 3 down FROG 14 19 24 29
//   . . G . F
//   . D E E R
//   . . R . O
//   . . . . G

describe('typing and moving', () => {
  it('[student] types along a word: a letter fills the square and the focus moves on along 1 across; Tab goes to the next clue', async () => {
    const m = await mount(byName('crossword-animals'));
    m.start.focus();
    await press(['Tab']);
    expect(at(m)).toBe(0);
    await press([{ keys: 'c' }]);
    await settled(m.element);
    expect([input(m, 0).value, at(m)]).toEqual(['C', 1]);
    await press([{ keys: 'a' }, { keys: 't' }]);
    await settled(m.element);
    // The last square keeps the focus.
    expect([letters(m, word(m, 1, 'across').squares), at(m)]).toEqual(['CAT', 2]);
    await press(['Tab']);
    await settled(m.element);
    expect(at(m)).toBe(16);
    expect(m.changes).toEqual([
      { [word(m, 1, 'across').slots[0] as string]: 'C' },
      { [word(m, 1, 'across').slots[1] as string]: 'A' },
      { [word(m, 1, 'across').slots[2] as string]: 'T' },
    ]);
    expect(m.announced).toEqual([
      '1 across, 3 letters: A pet that purrs.',
      '4 across, 4 letters: It lives in the forest and has antlers.',
    ]);
  });

  it('ignores what is not a letter, writes capitals in the content language, and a new letter replaces the old', async () => {
    const m = await mount(byName('crossword-polish'), { locale: 'pl' });
    input(m, 0).focus();
    await press([{ text: '7' }, { text: '-' }, { text: ' ' }]);
    await settled(m.element);
    expect([input(m, 0).value, at(m), m.changes]).toEqual(['', 0, []]);
    await press([{ text: 'j' }, { text: 'ę' }, { text: 'ż' }]);
    await settled(m.element);
    expect(letters(m, [0, 1, 2])).toBe('JĘŻ');
    input(m, 1).focus();
    await press([{ text: 'e' }]);
    await settled(m.element);
    expect(letters(m, [0, 1, 2])).toBe('JEŻ');
  });

  it('moves with the arrows to the nearest open square, the first press turning where two words cross', async () => {
    const m = await mount(byName('crossword-animals'));
    await userEvent.click(input(m, 16));
    const name = () => input(m, at(m) ?? -1).getAttribute('aria-label');
    await press(['ArrowRight']);
    await settled(m.element);
    expect([at(m), name()]).toEqual([17, '4 across, letter 2 of 4']);
    await press(['ArrowDown']);
    await settled(m.element);
    expect([at(m), name()]).toEqual([17, '2 down, letter 4 of 5']);
    await press(['ArrowDown', 'ArrowDown']);
    await settled(m.element);
    // Past the last open square of the column the focus stays.
    expect(at(m)).toBe(22);
    // Over a closed square to the next open one in the row.
    await press(['ArrowRight']);
    await settled(m.element);
    expect([at(m), name()]).toEqual([24, '3 down, letter 3 of 4']);
    await press(['ArrowUp']);
    await settled(m.element);
    expect([at(m), name()]).toEqual([19, '3 down, letter 2 of 4']);
    await press(['ArrowLeft']);
    await settled(m.element);
    expect([at(m), name()]).toEqual([19, '4 across, letter 4 of 4']);
  });

  it('turns with Space where two words cross, and stays where only one runs', async () => {
    const m = await mount(byName('crossword-animals'));
    input(m, 17).focus();
    await settled(m.element);
    expect(m.root.querySelector('[part~="current"]')?.textContent?.trim()).toBe(
      '4 across, 4 letters: It lives in the forest and has antlers.',
    );
    await press(['Space']);
    await settled(m.element);
    expect(m.root.querySelector('[part~="current"]')?.textContent?.trim()).toBe(
      '2 down, 5 letters: A big cat with black stripes.',
    );
    expect(input(m, 17).value).toBe('');
    input(m, 16).focus();
    await press(['Space']);
    await settled(m.element);
    expect(input(m, 16).getAttribute('aria-label')).toBe('4 across, letter 1 of 4');
  });

  it('clears with Backspace, or steps back along the word and clears the square before', async () => {
    const m = await mount(byName('crossword-animals'));
    input(m, 0).focus();
    await press([{ keys: 'c' }, { keys: 'a' }]);
    await settled(m.element);
    expect(at(m)).toBe(2);
    await press(['Backspace']);
    await settled(m.element);
    expect([letters(m, [0, 1, 2]), at(m)]).toEqual(['C', 1]);
    await press([{ keys: 'o' }, 'Backspace']);
    await settled(m.element);
    // "O" went into square 1 and the focus on to 2, which was empty: Backspace cleared 1.
    expect([letters(m, [0, 1, 2]), at(m)]).toEqual(['C', 1]);
    await press(['Backspace', 'Backspace', 'Backspace']);
    await settled(m.element);
    expect([letters(m, [0, 1, 2]), at(m)]).toEqual(['', 0]);
  });

  it('goes clue by clue with Tab and Enter, back with Shift, and leaves the grid with Tab at either end', async () => {
    const m = await mount(byName('crossword-animals'));
    m.start.focus();
    await press(['Tab', 'Enter', 'Enter']);
    await settled(m.element);
    // 1 across, 4 across, 2 down: its first square is T of CAT, empty.
    expect([at(m), m.root.querySelector('[aria-current="true"]')?.closest('.entry')?.id]).toEqual([
      2,
      word(m, 2, 'down').id,
    ]);
    await userEvent.keyboard('{Shift>}{Tab}{/Shift}');
    await settled(m.element);
    expect(at(m)).toBe(16);
    await press(['Tab', 'Tab']);
    await settled(m.element);
    expect(at(m)).toBe(14);
    // Enter on the last clue stays; Tab leaves the grid for the clue list.
    await press(['Enter']);
    expect(at(m)).toBe(14);
    await press(['Tab']);
    expect(m.root.activeElement?.closest('.entry')?.id).toBe(word(m, 1, 'across').id);
    // Shift+Tab from the first clue leaves the grid backwards.
    input(m, 0).focus();
    await userEvent.keyboard('{Shift>}{Tab}{/Shift}');
    expect(document.activeElement).toBe(m.start);
  });

  it('goes to the first empty square of a clue when the clue is pressed, and the clue list moves with the arrows', async () => {
    const m = await mount(byName('crossword-animals'));
    m.element.setAnswers({
      [word(m, 2, 'down').slots[0] as string]: 'T',
      [word(m, 2, 'down').slots[1] as string]: 'I',
    });
    await settled(m.element);
    await userEvent.click(clue(m, 2, 'down').querySelector('button') as HTMLButtonElement);
    await settled(m.element);
    expect(at(m)).toBe(12);
    const first = clue(m, 1, 'across').querySelector('button') as HTMLButtonElement;
    first.focus();
    await press(['ArrowDown', 'ArrowDown', 'ArrowDown', 'Enter']);
    await settled(m.element);
    // Across 1, across 4, down 2, down 3: Enter on down 3 goes to its first square.
    expect(at(m)).toBe(14);
  });

  it('selects a pressed square, turns when it is pressed again where two words cross, and takes taps', async () => {
    const m = await mount(byName('crossword-animals'));
    await userEvent.click(input(m, 17));
    await settled(m.element);
    expect(input(m, 17).getAttribute('aria-label')).toBe('4 across, letter 2 of 4');
    await userEvent.click(input(m, 17));
    await settled(m.element);
    expect(input(m, 17).getAttribute('aria-label')).toBe('2 down, letter 4 of 5');
    expect(clue(m, 2, 'down').hasAttribute('data-current')).toBe(true);
    expect(clue(m, 4, 'across').hasAttribute('data-crossing')).toBe(true);
    expect(clue(m, 4, 'across').textContent).toContain('crosses the current word');
    await tap(input(m, 24));
    await settled(m.element);
    expect([at(m), input(m, 24).getAttribute('aria-label')]).toEqual([24, '3 down, letter 3 of 4']);
  });
});

describe('names, units and a locked grid', () => {
  it('names the grid by its size and each square by its clue, direction and position, in the UI language', async () => {
    const m = await mount(byName('crossword-polish'), { locale: 'pl' });
    expect(m.root.querySelector('[part~="grid"]')?.getAttribute('aria-label')).toBe(
      'Krzyżówka, 8 wierszy, 6 kolumn',
    );
    expect(input(m, 2).getAttribute('aria-label')).toBe('1 poziomo, litera 3 z 3');
    expect(input(m, 2).lang).toBe('pl');
    expect(clue(m, 1, 'across').getAttribute('data-current')).toBe('');
    expect([...m.root.querySelectorAll('.clues > .title')].map((t) => t.textContent)).toEqual([
      'Poziomo',
      'Pionowo',
    ]);
  });

  it('counts one unit per word with every square filled', async () => {
    const m = await mount(byName('crossword-animals'));
    expect(m.element.units()).toEqual({ answered: 0, total: 4 });
    const cat = word(m, 1, 'across');
    m.element.setAnswers(Object.fromEntries(cat.slots.map((s, i) => [s, 'CAT'[i] as string])));
    expect(m.element.units()).toEqual({ answered: 1, total: 4 });
    // Two letters in a square are not shown: the square stays empty.
    m.element.setAnswers({ [cat.slots[0] as string]: 'CC' });
    expect([m.element.units(), m.element.getAnswers()[cat.slots[0] as string]]).toEqual([
      { answered: 0, total: 4 },
      undefined,
    ]);
  });

  it('keeps a locked grid readable and walkable, but never changes it', async () => {
    const m = await mount(byName('crossword-animals'));
    m.element.setAnswers({ [word(m, 1, 'across').slots[0] as string]: 'C' });
    m.element.disabled = true;
    await settled(m.element);
    input(m, 0).focus();
    await press([{ keys: 'x' }, 'Backspace', 'ArrowRight']);
    await settled(m.element);
    expect([input(m, 0).value, input(m, 0).readOnly, at(m), m.changes]).toEqual(['C', true, 1, []]);
  });
});

describe('a wide grid', () => {
  it('Given 30 columns in a 800 px player, Then the columns narrow to 26 px, no less, and rows stay 32 px, before the field scrolls; each number sits above its letter, both at least 14 px, and each square takes 24 px of a press', async () => {
    const m = await mount(byName('crossword-largest'), { width: 800 });
    expectNoOverflow(m.container);
    const field = m.root.querySelector('.field') as HTMLElement;
    expect(field.scrollWidth).toBeGreaterThan(field.clientWidth);
    const first = input(m, 0);
    const grid = m.root.querySelector('.grid') as HTMLElement;
    const rem = Number.parseFloat(getComputedStyle(document.documentElement).fontSize);
    expect(getComputedStyle(grid).gridTemplateColumns.split(' ')[0]).toBe(`${1.625 * rem}px`);
    expect(getComputedStyle(grid).gridTemplateRows.split(' ')[0]).toBe(`${2 * rem}px`);
    expect(Number.parseFloat(getComputedStyle(first).fontSize)).toBeGreaterThanOrEqual(14);
    for (const number of m.root.querySelectorAll<HTMLElement>('.number')) {
      const box = (number.parentElement as HTMLElement).querySelector('input') as HTMLInputElement;
      const letterTop = box.getBoundingClientRect().top + Number.parseFloat(getComputedStyle(box).paddingTop);
      expect(number.getBoundingClientRect().bottom).toBeLessThanOrEqual(letterTop + 0.5);
      // A two-digit number fits its square's top line.
      expect(number.getBoundingClientRect().right).toBeLessThanOrEqual(box.getBoundingClientRect().right);
      expect(Number.parseFloat(getComputedStyle(number).fontSize)).toBeGreaterThanOrEqual(14);
      expect(box.getBoundingClientRect().width).toBeGreaterThanOrEqual(24);
      expect(box.getBoundingClientRect().height).toBeGreaterThanOrEqual(24);
    }
    expect([...m.root.querySelectorAll('.number')].some((n) => (n.textContent ?? '').length > 1)).toBe(true);
  });

  it('Given 15 columns with room for 28 px each, Then the grid fits without scrolling, its squares taller than wide', async () => {
    // 15 columns of 28 px and the grid's edges: 32 px squares would scroll by 60 px.
    const m = await mount(byName('crossword-long-texts'), { width: 460 });
    expectNoOverflow(m.container);
    const field = m.root.querySelector('.field') as HTMLElement;
    expect(field.scrollWidth).toBeLessThanOrEqual(field.clientWidth);
    const cell = square(m, 0).getBoundingClientRect();
    expect(cell.width).toBeLessThan(32);
    expect(cell.height).toBeGreaterThanOrEqual(32);
  });

  it('scrolls inside its own box on a phone, columns no narrower than 26 px, and shows the square with the focus', async () => {
    const m = await mount(byName('crossword-largest'), { width: 320 });
    expectNoOverflow(m.container);
    const field = m.root.querySelector('.field') as HTMLElement;
    expect(field.scrollWidth).toBeGreaterThan(field.clientWidth);
    const last = input(m, 29 * 30 + 29);
    expect((last.parentElement as HTMLElement).getBoundingClientRect().width).toBeGreaterThanOrEqual(26);
    last.focus();
    await settled(m.element);
    const box = field.getBoundingClientRect();
    const square = last.getBoundingClientRect();
    expect(square.right <= box.right + 1 && square.left >= box.left - 1).toBe(true);
  });

  it('[keyboard student] moves along a row wider than the field on a phone: each square comes all into view, ring and all, the field scrolling only as far as that needs', async () => {
    const m = await mount(byName('crossword-largest'), { width: 320 });
    const field = m.root.querySelector('.field') as HTMLElement;
    const right = () => field.getBoundingClientRect().left + field.clientLeft + field.clientWidth;
    const page = [window.scrollX, window.scrollY];
    m.start.focus();
    await press(['Tab']);
    await settled(m.element);
    expect(at(m)).toBe(0);
    const reach = ringReach(m);
    // 1 across, ASTRONAUT, fills squares 0 to 8 of the first row.
    for (let sq = 1; sq <= 8; sq++) {
      // How far the field has to scroll to show the next square's ring: no more, and nothing when it shows.
      const needed = Math.max(0, square(m, sq).getBoundingClientRect().right + reach - right());
      const from = field.scrollLeft;
      await press(['ArrowRight']);
      await settled(m.element);
      expect([at(m), cut(m, 'square'), cut(m, 'ring')], `square ${sq}`).toEqual([sq, [], []]);
      expect(field.scrollLeft - from, `square ${sq}`).toBeCloseTo(needed, 0);
    }
    expect([window.scrollX, window.scrollY]).toEqual(page);
  });
});

describe('the focus ring', () => {
  it.each(TEST_THEMES.flatMap((theme) => (['ltr', 'rtl'] as const).map((dir) => [theme, dir] as const)))(
    '[keyboard student] sees the whole focus ring of every square at an edge of the grid, at 320, 768 and 1280 px (%s, %s)',
    async (theme, dir) => {
      const cuts: string[] = [];
      // A grid that fits at every width, and one that scrolls but at 1280 px.
      for (const name of ['crossword-animals', 'crossword-largest'])
        for (const width of [320, 768, 1280]) {
          const m = await mount(byName(name), { width, theme, dir });
          const { rows, columns, words } = m.component;
          const edge = (sq: number) =>
            sq < columns || sq >= (rows - 1) * columns || sq % columns === 0 || sq % columns === columns - 1;
          for (const sq of new Set(words.flatMap((w) => w.squares).filter(edge))) {
            input(m, sq).focus();
            // As far into view as the field scrolls (centred, or at an end of the scroll), whatever the scroll margin.
            input(m, sq).scrollIntoView({ block: 'nearest', inline: 'center' });
            cuts.push(...cut(m, 'ring').map((side) => `${name} at ${width} px, square ${sq}: ${side}`));
          }
          document.body.replaceChildren();
        }
      expect(cuts).toEqual([]);
    },
  );
});

describe('in a player', () => {
  it('[student] word scoring: 1 across right and 2 down with one wrong letter, then Check: each clue shows its own verdict', async () => {
    const model = byName('crossword-animals');
    const mounted = await mountPlayer(model, { locale: 'en', theme: 'light', width: 768 });
    const element = mounted.root.querySelector(crosswordManifest.tag) as CrosswordElement;
    const m = { root: element.shadowRoot as ShadowRoot, component: model.components[0] } as Mounted;
    input(m, 0).focus();
    // CAT, then Enter twice: 4 across, then 2 down from its first empty square, under the T of CAT.
    await press([{ keys: 'c' }, { keys: 'a' }, { keys: 't' }, 'Enter', 'Enter']);
    await press([{ keys: 'o' }, { keys: 'g' }, { keys: 'e' }, { keys: 'r' }]);
    await settlePlayer(mounted);
    expect(letters(m, word(m, 2, 'down').squares)).toBe('TOGER');
    // Its own Check: the element's verdicts come with it (a check of one question is no astl-result).
    await userEvent.click(questionCheck(mounted.root));
    await vi.waitFor(() => expect((element as { feedback: unknown }).feedback).not.toBeNull());
    await settlePlayer(mounted);
    const shown = (number: number, direction: 'across' | 'down') => {
      const entry = clue(m, number, direction);
      const verdict = entry.querySelector(':scope > .astl-verdict') as HTMLElement | null;
      return [
        entry.dataset.verdict,
        verdict?.textContent?.trim(),
        getComputedStyle(entry).borderBlockStartStyle,
      ];
    };
    expect(shown(1, 'across')).toEqual(['correct', 'Correct', 'solid']);
    expect(shown(2, 'down')).toEqual(['incorrect', 'Not yet', 'dashed']);
    // 4 across holds only the E it shares with 2 down: nobody has written it yet. 3 down holds nothing.
    expect(shown(4, 'across')).toEqual(['empty', 'No answer', 'dotted']);
    expect(shown(3, 'down')).toEqual(['empty', 'No answer', 'dotted']);
    expect(element.feedback?.group).toBeNull();
    expect(Object.keys(element.feedback?.groups ?? {})).toHaveLength(4);
    // Word scoring marks words at their clues only: no square carries a word's verdict, so a right letter in a wrong
    // word (or a square two words share) is never marked wrong.
    expect(input(m, 2).parentElement?.dataset.verdict).toBeUndefined();
    expect(input(m, 7).parentElement?.dataset.verdict).toBeUndefined();
    expect(m.root.querySelectorAll('.cell .astl-verdict')).toHaveLength(0);
    expect(m.root.querySelector('.group-verdict')).toBeNull();

    // An edit drops the verdicts of the words: they no longer say what the grid holds.
    input(m, 7).focus();
    await press([{ keys: 'i' }]);
    await settlePlayer(mounted);
    expect(m.root.querySelectorAll('.entry[data-verdict]')).toHaveLength(0);
  });

  it('[student] a word is wrong only with every square filled: with one still to go it says "No answer", and so does the result', async () => {
    const model = byName('crossword-animals');
    const mounted = await mountPlayer(model, { locale: 'en', theme: 'light', width: 768 });
    const element = mounted.root.querySelector(crosswordManifest.tag) as CrosswordElement;
    const m = { root: element.shadowRoot as ShadowRoot, component: model.components[0] } as Mounted;
    const verdictsAfter = async (action: 'check' | 'submit') => {
      await mounted.player[action]();
      await settlePlayer(mounted);
      return [
        [1, 'across'],
        [4, 'across'],
        [2, 'down'],
        [3, 'down'],
      ].map(([n, way]) => clue(m, n as number, way as 'across' | 'down').dataset.verdict);
    };
    // 2 down without its last letter, the ones it has wrong and right.
    input(m, 2).focus();
    await press(['Space', { keys: 't' }, { keys: 'x' }, { keys: 'g' }, { keys: 'e' }]);
    expect(letters(m, word(m, 2, 'down').squares)).toBe('TXGE');
    expect(await verdictsAfter('check')).toEqual(['empty', 'empty', 'empty', 'empty']);
    // Its last letter: now it is wrong, and 4 across, with two letters of others, is still nobody's answer.
    input(m, 22).focus();
    await press([{ keys: 'r' }]);
    expect(await verdictsAfter('submit')).toEqual(['empty', 'empty', 'incorrect', 'empty']);
    const counts = [...mounted.root.querySelectorAll('.counts .astl-verdict')].map((li) => [
      (li as HTMLElement).dataset.verdict,
      li.textContent?.trim(),
    ]);
    expect(counts).toEqual([
      ['incorrect', 'Not yet: 1'],
      ['empty', 'No answer: 3'],
    ]);
  });

  it('scoring letter: a verdict per square and a word right when all its squares are; an edit keeps the other squares', async () => {
    const model = byName('crossword-polish');
    const mounted = await mountPlayer(model, { locale: 'pl', theme: 'light', width: 768 });
    const element = mounted.root.querySelector(crosswordManifest.tag) as CrosswordElement;
    const m = { root: element.shadowRoot as ShadowRoot, component: model.components[0] } as Mounted;
    input(m, 0).focus();
    await press([{ text: 'j' }, { text: 'e' }, { text: 'z' }]);
    await settlePlayer(mounted);
    // Its own Check: the element's verdicts come with it (a check of one question is no astl-result).
    await userEvent.click(questionCheck(mounted.root));
    await vi.waitFor(() => expect((element as { feedback: unknown }).feedback).not.toBeNull());
    await settlePlayer(mounted);
    const verdicts = () => [0, 1, 2].map((sq) => input(m, sq).parentElement?.dataset.verdict);
    expect(verdicts()).toEqual(['correct', 'correct', 'incorrect']);
    // A square's verdict stands in its number's place, so the two never meet in a narrow square.
    const first = square(m, 0);
    const icon = first.querySelector(':scope > .astl-verdict') as HTMLElement;
    const number = first.querySelector(':scope > .number') as HTMLElement;
    expect(getComputedStyle(number).visibility).toBe('hidden');
    expect(icon.getBoundingClientRect().left - first.getBoundingClientRect().left).toBeCloseTo(
      number.getBoundingClientRect().left - first.getBoundingClientRect().left,
      0,
    );
    expect(clue(m, 1, 'across').dataset.verdict).toBe('incorrect');
    // 2 down starts on the last letter of 1 across, and holds no other.
    expect(clue(m, 2, 'down').dataset.verdict).toBe('empty');
    expect(clue(m, 3, 'across').dataset.verdict).toBe('empty');
    expect(m.root.querySelector('.group-verdict')?.textContent?.trim()).toBe('Częściowo dobrze');
    input(m, 2).focus();
    await press([{ text: 'ż' }]);
    await settlePlayer(mounted);
    expect(verdicts()).toEqual(['correct', 'correct', undefined]);
    expect(m.root.querySelectorAll('.entry[data-verdict]')).toHaveLength(0);
    // Its result is stale now: the overall result goes until the crossword is checked again.
    await vi.waitFor(() => expect(mounted.root.querySelector('.result')).toBeNull());
  });
});

// crossword-rows, 6 words in rows, keyword ORBITA in column 5 (square = row x 13 + column):
//   row 0 KOMETA from 4, row 1 MERKURY from 3, row 2 BOLID from 5, row 3 SATELITA from 0, row 4 TELESKOP from 5,
//   row 5 GALAKTYKA from 4.
describe('a crossword in rows, and its keyword', () => {
  const text = (el: Element | null | undefined) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();
  const lefts = (m: Mounted, squares: readonly number[]) =>
    squares.map((sq) => Math.round(square(m, sq).getBoundingClientRect().left));
  const keySquares = (m: Mounted) => [...m.root.querySelectorAll<HTMLElement>('.grid .cell[data-key]')];

  it('[student] shows each word as a line after its number, the key squares in one marked column', async () => {
    const m = await mount(byName('crossword-rows'), { locale: 'pl', width: 1000 });
    expectNoOverflow(m.container);
    const lines = [...m.root.querySelectorAll<HTMLElement>('.line')];
    expect(lines.map((line) => text(line.querySelector('[part~="row-number"]')))).toEqual([
      '1.',
      '2.',
      '3.',
      '4.',
      '5.',
      '6.',
    ]);
    expect(keySquares(m)).toHaveLength(6);
    expect(new Set(keySquares(m).map((cell) => Math.round(cell.getBoundingClientRect().left))).size).toBe(1);
    // Squares are square here, and the list is the words.
    const box = square(m, 5).getBoundingClientRect();
    expect(Math.abs(box.width - box.height)).toBeLessThanOrEqual(1);
    expect([...m.root.querySelectorAll('.clues > .title')].map(text)).toEqual(['Hasła']);
    expect(input(m, 5).getAttribute('aria-label')).toBe('Hasło 1, litera 2 z 6, litera hasła krzyżówki');
    expect(input(m, 4).getAttribute('aria-label')).toBe('Hasło 1, litera 1 z 6');
  });

  it("[student] on a phone starts every line at the field's start, its number in its first square, nothing scrolling sideways, the key squares still marked", async () => {
    const m = await mount(byName('crossword-rows'), { locale: 'pl', width: 300 });
    expectNoOverflow(m.container);
    const field = m.root.querySelector('.field') as HTMLElement;
    expect(field.scrollWidth).toBeLessThanOrEqual(field.clientWidth);
    expect(m.root.querySelector('.grid')?.hasAttribute('data-left')).toBe(true);
    // The first square of each word, 4-9 of KOMETA's row and so on, all at one place, the field's start.
    const firsts = [4, 13 + 3, 26 + 5, 39 + 0, 52 + 5, 65 + 4];
    expect(new Set(lefts(m, firsts)).size).toBe(1);
    expect(m.root.querySelector<HTMLElement>('.row-number')?.checkVisibility()).toBe(false);
    for (const [k, sq] of firsts.entries()) {
      const number = square(m, sq).querySelector('.number') as HTMLElement;
      expect([number.checkVisibility(), text(number)]).toEqual([true, String(k + 1)]);
    }
    expect(keySquares(m)).toHaveLength(6);
    for (const cell of m.root.querySelectorAll<HTMLElement>('.grid .cell')) {
      const r = cell.getBoundingClientRect();
      expect(r.height).toBeGreaterThanOrEqual(31.5);
      expect(
        (cell.querySelector('input') as HTMLInputElement).getBoundingClientRect().width,
      ).toBeGreaterThanOrEqual(24);
    }
    // Wider, the column comes back: the numbers before the lines, the key squares in one column.
    m.container.style.inlineSize = '1000px';
    await settled(m.element);
    expect(m.root.querySelector('.grid')?.hasAttribute('data-left')).toBe(false);
    expect(new Set(keySquares(m).map((cell) => Math.round(cell.getBoundingClientRect().left))).size).toBe(1);
  });

  it('fits its lines to each new width, put elsewhere in the page too, with no shadow beside lines that fit', async () => {
    const m = await mount(byName('crossword-rows'), { locale: 'pl', width: 1000 });
    const field = m.root.querySelector('.field') as HTMLElement;
    const laidAt = async (width: number) => {
      m.container.style.inlineSize = `${width}px`;
      for (let i = 0; i < 4; i++) await new Promise((resolve) => requestAnimationFrame(resolve));
      return [m.root.querySelector('.grid')?.hasAttribute('data-left'), field.style.backgroundSize];
    };
    const none = '0px 100%, 0px 100%';
    expect(await laidAt(300)).toEqual([true, none]);
    expect(await laidAt(1000)).toEqual([false, none]);
    m.container.append(m.element);
    expect(await laidAt(300)).toEqual([true, none]);
  });

  it('[student] keyword auto: a letter typed in a key square shows in the keyword, named and noted as filling itself', async () => {
    const m = await mount(byName('crossword-rows'), { locale: 'pl', width: 1000 });
    const row = m.root.querySelector('.keyword') as HTMLElement;
    expect(text(row.querySelector('.keyword-label'))).toBe('Hasło:');
    expect(row.querySelector('.keyword-boxes')?.getAttribute('aria-label')).toBe('Hasło krzyżówki, 6 liter');
    expect(text(row.querySelector('.keyword-note'))).toBe('Wpisuje się samo z wyróżnionych kratek.');
    input(m, 4).focus();
    await press([{ text: 'k' }, { text: 'o' }]);
    await settled(m.element);
    expect([...row.querySelectorAll('.keyword-box')].map(text)).toEqual(['O', '', '', '', '', '']);
    // Nothing to type there: the boxes are no tab stop.
    expect(row.querySelector('input')).toBeNull();
  });

  it('[student] keyword type: the boxes are one more stop past the clue list; a letter moves on, Backspace clears and steps back, the arrows move', async () => {
    const m = await mount(byName('crossword-rows-type'), { width: 1000 });
    const boxes = () => [...m.root.querySelectorAll<HTMLInputElement>('input[data-box]')];
    expect(boxes().map((b) => b.tabIndex)).toEqual([0, -1, -1, -1]);
    expect(boxes()[0]?.getAttribute('aria-label')).toBe('Keyword, letter 1 of 4');
    (m.root.querySelector('.entry > button[tabindex="0"]') as HTMLButtonElement).focus();
    await press(['Tab']);
    await settled(m.element);
    expect(m.root.activeElement).toBe(boxes()[0]);
    await press([{ text: 'm' }, { text: 'a' }]);
    await settled(m.element);
    expect([boxes().map((b) => b.value), m.root.activeElement]).toEqual([['M', 'A', '', ''], boxes()[2]]);
    await press(['Backspace']);
    await settled(m.element);
    expect([boxes().map((b) => b.value), m.root.activeElement]).toEqual([['M', '', '', ''], boxes()[1]]);
    await press(['ArrowRight', 'ArrowRight']);
    await settled(m.element);
    expect(m.root.activeElement).toBe(boxes()[3]);
    const slots = m.component.boxes;
    expect(m.element.getAnswers()).toMatchObject({ [slots[0] as string]: 'M' });
    expect(m.element.slotIds.slice(-4)).toEqual(slots);
    expect(m.element.units()).toEqual({ answered: 0, total: 5 });
  });

  it('[student] word scoring: a wrong key letter makes its word and the keyword wrong, shown beside the keyword and on its boxes', async () => {
    const model = byName('crossword-rows');
    const mounted = await mountPlayer(model, { locale: 'pl', theme: 'light', width: 1000 });
    const element = mounted.root.querySelector(crosswordManifest.tag) as CrosswordElement;
    const m = { root: element.shadowRoot as ShadowRoot, component: model.components[0] } as Mounted;
    const words = ['KOMETA', 'MERXURY', 'BOLID', 'SATELITA', 'TELESKOP', 'GALAKTYKA'];
    input(m, 4).focus();
    for (const [k, w] of words.entries()) {
      if (k > 0) await press(['Tab']);
      await press([...w].map((ch) => ({ text: ch })));
    }
    // MERXURY: its key letter (R, 3rd) is right; the 4th is wrong. Then a wrong key letter in BOLID.
    input(m, 26 + 5).focus();
    await press([{ text: 'x' }]);
    await settlePlayer(mounted);
    await userEvent.click(questionCheck(mounted.root));
    await vi.waitFor(() => expect((element as { feedback: unknown }).feedback).not.toBeNull());
    await settlePlayer(mounted);
    const row = m.root.querySelector('.keyword') as HTMLElement;
    const verdict = row.querySelector(':scope > .astl-verdict') as HTMLElement;
    expect([verdict.dataset.verdict, verdict.textContent?.trim()]).toEqual(['incorrect', 'Jeszcze nie']);
    expect([...row.querySelectorAll<HTMLElement>('.keyword-box')].map((b) => b.dataset.verdict)).toEqual(
      Array(6).fill('incorrect'),
    );
    expect(clue(m, 1, 'across').dataset.verdict).toBe('correct');
    expect(clue(m, 2, 'across').dataset.verdict).toBe('incorrect');
    expect(clue(m, 3, 'across').dataset.verdict).toBe('incorrect');
  });

  it('[student] keyword in a grid: the key squares, in reading order, each once, fill the keyword', async () => {
    const m = await mount(byName('crossword-grid-keyword'), { width: 1000 });
    // 3 rows by 4 columns: TEN's E (5), RAT's A (7) and the T RAT and NET share (11).
    expect(
      keySquares(m).map((cell) => Number((cell.querySelector('input') as HTMLInputElement).dataset.cell)),
    ).toEqual([5, 7, 11]);
    input(m, 11).focus();
    await press([{ text: 't' }]);
    await settled(m.element);
    expect([...m.root.querySelectorAll('.keyword-box')].map(text)).toEqual(['', '', 'T']);
    // NET and RAT share it; the focus came across, so it is named by NET.
    expect(input(m, 11).getAttribute('aria-label')).toBe('4 across, letter 3 of 3, a keyword letter');
  });
});
