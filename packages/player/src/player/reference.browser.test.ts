/**
 * Reference sheets in the player: a tab of the table of contents' panel, beside the card and in the drawer alike, a
 * button above the card where the pages show in the bar, one sheet open at a time, and "Enlarge" for a wide table.
 * Never a page: opening one changes no answer, no page and no check.
 */
import {
  type Checker,
  type GradeResult,
  PlayerEvent,
  PRACTICE_POLICY,
  type ReadyDetail,
  TEST_POLICY,
} from '@astl/core';
import { type AstlPlayer, definePlayer } from '@astl/player';
import axe from 'axe-core';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { cdp, page, userEvent } from 'vitest/browser';
import { calloutElement } from '../../../components/src/callout/element.js';
import { choiceElement } from '../../../components/src/choice/element.js';
import { flashCardsElement } from '../../../components/src/flash-cards/element.js';
import { gapElement } from '../../../components/src/gap/element.js';
import { fixtures } from '../../../components/src/testing/fixtures.js';
import en from '../messages/reference/en.json' with { type: 'json' };
import pl from '../messages/reference/pl.json' with { type: 'json' };

// Opaque ids: `k` + 16 lowercase base32 characters.
const id = (name: string) => `k${name.padEnd(16, 'a')}`;
/** 1, 2, ... in letters, for ids. */
const letters = (n: number) => String.fromCharCode(97 + Math.floor(n / 26), 97 + (n % 26));
/** The gap on a line of a page, both counted from 1. */
const gapId = (onPage: number, line: number) => id(`gap${letters(onPage)}x${letters(line)}`);
const gap = (gapped: string) => `<astl-gap id="${gapped}" v="1" size="8"></astl-gap>`;

const FORMULAS =
  `<astl-reference id="${id('formulas')}" label="Wzory skróconego mnożenia">` +
  `<p>Kwadrat sumy: (a + b)² = a² + 2ab + b²</p><p>Kwadrat różnicy: (a - b)² = a² - 2ab + b²</p>` +
  `<astl-callout id="${id('tip')}" v="1" kind="tip"><p>Najpierw poszukaj kwadratów.</p></astl-callout>` +
  `</astl-reference>`;

/** Longer than any panel or screen here. */
const LONG =
  `<astl-reference id="${id('quadratic')}" label="Funkcja kwadratowa" paper="squares">` +
  Array.from({ length: 40 }, (_, i) => `<p>Własność ${i + 1}: parabola ma oś symetrii.</p>`).join('') +
  `</astl-reference>`;

/** Eighteen columns of a word each, wider than the panel by far. */
const WIDE =
  `<astl-reference id="${id('periodic')}" label="Układ okresowy"><table><caption>Pierwiastki</caption><tbody>` +
  Array.from(
    { length: 4 },
    (_, row) =>
      `<tr>${Array.from({ length: 18 }, (_, i) => `<td>${row * 18 + i + 1} pierwiastek</td>`).join('')}</tr>`,
  ).join('') +
  `</tbody></table></astl-reference>`;

const pages = (count: number, lines = 1) =>
  Array.from(
    { length: count },
    (_, i) =>
      `<astl-page id="${id(`page${letters(i)}`)}" label="Zadanie ${i + 1}">` +
      Array.from({ length: lines }, (_, k) => `<p>Oblicz: ${gap(gapId(i + 1, k + 1))}</p>`).join('') +
      `</astl-page>`,
  ).join('');

const doc = (body: string, attributes = 'lang="pl" dir="ltr"') =>
  `<astl-doc format="1" ${attributes}>${body}</astl-doc>`;

const VIEW = doc(pages(4) + FORMULAS + LONG + WIDE);
const ONE_PAGE = doc(pages(1) + FORMULAS);

const result: GradeResult = {
  score: 0,
  max: 1,
  correct: false,
  slots: {},
  groups: [],
  pages: {},
  counts: { correct: 0, partial: 0, incorrect: 1, empty: 0, total: 1 },
};
const checker: Checker = {
  check: async () => ({ result, checksLeft: null }),
  submit: async () => ({ result, solution: null, passed: false, submittedAt: '2026-12-21T12:00:00.000Z' }),
};

beforeAll(() => {
  definePlayer({ elements: [gapElement, choiceElement, calloutElement, flashCardsElement] });
});

afterEach(() => {
  document.body.replaceChildren();
  document.documentElement.style.fontSize = '';
  document.body.style.zoom = '';
  window.scrollTo(0, 0);
});

interface MountOptions {
  readonly view?: string;
  readonly policy?: typeof PRACTICE_POLICY;
  readonly attributes?: Readonly<Record<string, string>>;
  readonly before?: (player: AstlPlayer) => void;
}

async function mount(options: MountOptions = {}): Promise<AstlPlayer> {
  const player = document.createElement('astl-player');
  player.setAttribute('locale', 'pl');
  player.setAttribute('page-nav', 'contents');
  for (const [name, value] of Object.entries(options.attributes ?? {})) player.setAttribute(name, value);
  document.body.append(player);
  options.before?.(player);
  await player.load({
    view: options.view ?? VIEW,
    policy: options.policy ?? { ...PRACTICE_POLICY, checkScope: 'exercise' },
    checker,
  });
  await player.updateComplete;
  return player;
}

const shadow = (player: AstlPlayer) => player.shadowRoot as ShadowRoot;
const $ = <T extends Element = HTMLElement>(player: AstlPlayer, selector: string) =>
  shadow(player).querySelector<T>(selector) as T;
const $$ = <T extends Element = HTMLElement>(player: AstlPlayer, selector: string) => [
  ...shadow(player).querySelectorAll<T>(selector),
];
const box = (player: AstlPlayer, selector: string) => $(player, selector).getBoundingClientRect();
/** A tab, a button or a row by its text. */
const named = (player: AstlPlayer, selector: string, name: string) =>
  $$<HTMLButtonElement>(player, selector).find((el) => el.textContent?.trim() === name) as HTMLButtonElement;
const tab = (player: AstlPlayer, name: string) => named(player, '[role="tab"]', name);
const row = (player: AstlPlayer, name: string) => named(player, '.reference-item', name);
const selected = (player: AstlPlayer) =>
  $$(player, '[role="tab"][aria-selected="true"]').map((el) => el.textContent?.trim());
/** The sheets a reader sees now, by their labels. */
const open = (player: AstlPlayer) =>
  $$(player, 'astl-reference').flatMap((el) =>
    el.getClientRects().length > 0 ? [el.getAttribute('label')] : [],
  );
const place = (player: AstlPlayer) => $(player, '.root').dataset.contents;
const shownPages = (player: AstlPlayer) =>
  $$(player, '.root > .canvas astl-page').flatMap((p, i) => (p.hidden ? [] : [i + 1]));

