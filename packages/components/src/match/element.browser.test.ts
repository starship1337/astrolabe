/**
 * `<astl-match>` in a real browser, for what the fixture matrix does not see: lines joined with taps, touch, a drag
 * and the keyboard, either side first; lines removed three ways; the select fallback; line geometry and palette
 * colours; announcements; the grid's accessible names; cards on a phone; several answers in a row (`multiple`). The
 * briefs' Gherkin scenarios are marked.
 */
import { type Answers, type ChangeDetail, PlayerEvent } from '@astl/core';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { cdp, page, userEvent } from 'vitest/browser';
import {
  elementContext,
  expectNoOverflow,
  expectNoSeriousViolations,
  installTokens,
} from '../../../player/src/testing/index.js';
import { selectChevron } from '../../../tokens/src/testing/select.js';
import { press } from '../matrix/testing/keyboard.js';
import { CONFORMANCE_SALT, conformanceEngine } from '../testing/fixtures.js';
import { type FixtureModel, fixtureModels } from '../testing/models.js';
import { MatchElement, matchElement } from './element.js';
import { matchManifest } from './manifest.js';

const engine = conformanceEngine();
const models = (await fixtureModels()).filter((m) => m.components.some((c) => c.tag === matchManifest.tag));
const byName = (name: string) => models.find((m) => m.name === name) as FixtureModel;

beforeAll(async () => {
  if (!customElements.get(matchManifest.tag)) customElements.define(matchManifest.tag, MatchElement);
  await page.viewport(1100, 1400);
});

afterEach(() => {
  document.body.replaceChildren();
});

interface Mounted {
  readonly element: MatchElement;
  readonly root: ShadowRoot;
  readonly container: HTMLElement;
  readonly start: HTMLButtonElement;
  readonly announced: string[];
  readonly changes: Answers[];
}

/** The fixture's view element (its `variant` replaced when given) in a `width` px canvas, attached like a player. */
async function mount(
  model: FixtureModel,
  options: { locale?: string; width?: number; variant?: string | null } = {},
): Promise<Mounted> {
  installTokens();
  const template = document.createElement('template');
  template.innerHTML = model.view;
  const element = document.importNode(
    template.content.querySelector('astl-match') as Element,
    true,
  ) as MatchElement;
  if (options.variant === null) element.removeAttribute('variant');
  else if (options.variant !== undefined) element.setAttribute('variant', options.variant);
  customElements.upgrade(element);
  const announced: string[] = [];
  element.attach(
    elementContext(
      [matchElement],
      matchManifest.tag,
      { locale: options.locale ?? 'pl', number: 0, seed: null },
      announced,
    ),
  );
  const changes: Answers[] = [];
  element.addEventListener(PlayerEvent.change, (e) =>
    changes.push((e as CustomEvent<ChangeDetail>).detail.answers),
  );
  const start = document.createElement('button');
  start.textContent = 'Start';
  const container = document.createElement('div');
  container.className = 'astl-test-canvas astl-theme';
  container.dataset.theme = 'light';
  container.lang = model.metadata.lang;
  container.style.inlineSize = `${options.width ?? 768}px`;
  container.append(element);
  document.body.append(start, container);
  await settled({ element } as Mounted);
  return { element, root: element.shadowRoot as ShadowRoot, container, start, announced, changes };
}

const settled = async (m: Pick<Mounted, 'element'>) => {
  await m.element.updateComplete;
  await new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));
};
/** After a change of width: the lines' board applies a resize a frame later. */
const resized = async (m: Pick<Mounted, 'element'>) => {
  await settled(m);
  await settled(m);
};
/** The id of the row or column whose text is `label`. */
const idOf = (m: Mounted, label: string) =>
  [...m.element.children].find((child) => child.textContent?.trim() === label)?.id ?? '';
const tile = (m: Mounted, label: string) =>
  [...m.root.querySelectorAll<HTMLElement>('.tile')].find(
    (t) => t.dataset.item === idOf(m, label),
  ) as HTMLElement;
const button = (m: Mounted, label: string) => tile(m, label).querySelector('button') as HTMLButtonElement;
const lineOf = (m: Mounted, label: string) =>
  [...m.root.querySelectorAll<SVGGElement>('svg.lines g[data-to]')].find(
    (g) => g.dataset.from === idOf(m, label),
  );
const centre = (el: Element) => {
  const r = el.getBoundingClientRect();
  return [r.x + r.width / 2, r.y + r.height / 2] as const;
};
/** Where a line runs, in viewport coordinates. */
function ends(g: SVGGElement): number[] {
  const box = (g.ownerSVGElement as SVGSVGElement).getBoundingClientRect();
  const line = g.querySelector('line') as SVGLineElement;
  return ['x1', 'y1', 'x2', 'y2'].map((a, i) => Number(line.getAttribute(a)) + (i % 2 === 0 ? box.x : box.y));
}
/** Whether the line of row `row` runs between the centres of its dots (within a pixel). */
function joinsDots(m: Mounted, row: string, column: string): boolean {
  const g = lineOf(m, row);
  const dot = (label: string) => centre(tile(m, label).querySelector('.dot') as Element);
  const expected = [...dot(row), ...dot(column)];
  return g !== undefined && ends(g).every((v, i) => Math.abs(v - (expected[i] ?? Number.NaN)) <= 1);
}

const frame = () => window.frameElement?.getBoundingClientRect() ?? { x: 0, y: 0 };
/** A tap through the DevTools protocol: touch start and end at viewport point `x`, `y`. */
async function tapAt(x: number, y: number): Promise<void> {
  const point = { x: x + frame().x, y: y + frame().y };
  await cdp().send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] });
  await cdp().send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await new Promise((resolve) => setTimeout(resolve, 50));
}
const tap = (el: Element) => tapAt(...centre(el));
async function mouse(type: 'mouseMoved' | 'mousePressed' | 'mouseReleased', x: number, y: number) {
  await cdp().send('Input.dispatchMouseEvent', {
    type,
    x: x + frame().x,
    y: y + frame().y,
    ...(type === 'mouseMoved' ? { buttons: 1 } : { button: 'left', clickCount: 1 }),
  });
}

