/**
 * `<astl-word-search>` in a real browser, for what the fixture matrix does not see: lines made by touch, mouse and
 * pen drags (snapped to a direction), by taps and by the keyboard; the messages for lines that are not straight,
 * spell no word or a word found already; clues; releasing from the list; what an attempt can restore; the grid's
 * names, the strokes' palette colours and paint order (under the letters), the layout at 320 px, the letter with the
 * focus in view with its whole ring where the grid scrolls, and announcements. A line of letters: words across its
 * wrap by finger, mouse, taps and keys, a finger that scrolls the page over it, its loops open at a wrap. The brief's
 * Gherkin scenarios are marked with their role.
 */
import { type Answers, type ChangeDetail, PlayerEvent } from '@astl/core';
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
import { finger } from '../testing/pointer.js';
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

afterEach(async () => {
  document.body.replaceChildren();
  await cdp().send('Emulation.setEmulatedMedia', { features: [{ name: 'forced-colors', value: '' }] });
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
/** Rows and letters in a row. */
const sizeOf = (m: Mounted) => {
  const rows = m.root.querySelectorAll('[role="row"]');
  return [rows.length, rows[0]?.querySelectorAll('.cell').length ?? 0] as const;
};
const cell = (m: Mounted, [r, c]: Cell) =>
  m.root.querySelector(`[data-cell="${r * sizeOf(m)[1] + c}"]`) as HTMLElement;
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
 * order. The strokes of a grid take no pointer events, so hit tests (and axe) look through them; for the probe only,
 * they take them.
 */
const covered = (m: Mounted, span: string) => {
  const lines = m.root.querySelector<SVGSVGElement>('svg.lines');
  lines?.style.setProperty('pointer-events', 'auto');
  const [from, to] = ends(span);
  const hidden = (lineCells(from, to, ...sizeOf(m)) ?? []).flatMap(([r, c]) => {
    const letter = cell(m, [r, c]);
    const top = m.root.elementFromPoint(...centre(letter));
    return letter === top ? [] : [`r${r + 1}c${c + 1}: ${top?.localName ?? 'nothing'}`];
  });
  lines?.style.removeProperty('pointer-events');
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
const touchDrag = (points: readonly (readonly [number, number])[]) =>
  finger(...points.map(([x, y]) => ({ x, y })));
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
    const taken = await touchDrag([
      [fx, fy],
      [fx + (tx - fx) * 0.4, fy + (ty - fy) * 0.4],
      [tx, ty],
    ]);
    // Moves the browser would scroll with, were they not taken, spend the next tap where it scrolls nothing.
    expect(taken).toEqual([true, true]);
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
    // A finger on it scrolls the page.
    expect(getComputedStyle(m.root.querySelector('[role="grid"]') as Element).touchAction).toBe('auto');
    expect(await touchDrag([centre(cell(m, [0, 0])), centre(cell(m, [0, 3]))])).not.toContain(true);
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

describe('a line of letters', () => {
  /** The letters in each row the line is wrapped to. */
  const rowsOf = (m: Mounted) => {
    const rows: string[] = [];
    let top = Number.NaN;
    for (const letter of m.root.querySelectorAll<HTMLElement>('.cell')) {
      if (letter.offsetTop !== top) rows.push('');
      top = letter.offsetTop;
      rows[rows.length - 1] += letter.textContent;
    }
    return rows;
  };
  /** The letters with a loop of this kind behind them, a `[` or `]` where it is closed: "ŚLIW" of "[ŚLIWKA]". */
  const looped = (m: Mounted, kind: string) =>
    [...m.root.querySelectorAll<HTMLElement>(`.band.${kind}`)]
      .map((band) => {
        const edge = getComputedStyle(band);
        const [open, close] = [edge.borderInlineStartWidth, edge.borderInlineEndWidth].map(
          (width) => width !== '0px',
        );
        return `${open ? '[' : ''}${band.parentElement?.textContent}${close ? ']' : ''}`;
      })
      .join('');
  const letter = (m: Mounted, n: number) => cell(m, [0, n - 1]);
  const colour = (m: Mounted, token: string) => {
    const probe = document.createElement('span');
    probe.style.color = `var(--astl-${token})`;
    m.container.append(probe);
    const value = getComputedStyle(probe).color;
    probe.remove();
    return value;
  };

  it('[student, phone] drags over a word that goes on in the next row at 320 px: one loop, open at the wrap', async () => {
    const m = await mount(byName('word-search-line'), { width: 320 });
    expect(rowsOf(m)).toEqual(['INBANA', 'NZNMAL', 'INAUXA', 'DŚŚLIW', 'KANOZJ']);
    expectNoOverflow(m.container);
    const span = spanOf(m, 'malina');
    expect(span).toBe('r1c10-r1c15');
    // Off the end of one row, then to the word's last letter in the next.
    const taken = await touchDrag([
      centre(letter(m, 10)),
      centre(letter(m, 12)),
      centre(letter(m, 13)),
      centre(letter(m, 15)),
    ]);
    expect(taken).toEqual([true, true, true]);
    await settled(m);
    expect(m.element.getAnswers()).toEqual({ [entryOf(m, 'malina')]: span });
    expect(looped(m, 'found')).toBe('[MALINA]');
    const band = letter(m, 10).querySelector('.band') as HTMLElement;
    expect(getComputedStyle(band).borderTopColor).toBe(colour(m, 'palette-3'));
    expect(covered(m, span)).toEqual([]);
    expect(button(m, 'malina').closest('li')?.hasAttribute('data-marked')).toBe(true);
    expect(m.announced.at(-1)).toBe('Znaleziono „MALINA”, 1 z 3.');
  });

  it('[student, phone] scrolls the page with a finger that sets out down over the letters; a tap marks', async () => {
    const m = await mount(byName('word-search-line'), { width: 320 });
    expect(getComputedStyle(m.root.querySelector('.grid') as Element).touchAction).toBe('pan-y pinch-zoom');
    const [x, y] = centre(letter(m, 3));
    expect(
      await touchDrag([
        [x, y],
        [x + 1, y + 4],
        [x + 6, y + 30],
        [x + 90, y + 90],
      ]),
    ).not.toContain(true);
    await settled(m);
    expect([m.announced, m.changes, looped(m, 'draft')]).toEqual([[], [], '']);
    expect(letter(m, 1).tabIndex, 'the tab stop stays').toBe(0);
    // Set down, a finger shows nothing yet, and a move too small to tell stays the browser's (Chromium keeps those to
    // itself, Safari sends them); lifted there, it was a tap.
    await cdp().send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [at(x, y)] });
    m.element.requestUpdate();
    await settled(m);
    expect(looped(m, 'draft')).toBe('');
    const move = new Event('touchmove', { bubbles: true, cancelable: true });
    expect(letter(m, 3).dispatchEvent(move), 'left to the browser').toBe(true);
    await cdp().send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await settled(m);
    expect(m.announced).toEqual(['Pierwsza litera „B”, 3 z 30. Teraz ostatnia.']);
    expect(looped(m, 'draft')).toBe('[B]');
    // Scrolling on to the rest of the word keeps the first letter.
    await touchDrag([
      [x, y],
      [x, y + 60],
    ]);
    await settled(m);
    expect(looped(m, 'draft')).toBe('[B]');
    await touchDrag([centre(letter(m, 7))]);
    await settled(m);
    expect(m.element.getAnswers()).toEqual({ [entryOf(m, 'banan')]: 'r1c3-r1c7' });
  });

  it('[keyboard student] walks across the wrap and marks a word from its end, the loop following', async () => {
    const m = await mount(byName('word-search-line'), { width: 320 });
    const active = () => Number((m.root.activeElement as HTMLElement).dataset.cell) + 1;
    letter(m, 1).focus();
    const went: number[] = [];
    // To the end and back; along, over the end of the row; down, where a row has a letter there; up again.
    for (const key of [
      'End',
      'ArrowRight',
      'Home',
      'ArrowLeft',
      'ArrowUp',
      'ArrowDown',
      'ArrowLeft',
    ] as Key[]) {
      await press([key]);
      went.push(active());
    }
    expect(went).toEqual([30, 30, 1, 1, 1, 7, 6]);
    await press([...Array.from({ length: 4 }, (): Key => 'ArrowDown'), 'ArrowDown']);
    expect(active(), 'nothing below the last row').toBe(30);
    await press(['ArrowLeft', 'ArrowLeft', 'ArrowLeft', 'ArrowLeft', 'Enter']);
    await settled(m);
    expect(m.announced.at(-1)).toBe('Pierwsza litera „A”, 26 z 30. Teraz ostatnia.');
    expect(letter(m, 26).getAttribute('aria-label')).toBe('A, 26 z 30, pierwsza litera');
    await press(Array.from({ length: 5 }, (): Key => 'ArrowLeft'));
    await settled(m);
    expect(looped(m, 'draft')).toBe('[ŚLIWKA]');
    expect(getComputedStyle(letter(m, 21)).outlineStyle, 'a focus ring').not.toBe('none');
    // The ring is inside: the letters touch, and the next one's fill would cover it.
    expect(Number.parseFloat(getComputedStyle(letter(m, 21)).outlineOffset)).toBe(-3);
    await press(['Enter']);
    await settled(m);
    expect(m.element.getAnswers()).toEqual({ [entryOf(m, 'sliwka')]: 'r1c26-r1c21' });
    expect(looped(m, 'found')).toBe('[ŚLIWKA]');
    expect(letter(m, 25).getAttribute('aria-label')).toBe('K, 25 z 30, zaznaczona');
    await expectNoSeriousViolations(m.container);
  });

  it('takes the nearest letter of the nearest row for a mouse that leaves the letters', async () => {
    const m = await mount(byName('word-search-line'), { locale: 'en', width: 320 });
    const status = () => m.root.querySelector('.status')?.textContent;
    const [x1, y1] = centre(letter(m, 1));
    // Past the end of the row, where the mark of the wrap stands; then below the last row; then between two rows.
    await drag([
      [x1, y1],
      [x1 + 260, y1 + 10],
    ]);
    expect(status()).toBe('“INBANA” is not on the list.');
    await drag([
      [x1, y1],
      [x1 + 3 * 44, y1 + 600],
    ]);
    expect(status()).toBe('“INBANANZNMALINAUXADŚŚLIWKANO” is not on the list.');
    await drag([
      [x1, y1],
      [x1 + 44, y1 + 33],
    ]);
    expect(status()).toBe('“INBANANZ” is not on the list.');
    // The last row is shorter: past its end is its last letter, though one of the row above is nearer.
    document.body.replaceChildren();
    const short = await mount(byName('word-search-line-shortest'), { width: 320 });
    const [x7, y7] = centre(letter(short, 7));
    await drag([
      [x7, y7],
      [x7 + 5 * 44, y7 - 20],
    ]);
    expect(short.announced.at(-1)).toBe('„MJWU” nie ma na liście.');
  });

  it('starts no line from a press between two rows or on the mark of a wrap', async () => {
    const m = await mount(byName('word-search-line'), { width: 320 });
    const [x1, y1] = centre(letter(m, 1));
    await drag([
      [x1, y1 + 30],
      [x1 + 44, y1 + 60],
    ]);
    await drag([[x1 + 5 * 44 + 36, y1]]);
    await settled(m);
    expect([m.announced, looped(m, 'draft')]).toEqual([[], '']);
  });

  it('shows where the words are, letters counted along the line; locked, a finger scrolls the page', async () => {
    const m = await mount(byName('word-search-line-clues'), { locale: 'en', width: 320 });
    const slots = m.model.components[0]?.slots ?? [];
    m.element.setAnswers({ [entryOf(m, 'river')]: spanOf(m, 'river') });
    m.element.solution = Object.fromEntries(slots.map((slot) => [slot, keySpan(m, slot)]));
    m.element.disabled = true;
    await settled(m);
    expect([...m.root.querySelectorAll('[part~="solution"]')].map((p) => p.textContent?.trim())).toEqual([
      'Correct answer: letters 10 to 7',
      'Correct answer: DESERT, letters 20 to 15',
      'Correct answer: WATERFALL, letters 43 to 35',
    ]);
    const ringed = [...m.root.querySelectorAll('.cell:has(> .dot)')].map((el) => el.textContent).join('');
    expect(ringed).toBe('EKALTRESEDLLAFRETAW');
    // The rings' colours are theirs alone: the icons of three words not found, and of the whole, stay outlines.
    m.element.feedback = { slots: { [entryOf(m, 'river')]: 'correct' }, group: 'partial' };
    await settled(m);
    expect(
      [...m.root.querySelectorAll('.astl-verdict-icon circle')].map((c) => getComputedStyle(c).fill),
    ).toEqual(['none', 'none', 'none', 'none']);
    expect(looped(m, 'found')).toBe('[RIVER]');
    expect(getComputedStyle(m.root.querySelector('.grid') as Element).touchAction).toBe('auto');
    expect(await touchDrag([centre(letter(m, 1)), centre(letter(m, 4))])).not.toContain(true);
    await tap(letter(m, 1));
    await settled(m);
    expect([m.changes, looped(m, 'draft')]).toEqual([[], '']);
    expect(m.root.querySelectorAll('.cell[tabindex]')).toHaveLength(0);
    await expectNoSeriousViolations(m.container);
  });

  it('marks where a row goes on in the next, and only there, for eyes only', async () => {
    const m = await mount(byName('word-search-line-shortest'), { width: 320 });
    const marked = () =>
      [...m.root.querySelectorAll<HTMLElement>('.turn')].flatMap((turn, i) => {
        const [x, y] = centre(letter(m, i + 1));
        // Right of the letter's edge, on the arrow: hit tests go in paint order.
        return turn === m.root.elementFromPoint(x + 22 + 14, y) ? [i + 1] : [];
      });
    expect([rowsOf(m), marked()]).toEqual([['MLANOO', 'MJWU'], [6]]);
    // Within a row the next letter lies on the mark, with a fill that hides it.
    expect(getComputedStyle(letter(m, 2)).backgroundColor).toBe(colour(m, 'canvas'));
    m.container.style.inlineSize = '768px';
    await settled(m);
    expect([rowsOf(m), marked()]).toEqual([['MLANOOMJWU'], []]);
    expect([...m.root.querySelectorAll('.turn')].every((t) => t.getAttribute('aria-hidden') === 'true')).toBe(
      true,
    );
    const grid = m.root.querySelector('[role="grid"]') as HTMLElement;
    expect(grid.getAttribute('aria-label')).toBe('Linia, 10 liter');
    expect(grid.querySelectorAll('[role="row"]')).toHaveLength(1);
  });

  it('keeps its loops, the letters and the ribbon apart in forced colours', async () => {
    const m = await mount(byName('word-search-line'), { width: 320 });
    m.element.setAnswers({ [entryOf(m, 'banan')]: spanOf(m, 'banan') });
    await settled(m);
    await cdp().send('Emulation.setEmulatedMedia', {
      features: [{ name: 'forced-colors', value: 'active' }],
    });
    const style = (el: Element | null) => getComputedStyle(el as Element);
    const band = style(letter(m, 4).querySelector('.band'));
    const plain = style(letter(m, 9));
    expect(band.borderTopWidth).toBe('3px');
    expect(band.borderTopColor).not.toBe(band.backgroundColor);
    expect(band.borderTopColor).not.toBe(plain.backgroundColor);
    expect(plain.color).not.toBe(band.backgroundColor);
  });
});
