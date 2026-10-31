/**
 * `<astl-word-search>` in a real browser, for what the fixture matrix does not see: lines made by touch, mouse and
 * pen drags (snapped to a direction), by taps and by the keyboard; the messages for lines that are not straight,
 * spell no word or a word found already; clues; releasing from the list; what an attempt can restore; the grid's
 * names, the strokes' palette colours and paint order (under the letters), the layout at 320 px, the letter with the
 * focus in view with its whole ring where the grid scrolls, and announcements. The brief's Gherkin scenarios are
 * marked with their role.
 */
import { type Answers, type ChangeDetail, PlayerEvent } from '@astrolabe/core';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { cdp, page } from 'vitest/browser';
import {
  elementContext,
  expectNoOverflow,
  expectNoSeriousViolations,
  installTokens,
  TEST_THEMES,
} from '../../../player/src/testing/index.js';
import { type Key, press } from '../matrix/testing/keyboard.js';
import { type FixtureModel, fixtureModels } from '../testing/models.js';
import { WordSearchElement, wordSearchElement } from './element.js';
import { wordSearchManifest } from './manifest.js';
import { type Cell, formatSpan, lineCells, parseSpan } from './span.js';

const models = (await fixtureModels()).filter((m) =>
  m.components.some((c) => c.tag === wordSearchManifest.tag),
);
const byName = (name: string) => models.find((m) => m.name === name) as FixtureModel;

beforeAll(async () => {
  if (!customElements.get(wordSearchManifest.tag))
    customElements.define(wordSearchManifest.tag, WordSearchElement);
  await page.viewport(1100, 1400);
});

afterEach(() => {
  document.body.replaceChildren();
});

interface Mounted {
  readonly model: FixtureModel;
  readonly element: WordSearchElement;
  readonly root: ShadowRoot;
  readonly container: HTMLElement;
  readonly announced: string[];
  readonly changes: Answers[];
}

/** The fixture's view element in a `width` px canvas, attached like a player. */
async function mount(
  model: FixtureModel,
  options: { locale?: string; theme?: string; width?: number } = {},
): Promise<Mounted> {
  installTokens();
  const template = document.createElement('template');
  template.innerHTML = model.view;
  const element = document.importNode(
    template.content.querySelector(wordSearchManifest.tag) as Element,
    true,
  ) as WordSearchElement;
  customElements.upgrade(element);
  const announced: string[] = [];
  element.attach(
    elementContext(
      [wordSearchElement],
      wordSearchManifest.tag,
      { locale: options.locale ?? 'pl', number: 0, seed: null },
      announced,
    ),
  );
  const changes: Answers[] = [];
  element.addEventListener(PlayerEvent.change, (e) =>
    changes.push((e as CustomEvent<ChangeDetail>).detail.answers),
  );
  const container = document.createElement('div');
  container.className = 'astl-test-canvas astl-theme';
  container.dataset.theme = options.theme ?? 'light';
  container.lang = model.metadata.lang;
  container.style.inlineSize = `${options.width ?? 768}px`;
  container.append(element);
  document.body.append(container);
  const mounted = { model, element, root: element.shadowRoot as ShadowRoot, container, announced, changes };
  await settled(mounted);
  return mounted;
}

const settled = async (m: Pick<Mounted, 'element'>) => {
  await m.element.updateComplete;
  await new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));
};
/** The slot (view id) of an entry, by its local id in the source: entries keep the source's order. */
const entryOf = (m: Mounted, local: string) => {
  const locals = [...m.model.fixture.source.matchAll(/<astl-search-word id="([^"]+)"/g)].map((x) => x[1]);
  return m.model.components[0]?.slots[locals.indexOf(local)] ?? '';
};
/** The span the key gives a slot. */
const keySpan = (m: Mounted, slot: string) => {
  const accept = m.model.key.slots[slot]?.key.accept as string[] | undefined;
  return accept?.[0] ?? '';
};
/** The span the key gives a word, by its local id in the source. */
const spanOf = (m: Mounted, local: string) => keySpan(m, entryOf(m, local));
const cell = (m: Mounted, [r, c]: Cell) => {
  const size = m.root.querySelectorAll('[role="row"]').length;
  return m.root.querySelector(`[data-cell="${r * size + c}"]`) as HTMLElement;
};
const button = (m: Mounted, local: string) =>
  m.root.querySelector(`button[data-item="${entryOf(m, local)}"]`) as HTMLButtonElement;