describe('lines: joining and removing', () => {
  it('[student, phone] taps "Warszawa", then "Polska", then the line: the line is gone and the row is unanswered', async () => {
    const m = await mount(byName('match-polish'), { width: 390 });
    const [warszawa, polska] = [idOf(m, 'Warszawa'), idOf(m, 'Polska')];
    expect(getComputedStyle(button(m, 'Warszawa')).touchAction).toBe('manipulation');
    await tap(button(m, 'Warszawa'));
    await settled(m);
    expect(button(m, 'Warszawa').getAttribute('aria-pressed')).toBe('true');
    await tap(button(m, 'Polska'));
    await settled(m);
    expect(m.element.getAnswers()).toEqual({ [warszawa]: polska });
    expect(joinsDots(m, 'Warszawa', 'Polska')).toBe(true);
    expect(m.announced.at(-1)).toBe('Połączono „Warszawa” z „Polska”, 1 z 3');
    expect(button(m, 'Warszawa').textContent).toContain('połączono z: Polska');
    expect(button(m, 'Polska').textContent).toContain('połączono z: Warszawa');

    const [x1, y1, x2, y2] = ends(lineOf(m, 'Warszawa') as SVGGElement) as [number, number, number, number];
    await tapAt((x1 + x2) / 2, (y1 + y2) / 2);
    await settled(m);
    expect(lineOf(m, 'Warszawa')).toBeUndefined();
    expect(m.element.getAnswers()).toEqual({});
    expect(m.changes).toEqual([{ [warszawa]: polska }, { [warszawa]: '' }]);
    expect(m.announced.at(-1)).toBe('„Warszawa” nie ma już pary, 0 z 3');
    expect(button(m, 'Warszawa').textContent).toContain('bez połączenia');
  });

  it('joins either side first, and a press on another item of the same side picks that one instead', async () => {
    const m = await mount(byName('match-polish'), { locale: 'en' });
    await userEvent.click(button(m, 'Niemcy'));
    await userEvent.click(button(m, 'Francja'));
    await settled(m);
    expect(button(m, 'Niemcy').getAttribute('aria-pressed')).toBe('false');
    expect(button(m, 'Francja').getAttribute('aria-pressed')).toBe('true');
    await userEvent.click(button(m, 'Paryż'));
    await settled(m);
    expect(m.element.getAnswers()).toEqual({ [idOf(m, 'Paryż')]: idOf(m, 'Francja') });
    expect(m.announced.at(-1)).toBe('Joined “Paryż” with “Francja”, 1 of 3');
  });

  it('with the keyboard: Space picks, the arrows choose a partner, Enter joins; Escape, Delete and a second press', async () => {
    const m = await mount(byName('match-polish'), { locale: 'en' });
    const [berlin, niemcy] = [idOf(m, 'Berlin'), idOf(m, 'Niemcy')];
    button(m, 'Berlin').focus();
    await press(['Space']);
    expect(m.announced.at(-1)).toBe(
      'Picked “Berlin”. Press its partner, or choose it with the arrow keys and press Enter.',
    );
    await press(['ArrowDown']);
    expect(m.announced.at(-1)).toBe('“Polska”');
    await press(['ArrowDown']);
    await settled(m);
    expect(tile(m, 'Niemcy').hasAttribute('data-target')).toBe(true);
    // The line being made runs from the row's dot to the partner chosen so far.
    const draft = m.root.querySelector<SVGGElement>('svg.lines g:not([data-to])') as SVGGElement;
    expect(ends(draft).map(Math.round)).toEqual(
      [
        ...centre(tile(m, 'Berlin').querySelector('.dot') as Element),
        ...centre(tile(m, 'Niemcy').querySelector('.dot') as Element),
      ].map(Math.round),
    );
    await press(['Enter']);
    await settled(m);
    expect(m.element.getAnswers()).toEqual({ [berlin]: niemcy });
    expect(m.announced.at(-1)).toBe('Joined “Berlin” with “Niemcy”, 1 of 3');
    expect(m.root.activeElement).toBe(button(m, 'Berlin'));

    // Escape cancels a half-made link.
    await press(['Space', 'ArrowDown', 'Escape']);
    await settled(m);
    expect(m.announced.at(-1)).toBe('“Berlin” stays as it was.');
    expect(button(m, 'Berlin').getAttribute('aria-pressed')).toBe('false');
    expect(m.element.getAnswers()).toEqual({ [berlin]: niemcy });
    // Delete removes the line of the focused row; so does pressing a picked row again.
    await press(['Backspace']);
    expect(m.element.getAnswers()).toEqual({});
    expect(m.announced.at(-1)).toBe('“Berlin” is no longer joined, 0 of 3');
    m.element.setAnswers({ [berlin]: niemcy });
    await settled(m);
    await press(['Space', 'Space']);
    await settled(m);
    expect(m.element.getAnswers()).toEqual({});
    expect(m.changes.map((c) => c[berlin])).toEqual([niemcy, '', '']);
    await expectNoSeriousViolations(m.container);
  });

  it('joins with a mouse drag: the line follows the pointer, then snaps between the dots', async () => {
    const m = await mount(byName('match-polish'), { locale: 'en' });
    const [fx, fy] = centre(button(m, 'Warszawa'));
    const [tx, ty] = centre(button(m, 'Polska'));
    await mouse('mouseMoved', fx, fy);
    await mouse('mousePressed', fx, fy);
    for (const f of [0.2, 0.5]) await mouse('mouseMoved', fx + (tx - fx) * f, fy + (ty - fy) * f);
    await settled(m);
    const draft = m.root.querySelector<SVGGElement>('svg.lines g:not([data-to])') as SVGGElement;
    expect(ends(draft).slice(2).map(Math.round)).toEqual(
      [fx + (tx - fx) * 0.5, fy + (ty - fy) * 0.5].map(Math.round),
    );
    await mouse('mouseMoved', tx, ty);
    await mouse('mouseReleased', tx, ty);
    await settled(m);
    expect(m.element.getAnswers()).toEqual({ [idOf(m, 'Warszawa')]: idOf(m, 'Polska') });
    expect(joinsDots(m, 'Warszawa', 'Polska')).toBe(true);
    // The click that ends the drag is not a second press: the line stays.
    expect(button(m, 'Warszawa').getAttribute('aria-pressed')).toBe('false');
  });

  it('colours each row in palette order and a column in the colour of its first row; lines follow a resize', async () => {
    const m = await mount(byName('match-polish'), { width: 768 });
    const [first, , third] = m.element.rows.map((row) => row.textContent ?? '') as [string, string, string];
    const dot = (label: string) => getComputedStyle(tile(m, label).querySelector('.dot') as Element);
    expect([first, third].map((label) => tile(m, label).dataset.palette)).toEqual(['1', '3']);
    m.element.setAnswers({ [idOf(m, third)]: idOf(m, 'Polska'), [idOf(m, first)]: idOf(m, 'Polska') });
    await settled(m);
    // Joined: a filled dot in the colour of the first row joined to the column; not joined: a ring.
    expect(tile(m, 'Polska').dataset.palette).toBe('3');
    expect(dot('Polska').backgroundColor).toBe(dot(third).borderTopColor);
    expect(dot('Niemcy').backgroundColor).not.toBe(dot('Niemcy').borderTopColor);
    m.element.setAnswers({ [idOf(m, third)]: '' });
    await settled(m);
    expect(tile(m, 'Polska').dataset.palette).toBe('1');
    m.container.style.inlineSize = '420px';
    await resized(m);
    expect(joinsDots(m, first, 'Polska')).toBe(true);
    // Moved elsewhere in the page, it still follows resizes.
    m.element.remove();
    m.container.append(m.element);
    m.container.style.inlineSize = '600px';
    await resized(m);
    expect(joinsDots(m, first, 'Polska')).toBe(true);
  });

  it('locked: no line takes a tap, tiles and lists are disabled', async () => {
    const m = await mount(byName('match-polish'));
    m.element.setAnswers({ [idOf(m, 'Berlin')]: idOf(m, 'Niemcy') });
    m.element.disabled = true;
    await settled(m);
    expect(m.root.querySelectorAll('svg.lines .hit')).toHaveLength(0);
    expect(
      [...m.root.querySelectorAll('button, select')].every((c) => (c as HTMLButtonElement).disabled),
    ).toBe(true);
    await userEvent.click(button(m, 'Berlin'), { force: true });
    expect(m.changes).toEqual([]);
  });
});