function deepActive(): Element | null {
  let element = document.activeElement;
  while (element?.shadowRoot?.activeElement) element = element.shadowRoot.activeElement;
  return element;
}

async function noSeriousAxe(player: AstlPlayer): Promise<void> {
  const results = await axe.run(player, { resultTypes: ['violations'] });
  const serious = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  expect(serious.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
}

const noSidewaysScroll = () =>
  expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(document.documentElement.clientWidth);

/** The field of a gap in the card, by its page and its line. */
const field = (player: AstlPlayer, onPage: number, line: number) =>
  $(player, `#${gapId(onPage, line)}`).shadowRoot?.querySelector('input') as HTMLInputElement;
/** A finger set down at the first of these points of the window, moved through the others and lifted: trusted. */
async function finger(...points: readonly (readonly [x: number, y: number])[]): Promise<void> {
  const frame = window.frameElement?.getBoundingClientRect();
  for (const [i, [x, y]] of points.entries())
    await cdp().send('Input.dispatchTouchEvent', {
      type: i === 0 ? 'touchStart' : 'touchMove',
      touchPoints: [{ x: x + (frame?.x ?? 0), y: y + (frame?.y ?? 0) }],
    });
  await cdp().send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}
/** A trusted press at a point of the window: of the mouse, or a finger's tap. */
async function pressAt(by: 'mouse' | 'finger', x: number, y: number): Promise<void> {
  if (by === 'finger') return finger([x, y]);
  const frame = window.frameElement?.getBoundingClientRect();
  const at = { x: x + (frame?.x ?? 0), y: y + (frame?.y ?? 0) };
  for (const type of ['mousePressed', 'mouseReleased'] as const)
    await cdp().send('Input.dispatchMouseEvent', { type, ...at, button: 'left', clickCount: 1 });
}

/** The buttons over the card on a narrow player. */
const buttons = (player: AstlPlayer) => $$(player, '.contents-bar .top-buttons > button');
const drawerOf = (player: AstlPlayer) => $<HTMLDialogElement>(player, 'dialog.contents-drawer');
const dialogOf = (player: AstlPlayer) => $<HTMLDialogElement>(player, 'dialog.reference-dialog');

/** The words of an element's text that stand on more than one line. */
function brokenWords(element: HTMLElement): readonly string[] {
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  const broken: string[] = [];
  for (let text = walker.nextNode(); text !== null; text = walker.nextNode()) {
    for (const { 0: word, index } of (text.nodeValue ?? '').matchAll(/\S+/g)) {
      const range = document.createRange();
      range.setStart(text, index);
      range.setEnd(text, index + word.length);
      const lines = new Set([...range.getClientRects()].map(({ top }) => Math.round(top)));
      if (lines.size > 1) broken.push(word);
    }
  }
  return broken;
}

/** Opens a sheet beside the card. */
async function pick(player: AstlPlayer, name: string): Promise<void> {
  await userEvent.click(tab(player, 'Materiały'));
  await userEvent.click(row(player, name));
  await expect.poll(() => open(player)).toEqual([name]);
}

describe('reference sheets beside the card', () => {
  it('puts the sheets on a tab of the panel, none of them on the card or among the pages', async () => {
    await page.viewport(1100, 900);
    const ready = vi.fn();
    const player = await mount({
      before: (one) =>
        one.addEventListener(PlayerEvent.ready, (event) => ready((event as CustomEvent<ReadyDetail>).detail)),
    });
    await expect.poll(() => place(player)).toBe('side');
    expect(ready).toHaveBeenCalledWith(expect.objectContaining({ pages: 4, slots: 4 }));
    expect($$(player, '.root > .canvas astl-reference')).toEqual([]);
    expect($$(player, '.root > .canvas .astl-notice')).toEqual([]);
    expect($$(player, '[role="tab"]').map((el) => el.textContent?.trim())).toEqual([
      'Spis treści',
      'Materiały',
    ]);
    expect($(player, '[role="tablist"]').getAttribute('aria-label')).toBe(pl['reference.tabs']);
    // The contents first, as without sheets: the pages with their counter.
    expect(selected(player)).toEqual(['Spis treści']);
    expect($$(player, '.contents-list .contents-number').length).toBe(4);
    expect($(player, '.contents-counter').textContent?.trim()).toBe('Strona 1 z 4');
    expect(open(player)).toEqual([]);
    await noSeriousAxe(player);

    await userEvent.click(tab(player, 'Materiały'));
    expect(selected(player)).toEqual(['Materiały']);
    expect($$(player, '.reference-item').map((el) => el.textContent?.trim())).toEqual([
      'Wzory skróconego mnożenia',
      'Funkcja kwadratowa',
      'Układ okresowy',
    ]);
    expect($$(player, '.reference-item').every((el) => el.localName === 'button')).toBe(true);
    // An authored label is content: the content's language, not the UI's.
    expect($(player, '.reference-item .contents-label').lang).toBe('pl');
    expect(
      Math.min(...$$(player, '.reference-item, [role="tab"]').map((el) => el.getBoundingClientRect().height)),
    ).toBeGreaterThanOrEqual(44);
    expect(open(player)).toEqual([]);
    await noSeriousAxe(player);
    noSidewaysScroll();
  });

  it('keeps a sheet open while the student types, checks and turns the page, and the card where it is', async () => {
    await page.viewport(1100, 900);
    const player = await mount();
    await expect.poll(() => place(player)).toBe('side');
    player.goTo(2);
    await player.updateComplete;
    const card = () => {
      const { left, top, width, height } = box(player, '.root > .canvas');
      return [left, top, width, height].map(Math.round);
    };
    const before = card();
    await pick(player, 'Wzory skróconego mnożenia');
    expect(card()).toEqual(before);
    // The sheet in the list's place, under its name, which has the focus.
    expect($$(player, '.reference-item').filter((el) => el.getClientRects().length > 0)).toEqual([]);
    const title = $(player, '.reference-title');
    expect([title.textContent, title.localName, title.lang]).toEqual([
      'Wzory skróconego mnożenia',
      'h2',
      'pl',
    ]);
    expect(deepActive()).toBe(title);
    const region = $(player, '.reference-sheet');
    expect([region.getAttribute('role'), region.getAttribute('aria-labelledby')]).toEqual([
      'region',
      title.id,
    ]);
    // Its components are at work, as on a page.
    expect($(player, `#${id('tip')}`).shadowRoot?.textContent).toContain('Wskazówka');

    await userEvent.fill(field(player, 3, 1), '7');
    await player.check();
    await player.updateComplete;
    expect($$(player, '.result').length).toBe(1);
    expect(open(player)).toEqual(['Wzory skróconego mnożenia']);
    player.goTo(3);
    await player.updateComplete;
    expect([shownPages(player), open(player)]).toEqual([[4], ['Wzory skróconego mnożenia']]);
    expect(player.getAnswers()).toEqual({ [gapId(3, 1)]: '7' });
    await noSeriousAxe(player);
  });

  it('goes back to the list, to the row of the sheet it showed', async () => {
    await page.viewport(1100, 900);
    const player = await mount();
    await expect.poll(() => place(player)).toBe('side');
    await pick(player, 'Funkcja kwadratowa');
    const back = $(player, '.reference-back');
    // Its short text is part of its full name, so it can be said aloud to press it.
    expect([back.textContent?.trim(), back.getAttribute('aria-label')]).toEqual([
      'Lista',
      'Lista materiałów',
    ]);
    await userEvent.click(back);
    await expect.poll(() => open(player)).toEqual([]);
    expect(deepActive()).toBe(row(player, 'Funkcja kwadratowa'));
  });

  it('remembers the open sheet and how far it is scrolled, on the other tab and beside or in the drawer', async () => {
    await page.viewport(1100, 700);
    const player = await mount();
    await expect.poll(() => place(player)).toBe('side');
    await pick(player, 'Funkcja kwadratowa');
    const sheet = $(player, '.reference-sheet');
    // It scrolls by itself, and the page does not grow with it.
    expect(sheet.scrollHeight).toBeGreaterThan(sheet.clientHeight + 200);
    expect(box(player, '.contents').height).toBeLessThanOrEqual(700);
    expect(sheet.tabIndex).toBe(0);
    sheet.scrollTop = 300;
    await expect.poll(() => sheet.scrollTop).toBe(300);
    // The way back and the name stay in view.
    expect(box(player, '.reference-title').top).toBeGreaterThanOrEqual(box(player, '.contents').top);

    await userEvent.click(tab(player, 'Spis treści'));
    expect(open(player)).toEqual([]);
    await userEvent.click(tab(player, 'Materiały'));
    expect(open(player)).toEqual(['Funkcja kwadratowa']);
    await expect.poll(() => sheet.scrollTop).toBe(300);
    // Another sheet starts at its top, and this one is found again where it was.
    await userEvent.click($(player, '.reference-back'));
    await userEvent.click(row(player, 'Wzory skróconego mnożenia'));
    await expect.poll(() => open(player)).toEqual(['Wzory skróconego mnożenia']);
    expect(sheet.scrollTop).toBe(0);
    await userEvent.click($(player, '.reference-back'));
    await userEvent.click(row(player, 'Funkcja kwadratowa'));
    await expect.poll(() => sheet.scrollTop).toBe(300);
    // On a player too narrow for the panel, the same sheet waits in the drawer.
    await page.viewport(700, 700);
    await expect.poll(() => place(player)).toBe('drawer');
    await userEvent.click($(player, '.reference-button'));
    expect(open(player)).toEqual(['Funkcja kwadratowa']);
    await expect.poll(() => sheet.scrollTop).toBeGreaterThan(0);
  });

  it('forgets the open sheet with the next view', async () => {
    await page.viewport(1100, 900);
    const player = await mount();
    await expect.poll(() => place(player)).toBe('side');
    await pick(player, 'Funkcja kwadratowa');
    await player.load({ view: doc(pages(2) + FORMULAS + WIDE) });
    await player.updateComplete;
    await expect.poll(() => selected(player)).toEqual(['Spis treści']);
    await userEvent.click(tab(player, 'Materiały'));
    expect([open(player), $$(player, '.reference-item').length]).toEqual([[], 2]);
    // And a view without any has no tab at all.
    await player.load({ view: doc(pages(2)) });
    await player.updateComplete;
    await expect.poll(() => $$(player, '.contents-item').length).toBe(2);
    expect($$(player, '[role="tab"], [class^="reference"]')).toEqual([]);
  });

  it('tells what stays at the top under its bar how high the bar is, while there is one', async () => {
    await page.viewport(700, 700);
    const player = await mount();
    const told = () => $(player, '.root > .canvas').style.getPropertyValue('--astl-sticky-top');
    await expect.poll(told).toBe(`${$(player, '.top-bar').offsetHeight}px`);
    await player.load({ view: doc(pages(2)) });
    await player.updateComplete;
    await expect.poll(() => $$(player, '.top-bar').length).toBe(0);
    expect(told()).toBe('');
  });

  it('opens a single sheet straight from the tab, with no list to go back to', async () => {
    await page.viewport(1100, 900);
    const player = await mount({ view: doc(pages(2) + FORMULAS) });
    await expect.poll(() => place(player)).toBe('side');
    await userEvent.click(tab(player, 'Materiały'));
    expect(open(player)).toEqual(['Wzory skróconego mnożenia']);
    expect($$(player, '.reference-back, .reference-item')).toEqual([]);
    expect($$(player, '.reference-enlarge').length).toBe(1);
  });

  it('shows a view of one page its sheets alone: no table of contents and no tabs', async () => {
    await page.viewport(1100, 900);
    const player = await mount({ view: ONE_PAGE });
    await expect.poll(() => place(player)).toBe('side');
    expect(open(player)).toEqual(['Wzory skróconego mnożenia']);
    expect($$(player, '[role="tab"], .contents-list, .contents-counter')).toEqual([]);
    expect($(player, '.reference-heading').textContent?.trim()).toBe('Materiały');
    expect(box(player, '.contents').right).toBeLessThanOrEqual(box(player, '.root > .canvas').left);
    await noSeriousAxe(player);
    // Several sheets: their list, under the same heading.
    const several = await mount({ view: doc(pages(1) + FORMULAS + LONG) });
    await expect.poll(() => place(several)).toBe('side');
    expect([open(several), $$(several, '.reference-item').length]).toEqual([[], 2]);
    expect($(several, '.reference-heading').textContent?.trim()).toBe('Materiały');
  });

  it('gives a sheet the document language, styles and its paper, as a page has them', async () => {
    await page.viewport(1100, 900);
    const player = await mount({
      view: doc(
        pages(2) +
          `<astl-reference id="${id('styled')}" label="Czasy" lang="en" paper="lines">` +
          `<p style="color: #b3261e">She works.</p></astl-reference>`,
        'lang="pl" dir="ltr" style="font-family: Georgia, serif"',
      ),
    });
    await expect.poll(() => place(player)).toBe('side');
    await userEvent.click(tab(player, 'Materiały'));
    const sheet = $(player, 'astl-reference');
    expect([sheet.lang, sheet.closest('astl-doc')?.getAttribute('lang')]).toEqual(['en', 'pl']);
    expect($(player, '.reference-title').lang).toBe('en');
    expect(getComputedStyle(sheet).fontFamily).toContain('Georgia');
    expect(getComputedStyle(sheet.querySelector('p') as Element).color).toBe('rgb(179, 38, 30)');
    expect(getComputedStyle(sheet).backgroundImage).toContain('linear-gradient');
    // The words sit a line apart, on the rules.
    const { lineHeight } = getComputedStyle(sheet.querySelector('p') as Element);
    expect(getComputedStyle(sheet).backgroundSize).toContain(lineHeight);
  });

  it('keeps the headings of a sheet no larger than its title, unless the author gives one a size', async () => {
    await page.viewport(1280, 900);
    const player = await mount({
      view: doc(
        `${pages(2)}<astl-reference id="${id('headings')}" label="Funkcja kwadratowa">` +
          '<h2>Postać ogólna</h2><h3>Ramiona</h3><h4>W górę</h4><p>Gdy a jest dodatnie.</p>' +
          '<h2 style="font-size: 30px">Uwaga</h2></astl-reference>',
      ),
    });
    const sizeOf = (selector: string) =>
      Number.parseFloat(getComputedStyle($(player, `astl-reference ${selector}`)).fontSize);
    const sizes = (title: string) => {
      const all = [Number.parseFloat(getComputedStyle($(player, title)).fontSize)];
      all.push(...['h2', 'h3', 'h4', 'p'].map(sizeOf));
      return {
        order: all.every((size, i) => size <= (all[i - 1] ?? size)),
        marked: sizeOf('h2') > sizeOf('p'),
        own: sizeOf('h2:last-child'),
      };
    };
    const right = { order: true, marked: true, own: 30 };
    await expect.poll(() => place(player)).toBe('side');
    await userEvent.click(tab(player, 'Materiały'));
    expect(sizes('.reference-title'), 'in the panel').toEqual(right);
    named(player, '.reference-enlarge', 'Powiększ').click();
    await expect.poll(() => dialogOf(player).matches(':modal')).toBe(true);
    expect(sizes('.reference-dialog h2'), 'in the dialog').toEqual(right);
    dialogOf(player).close();
    player.style.inlineSize = '390px';
    await expect.poll(() => place(player)).toBe('drawer');
    $(player, '.reference-button').click();
    await expect.poll(() => $(player, 'astl-reference h2').getBoundingClientRect().width).toBeGreaterThan(0);
    expect(sizes('.reference-title'), 'in the drawer').toEqual(right);
  });

  it('draws charts, diagrams and marks in a sheet, at the size of the panel, the dialog and the drawer', async () => {
    await page.viewport(1280, 900);
    const drawing = (fixture: string, tag: string) =>
      new RegExp(`<${tag}\\b[\\s\\S]*?</${tag}>`).exec(
        fixtures.find((f) => f.name === fixture)?.view ?? '',
      )?.[0] ?? '';
    const player = await mount({
      view: doc(
        pages(2) +
          `<astl-reference id="${id('drawings')}" label="Rysunki">` +
          drawing('gap-chart-sketch-polish', 'astl-chart') +
          drawing('long-answer-diagram-tree', 'astl-diagram') +
          `<p>Pamiętaj: <astl-ink shape="circle" seed="7">zawsze</astl-ink> od lewej.</p></astl-reference>`,
      ),
    });
    /** The widths of the chart's drawing and its figure, the lines and boxes of the tree, the mark's strokes. */
    const drawn = () => {
      const sheet = $(player, 'astl-reference');
      const chart = sheet.querySelector('.astl-chart-figure > svg') as SVGSVGElement;
      const tree = sheet.querySelector('astl-diagram') as HTMLElement;
      const outer = tree.getBoundingClientRect();
      const lines = [...tree.querySelectorAll<SVGPathElement>('svg.astl-diagram-lines path')];
      return {
        chart:
          chart !== null &&
          chart.childElementCount > 1 &&
          Math.abs(
            chart.getBoundingClientRect().width -
              (chart.parentElement as HTMLElement).getBoundingClientRect().width,
          ) <= 1,
        tree:
          lines.length > 0 &&
          // A sketched line runs a few pixels past its box.
          lines.every((line) => {
            const { left, right, width, height } = line.getBoundingClientRect();
            return width + height > 0 && left > outer.left - 8 && right < outer.right + 8;
          }),
        mark: sheet.querySelectorAll('astl-ink > svg.astl-ink > path').length > 0,
      };
    };
    const all = { chart: true, tree: true, mark: true };
    tab(player, 'Materiały').click();
    await expect.poll(drawn, { message: 'in the panel' }).toEqual(all);
    const inPanel = $(player, '.astl-chart-figure > svg').getBoundingClientRect().width;
    named(player, '.reference-enlarge', 'Powiększ').click();
    await expect.poll(drawn, { message: 'in the dialog' }).toEqual(all);
    await expect
      .poll(() => $(player, '.astl-chart-figure > svg').getBoundingClientRect().width)
      .toBeGreaterThan(inPanel * 1.5);
    $<HTMLDialogElement>(player, '.reference-dialog').close();
    player.style.inlineSize = '390px';
    await expect.poll(() => place(player)).toBe('drawer');
    $(player, '.reference-button').click();
    await expect.poll(drawn, { message: 'in the drawer' }).toEqual(all);
  });

  it('leaves anything to answer out of a sheet, with a notice in its place', async () => {
    await page.viewport(1100, 900);
    const player = await mount({
      view: doc(
        `${pages(2)}<astl-reference id="${id('tampered')}" label="Podrobiony"><p>Luka: ${gap(id('smuggled'))}</p></astl-reference>`,
      ),
    });
    await expect.poll(() => place(player)).toBe('side');
    await userEvent.click(tab(player, 'Materiały'));
    expect($$(player, 'astl-reference astl-gap')).toEqual([]);
    expect($$(player, 'astl-reference .astl-notice').length).toBe(1);
    player.setAnswers({ [id('smuggled')]: 'x' });
    expect(player.getAnswers()).toEqual({});
  });

  it('shows a sheet written on a page as content of the page, with no tab for it', async () => {
    await page.viewport(1100, 900);
    const player = await mount({
      view: doc(`<astl-page id="${id('misplaced')}" label="Zadanie">${FORMULAS}</astl-page>`),
    });
    expect($(player, '.root > .canvas').textContent).toContain('Kwadrat sumy');
    expect($$(player, 'astl-reference, .contents, .contents-bar, [role="tab"]')).toEqual([]);
  });
});

describe('the keyboard on the tabs and in the panel', () => {
  it('moves between the tabs with the arrows, Home and End, mirrored right to left', async () => {
    await page.viewport(1100, 900);
    const player = await mount();
    await expect.poll(() => place(player)).toBe('side');
    const stops = () => $$(player, '[role="tab"]').map((el) => el.tabIndex);
    expect(stops()).toEqual([0, -1]);
    tab(player, 'Spis treści').focus();
    await userEvent.keyboard('{ArrowRight}');
    expect([selected(player), stops()]).toEqual([['Materiały'], [-1, 0]]);
    expect(deepActive()).toBe(tab(player, 'Materiały'));
    // Round the corner, and no page turned.
    await userEvent.keyboard('{ArrowRight}');
    expect(selected(player)).toEqual(['Spis treści']);
    await userEvent.keyboard('{End}');
    expect(selected(player)).toEqual(['Materiały']);
    await userEvent.keyboard('{Home}');
    expect([selected(player), player.page]).toEqual([['Spis treści'], 0]);
    for (const el of $$(player, '[role="tab"]')) {
      const panel = $(player, `#${el.getAttribute('aria-controls')}`);
      expect([panel.getAttribute('role'), panel.getAttribute('aria-labelledby')]).toEqual([
        'tabpanel',
        el.id,
      ]);
      expect(panel.hidden).toBe(el.getAttribute('aria-selected') !== 'true');
    }
  });

  it('turns no page with the arrows while the focus is in the panel, and does from the card', async () => {
    await page.viewport(1100, 900);
    const player = await mount({ attributes: { 'page-keys': 'page' } });
    await expect.poll(() => place(player)).toBe('side');
    await pick(player, 'Wzory skróconego mnożenia');
    expect(deepActive()).toBe($(player, '.reference-title'));
    await userEvent.keyboard('{ArrowRight}');
    expect(player.page).toBe(0);
    $(player, '.root > .canvas').focus();
    await userEvent.keyboard('{ArrowRight}');
    expect(player.page).toBe(1);
  });

  it('works right to left: the panel on the right, the arrows mirrored', async () => {
    await page.viewport(1100, 900);
    const { runtime } = await import('../runtime.js');
    const catalogs = [...runtime.catalogs];
    // No right-to-left UI ships yet: a host's own catalog brings one.
    runtime.catalogs.push({ namespace: 'astl.player', locale: 'ar', messages: { 'nav.next': 'التالي' } });
    runtime.version++;
    try {
      const player = await mount({
        view: doc(pages(2) + FORMULAS + LONG, 'lang="ar" dir="rtl"'),
        attributes: { locale: 'ar' },
      });
      await expect.poll(() => place(player)).toBe('side');
      expect($(player, '.root').dir).toBe('rtl');
      expect(box(player, '.contents').left).toBeGreaterThanOrEqual(box(player, '.root > .canvas').right);
      const tabs = $$(player, '[role="tab"]') as [HTMLElement, HTMLElement];
      tabs[0].focus();
      await userEvent.keyboard('{ArrowLeft}');
      expect(tabs[1].getAttribute('aria-selected')).toBe('true');
    } finally {
      runtime.catalogs.splice(0, runtime.catalogs.length, ...catalogs);
      runtime.version++;
    }
  });
});

describe('"Enlarge"', () => {
  it('shows a wide table in a large dialog, and Escape goes back to the button and the place in the panel', async () => {
    await page.viewport(1280, 900);
    const player = await mount();
    await expect.poll(() => place(player)).toBe('side');
    await pick(player, 'Układ okresowy');
    const scroller = () => $(player, 'astl-reference:not([hidden]) .astl-table-scroll');
    // The table takes its wider layout first, a frame after it shows.
    await expect.poll(() => $(player, 'astl-reference:not([hidden]) .astl-table[data-wide]')).not.toBeNull();
    const inPanel = scroller().clientWidth;
    const enlarge = $(player, '.reference-enlarge');
    const height = box(player, '.contents').height;
    await userEvent.click(enlarge);
    const dialog = dialogOf(player);
    await expect.poll(() => dialog.matches(':modal')).toBe(true);
    expect(open(player)).toEqual(['Układ okresowy']);
    expect(dialog.contains($(player, 'astl-reference:not([hidden])'))).toBe(true);
    expect(dialog.querySelector('h2')?.textContent).toBe('Układ okresowy');
    expect(deepActive()).toBe(dialog.querySelector('h2'));
    await expect.poll(() => scroller().clientWidth).toBeGreaterThan(3 * inPanel);
    const { left, right, top, bottom } = dialog.getBoundingClientRect();
    expect(left).toBeGreaterThanOrEqual(16);
    expect(right).toBeLessThanOrEqual(1264);
    expect([top >= 16, bottom <= 884]).toEqual([true, true]);
    // The panel keeps its size under the dialog.
    expect(Math.round(box(player, '.contents').height)).toBe(Math.round(height));
    await noSeriousAxe(player);

    await userEvent.keyboard('{Escape}');
    await expect.poll(() => dialog.open).toBe(false);
    await expect
      .poll(() => $(player, '.contents').contains($(player, 'astl-reference:not([hidden])')))
      .toBe(true);
    expect(deepActive()).toBe($(player, '.reference-enlarge'));
    await expect.poll(() => scroller().clientWidth).toBe(inPanel);
    noSidewaysScroll();
  });

  it('scrolls what is still wider inside, closes from its button and beside it, and keeps the scroll', async () => {
    await page.viewport(900, 600);
    const player = await mount();
    await expect.poll(() => place(player)).toBe('side');
    await pick(player, 'Funkcja kwadratowa');
    const sheet = $(player, '.reference-sheet');
    sheet.scrollTop = 200;
    await expect.poll(() => sheet.scrollTop).toBe(200);
    const dialog = dialogOf(player);
    await userEvent.click($(player, '.reference-enlarge'));
    await expect.poll(() => dialog.open).toBe(true);
    // From its top in the dialog, whose head stays while it scrolls.
    expect(sheet.scrollTop).toBe(0);
    sheet.scrollTop = 80;
    await userEvent.click($(player, '.reference-close'));
    await expect.poll(() => dialog.open).toBe(false);
    await expect.poll(() => sheet.scrollTop).toBe(200);
    expect(deepActive()).toBe($(player, '.reference-enlarge'));

    await userEvent.click($(player, '.reference-enlarge'));
    await expect.poll(() => dialog.open).toBe(true);
    await userEvent.click(document.documentElement, { position: { x: 4, y: 4 }, force: true });
    await expect.poll(() => dialog.open).toBe(false);
    expect(player.page).toBe(0);
  });

  it('lies on the screen whole where the page zooms itself, as the panel does, with its button to close it', async () => {
    await page.viewport(1280, 800);
    document.body.style.zoom = '1.25';
    const player = await mount();
    await expect.poll(() => place(player)).toBe('side');
    await pick(player, 'Funkcja kwadratowa');
    expect(box(player, '.contents').bottom).toBeLessThan(800);
    await userEvent.click($(player, '.reference-enlarge'));
    const dialog = dialogOf(player);
    await expect.poll(() => dialog.matches(':modal')).toBe(true);
    const { left, right, top, bottom } = dialog.getBoundingClientRect();
    expect([left > 0, right < 1280, top > 0, bottom < 800]).toEqual([true, true, true, true]);
    await userEvent.click($(player, '.reference-close'));
    await expect.poll(() => dialog.open).toBe(false);
  });
});

describe('reference sheets on a narrow player', () => {
  it('opens a sheet over a long page, half an answer typed, and closes it with nothing moved', async () => {
    await page.viewport(360, 740);
    const player = await mount({ view: doc(pages(2, 30) + FORMULAS + LONG) });
    await expect.poll(() => place(player)).toBe('drawer');
    // Two buttons in one row: the contents with a short counter, the sheets.
    expect(buttons(player).map((el) => el.getAttribute('aria-haspopup'))).toEqual(['dialog', 'dialog']);
    expect(new Set(buttons(player).map((el) => Math.round(el.getBoundingClientRect().top))).size).toBe(1);
    const fifteenth = field(player, 1, 15);
    fifteenth.focus();
    await userEvent.keyboard('0,');
    fifteenth.scrollIntoView({ block: 'center' });
    const scrolled = window.scrollY;
    expect(scrolled).toBeGreaterThan(100);
    // The button is on screen however far the page is scrolled.
    const strip = box(player, '.contents-bar');
    expect([strip.top >= 0, strip.bottom <= 100]).toEqual([true, true]);

    const button = $(player, '.reference-button');
    expect(button.textContent?.trim()).toBe('Materiały');
    await userEvent.click(button);
    const drawer = drawerOf(player);
    expect(drawer.matches(':modal')).toBe(true);
    expect(selected(player)).toEqual(['Materiały']);
    await expect.poll(() => Math.round(drawer.getBoundingClientRect().left)).toBe(0);
    await noSeriousAxe(player);
    await userEvent.click(row(player, 'Wzory skróconego mnożenia'));
    await expect.poll(() => open(player)).toEqual(['Wzory skróconego mnożenia']);
    // An open sheet takes the whole screen, so it needs no "Enlarge".
    await expect.poll(() => Math.round(drawer.getBoundingClientRect().width)).toBe(360);
    expect($(player, '.reference-enlarge').getClientRects().length).toBe(0);
    expect(deepActive()).toBe($(player, '.reference-title'));
    await noSeriousAxe(player);

    await userEvent.keyboard('{Escape}');
    await expect.poll(() => drawer.open).toBe(false);
    expect(deepActive()).toBe(button);
    expect(window.scrollY).toBe(scrolled);
    expect(fifteenth.value).toBe('0,');
    expect(player.getAnswers()).toEqual({ [gapId(1, 15)]: '0,' });
    // The other button opens the contents, and the sheet is still open on its own tab.
    await userEvent.click($(player, '.contents-button'));
    expect(selected(player)).toEqual(['Spis treści']);
    await userEvent.click(tab(player, 'Materiały'));
    expect(open(player)).toEqual(['Wzory skróconego mnożenia']);
    await userEvent.click(tab(player, 'Spis treści'));
    await userEvent.click($$(player, '.contents-list .contents-item')[1] as HTMLElement);
    await expect.poll(() => drawer.open).toBe(false);
    expect(shownPages(player)).toEqual([2]);
    noSidewaysScroll();
  });

  it('never covers the field being answered', async () => {
    await page.viewport(360, 740);
    const player = await mount({ view: doc(pages(2, 40) + FORMULAS) });
    await expect.poll(() => place(player)).toBe('drawer');
    const strip = () => box(player, '.contents-bar').bottom;
    // Backwards with Tab, from the top of the screen to the fields above it.
    field(player, 1, 26).focus();
    field(player, 1, 26).scrollIntoView({ block: 'start' });
    for (let line = 25; line > 13; line--) {
      await userEvent.keyboard('{Shift>}{Tab}{/Shift}');
      expect(deepActive()).toBe(field(player, 1, line));
      expect(field(player, 1, line).getBoundingClientRect().top).toBeGreaterThanOrEqual(strip());
    }
    // And scrolled under it, at the next key.
    window.scrollBy(0, 40);
    await expect.poll(() => field(player, 1, 14).getBoundingClientRect().top).toBeLessThan(strip());
    await userEvent.keyboard('7');
    expect(field(player, 1, 14).getBoundingClientRect().top).toBeGreaterThanOrEqual(strip());
    // Pressed half under it, it stays under the pointer, until the next key too.
    const other = () => field(player, 1, 15).getBoundingClientRect();
    window.scrollBy(0, other().bottom - strip() - 12);
    const { left, top } = other();
    expect(top).toBeLessThan(strip());
    await pressAt('mouse', left + 10, strip() + 4);
    await expect.poll(deepActive).toBe(field(player, 1, 15));
    expect(other().top).toBe(top);
    await userEvent.keyboard('8');
    expect([field(player, 1, 15).value, other().top >= strip()]).toEqual(['8', true]);
    // Once a finger has scrolled, which is a press with no click, the next field too: a phone's keyboard goes on to it
    // with no key.
    const still = new Promise((resolve) => document.addEventListener('scrollend', resolve, { once: true }));
    await finger([300, 500], [300, 480], [300, 460], [300, 440]);
    await still;
    field(player, 1, 15).scrollIntoView({ block: 'start', behavior: 'instant' });
    expect(other().top).toBeLessThan(strip());
    field(player, 1, 26).focus();
    field(player, 1, 15).focus();
    expect(other().top).toBeGreaterThanOrEqual(strip());
  });

  /** Twelve questions, each with two answers and its own "Check", on one page with a bar over it. */
  async function questions(): Promise<AstlPlayer> {
    await page.viewport(360, 740);
    const question = (n: number) =>
      `<astl-choice id="${id(`question${letters(n)}`)}" v="1"><astl-prompt><p>Pytanie ${n}</p></astl-prompt>` +
      `<astl-option id="${id(`yes${letters(n)}`)}">tak</astl-option>` +
      `<astl-option id="${id(`no${letters(n)}`)}">nie</astl-option></astl-choice>`;
    const body = Array.from({ length: 12 }, (_, n) => question(n + 1)).join('');
    const player = await mount({
      view: doc(`<astl-page id="${id('questions')}" label="Pytania">${body}</astl-page>${FORMULAS}`),
      policy: { ...PRACTICE_POLICY, checkScope: 'interaction' },
    });
    await expect.poll(() => $$(player, '[part="check-button"]').length).toBe(12);
    return player;
  }
  /** Scrolls until `part` shows `px` of its height under the bar. */
  async function under(player: AstlPlayer, part: HTMLElement, px: number): Promise<() => number> {
    const strip = () => box(player, '.contents-bar').bottom;
    window.scrollBy(0, part.getBoundingClientRect().top - 40);
    await expect.poll(strip).toBeGreaterThan(40);
    window.scrollBy(0, part.getBoundingClientRect().bottom - strip() - px);
    const { top, bottom } = part.getBoundingClientRect();
    expect([top < strip(), Math.round(bottom - strip())]).toEqual([true, px]);
    return strip;
  }

  it.each(['mouse', 'finger'] as const)(
    'leaves what a %s presses half under it where it is, so that the press counts',
    async (by) => {
      const player = await questions();
      const button = $$(player, '[part="check-button"]')[5] as HTMLButtonElement;
      const clicked = vi.fn();
      button.addEventListener('click', clicked);
      const strip = await under(player, button, 16);
      const { left, top } = button.getBoundingClientRect();
      await pressAt(by, left + 20, strip() + 4);
      await expect.poll(() => clicked.mock.calls.length).toBe(1);
      expect([deepActive() === button, button.getBoundingClientRect().top]).toEqual([true, top]);
      // By key it comes out from under it, as anything does.
      await userEvent.keyboard('{Tab}{Shift>}{Tab}{/Shift}');
      expect(deepActive()).toBe(button);
      expect(button.getBoundingClientRect().top).toBeGreaterThanOrEqual(strip());
    },
  );

  it.each(['mouse', 'finger'] as const)(
    'moves nothing under a %s when the press focuses something else under it',
    async (by) => {
      const player = await questions();
      const choice = $(player, `#${id(`question${letters(6)}`)}`);
      const [first, second] = [...(choice.shadowRoot as ShadowRoot).querySelectorAll('label')];
      // The words of the second answer: their press focuses the question's first field, their click the pressed one.
      await under(player, first as HTMLLabelElement, 0);
      const { right, top, height } = (second as HTMLLabelElement).getBoundingClientRect();
      await pressAt(by, right - 10, top + height / 2);
      await expect
        .poll(() => player.getAnswers())
        .toEqual({ [id(`question${letters(6)}`)]: id(`no${letters(6)}`) });
      expect((second as HTMLLabelElement).getBoundingClientRect().top).toBe(top);
    },
  );

  it('has one button for a view of one page, which opens its only sheet', async () => {
    await page.viewport(390, 844);
    const player = await mount({ view: ONE_PAGE });
    await expect.poll(() => place(player)).toBe('drawer');
    expect(buttons(player).map((el) => el.textContent?.trim())).toEqual(['Materiały']);
    await userEvent.click($(player, '.reference-button'));
    expect(open(player)).toEqual(['Wzory skróconego mnożenia']);
    expect($$(player, '[role="tab"]')).toEqual([]);
    expect($(player, '.reference-heading').textContent?.trim()).toBe('Materiały');
    await userEvent.click($(player, '.contents-close'));
    expect(drawerOf(player).open).toBe(false);
    expect(deepActive()).toBe($(player, '.reference-button'));
  });

  for (const [width, rem, zoom] of [
    [320, 16, 1],
    [320, 32, 1],
    [390, 32, 1],
    [390, 16, 1.25],
    [320, 16, 1.25],
  ] as const) {
    it(`is nowhere wider than a ${width} px player at ${(rem / 16) * 100}% text in a page zoomed ${zoom} times`, async () => {
      document.documentElement.style.fontSize = `${rem}px`;
      document.body.style.zoom = String(zoom);
      await page.viewport(width, 740);
      const player = await mount({ view: doc(pages(2, 20) + FORMULAS + LONG + WIDE) });
      await expect.poll(() => place(player)).toBe('drawer');
      const inside = (outer: DOMRect, elements: readonly HTMLElement[]) => {
        for (const el of elements) {
          const { left, right, width: w } = el.getBoundingClientRect();
          if (w === 0) continue;
          expect(left, el.className).toBeGreaterThanOrEqual(outer.left - 1);
          expect(right, el.className).toBeLessThanOrEqual(outer.right + 1);
        }
      };
      inside(player.getBoundingClientRect(), [$(player, '.contents-bar'), ...buttons(player)]);
      // Both names in one line, whole; the counter goes first.
      expect(new Set(buttons(player).map((el) => Math.round(el.getBoundingClientRect().top))).size).toBe(1);
      for (const button of buttons(player)) {
        expect(button.scrollWidth).toBeLessThanOrEqual(button.clientWidth);
        const name = button.querySelector('span:not(:has(span))') as HTMLElement;
        const words = document.createRange();
        words.selectNodeContents(name);
        const { left, right, top, bottom } = words.getBoundingClientRect();
        const room = button.getBoundingClientRect();
        expect([left >= room.left, right <= room.right, top >= room.top, bottom <= room.bottom]).toEqual([
          true,
          true,
          true,
          true,
        ]);
        expect(name.textContent).toMatch(/^(Spis treści|Materiały)$/);
      }
      await userEvent.click($(player, '.reference-button'));
      const drawer = drawerOf(player);
      await expect.poll(() => Math.round(drawer.getBoundingClientRect().left)).toBe(0);
      expect(drawer.scrollWidth).toBeLessThanOrEqual(drawer.clientWidth);
      const tabs = $$(player, '[role="tab"]');
      inside(box(player, '[role="tablist"]'), tabs);
      for (const one of tabs) {
        expect(one.scrollWidth, one.textContent ?? '').toBeLessThanOrEqual(one.clientWidth);
        // At 200% the longest word is wider than the list itself on 320 px: only there it breaks.
        if (width === 320 && rem === 32) continue;
        expect(brokenWords(one)).toEqual([]);
      }
      await userEvent.click(row(player, 'Układ okresowy'));
      await expect.poll(() => open(player)).toEqual(['Układ okresowy']);
      expect(drawer.scrollWidth).toBeLessThanOrEqual(drawer.clientWidth);
      expect($(player, '.reference-sheet').scrollWidth).toBeLessThanOrEqual(
        $(player, '.reference-sheet').clientWidth,
      );
      noSidewaysScroll();
    });
  }
});

describe('reference sheets with the page bar, in tests and in themes', () => {
  it('adds a button above the card under page-nav="bar", at every width, and keeps the bar', async () => {
    for (const width of [1280, 390]) {
      await page.viewport(width, 844);
      const player = await mount({ attributes: { 'page-nav': 'bar' } });
      await expect.poll(() => $$(player, '.reference-button').length).toBe(1);
      expect(place(player)).toBe('drawer');
      expect($$(player, '.header .segment').length).toBe(4);
      expect(buttons(player).map((el) => el.textContent?.trim())).toEqual(['Materiały']);
      expect(box(player, '.contents-bar').bottom).toBeLessThanOrEqual(box(player, '.root > .canvas').top);
      await userEvent.click($(player, '.reference-button'));
      // The pages are in the bar: the drawer holds the sheets alone.
      expect($$(player, '[role="tab"], .contents-list .contents-number')).toEqual([]);
      expect($$(player, '.reference-item').length).toBe(3);
      await userEvent.click(row(player, 'Wzory skróconego mnożenia'));
      await expect.poll(() => open(player)).toEqual(['Wzory skróconego mnożenia']);
      await userEvent.keyboard('{Escape}');
      expect([player.page, deepActive()]).toEqual([0, $(player, '.reference-button')]);
      player.remove();
    }
  });

  it('follows page-nav when it changes, the open sheet with it', async () => {
    await page.viewport(1100, 900);
    const player = await mount();
    await expect.poll(() => place(player)).toBe('side');
    await pick(player, 'Wzory skróconego mnożenia');
    player.pageNav = 'bar';
    await expect.poll(() => place(player)).toBe('drawer');
    expect($$(player, '.header .segment').length).toBe(4);
    await userEvent.click($(player, '.reference-button'));
    expect(open(player)).toEqual(['Wzory skróconego mnożenia']);
    await userEvent.keyboard('{Escape}');
    player.pageNav = 'contents';
    await expect.poll(() => place(player)).toBe('side');
    expect(open(player)).toEqual(['Wzory skróconego mnożenia']);
  });

  it('shows in a test with linear navigation, and says in the open drawer how much time is left', async () => {
    await page.viewport(390, 844);
    const changes = vi.fn();
    const deadline = new Date(Date.now() + 62_000).toISOString();
    const player = await mount({
      policy: { ...TEST_POLICY, navigation: 'linear', deadline },
      before: (one) => {
        for (const type of [PlayerEvent.page, PlayerEvent.result, PlayerEvent.snapshot])
          one.addEventListener(type, () => changes(type));
      },
    });
    await expect.poll(() => place(player)).toBe('drawer');
    await userEvent.click($(player, '.reference-button'));
    await userEvent.click(row(player, 'Wzory skróconego mnożenia'));
    await expect.poll(() => open(player)).toEqual(['Wzory skróconego mnożenia']);
    expect(changes).not.toHaveBeenCalled();
    expect(player.state).toBe('ready');
    // Nothing outside an open dialog is read, so it is said in there.
    await expect
      .poll(() => $(player, '.contents-drawer > .live').textContent, { timeout: 5_000 })
      .toBe('Została 1 minuta');
    expect($(player, '.root > .live').textContent).toBe('');
  });

  it('closes the drawer on the result when the time runs out, and opens in the review', async () => {
    await page.viewport(390, 844);
    const deadline = new Date(Date.now() + 2_500).toISOString();
    const player = await mount({ policy: { ...TEST_POLICY, deadline } });
    await expect.poll(() => place(player)).toBe('drawer');
    await userEvent.click($(player, '.reference-button'));
    await userEvent.click(row(player, 'Wzory skróconego mnożenia'));
    await expect.poll(() => player.state, { timeout: 5_000 }).toBe('submitted');
    expect(drawerOf(player).open).toBe(false);
    await expect.poll(() => deepActive()).toBe($(player, '.result'));
    await expect.poll(() => $(player, '.root > .live').textContent).toContain('Wynik');
    await userEvent.click($(player, '.reference-button'));
    expect(open(player)).toEqual(['Wzory skróconego mnożenia']);
  });

  it('folds into the drawer with the contents where a spread needs the room', async () => {
    await page.viewport(1600, 900);
    const player = await mount({ view: doc(pages(4) + FORMULAS, 'lang="pl" dir="ltr" kind="book"') });
    await expect.poll(() => shownPages(player)).toEqual([1, 2]);
    await expect.poll(() => place(player)).toBe('drawer');
    expect($(player, '.contents-button').textContent?.replace(/\s+/g, ' ').trim()).toBe(
      'Spis treści 1-2 z 4',
    );
    await userEvent.click($(player, '.reference-button'));
    expect(open(player)).toEqual(['Wzory skróconego mnożenia']);
    // Not across the whole of a wide screen, so there "Enlarge" has something to add.
    expect(box(player, 'dialog.contents-drawer').width).toBeLessThanOrEqual(640);
    await userEvent.click($(player, '.reference-enlarge'));
    await expect.poll(() => dialogOf(player).open).toBe(true);
    await userEvent.keyboard('{Escape}');
    await expect.poll(() => dialogOf(player).open).toBe(false);
    expect(drawerOf(player).open).toBe(true);
    expect(deepActive()).toBe($(player, '.reference-enlarge'));
  });

  it('turns no page under an open drawer or dialog', async () => {
    await page.viewport(1280, 900);
    const player = await mount({ attributes: { 'page-keys': 'page' } });
    await expect.poll(() => place(player)).toBe('side');
    await pick(player, 'Wzory skróconego mnożenia');
    await userEvent.click($(player, '.reference-enlarge'));
    await expect.poll(() => dialogOf(player).open).toBe(true);
    (deepActive() as HTMLElement).blur();
    await userEvent.keyboard('{ArrowRight}');
    expect(player.page).toBe(0);
  });

  for (const theme of ['light', 'dark', 'hc'] as const) {
    it(`tells the chosen tab apart in the ${theme} theme, not by colour alone`, async () => {
      await page.viewport(1100, 900);
      const player = await mount({ attributes: { theme } });
      await expect.poll(() => place(player)).toBe('side');
      await pick(player, 'Funkcja kwadratowa');
      const edge = (name: string) => {
        const style = getComputedStyle(tab(player, name));
        return [style.borderTopColor, style.borderTopStyle, style.borderTopWidth];
      };
      expect(edge('Materiały')).not.toEqual(edge('Spis treści'));
      await noSeriousAxe(player);
      await userEvent.click($(player, '.reference-enlarge'));
      await expect.poll(() => dialogOf(player).open).toBe(true);
      await noSeriousAxe(player);
    });
  }
});

describe('the strings of the sheets', () => {
  it('names the way back with the word it shows', () => {
    for (const messages of [en, pl]) expect(messages['reference.back']).toContain(messages['reference.list']);
  });
});