/** What an entry's button says: its slotted content, then its state. */
const shown = (b: HTMLButtonElement) => {
  const content = (b.querySelector('slot') as HTMLSlotElement).assignedNodes().map((n) => n.textContent);
  return `${content.join('').trim()}${b.querySelector('.astl-vh')?.textContent ?? ''}`;
};
const strokeOf = (m: Mounted, local: string) =>
  m.root.querySelector<SVGLineElement>(`svg.lines line.found[data-item="${entryOf(m, local)}"]`);
const centre = (el: Element) => {
  const r = el.getBoundingClientRect();
  return [r.x + r.width / 2, r.y + r.height / 2] as const;
};
const ends = (span: string) => parseSpan(span) as readonly [Cell, Cell];
/**
 * The letters of `span` that something paints over, each with what is on top at its centre: hit tests go in paint
 * order. The strokes take no pointer events, so hit tests (and axe) look through them; for the probe only, they take
 * them.
 */
const covered = (m: Mounted, span: string) => {
  const lines = m.root.querySelector('svg.lines') as SVGSVGElement;
  lines.style.pointerEvents = 'auto';
  const [from, to] = ends(span);
  const size = m.root.querySelectorAll('[role="row"]').length;
  const hidden = (lineCells(from, to, size) ?? []).flatMap(([r, c]) => {
    const letter = cell(m, [r, c]);
    const top = m.root.elementFromPoint(...centre(letter));
    return letter.contains(top) ? [] : [`r${r + 1}c${c + 1}: ${top?.localName ?? 'nothing'}`];
  });
  lines.style.removeProperty('pointer-events');
  return hidden;
};
/** How far the focus ring of the focused letter (an outline outside the cell) reaches past the cell. */
const ringReach = (m: Mounted) => {
  const style = getComputedStyle(m.root.activeElement as HTMLElement);
  expect(style.outlineStyle, 'a focus ring').not.toBe('none');
  return Number.parseFloat(style.outlineOffset) + Number.parseFloat(style.outlineWidth);
};
/**
 * The sides where the focused letter, or its focus ring, passes the edge of what the field shows: the field scrolls,
 * so it clips.
 */
const cut = (m: Mounted, what: 'letter' | 'ring') => {
  const letter = m.root.activeElement as HTMLElement;
  const reach = what === 'ring' ? ringReach(m) : 0;
  const r = letter.getBoundingClientRect();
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
    .map(([side, px]) => `${letter.getAttribute('aria-label')}: ${side} ${px.toFixed(1)}px`);
};

const frame = () => window.frameElement?.getBoundingClientRect() ?? { x: 0, y: 0 };
const at = (x: number, y: number) => ({ x: x + frame().x, y: y + frame().y });
/** A touch drag through the DevTools protocol: down at the first point, moving through the others, up at the last. */
async function touchDrag(points: readonly (readonly [number, number])[]): Promise<void> {
  const [first, ...rest] = points;
  await cdp().send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [at(...(first ?? [0, 0]))],
  });
  for (const p of rest)
    await cdp().send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [at(...p)] });
  await cdp().send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await new Promise((resolve) => setTimeout(resolve, 50));
}
/** A mouse or pen drag through the DevTools protocol. */
async function drag(points: readonly (readonly [number, number])[], pointerType: 'mouse' | 'pen' = 'mouse') {
  const send = (type: 'mouseMoved' | 'mousePressed' | 'mouseReleased', [x, y]: readonly [number, number]) =>
    cdp().send('Input.dispatchMouseEvent', {
      type,
      ...at(x, y),
      pointerType,
      ...(type === 'mouseMoved' ? { button: 'left', buttons: 1 } : { button: 'left', clickCount: 1 }),
    });
  const [first, ...rest] = points;
  await cdp().send('Input.dispatchMouseEvent', {
    type: 'mouseMoved',
    ...at(...(first ?? [0, 0])),
    pointerType,
  });
  await send('mousePressed', first ?? [0, 0]);
  for (const p of rest) await send('mouseMoved', p);
  await send('mouseReleased', rest.at(-1) ?? first ?? [0, 0]);
  await new Promise((resolve) => setTimeout(resolve, 50));
}
const tap = (el: Element) => drag([centre(el)]);