describe('lines: a narrow board', () => {
  const NAMES = ['Pszczelarz', 'Weterynarz', 'Przewodnik', 'Kominiarz'];
  const WORKS = [
    'opiekuje się pszczołami i zbiera z uli słodki miód',
    'leczy zwierzęta domowe i gospodarskie',
    'oprowadza wycieczki po najpiękniejszych zabytkach',
    'czyści przewody kominowe w kamienicach',
  ];
  const sides = (m: Mounted) =>
    [...m.root.querySelectorAll<HTMLElement>('.side')].map((side) => side.getBoundingClientRect());
  /** How many lines the name of the item `label` takes. */
  const linesOf = (m: Mounted, label: string) => {
    const range = document.createRange();
    range.selectNodeContents([...m.element.children].find((c) => c.textContent?.trim() === label) as Node);
    return new Set([...range.getClientRects()].map((rect) => Math.round(rect.top))).size;
  };
  /** The boxes of the names, rows' labels and columns' texts. */
  const names = (m: Mounted) => [...m.root.querySelectorAll<HTMLElement>('.label, .text')];
  /**
   * The words of a name's box that take two lines (hyphenated or broken) though they fit whole in the box it has for a
   * line (the nearest box around it that is no inline: a tile's button).
   */
  const fittingSplit = (box: HTMLElement) => {
    let holder: HTMLElement = box;
    while (getComputedStyle(holder).display === 'inline' && holder.parentElement !== null)
      holder = holder.parentElement;
    const style = getComputedStyle(holder);
    const room =
      holder.clientWidth -
      Number.parseFloat(style.paddingInlineStart) -
      Number.parseFloat(style.paddingInlineEnd);
    const split: string[] = [];
    const range = document.createRange();
    for (const slot of box.querySelectorAll('slot')) {
      for (const node of slot.assignedNodes({ flatten: true })) {
        const texts: Text[] = [];
        if (node instanceof Text) texts.push(node);
        else {
          const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
          while (walker.nextNode()) texts.push(walker.currentNode as Text);
        }
        for (const text of texts) {
          for (const word of text.data.matchAll(/\S+/g)) {
            range.setStart(text, word.index);
            range.setEnd(text, word.index + word[0].length);
            const rects = [...range.getClientRects()].filter((r) => r.width > 0);
            const width = rects.reduce((sum, r) => sum + r.width, 0);
            if (new Set(rects.map((r) => Math.round(r.top))).size > 1 && width <= room) split.push(word[0]);
          }
        }
      }
    }
    return split;
  };

  it('[student, phone] on a narrow board: short names keep their line, long ones take the rest, 2rem for the lines', async () => {
    // A question 376 px wide (the test canvas pads it by 12 px), under 30rem: room for each name on one line in any
    // face (CI's are wider than macOS's), while the even split gave the descriptions no more than the names.
    const m = await mount(byName('match-lines-long-words'), { width: 400 });
    await resized(m);
    const [rows, columns] = sides(m) as [DOMRect, DOMRect];
    for (const name of NAMES) expect(linesOf(m, name), name).toBe(1);
    expect(columns.width).toBeGreaterThan(rows.width + 20);
    expect(Math.round(columns.left - rows.right)).toBeGreaterThanOrEqual(32);
    expectNoOverflow(m.container);
    // Words go to the next line whole, never broken anywhere: a name hyphenates only where a word is wider than it.
    const text = getComputedStyle(tile(m, WORKS[2] as string).querySelector('.text') as Element);
    expect(text.overflowWrap).toBe('break-word');
    for (const box of names(m)) expect(fittingSplit(box), box.textContent ?? '').toEqual([]);
    // Wide, the sides share the board evenly, as before.
    m.container.style.inlineSize = '768px';
    await resized(m);
    const [wideRows, wideColumns] = sides(m) as [DOMRect, DOMRect];
    expect(Math.abs(wideRows.width - wideColumns.width)).toBeLessThanOrEqual(1);
  });

  it('[student] hyphenates a name only where one of its words is wider than its side; other words go to the next line whole', async () => {
    // Hyphenated everywhere, a word at a line's end split wherever a part of it fitted, though it fit whole on the
    // next line ("gospodar-skie" in a side 270 px wide on a desktop).
    const m = await mount(byName('match-lines-long-words'), { width: 768 });
    await resized(m);
    expect(names(m)).toHaveLength(8);
    for (const box of names(m)) {
      expect(getComputedStyle(box).hyphens, box.textContent ?? '').toBe('manual');
      expect(fittingSplit(box), box.textContent ?? '').toEqual([]);
    }
    // A word wider than any side on a phone: its name hyphenates, in the content's language, and only words as long:
    // no word that fits takes two lines, in that name or another.
    const long = [...m.element.children].find((c) => c.textContent?.trim() === 'Kominiarz') as HTMLElement;
    long.textContent = 'Konstantynopolitańczykowianeczka';
    m.container.style.inlineSize = '330px';
    await resized(m);
    await resized(m);
    const boxOf = (item: Element) =>
      names(m).find((box) =>
        [...box.querySelectorAll('slot')].some((slot) => slot.assignedElements().includes(item)),
      ) as HTMLElement;
    expect(getComputedStyle(boxOf(long)).hyphens).toBe('auto');
    for (const box of names(m)) expect(fittingSplit(box), box.textContent ?? '').toEqual([]);
    expectNoOverflow(m.container);
  });

  it('[student, phone] never breaks a word without a hyphen: a word a fraction too wide for its side hyphenates its name', async () => {
    // A word a fraction of a pixel wider than its side (114.3 px in a side of 113.9, read as 114 and given half a pixel)
    // counted as fitting, so its name did not hyphenate and the word broke anywhere ("najpiękniejs|zych" at 348 px).
    const m = await mount(byName('match-lines-long-words'), { width: 420 });
    /** Words that take two lines in a name that does not hyphenate: broken without a hyphen. */
    const broken: string[] = [];
    const range = document.createRange();
    for (let width = 420; width >= 300; width -= 1) {
      m.container.style.inlineSize = `${width}px`;
      await resized(m);
      for (const box of names(m)) {
        if (getComputedStyle(box).hyphens !== 'manual') continue;
        for (const slot of box.querySelectorAll('slot')) {
          for (const node of slot.assignedNodes({ flatten: true })) {
            const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
            const texts: Text[] = node instanceof Text ? [node] : [];
            while (walker.nextNode()) texts.push(walker.currentNode as Text);
            for (const text of texts) {
              for (const word of text.data.matchAll(/\S+/g)) {
                range.setStart(text, word.index);
                range.setEnd(text, word.index + word[0].length);
                const tops = [...range.getClientRects()]
                  .filter((r) => r.width > 0)
                  .map((r) => Math.round(r.top));
                if (new Set(tops).size > 1) broken.push(`${width} px: ${word[0]}`);
              }
            }
          }
        }
      }
    }
    expect(broken).toEqual([]);
  });

  it('measures its names again once a face has loaded, which may change their words and not their boxes', async () => {
    // A late web font widens a word without resizing the box its observer follows: a choice made in the fallback face
    // stayed, and the word broke without a hyphen.
    const m = await mount(byName('match-lines-long-words'), { width: 768 });
    await resized(m);
    const [box] = names(m);
    if (box === undefined) throw new Error('no name');
    // A choice from another face: nothing about the box changes, so no observer measures it again.
    box.toggleAttribute('data-hyphens', true);
    await resized(m);
    expect(box.hasAttribute('data-hyphens')).toBe(true);
    document.fonts.dispatchEvent(new Event('loadingdone'));
    await resized(m);
    expect(box.hasAttribute('data-hyphens')).toBe(false);
  });

  it('joins the right dots in the narrow layout and after a resize to the wide one and back', async () => {
    const m = await mount(byName('match-lines-long-words'), { width: 330 });
    m.element.setAnswers(
      Object.fromEntries(NAMES.map((name, i) => [idOf(m, name), idOf(m, WORKS[i] as string)])),
    );
    await settled(m);
    const all = () => NAMES.every((name, i) => joinsDots(m, name, WORKS[i] as string));
    expect(all()).toBe(true);
    m.container.style.inlineSize = '768px';
    await resized(m);
    expect(all()).toBe(true);
    m.container.style.inlineSize = '236px';
    await resized(m);
    expect(all()).toBe(true);
    expectNoOverflow(m.container);
  });

  it('[author] keeps the width its names need in a float, a box that sizes to its content', async () => {
    const m = await mount(byName('match-lines-long-words'), { width: 1000 });
    m.element.style.setProperty('float', 'inline-start');
    await settled(m);
    // A size container would have no width there: 0 px, every name a letter a line.
    expect(m.element.getBoundingClientRect().width).toBeGreaterThan(300);
    for (const name of NAMES) expect(linesOf(m, name), name).toBe(1);
    expectNoOverflow(m.container);
  });

  it('lays its board out in a float and through resizes with no ResizeObserver loop', async () => {
    const loops: string[] = [];
    const onError = (event: ErrorEvent) => {
      if (event.message.includes('ResizeObserver')) loops.push(event.message);
    };
    window.addEventListener('error', onError);
    try {
      const m = await mount(byName('match-lines-long-words'), { width: 400 });
      const board = () => m.root.querySelector('.board') as HTMLElement;
      expect(board().hasAttribute('data-narrow')).toBe(true);
      for (const [width, narrow] of [
        [768, false],
        [330, true],
        [1000, false],
        [236, true],
      ] as const) {
        m.container.style.inlineSize = `${width}px`;
        await resized(m);
        expect(board().hasAttribute('data-narrow'), `${width} px`).toBe(narrow);
      }
      // In a box sized by its content the board's layout changes the host's width: still no loop.
      m.element.style.setProperty('float', 'inline-start');
      for (const width of [1000, 400, 1000]) {
        m.container.style.inlineSize = `${width}px`;
        await resized(m);
      }
    } finally {
      window.removeEventListener('error', onError);
    }
    expect(loops).toEqual([]);
  });

  it("keeps its sides when a check shows the right partners: a row's solution line wraps at the row's width", async () => {
    const m = await mount(byName('match-polish'), { width: 330 });
    const [rows, columns] = sides(m).map((side) => side.width) as [number, number];
    m.element.solution = {
      [idOf(m, 'Warszawa')]: idOf(m, 'Polska'),
      [idOf(m, 'Berlin')]: idOf(m, 'Niemcy'),
      [idOf(m, 'Paryż')]: idOf(m, 'Francja'),
    };
    await settled(m);
    expect(m.root.querySelectorAll('.tile > .astl-solution')).toHaveLength(3);
    // The line ("Poprawna odpowiedź: Niemcy") wraps under the name; only its own padding counts towards the side.
    const [after, otherSide] = sides(m).map((side) => side.width) as [number, number];
    expect(after).toBeLessThanOrEqual(rows + 25);
    expect(otherSide).toBe(columns);
  });
});

describe('lines: the select fallback', () => {
  it('[screen-reader student] joins without drawing: lines appear, and grading matches the grid of the same source', async () => {
    const model = byName('match-polish');
    const m = await mount(model, { locale: 'pl' });
    const summary = m.root.querySelector('summary') as HTMLElement;
    expect(summary.textContent).toBe('Użyj list rozwijanych');
    summary.focus();
    await press(['Enter']);
    const pairs = [
      ['Warszawa', 'Polska'],
      ['Berlin', 'Francja'],
      ['Paryż', 'Niemcy'],
    ] as const;
    for (const [row, column] of pairs) {
      const label = [...m.root.querySelectorAll('label.pick')].find((l) => l.textContent?.includes(row));
      await userEvent.selectOptions(label?.querySelector('select') as HTMLSelectElement, idOf(m, column));
    }
    await settled(m);
    for (const [row, column] of pairs) expect(joinsDots(m, row, column), row).toBe(true);
    const lines = m.element.getAnswers();
    expect(Object.keys(lines)).toHaveLength(3);

    // The grid variant of the same source: the same view but `variant`, so the same ids and the same key.
    const grid = await mount(model, { variant: null });
    for (const [row, column] of pairs) {
      await userEvent.click(page.getByRole('radio', { name: `${row}: ${column}`, exact: true }));
    }
    expect(grid.element.getAnswers()).toEqual(lines);
    const source = model.fixture.source.replace(' variant="lines"', '');
    const gridKey = await engine.compile(source, { salt: CONFORMANCE_SALT });
    if (!gridKey.ok) throw new Error('the grid source does not compile');
    expect(engine.grade(gridKey.key, grid.element.getAnswers())).toEqual(engine.grade(model.key, lines));
    expect(engine.grade(model.key, lines).score).toBeCloseTo(1 / 3, 5);
  });

  it('[student] the way to the lists stays quiet under the board: muted ink, not the accent', async () => {
    const m = await mount(byName('match-polish'));
    const colour = (value: string) => {
      const probe = m.container.appendChild(document.createElement('span'));
      probe.style.color = value;
      return getComputedStyle(probe).color;
    };
    const summary = getComputedStyle(m.root.querySelector('summary') as HTMLElement).color;
    expect(summary).toBe(colour('var(--astl-ink-muted)'));
    expect(summary).not.toBe(colour('var(--astl-accent)'));
  });

  it("draws each list's chevron itself, inset from the inline end like the dropdown's, mirrored right to left", async () => {
    const m = await mount(byName('match-polish'));
    (m.root.querySelector('summary') as HTMLElement).click();
    const selects = [...m.root.querySelectorAll('select')];
    expect(selects).toHaveLength(3);
    for (const dir of ['ltr', 'rtl']) {
      m.container.dir = dir;
      for (const select of selects) {
        expect(selectChevron(select)?.end, dir).toBeGreaterThanOrEqual(12);
        expect(selectChevron(select)?.room, dir).toBeGreaterThanOrEqual(4);
        expect(selectChevron(select)?.centred, dir).toBe(true);
      }
    }
  });

  it('shows what the lines show: a line drawn by a tap selects its partner in the list', async () => {
    const m = await mount(byName('match-polish'));
    await userEvent.click(button(m, 'Paryż'));
    await userEvent.click(button(m, 'Francja'));
    await settled(m);
    const select = [...m.root.querySelectorAll('label.pick')]
      .find((l) => l.textContent?.includes('Paryż'))
      ?.querySelector('select') as HTMLSelectElement;
    expect(select.value).toBe(idOf(m, 'Francja'));
    expect(select.lang).toBe('pl');
  });
});