/** Arrow keys from one cell to another. */
const walk = (from: Cell, to: Cell): Key[] => [
  ...Array.from(
    { length: Math.abs(to[0] - from[0]) },
    (): Key => (to[0] > from[0] ? 'ArrowDown' : 'ArrowUp'),
  ),
  ...Array.from(
    { length: Math.abs(to[1] - from[1]) },
    (): Key => (to[1] > from[1] ? 'ArrowRight' : 'ArrowLeft'),
  ),
];

describe('marking words', () => {
  it('[student, phone] drags across "KOT": a stroke in its palette colour, a tick in the list, announced', async () => {
    const m = await mount(byName('word-search-polish'), { width: 390 });
    const span = spanOf(m, 'kot');
    const [from, to] = ends(span);
    expect(getComputedStyle(m.root.querySelector('[role="grid"]') as Element).touchAction).toBe('none');
    const [fx, fy] = centre(cell(m, from));
    const [tx, ty] = centre(cell(m, to));
    await touchDrag([
      [fx, fy],
      [fx + (tx - fx) * 0.4, fy + (ty - fy) * 0.4],
      [tx, ty],
    ]);
    await settled(m);
    expect(m.element.getAnswers()).toEqual({ [entryOf(m, 'kot')]: span });
    // The stroke takes the word's palette slot (the first entry: slot 1), drawn under the letters.
    const stroke = strokeOf(m, 'kot') as SVGLineElement;
    expect(stroke.dataset.palette).toBe('1');
    const probe = document.createElement('span');
    probe.style.color = 'var(--astl-palette-1)';
    m.container.append(probe);
    expect(getComputedStyle(stroke).stroke).toBe(getComputedStyle(probe).color);
    const entry = button(m, 'kot').closest('li') as HTMLElement;
    expect(entry.hasAttribute('data-marked')).toBe(true);
    expect(entry.querySelector('.sign svg')).not.toBeNull();
    expect(button(m, 'kot').textContent).toContain('znalezione');
    expect(m.announced.at(-1)).toBe('Znaleziono „KOT”, 1 z 8.');
    expect(m.root.querySelector('.status')?.textContent).toBe('Znaleziono „KOT”, 1 z 8.');
    // Pressing a found word in the list releases it, and the focus stays there.
    button(m, 'kot').focus();
    await press(['Enter']);
    await settled(m);
    expect(m.element.getAnswers()).toEqual({});
    expect(m.changes).toEqual([{ [entryOf(m, 'kot')]: span }, { [entryOf(m, 'kot')]: '' }]);
    expect(m.announced.at(-1)).toBe('Odznaczono „KOT”, 0 z 8.');
    expect(m.root.activeElement).toBe(button(m, 'kot'));
  });

  it('[keyboard student] finds "KOT" with the arrow keys and Enter on its first and last letter', async () => {
    const m = await mount(byName('word-search-polish'), { locale: 'en' });
    const [from, to] = ends(spanOf(m, 'kot'));
    const start = cell(m, [0, 0]);
    expect(start.tabIndex).toBe(0);
    expect(cell(m, [0, 1]).tabIndex).toBe(-1);
    start.focus();
    await press([...walk([0, 0], from), 'Enter']);
    await settled(m);
    expect(m.announced.at(-1)).toBe(
      `First letter “K”, row ${from[0] + 1}, column ${from[1] + 1}. Now the last one.`,
    );
    expect(cell(m, from).getAttribute('aria-label')).toBe(
      `K, row ${from[0] + 1}, column ${from[1] + 1}, first letter`,
    );
    await press(walk(from, to));
    await settled(m);
    // The line being made follows the focus.
    expect(m.root.querySelector('svg.lines line.draft')?.getAttribute('data-span')).toBe(
      formatSpan(from, to),
    );
    await press(['Enter']);
    await settled(m);
    expect(m.element.getAnswers()).toEqual({ [entryOf(m, 'kot')]: formatSpan(from, to) });
    expect(m.announced.at(-1)).toBe('Found “KOT”, 1 of 8.');
    expect(cell(m, to).getAttribute('aria-label')).toBe(`T, row ${to[0] + 1}, column ${to[1] + 1}, marked`);
    expect(m.root.activeElement).toBe(cell(m, to));
    // The same line again, backwards: found already.
    await press(['Enter', ...walk(to, from), 'Enter']);
    expect(m.announced.at(-1)).toBe('“KOT” is found already.');
    await expectNoSeriousViolations(m.container);
  });

  it('snaps a mouse drag to the nearest direction, and a pen drags too', async () => {
    const m = await mount(byName('word-search-polish'), { locale: 'en' });
    const [from, to] = ends(spanOf(m, 'kot'));
    const [fx, fy] = centre(cell(m, from));
    const [tx, ty] = centre(cell(m, to));
    const width = cell(m, from).getBoundingClientRect().width;
    // Off the diagonal, ending a column past the last letter at the edge of the grid: snapped and kept inside.
    await drag([
      [fx, fy],
      [tx + width * 0.7, ty + width * 0.2],
    ]);
    await settled(m);
    expect(m.element.getAnswers()).toEqual({ [entryOf(m, 'kot')]: formatSpan(from, to) });
    const [pf, pt] = ends(spanOf(m, 'pies'));
    await drag([centre(cell(m, pt)), centre(cell(m, pf))], 'pen');
    await settled(m);
    // Backwards: the span as drawn, from its last letter.
    expect(m.element.getAnswers()[entryOf(m, 'pies')]).toBe(formatSpan(pt, pf));
  });

  it('tells a line that is not straight, one that spells no word, and cancels with the same letter or Escape', async () => {
    const m = await mount(byName('word-search-animals'), { locale: 'en' });
    await tap(cell(m, [0, 0]));
    await tap(cell(m, [1, 2]));
    expect(m.announced.at(-1)).toBe('Not a straight line: mark a row, a column or a diagonal.');
    await tap(cell(m, [5, 0]));
    await tap(cell(m, [5, 2]));
    expect(m.announced.at(-1)).toBe('“EGX” is not on the list.');
    await tap(cell(m, [2, 2]));
    await tap(cell(m, [2, 2]));
    expect(m.announced.at(-1)).toBe('Cancelled.');
    cell(m, [3, 3]).focus();
    await press(['Enter', 'Escape']);
    await settled(m);
    expect(m.announced.at(-1)).toBe('Cancelled.');
    expect(m.root.querySelector('[data-first]')).toBeNull();
    expect(m.element.getAnswers()).toEqual({});
    // A word not found yet, pressed in the list, gets a hint.
    button(m, 'cow').click();
    expect(m.announced.at(-1)).toBe('Find “COW” in the letters.');
  });

  it('[student] with clues: the line is saved for the pressed clue, and nothing says whether it is right until Check', async () => {
    const m = await mount(byName('word-search-clues'));
    const clue = button(m, 'kot');
    expect(shown(clue)).toBe('Zwierzę, które miauczy, słowo jeszcze niezaznaczone');
    expect(clue.getAttribute('aria-pressed')).toBe('false');
    clue.focus();
    await press(['Enter']);
    await settled(m);
    expect(clue.getAttribute('aria-pressed')).toBe('true');
    expect(m.announced.at(-1)).toBe('Wybrano wskazówkę „Zwierzę, które miauczy”: teraz zaznacz jej słowo.');
    // The focus goes on to the letters, where keyboard users mark the word.
    expect(m.root.activeElement?.getAttribute('role')).toBe('gridcell');
    // A line that is not the word: saved all the same, with no check.
    await tap(cell(m, [5, 0]));
    await tap(cell(m, [5, 2]));
    await settled(m);
    const kot = entryOf(m, 'kot');
    expect(m.element.getAnswers()).toEqual({ [kot]: 'r6c1-r6c3' });
    expect(m.announced.at(-1)).toBe('Zaznaczono słowo do „Zwierzę, które miauczy”, 1 z 4.');
    expect(clue.getAttribute('aria-pressed')).toBe('false');
    expect(clue.textContent).toContain('słowo zaznaczone');
    const entry = clue.closest('li') as HTMLElement;
    expect(entry.querySelector('.astl-verdict, [part~="solution"]')).toBeNull();
    expect(entry.querySelector('.sign svg.astl-verdict-icon')).toBeNull();
    expect(strokeOf(m, 'kot')?.dataset.span).toBe('r6c1-r6c3');
    // Check: the verdict shows on the entry (icon, word and border style).
    m.element.feedback = { slots: { [kot]: 'incorrect' }, group: 'incorrect' };
    await settled(m);
    expect(entry.dataset.verdict).toBe('incorrect');
    expect(getComputedStyle(entry).borderTopStyle).toBe('dashed');
    expect(entry.querySelector('.astl-verdict')?.textContent?.trim()).toBe('Jeszcze nie');
    // Without a clue pressed, a line is matched against the listed words: here there are none.
    await tap(cell(m, [0, 0]));
    await tap(cell(m, [0, 1]));
    expect(m.announced.at(-1)).toBe('„HP” nie ma na liście. Przy wskazówce najpierw ją naciśnij.');
    // Pressing a marked clue releases its line; pressing it again chooses it.
    clue.click();
    await settled(m);
    expect(m.element.getAnswers()).toEqual({});
    clue.click();
    await settled(m);
    expect(clue.getAttribute('aria-pressed')).toBe('true');
    cell(m, [0, 0]).focus();
    await press(['Escape']);
    await settled(m);
    expect(clue.getAttribute('aria-pressed')).toBe('false');
    expect(m.announced.at(-1)).toBe('Anulowano.');
  });
});