describe('pictures', () => {
  /** The dataset with a square picture that loads in place of each of its files, named by that file. */
  const drawn = (name: string): FixtureModel => {
    const model = byName(name);
    const square = encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 9 9" width="96" height="96"><path d="M0 0H9V9H0z"/></svg>',
    );
    const view = model.view.replace(
      /https:\/\/assets[^"]+\/([a-z]+\.svg)/g,
      (_, file) => `data:image/svg+xml,${square}#/${file}`,
    );
    return { ...model, view };
  };
  /** The pictures shown in `el`: loaded, laid out and with room on screen, by their file names. */
  const shown = (el: Element) =>
    [...el.querySelectorAll('slot')]
      .flatMap((slot) => slot.assignedElements({ flatten: true }))
      .concat(el)
      .flatMap((holder) => [...holder.querySelectorAll('img')])
      .filter((img) => img.naturalWidth > 0 && img.checkVisibility() && img.getBoundingClientRect().width > 0)
      .map((img) => img.src.split('/').at(-1));
  const loaded = (m: Mounted) =>
    Promise.all(
      [...m.root.querySelectorAll('img'), ...m.element.querySelectorAll('img')].map((i) => i.decode()),
    );
  const named = (m: Mounted, alt: string) =>
    [...m.element.children].find((child) => child.querySelector('img')?.alt === alt)?.id ?? '';
  /** The accessible names of the radios, in document order. */
  const radios = (m: Mounted) =>
    [...m.root.querySelectorAll<HTMLInputElement>('input[type="radio"]')].map((r) => r.ariaLabel);

  it('[screen-reader student] grid: a picture names its row, its column and the radios by its alt text', async () => {
    const m = await mount(byName('match-picture-columns'), { locale: 'en' });
    const rows = [
      'It has three corners.',
      'A wall clock',
      'All four of its sides are equal.',
      'A warning sign',
    ];
    expect(radios(m).toSorted()).toEqual(
      rows.flatMap((row) => ['A triangle', 'A square', 'A circle'].map((c) => `${row}: ${c}`)).toSorted(),
    );
    for (const row of rows)
      expect(page.getByRole('radiogroup', { name: row, exact: true }).elements(), row).toHaveLength(1);
    for (const column of ['A triangle', 'A square', 'A circle'])
      expect(page.getByRole('columnheader', { name: column, exact: true }).elements(), column).toHaveLength(
        1,
      );
    await userEvent.click(page.getByRole('radio', { name: 'A wall clock: A circle', exact: true }));
    expect(m.element.getAnswers()).toEqual({ [named(m, 'A wall clock')]: named(m, 'A circle') });
    // The solution under a row says the column's picture in words.
    m.element.setAnswers({ [named(m, 'A wall clock')]: named(m, 'A square') });
    m.element.solution = { [named(m, 'A wall clock')]: named(m, 'A circle') };
    await settled(m);
    expect(m.root.querySelector('.astl-solution bdi')?.textContent).toBe('A circle');
    await expectNoSeriousViolations(m.container);
  });

  it('[student, phone] grid: every option shows the picture of its column, as the head of a wide table does', async () => {
    const m = await mount(drawn('match-picture-columns'), { locale: 'en', width: 1000 });
    await loaded(m);
    const files = ['triangle.svg', 'square.svg', 'circle.svg'];
    expect([...m.root.querySelectorAll('.column')].flatMap(shown)).toEqual(files);
    expect([...m.root.querySelectorAll('.option')].flatMap(shown)).toEqual([]);
    for (const width of [390, 320]) {
      m.container.style.inlineSize = `${width}px`;
      await settled(m);
      expect([...m.root.querySelectorAll('.column')].flatMap(shown)).toEqual([]);
      const rows = [...m.root.querySelectorAll('.row')];
      expect(rows).toHaveLength(4);
      for (const row of rows) expect([...row.querySelectorAll('.option')].flatMap(shown)).toEqual(files);
      for (const option of m.root.querySelectorAll('.option')) {
        const picture = (option.querySelector('img') as HTMLImageElement).getBoundingClientRect();
        expect([picture.width, picture.height]).toEqual([56, 56]);
        // The picture stands for the column's name: no words of its alt text beside it.
        expect(option.textContent?.trim()).toBe('');
      }
      expectNoOverflow(m.container);
    }
    // A pick leaves the pictures as they are: drawn again, they would load again.
    const before = [...m.root.querySelectorAll('.option img')];
    await userEvent.click(m.root.querySelector('.option') as HTMLElement);
    await settled(m);
    expect(m.changes).toHaveLength(1);
    expect([...m.root.querySelectorAll('.option img')]).toEqual(before);
    expect([...m.root.querySelectorAll('.option img')].every((img, i) => img === before[i])).toBe(true);
    await expectNoSeriousViolations(m.container);
  });

  it('[student, phone] grid: a picture wider than its option shrinks with it', async () => {
    const model = drawn('match-picture-columns');
    const view = model.view.replaceAll('width="56" height="56"', 'width="900" height="900"');
    const m = await mount({ ...model, view }, { locale: 'en', width: 320 });
    await loaded(m);
    const options = [...m.root.querySelectorAll('.option')];
    expect(options).toHaveLength(12);
    for (const option of options) {
      const picture = (option.querySelector('img') as HTMLImageElement).getBoundingClientRect();
      expect(picture.width).toBeGreaterThan(100);
      expect(picture.right).toBeLessThanOrEqual(option.getBoundingClientRect().right);
      expect(Math.abs(picture.width - picture.height)).toBeLessThanOrEqual(1);
    }
    expectNoOverflow(m.container);
  });

  it('[screen-reader student] lines: tiles, announcements, the lists and the solution say the alt text', async () => {
    const m = await mount(byName('match-pictures-polish'));
    const [pies, ptak, buda, gniazdo] = ['Pies', 'Ptak', 'Buda', 'Gniazdo'].map((alt) => named(m, alt)) as [
      string,
      string,
      string,
      string,
    ];
    const tileOf = (id: string) =>
      [...m.root.querySelectorAll<HTMLElement>('.tile')].find((t) => t.dataset.item === id) as HTMLElement;
    const join2 = async (from: string, to: string) => {
      await userEvent.click(tileOf(from).querySelector('button') as HTMLElement);
      await userEvent.click(tileOf(to).querySelector('button') as HTMLElement);
      await settled(m);
    };
    await join2(pies, buda);
    expect(m.announced.at(-1)).toBe('Połączono „Pies” z „Buda”, 1 z 3');
    expect(tileOf(pies).querySelector('button')?.textContent).toContain('połączono z: Buda');
    expect(tileOf(buda).querySelector('button')?.textContent).toContain('połączono z: Pies');
    expect(page.getByRole('button', { name: /^Pies\s*, połączono z: Buda$/ }).elements()).toHaveLength(1);
    // The lists: a label per row, an option per column.
    (m.root.querySelector('summary') as HTMLElement).click();
    const picks = [...m.root.querySelectorAll('label.pick')];
    expect(picks.map((pick) => pick.querySelector('span')?.textContent).toSorted()).toEqual([
      'Pies',
      'Pszczoła',
      'Ptak',
    ]);
    for (const pick of picks)
      expect([...pick.querySelectorAll('option')].map((option) => option.textContent)).toEqual([
        'Wybierz',
        'Ul',
        'Nora w ziemi',
        'Buda',
        'Gniazdo',
      ]);
    await join2(ptak, named(m, 'Ul'));
    m.element.solution = { [pies]: buda, [ptak]: gniazdo };
    await settled(m);
    expect(tileOf(ptak).querySelector('.astl-solution bdi')?.textContent).toBe('Gniazdo');
    expect(tileOf(pies).querySelector('.astl-solution')).toBeNull();
    await expectNoSeriousViolations(m.container);
  });

  it('[student, phone] lines: pictures on both sides keep the room between them and shrink where they must', async () => {
    const m = await mount(drawn('match-pictures-polish'), { width: 390 });
    // The player's rule for the pictures in the content.
    const content = document.createElement('style');
    content.textContent = 'img { max-inline-size: 100%; block-size: auto; vertical-align: middle; }';
    m.container.append(content);
    await loaded(m);
    const sides = () => [...m.root.querySelectorAll('.side')].map((side) => side.getBoundingClientRect());
    for (const width of [390, 320, 236]) {
      m.container.style.inlineSize = `${width}px`;
      await resized(m);
      const [rows, columns] = sides() as [DOMRect, DOMRect];
      expect(Math.round(columns.left - rows.right), `${width} px`).toBeGreaterThanOrEqual(32);
      expect([...m.root.querySelectorAll('.tile')].flatMap(shown).toSorted()).toEqual([
        'buda.svg',
        'gniazdo.svg',
        'pies.svg',
        'pszczola.svg',
        'ptak.svg',
        'ul.svg',
      ]);
      expectNoOverflow(m.container);
    }
  });
});

describe('grid', () => {
  it('is a table: column headers, one radio group per row named by the row, radios named "row: column"', async () => {
    const m = await mount(byName('match-capitals'), { locale: 'en' });
    expect(m.root.querySelector('[role="table"]')).not.toBeNull();
    expect(
      [...m.root.querySelectorAll('[role="columnheader"]')].map(
        (h) => (h.querySelector('slot') as HTMLSlotElement).assignedNodes()[0]?.textContent,
      ),
    ).toEqual(['Poland', 'Germany', 'France']);
    const group = page.getByRole('radiogroup', { name: 'Kraków', exact: true }).element();
    expect(group.querySelectorAll('input[type="radio"]')).toHaveLength(3);
    await userEvent.click(page.getByRole('radio', { name: 'Kraków: Poland', exact: true }));
    expect(m.element.getAnswers()).toEqual({ [idOf(m, 'Kraków')]: idOf(m, 'Poland') });
    await expectNoSeriousViolations(m.container);
  });

  it('[student] at 390 px each row is a card of option buttons; at 320 px nothing overflows', async () => {
    const m = await mount(byName('match-capitals'), { locale: 'en', width: 390 });
    expect(getComputedStyle(m.root.querySelector('.head') as Element).display).toBe('none');
    for (const row of m.root.querySelectorAll('[part~="row"]')) {
      const options = [...row.querySelectorAll<HTMLElement>('[part~="option"]')];
      expect(options.map((o) => o.textContent?.trim())).toEqual(['Poland', 'Germany', 'France']);
      for (const option of options) {
        expect(getComputedStyle(option).borderTopStyle).toBe('solid');
        expect(getComputedStyle(option).borderTopColor).not.toBe('rgba(0, 0, 0, 0)');
        expect(option.getBoundingClientRect().height).toBeGreaterThanOrEqual(44);
      }
    }
    m.container.style.inlineSize = '320px';
    await settled(m);
    expectNoOverflow(m.container);
  });

  it('becomes a table from 34rem with up to five columns, and later with more', async () => {
    const capitals = await mount(byName('match-capitals'), { width: 600 });
    expect(getComputedStyle(capitals.root.querySelector('.head') as Element).display).toBe('grid');
    const planets = await mount(byName('match-planets'), { width: 768 });
    expect(getComputedStyle(planets.root.querySelector('.head') as Element).display).toBe('none');
    planets.container.style.inlineSize = '1000px';
    await settled(planets);
    expect(getComputedStyle(planets.root.querySelector('.head') as Element).display).toBe('grid');
    expectNoOverflow(planets.container);
  });
});