describe('attempts and display', () => {
  it('restores what it can show: straight lines in the grid, for a listed word only where it reads', async () => {
    const m = await mount(byName('word-search-mixed'), { locale: 'en' });
    const [apple, pear, banana, plum] = m.model.components[0]?.slots ?? [];
    const right = spanOf(m, 'apple');
    const [from, to] = ends(right);
    m.element.setAnswers({
      [apple as string]: formatSpan(to, from),
      [pear as string]: 'r1c2-r1c3',
      [banana as string]: 'r1c1-r2c3',
      [plum as string]: 'r7c6-r7c7',
    });
    await settled(m);
    expect(m.element.getAnswers()).toEqual({
      [apple as string]: formatSpan(to, from),
      [plum as string]: 'r7c6-r7c7',
    });
    expect(m.element.units()).toEqual({ answered: 2, total: 4 });
    m.element.setAnswers({ [apple as string]: '', [plum as string]: 'R7C6-R7C7' });
    await settled(m);
    expect(m.element.getAnswers()).toEqual({});
  });

  it('shows the solution as a dotted line and a note, for a clue with its word; locked, nothing takes a press', async () => {
    const m = await mount(byName('word-search-mixed'), { locale: 'en' });
    const [apple, , banana] = m.model.components[0]?.slots ?? [];
    m.element.setAnswers({ [apple as string]: spanOf(m, 'apple') });
    m.element.solution = Object.fromEntries(
      (m.model.components[0]?.slots ?? []).map((slot) => [slot, keySpan(m, slot)]),
    );
    m.element.disabled = true;
    await settled(m);
    const note = (slot: string) => m.root.querySelector(`li[data-item="${slot}"] [part~="solution"]`);
    expect(note(apple as string)).toBeNull();
    const [[r1, c1], [r2, c2]] = ends(spanOf(m, 'banana'));
    expect(note(banana as string)?.textContent?.trim()).toBe(
      `Correct answer: BANANA, row ${r1 + 1}, column ${c1 + 1} to row ${r2 + 1}, column ${c2 + 1}`,
    );
    // A dot behind each letter of the three words not found: pear, banana, plum.
    expect(
      [...m.root.querySelectorAll('svg.lines .solution')].map((g) => g.querySelectorAll('circle').length),
    ).toEqual([4, 6, 4]);
    expect([...m.root.querySelectorAll('li button')].every((b) => (b as HTMLButtonElement).disabled)).toBe(
      true,
    );
    expect(m.root.querySelectorAll('[role="gridcell"][tabindex]')).toHaveLength(0);
    await tap(cell(m, [0, 0]));
    await tap(cell(m, [0, 3]));
    expect(m.changes).toEqual([]);
    await expectNoSeriousViolations(m.container);
  });

  it.each(TEST_THEMES)(
    '[student] reads the letters over the strokes: the line being made, a found word, the solution (%s theme)',
    async (theme) => {
      const m = await mount(byName('word-search-animals'), { locale: 'en', theme });
      const span = spanOf(m, 'sheep');
      const [from, to] = ends(span);
      // The first letter tapped and the focus on the last: the line being made.
      await tap(cell(m, from));
      await press(walk(from, to));
      await settled(m);
      expect(m.root.querySelector('svg.lines line.draft')?.getAttribute('data-span')).toBe(span);
      expect(covered(m, span)).toEqual([]);
      await tap(cell(m, to));
      await settled(m);
      expect(strokeOf(m, 'sheep')?.dataset.span).toBe(span);
      expect(covered(m, span)).toEqual([]);
      // Handed in: a dot behind each letter of the three words not found.
      m.element.solution = Object.fromEntries(
        (m.model.components[0]?.slots ?? []).map((slot) => [slot, keySpan(m, slot)]),
      );
      m.element.disabled = true;
      await settled(m);
      expect(m.root.querySelectorAll('svg.lines .solution')).toHaveLength(3);
      for (const word of ['cow', 'pig', 'horse', 'sheep'])
        expect(covered(m, spanOf(m, word)), word).toEqual([]);
    },
  );

  it('[keyboard student] sees the whole focus ring on letters at every edge, where the grid scrolls sideways too', async () => {
    // A grid that fits: its four corners.
    let m = await mount(byName('word-search-animals'), { locale: 'en' });
    cell(m, [0, 0]).focus();
    for (const keys of [['ArrowRight', 'ArrowLeft'], ['End'], ['PageDown'], ['Home']] as Key[][]) {
      await press(keys);
      expect(cut(m, 'ring')).toEqual([]);
    }
    // A grid wider than its field at 320 px: the far corners, scrolled to the end of the field, then back.
    document.body.replaceChildren();
    m = await mount(byName('word-search-largest'), { locale: 'en', width: 320 });
    const field = m.root.querySelector('.field') as HTMLElement;
    expect(field.scrollWidth).toBeGreaterThan(field.clientWidth);
    cell(m, [0, 0]).focus();
    await press(['End']);
    field.scrollLeft = field.scrollWidth;
    expect(cut(m, 'ring')).toEqual([]);
    for (const keys of [['PageDown', 'PageDown', 'PageDown', 'PageDown'], ['Home']] as Key[][]) {
      await press(keys);
      expect(cut(m, 'ring')).toEqual([]);
    }
    expect(field.scrollLeft).toBe(0);
  });

  it('[keyboard student] walks a row wider than the field at 320 px: each letter comes all into view, ring and all, the field scrolling only as far as that needs', async () => {
    const m = await mount(byName('word-search-largest'), { locale: 'en', width: 320 });
    const field = m.root.querySelector('.field') as HTMLElement;
    const right = () => field.getBoundingClientRect().left + field.clientLeft + field.clientWidth;
    const page = [window.scrollX, window.scrollY];
    cell(m, [0, 0]).focus();
    const reach = ringReach(m);
    for (let c = 1; c < 20; c++) {
      // How far the field has to scroll to show the next letter's ring: no more, and nothing when it shows.
      const needed = Math.max(0, cell(m, [0, c]).getBoundingClientRect().right + reach - right());
      const from = field.scrollLeft;
      await press(['ArrowRight']);
      const column = `column ${c + 1}`;
      expect(m.root.activeElement, column).toBe(cell(m, [0, c]));
      expect([cut(m, 'letter'), cut(m, 'ring')], column).toEqual([[], []]);
      expect(field.scrollLeft - from, column).toBeCloseTo(needed, 0);
    }
    expect([window.scrollX, window.scrollY]).toEqual(page);
  });

  it('[student] presses a letter the field shows in part, after the keys: nothing scrolls under the mouse or the finger', async () => {
    const m = await mount(byName('word-search-largest'), { locale: 'en', width: 320 });
    const field = m.root.querySelector('.field') as HTMLElement;
    const right = field.getBoundingClientRect().left + field.clientLeft + field.clientWidth;
    cell(m, [0, 0]).focus();
    await press(['ArrowRight']);
    // The first column the field shows in part, pressed on what shows of it: by mouse in row 1, by touch in row 2.
    const c = Array.from({ length: 20 }, (_, i) => i).find(
      (i) => cell(m, [0, i]).getBoundingClientRect().right > right + 0.5,
    ) as number;
    const shows = (r: number) => {
      const box = cell(m, [r, c]).getBoundingClientRect();
      return [(box.left + right) / 2, box.top + box.height / 2] as const;
    };
    await drag([shows(0)]);
    expect([m.root.activeElement === cell(m, [0, c]), field.scrollLeft]).toEqual([true, 0]);
    await press(['Escape']);
    await touchDrag([shows(1)]);
    expect([m.root.activeElement === cell(m, [1, c]), field.scrollLeft]).toEqual([true, 0]);
  });

  it('names the grid, its letters and the list, in the UI language', async () => {
    const m = await mount(byName('word-search-animals'), { locale: 'pl' });
    const grid = m.root.querySelector('[role="grid"]') as HTMLElement;
    expect(grid.getAttribute('aria-label')).toBe('Siatka liter 6 na 6');
    expect(grid.lang).toBe('pl');
    expect(m.root.getElementById(grid.getAttribute('aria-describedby') ?? '')?.textContent).toBe(
      'Strzałki przesuwają. Naciśnij Enter na pierwszej literze słowa, a potem na ostatniej. Escape anuluje.',
    );
    expect(m.root.querySelectorAll('[role="row"]')).toHaveLength(6);
    expect(cell(m, [0, 0]).getAttribute('aria-label')).toBe('S, wiersz 1, kolumna 1');
    expect(m.root.querySelector('ul.words')?.getAttribute('aria-label')).toBe('Słowa do znalezienia');
    expect(shown(button(m, 'cow'))).toBe('COW, jeszcze nieznalezione');
  });

  it('fits a 20 by 20 grid into 320 px with letters of at least 14 px, square cells and the list below', async () => {
    const m = await mount(byName('word-search-largest'), { locale: 'en', width: 320 });
    expectNoOverflow(m.container);
    const first = cell(m, [0, 0]).getBoundingClientRect();
    expect(Math.abs(first.width - first.height)).toBeLessThan(0.5);
    expect(Number.parseFloat(getComputedStyle(cell(m, [0, 0])).fontSize)).toBeGreaterThanOrEqual(14);
    const grid = (m.root.querySelector('.paper') as HTMLElement).getBoundingClientRect();
    const list = (m.root.querySelector('.words') as HTMLElement).getBoundingClientRect();
    expect(list.top).toBeGreaterThanOrEqual(grid.bottom);
    // The strokes lie on the letters, inside the paper's padding.
    const box = (selector: string) =>
      (m.root.querySelector(selector) as Element).getBoundingClientRect().toJSON();
    expect(box('svg.lines')).toEqual(box('.grid'));
    // Wide: 44 px letters, the list beside the grid.
    m.container.style.inlineSize = '1280px';
    await settled(m);
    expect(Math.round(cell(m, [0, 0]).getBoundingClientRect().width)).toBe(44);
    const beside = (m.root.querySelector('.words') as HTMLElement).getBoundingClientRect();
    expect(beside.left).toBeGreaterThanOrEqual(
      (m.root.querySelector('.paper') as HTMLElement).getBoundingClientRect().right,
    );
  });
});