describe('grid with several answers in a row', () => {
  const HABITATS = 'match-habitats';
  const PLANETS = 'match-planety-cechy';
  const box = (m: Mounted, name: string) =>
    m.root.querySelector<HTMLInputElement>(`input[aria-label="${name}"]`) as HTMLInputElement;
  const tick = (...names: string[]) =>
    names.reduce(
      (done, name) => done.then(() => userEvent.click(page.getByRole('checkbox', { name, exact: true }))),
      Promise.resolve(),
    );
  /** What the player shows once the answers of `m` were checked, with the solution when `solve`. */
  async function graded(m: Mounted, model: FixtureModel, solve = false) {
    const result = engine.grade(model.key, m.element.getAnswers());
    const { verdict = null, items } = result.groups[0] ?? {};
    m.element.feedback = { slots: result.slots, group: verdict, ...(items === undefined ? {} : { items }) };
    m.element.solution = solve ? engine.solution(model.key) : null;
    await settled(m);
    return result;
  }
  const rowOf = (m: Mounted, label: string) =>
    [...m.root.querySelectorAll<HTMLElement>('[part~="row"]')].find((row) =>
      row.querySelector<HTMLInputElement>('input')?.ariaLabel?.startsWith(`${label}: `),
    ) as HTMLElement;
  /** The verdict each box of a row shows on its own: its option's name and the verdict. */
  const marks = (row: HTMLElement) =>
    [...row.querySelectorAll<HTMLElement>('[part~="option"][data-verdict]')].map((o) => [
      o.querySelector('input')?.ariaLabel?.split(': ')[1],
      o.dataset.verdict,
    ]);

  it('[screen-reader student] is a grid: a header per column and row, a checkbox in each cell named "row: column"', async () => {
    const m = await mount(byName(HABITATS), { locale: 'en' });
    const grid = m.root.querySelector('[role="grid"]') as HTMLElement;
    expect([...grid.querySelectorAll('[role="row"]')].map((row) => row.children.length)).toEqual([4, 2, 2]);
    expect(grid.querySelectorAll('[role="columnheader"]')).toHaveLength(3);
    for (const [row, animals] of [
      ['Forest', ['Owl', 'Camel', 'Fox']],
      ['Desert', ['Owl', 'Camel', 'Fox']],
    ] as const) {
      const cells = [...rowOf(m, row).querySelectorAll('[role="gridcell"]')];
      expect(cells.map((cell) => cell.querySelector('input')?.ariaLabel)).toEqual(
        animals.map((animal) => `${row}: ${animal}`),
      );
    }
    expect(m.root.querySelector('.hint')?.textContent).toBe('You can tick several answers in each row.');
    await tick('Forest: Owl', 'Forest: Fox');
    expect(m.element.getAnswers()).toEqual({
      [box(m, 'Forest: Owl').value]: 'true',
      [box(m, 'Forest: Fox').value]: 'true',
    });
    // Cleared again, it is unanswered.
    await tick('Forest: Fox');
    expect(m.changes.at(-1)).toEqual({ [box(m, 'Forest: Fox').value]: '' });
    expect(m.element.units()).toEqual({ answered: 1, total: 1 });
    await expectNoSeriousViolations(m.container);
  });

  it('[keyboard student] has one tab stop: the arrow keys move from cell to cell and Space ticks', async () => {
    const m = await mount(byName(HABITATS), { locale: 'en' });
    const at = () => (m.root.activeElement as HTMLInputElement | null)?.ariaLabel;
    // The rows are shuffled: the desert is first.
    m.start.focus();
    await press(['Tab']);
    expect(at()).toBe('Desert: Owl');
    const path = [
      ['ArrowRight', 'Desert: Camel'],
      ['ArrowDown', 'Forest: Camel'],
      ['Space', 'Forest: Camel'],
      ['End', 'Forest: Fox'],
      ['ArrowRight', 'Forest: Fox'],
      ['Space', 'Forest: Fox'],
      ['ArrowUp', 'Desert: Fox'],
      ['Home', 'Desert: Owl'],
      ['ArrowUp', 'Desert: Owl'],
      ['Space', 'Desert: Owl'],
    ] as const;
    for (const [key, cell] of path) {
      await press([key]);
      expect(at(), key).toBe(cell);
    }
    expect(Object.keys(m.element.getAnswers()).sort()).toEqual(
      ['Forest: Camel', 'Forest: Fox', 'Desert: Owl'].map((name) => box(m, name).value).sort(),
    );
    // Tab leaves the grid, and comes back to the cell it left.
    const end = document.createElement('button');
    end.textContent = 'End';
    document.body.append(end);
    await press(['Tab']);
    expect(document.activeElement).toBe(end);
    await userEvent.tab({ shift: true });
    expect(at()).toBe('Desert: Owl');
  });

  it('[student] scored by the cell: every ticked cell has a verdict of its own, and a new tick clears only that one', async () => {
    const model = byName(HABITATS);
    const m = await mount(model, { locale: 'en' });
    await tick('Forest: Owl', 'Desert: Owl', 'Desert: Camel');
    const result = await graded(m, model);
    // Right: owl in the forest, no camel there, a camel in the desert. Wrong: no fox twice, an owl in the desert.
    expect(result.groups[0]).toMatchObject({ verdict: 'partial', score: 0.5 });
    expect(marks(rowOf(m, 'Forest'))).toEqual([['Owl', 'correct']]);
    expect(marks(rowOf(m, 'Desert'))).toEqual([
      ['Owl', 'incorrect'],
      ['Camel', 'correct'],
    ]);
    expect(m.root.querySelectorAll('[part~="row"][data-verdict]')).toHaveLength(0);
    // A screen reader hears it with the box, and a mark never moves the box in its column.
    const wrong = box(m, 'Desert: Owl');
    const note = m.root.getElementById(wrong.getAttribute('aria-describedby') ?? '');
    expect(note?.textContent?.trim()).toBe('Not yet');
    expect(wrong.getBoundingClientRect().left).toBeCloseTo(
      box(m, 'Forest: Owl').getBoundingClientRect().left,
      0,
    );
    // What was left blank shows with the solution, a line in each row that is not right.
    await graded(m, model, true);
    expect([...m.root.querySelectorAll('.astl-solution')].map((line) => line.textContent?.trim())).toEqual([
      expect.stringMatching(/^Correct answer:\s+Camel, Fox$/),
      expect.stringMatching(/^Correct answer:\s+Owl, Fox$/),
    ]);
    m.element.solution = null;
    await tick('Desert: Owl');
    expect(marks(rowOf(m, 'Desert'))).toEqual([['Camel', 'correct']]);
    expect(marks(rowOf(m, 'Forest'))).toEqual([['Owl', 'correct']]);
  });

  it('[student] scored by the row: one wrong cell makes the row wrong, and a row that fits nothing is right left blank', async () => {
    const model = byName(PLANETS);
    const m = await mount(model, { locale: 'pl', width: 900 });
    const [moon, rings, gas] = [
      'ma co najmniej jeden księżyc',
      'ma pierścienie',
      'jest gazowym olbrzymem',
    ] as const;
    await tick(`Ziemia: ${moon}`, `Saturn: ${moon}`, `Saturn: ${rings}`);
    const result = await graded(m, model);
    expect(result.groups[0]).toMatchObject({ verdict: 'partial', score: 0.5 });
    const verdicts = () =>
      Object.fromEntries(
        ['Merkury', 'Ziemia', 'Saturn', 'Mars'].map((name) => [name, rowOf(m, name).dataset.verdict]),
      );
    expect(verdicts()).toEqual({ Merkury: 'correct', Ziemia: 'correct', Saturn: 'incorrect', Mars: 'empty' });
    // Which of its cells is wrong stays hidden until the solution.
    expect(m.root.querySelectorAll('[part~="option"][data-verdict]')).toHaveLength(0);
    const first = box(m, `Saturn: ${moon}`);
    expect(m.root.getElementById(first.getAttribute('aria-describedby') ?? '')?.textContent?.trim()).toBe(
      'Jeszcze nie',
    );
    await expectNoSeriousViolations(m.container);
    // A change in one row clears the verdict of that row only.
    await tick(`Saturn: ${gas}`);
    expect(verdicts()).toEqual({ Merkury: 'correct', Ziemia: 'correct', Saturn: undefined, Mars: 'empty' });

    // The solution of a row that should be blank says so.
    await tick(`Merkury: ${moon}`);
    await graded(m, model, true);
    const line = (name: string) => rowOf(m, name).querySelector('.astl-solution')?.textContent;
    expect(line('Merkury')?.replace(/\s+/g, ' ').trim()).toBe('Poprawna odpowiedź: żadna');
    expect(line('Mars')?.replace(/\s+/g, ' ').trim()).toBe(`Poprawna odpowiedź: ${moon}`);
    expect(line('Saturn')).toBeUndefined();
    // Left blank rightly, its verdict says so; where nothing marks the row, the solution line does.
    await tick(`Merkury: ${moon}`);
    await graded(m, model, true);
    expect([rowOf(m, 'Merkury').dataset.verdict, line('Merkury')]).toEqual(['correct', undefined]);
    m.element.feedback = { slots: {}, group: 'incorrect' };
    await settled(m);
    expect(line('Merkury')?.replace(/\s+/g, ' ').trim()).toBe('Poprawna odpowiedź: żadna');
    expect(line('Saturn')).toBeUndefined();
  });

  it('[student, phone] at 390 px each row is a card with a checkbox per column, 44 px tall; nothing overflows at 320 px', async () => {
    const m = await mount(byName(PLANETS), { locale: 'pl', width: 390 });
    expect(getComputedStyle(m.root.querySelector('.head') as Element).display).toBe('none');
    for (const row of m.root.querySelectorAll('[part~="row"]')) {
      const options = [...row.querySelectorAll<HTMLElement>('[part~="option"]')];
      expect(options.map((o) => o.querySelector('.name')?.textContent)).toEqual([
        'ma co najmniej jeden księżyc',
        'ma pierścienie',
        'jest gazowym olbrzymem',
      ]);
      for (const option of options) {
        expect(getComputedStyle(option).borderTopStyle).toBe('solid');
        expect(option.getBoundingClientRect().height).toBeGreaterThanOrEqual(44);
      }
    }
    // The words of an option tick it too.
    await userEvent.click(rowOf(m, 'Mars').querySelector('.name') as HTMLElement);
    expect(box(m, 'Mars: ma co najmniej jeden księżyc').checked).toBe(true);
    m.container.style.inlineSize = '320px';
    await settled(m);
    expectNoOverflow(m.container);
  });

  it('takes the cells it knows from outside, and forgets every other value', async () => {
    const m = await mount(byName(HABITATS), { locale: 'en' });
    const [owl, camel] = ['Forest: Owl', 'Desert: Camel'].map((name) => box(m, name).value) as [
      string,
      string,
    ];
    m.element.setAnswers({
      [owl]: 'true',
      [camel]: 'false',
      [idOf(m, 'Forest')]: idOf(m, 'Owl'),
      other: 'true',
    });
    await settled(m);
    expect(m.element.getAnswers()).toEqual({ [owl]: 'true' });
    expect([box(m, 'Forest: Owl').checked, box(m, 'Desert: Camel').checked]).toEqual([true, false]);
    m.element.disabled = true;
    await settled(m);
    expect([...m.root.querySelectorAll('input')].every((input) => input.disabled)).toBe(true);
  });
});
