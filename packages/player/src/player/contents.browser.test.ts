import { type Checker, PRACTICE_POLICY, TEST_POLICY } from '@astl/core';
import { type AstlPlayer, definePlayer } from '@astl/player';
import axe from 'axe-core';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { calloutElement } from '../../../components/src/callout/element.js';
import { choiceElement } from '../../../components/src/choice/element.js';
import { flashCardsElement } from '../../../components/src/flash-cards/element.js';
import { gapElement } from '../../../components/src/gap/element.js';
import { pageKinds } from './contents.js';

// Opaque ids: `k` + 16 lowercase base32 characters.
const id = (name: string) => `k${name.padEnd(16, 'a')}`;
const G3 = id('gapc');
const S3 = id('choicec');
const G5 = id('gape');
const G6 = id('gapf');

/**
 * Six pages: text, flash cards and a rule have nothing to answer (theory), a gap with a choice is practice, a callout
 * with a gap both; the last page has no label.
 */
const VIEW =
  `<astl-doc format="1" lang="pl" dir="ltr">` +
  `<astl-page id="${id('pagea')}" label="Wstęp"><p>Dziś o liczbach.</p></astl-page>` +
  `<astl-page id="${id('pageb')}" label="Fiszki">` +
  `<astl-flash-cards id="${id('cards')}" v="1"><astl-front>2 + 2</astl-front><astl-back>4</astl-back>` +
  `<astl-front>3 + 3</astl-front><astl-back>6</astl-back></astl-flash-cards></astl-page>` +
  `<astl-page id="${id('pagec')}" label="Ćwiczenie 1: oblicz">` +
  `<p>Dwa i dwa to <astl-gap id="${G3}" v="1" size="4"></astl-gap>.</p>` +
  `<astl-choice id="${S3}" v="1"><astl-prompt>Ile to 3 + 3?</astl-prompt>` +
  `<astl-option id="${id('optca')}">6</astl-option><astl-option id="${id('optcb')}">7</astl-option></astl-choice>` +
  `</astl-page>` +
  `<astl-page id="${id('paged')}" label="Zasada">` +
  `<astl-callout id="${id('ruled')}" v="1" kind="tip"><p>Dodawanie jest przemienne.</p></astl-callout></astl-page>` +
  `<astl-page id="${id('pagee')}" label="Ćwiczenie 2: z zasadą">` +
  `<astl-callout id="${id('rulee')}" v="1"><p>Najpierw szukaj par.</p></astl-callout>` +
  `<p>Siedem i trzy to <astl-gap id="${G5}" v="1" size="4"></astl-gap>.</p></astl-page>` +
  `<astl-page id="${id('pagef')}"><p>Pięć i pięć to <astl-gap id="${G6}" v="1" size="4"></astl-gap>.</p></astl-page>` +
  `</astl-doc>`;

const BOOK =
  `<astl-doc format="1" lang="pl" dir="ltr" kind="book">` +
  [1, 2, 3, 4]
    .map(
      (n) =>
        `<astl-page id="${id(`book${n}`)}" label="Rozdział ${n}"><p>Strona ${n}: <astl-gap id="${id(`bookgap${n}`)}" v="1" size="4"></astl-gap>.</p></astl-page>`,
    )
    .join('') +
  `</astl-doc>`;

const checker: Checker = {
  check: () => Promise.reject(new Error('not checked here')),
  submit: () => Promise.reject(new Error('not submitted here')),
};

beforeAll(() => {
  definePlayer({ elements: [gapElement, choiceElement, calloutElement, flashCardsElement] });
});

afterEach(() => {
  document.body.replaceChildren();
  document.body.style.zoom = '';
});

interface MountOptions {
  readonly view?: string;
  readonly policy?: typeof PRACTICE_POLICY;
  readonly attributes?: Readonly<Record<string, string>>;
  readonly snapshot?: ReturnType<AstlPlayer['getSnapshot']>;
}

async function mount(options: MountOptions = {}): Promise<AstlPlayer> {
  const player = document.createElement('astl-player');
  player.setAttribute('locale', 'pl');
  player.setAttribute('page-nav', 'contents');
  for (const [name, value] of Object.entries(options.attributes ?? {})) player.setAttribute(name, value);
  document.body.append(player);
  await player.load({
    view: options.view ?? VIEW,
    policy: options.policy ?? { ...PRACTICE_POLICY, checkScope: 'exercise' },
    checker,
    ...(options.snapshot ? { snapshot: options.snapshot } : {}),
  });
  await player.updateComplete;
  return player;
}

const shadow = (player: AstlPlayer) => player.shadowRoot as ShadowRoot;
const $ = <T extends Element = HTMLElement>(player: AstlPlayer, selector: string) =>
  shadow(player).querySelector<T>(selector);
const $$ = <T extends Element = HTMLElement>(player: AstlPlayer, selector: string) => [
  ...shadow(player).querySelectorAll<T>(selector),
];
const rows = (player: AstlPlayer) => $$(player, '.contents-item');
/** What an element says: its text without what is hidden from screen readers (the icons). */
const said = (element: HTMLElement | undefined) => {
  const copy = element?.cloneNode(true) as HTMLElement | undefined;
  for (const hidden of copy?.querySelectorAll('[aria-hidden="true"]') ?? []) hidden.remove();
  return copy?.textContent?.replace(/\s+/g, ' ').trim();
};
/** A row's name: a button's label, else what it says (a row that only shows). */
const named = (row: HTMLElement | undefined) => row?.getAttribute('aria-label') ?? said(row);
const shown = (player: AstlPlayer) => $$(player, 'astl-page').flatMap((p, i) => (p.hidden ? [] : [i + 1]));
/** One of the reader's views in the header's switch, by its text. */
const view = (player: AstlPlayer, name: string) =>
  $$<HTMLButtonElement>(player, '.views button').find((b) => b.textContent?.trim() === name);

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

/** A view of `count` pages, and what else it has. */
const manyPages = (count: number, more = '') => {
  const pages = Array.from({ length: count }, (_, i) => {
    const letters = String.fromCharCode(97 + (i % 26), 97 + Math.floor(i / 26));
    return `<astl-page id="${id(`page${letters}`)}" label="Temat ${i + 1}"><p>Tekst</p></astl-page>`;
  });
  return `<astl-doc format="1" lang="pl" dir="ltr">${pages.join('')}${more}</astl-doc>`;
};

describe('page kinds', () => {
  const mounted = (page: number, slots: number, manifest: { graded: boolean; content?: 'flow' }) => ({
    element: { slotIds: Array.from({ length: slots }, (_, i) => `s${page}${i}`) } as never,
    manifest: manifest as never,
    page,
  });

  it('calls a page with something to answer practice, with a block of text both, without anything theory', () => {
    expect(
      pageKinds(
        [
          mounted(1, 0, { graded: false }),
          mounted(2, 2, { graded: true }),
          mounted(3, 0, { graded: false, content: 'flow' }),
          mounted(4, 0, { graded: false, content: 'flow' }),
          mounted(4, 1, { graded: true }),
          mounted(5, 1, { graded: false }),
          mounted(6, 1, { graded: true, content: 'flow' }),
        ],
        7,
      ),
    ).toEqual(['theory', 'theory', 'practice', 'theory', 'both', 'practice', 'practice']);
  });
});

describe('<astl-player page-nav="contents">', () => {
  it('shows the contents beside the card on a wide player: number, title, kind, the current page, no page bar', async () => {
    await page.viewport(1280, 900);
    const player = await mount();
    await expect.poll(() => $(player, '.root')?.dataset.contents).toBe('side');
    await player.updateComplete;
    expect($(player, '.header')).toBeNull();
    expect($(player, 'nav.contents')?.getAttribute('aria-labelledby')).toBe('contents-title');
    expect($(player, '.contents-title')?.textContent).toBe('Spis treści');
    expect($(player, 'nav.contents .contents-counter')?.textContent).toBe('Strona 1 z 6');
    expect(rows(player).map(named)).toEqual([
      '1 Wstęp, teoria',
      '2 Fiszki, teoria',
      '3 Ćwiczenie 1: oblicz, ćwiczenia, bez odpowiedzi',
      '4 Zasada, teoria',
      '5 Ćwiczenie 2: z zasadą, teoria i ćwiczenia, bez odpowiedzi',
      '6 Strona 6, ćwiczenia, bez odpowiedzi',
    ]);
    expect(rows(player).map((r) => r.getAttribute('aria-current'))).toEqual([
      'step',
      null,
      null,
      null,
      null,
      null,
    ]);
    expect(rows(player).every((r) => r.localName === 'button')).toBe(true);
    // An authored label is content (the view's language), "Strona 6" UI text.
    const labels = $$(player, '.contents-label');
    expect([labels[0]?.lang, labels[5]?.lang]).toEqual(['pl', 'pl']);
    // One icon for theory and practice, two for both.
    expect($$(player, '.contents-kinds').map((k) => k.querySelectorAll('svg').length)).toEqual([
      1, 1, 1, 1, 2, 1,
    ]);
    // A ring only where there is something to answer.
    expect($$(player, '.contents-number').map((n) => n.querySelector('.contents-ring') !== null)).toEqual([
      false,
      false,
      true,
      false,
      true,
      true,
    ]);
    // Beside the card, at its top, in a column of its own; rows at least the target size.
    const list = ($(player, 'nav.contents') as HTMLElement).getBoundingClientRect();
    const card = ($(player, '.canvas') as HTMLElement).getBoundingClientRect();
    expect(list.right).toBeLessThanOrEqual(card.left);
    expect(Math.round(list.top)).toBe(Math.round(card.top));
    expect(Math.min(...rows(player).map((r) => r.getBoundingClientRect().height))).toBeGreaterThanOrEqual(44);
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(document.documentElement.clientWidth);
    await noSeriousAxe(player);
  });

  it('is as tall as the screen at most, also where the page enlarges itself, now or while it shows', async () => {
    await page.viewport(1280, 800);
    const player = await mount({ view: manyPages(40) });
    await expect.poll(() => $(player, '.root')?.dataset.contents).toBe('side');
    for (const zoom of [1, 1.25, 1.5]) {
      document.body.style.zoom = String(zoom);
      // 1rem over it and under it, in the page's own size.
      await expect
        .poll(() => Math.round(($(player, 'nav.contents') as HTMLElement).getBoundingClientRect().height))
        .toBe(800 - 2 * 16 * zoom);
    }
  });

  describe('taller than the screen', () => {
    const SHEET = `<astl-reference id="${id('rules')}" label="Zasady"><p>Najpierw mnożenie.</p></astl-reference>`;
    const panels = [
      { name: 'alone', scroller: 'nav.contents', attributes: {}, more: '' },
      { name: 'with a scratchpad', scroller: '.contents-scroll', attributes: { scratchpad: '' }, more: '' },
      { name: 'with reference sheets', scroller: '.reference-scroll', attributes: {}, more: SHEET },
    ];
    for (const { name, scroller, attributes, more } of panels) {
      it(`the list shows the row of the page on screen, the page behind it staying where it is (${name})`, async () => {
        await page.viewport(1500, 700);
        const player = await mount({ view: manyPages(40, more), attributes });
        await expect.poll(() => $(player, scroller) !== null).toBe(true);
        const list = $(player, scroller) as HTMLElement;
        const inView = () => {
          const box = list.getBoundingClientRect();
          return rows(player).flatMap((row) => {
            const { top, bottom } = row.getBoundingClientRect();
            return row.hasAttribute('aria-current') && top >= box.top && bottom <= box.bottom
              ? [row.textContent?.match(/Temat \d+/)?.[0]]
              : [];
          });
        };
        expect([list.scrollTop, inView()]).toEqual([0, ['Temat 1']]);
        expect(list.scrollHeight).toBeGreaterThan(list.clientHeight * 2);
        // Down the list, a step on, back up, and to the first page, with what stands over the rows.
        for (const index of [30, 31, 39, 12]) {
          await player.goTo(index);
          await player.updateComplete;
          expect([index, inView(), scrollY]).toEqual([index, [`Temat ${index + 1}`], 0]);
        }
        await player.goTo(0);
        await player.updateComplete;
        expect([list.scrollTop, inView()]).toEqual([0, ['Temat 1']]);
        // Scrolled by the student, it stays there until the next page: an answer draws the chrome again too.
        list.scrollTop = 900;
        player.requestUpdate();
        await player.updateComplete;
        expect(list.scrollTop).toBe(900);
      });
    }

    it('shows it from the start in an attempt taken up again, and when the list comes from its drawer', async () => {
      await page.viewport(1500, 700);
      const first = await mount({ view: manyPages(40) });
      await first.goTo(33);
      const snapshot = first.getSnapshot();
      first.remove();
      const player = document.createElement('astl-player');
      player.setAttribute('locale', 'pl');
      player.setAttribute('page-nav', 'contents');
      document.body.append(player);
      await player.load({ view: manyPages(40), policy: PRACTICE_POLICY, checker, snapshot });
      const shows = () => {
        const list = $(player, 'nav.contents')?.getBoundingClientRect();
        const row = $(player, '.contents-item[aria-current]')?.getBoundingClientRect();
        return list !== undefined && row !== undefined && row.top >= list.top && row.bottom <= list.bottom;
      };
      await expect.poll(shows).toBe(true);
      expect(player.page).toBe(33);
      await page.viewport(700, 700);
      await expect.poll(() => $(player, '.root')?.dataset.contents).toBe('drawer');
      await page.viewport(1500, 700);
      await expect.poll(() => $(player, '.root')?.dataset.contents).toBe('side');
      await expect.poll(shows).toBe(true);
    });

    /** Something a host shows over the player. */
    const over = (height: number) => {
      const element = document.createElement('div');
      element.style.height = `${height}px`;
      document.body.append(element);
    };
    /** Whether the row of the page on screen is within the list, and on the screen. */
    const rowIn = (player: AstlPlayer, scroller: string) => {
      const box = ($(player, scroller) as HTMLElement).getBoundingClientRect();
      const row = ($(player, '.contents-item[aria-current]') as HTMLElement).getBoundingClientRect();
      const within = (top: number, bottom: number) => row.top >= top && row.bottom <= bottom;
      return { list: within(box.top, box.bottom), screen: within(0, innerHeight) };
    };
    const both = { list: true, screen: true };

    for (const { name, scroller, attributes, more } of panels) {
      it(`the list shows the row on the screen while its end is under it, below what a host shows over the player (${name})`, async () => {
        await page.viewport(1500, 700);
        // Taller than the screen; as tall as it is, only its end under it; and in a page that enlarges itself.
        for (const [count, zoom] of [
          [40, 1],
          [11, 1],
          [40, 1.25],
        ] as const) {
          document.body.replaceChildren();
          document.body.style.zoom = String(zoom);
          over(300);
          const player = await mount({ view: manyPages(count, more), attributes });
          await expect.poll(() => $(player, scroller) !== null).toBe(true);
          const panel = $(player, '.contents') as HTMLElement;
          const list = $(player, scroller) as HTMLElement;
          const [height, scrollHeight] = [panel.offsetHeight, list.scrollHeight];
          expect(list.getBoundingClientRect().bottom).toBeGreaterThan(innerHeight + 90);
          for (const index of [count - 5, count - 1, 5, count - 1]) {
            await player.goTo(index);
            await player.updateComplete;
            expect([count, zoom, index, rowIn(player, scroller)]).toEqual([count, zoom, index, both]);
            expect([scrollY, panel.offsetHeight]).toEqual([0, height]);
          }
          // The page scrolls: the last row stays on the screen, and the list ends with it again, as before.
          scrollTo(0, 60);
          await expect.poll(() => scrollY).toBe(60);
          await expect.poll(() => rowIn(player, scroller)).toEqual(both);
          scrollTo(0, document.documentElement.scrollHeight);
          await expect.poll(() => list.scrollHeight).toBe(scrollHeight);
          expect([rowIn(player, scroller), panel.offsetHeight, list.style.blockSize]).toEqual([
            both,
            height,
            '',
          ]);
          scrollTo(0, 0);
        }
      });
    }

    it('an attempt taken up again under the screen has its row in the list, for when the page gets there', async () => {
      await page.viewport(1500, 700);
      const first = await mount({ view: manyPages(40) });
      await first.goTo(30);
      const snapshot = first.getSnapshot();
      document.body.replaceChildren();
      over(1200);
      const player = await mount({ view: manyPages(40), snapshot });
      expect([player.page, rowIn(player, 'nav.contents')]).toEqual([30, { list: true, screen: false }]);
    });

    it('shows both pages of a spread, and the row in a page that enlarges itself', async () => {
      await page.viewport(2200, 700);
      const player = await mount({ view: manyPages(40).replace('<astl-doc', '<astl-doc kind="book"') });
      await expect.poll(() => rows(player).filter((r) => r.hasAttribute('aria-current')).length).toBe(2);
      const list = $(player, 'nav.contents') as HTMLElement;
      const outside = () =>
        rows(player).filter((row) => {
          const [box, own] = [list.getBoundingClientRect(), row.getBoundingClientRect()];
          return row.hasAttribute('aria-current') && (own.top < box.top || own.bottom > box.bottom);
        }).length;
      for (const zoom of [1, 1.25]) {
        document.body.style.zoom = String(zoom);
        for (const index of [30, 4]) {
          await player.goTo(index);
          await player.updateComplete;
          expect([zoom, index, outside()]).toEqual([zoom, index, 0]);
        }
      }
    });
  });

  it('marks the content as narrow where the list leaves the card little room, and lets it go with the list', async () => {
    await page.viewport(820, 900);
    const player = await mount();
    const card = () => [
      $(player, '.root')?.dataset.contents,
      $(player, '.canvas')?.hasAttribute('data-tight'),
    ];
    await expect.poll(card).toEqual(['side', true]);
    player.pageNav = 'bar';
    await expect.poll(card).toEqual([undefined, false]);
    player.pageNav = 'contents';
    await expect.poll(card).toEqual(['side', true]);
  });

  it('stays beside the card in a player that is hidden for a while', async () => {
    await page.viewport(1280, 900);
    const player = await mount();
    await expect.poll(() => $(player, '.root')?.dataset.contents).toBe('side');
    const list = $(player, 'nav.contents');
    player.style.display = 'none';
    for (let i = 0; i < 4; i++) await new Promise((resolve) => requestAnimationFrame(resolve));
    await player.updateComplete;
    expect([player.clientWidth, $(player, 'nav.contents') === list]).toEqual([0, true]);
  });

  it('goes to a page from the contents, marks it current and moves the focus to its heading', async () => {
    await page.viewport(1280, 900);
    const player = await mount();
    await expect.poll(() => $(player, '.root')?.dataset.contents).toBe('side');
    await userEvent.click(rows(player)[2] as HTMLElement);
    await player.updateComplete;
    expect([player.page, shown(player)]).toEqual([2, [3]]);
    expect(rows(player).map((r) => r.getAttribute('aria-current'))).toEqual([
      null,
      null,
      'step',
      null,
      null,
      null,
    ]);
    expect(deepActive()?.textContent).toBe('Ćwiczenie 1: oblicz');
    expect($(player, 'nav.contents .contents-counter')?.textContent).toBe('Strona 3 z 6');
  });

  it('fills the ring as a page is answered, never on a page with nothing to answer', async () => {
    await page.viewport(1280, 900);
    const player = await mount();
    await expect.poll(() => rows(player).length).toBe(6);
    const arc = () => $$(player, '.contents-number')[2]?.querySelector('.contents-arc');
    expect(arc()).toBeNull();
    player.setAnswers({ [G3]: '4' });
    await player.updateComplete;
    expect(arc()?.getAttribute('stroke-dasharray')).toBe('50 100');
    // Drawn: an SVG circle (a nested template in HTML would make an unknown HTML element instead).
    expect(arc()?.namespaceURI).toBe('http://www.w3.org/2000/svg');
    expect((arc() as SVGCircleElement).getBBox().width).toBeGreaterThan(0);
    expect(named(rows(player)[2])).toBe('3 Ćwiczenie 1: oblicz, ćwiczenia, częściowo uzupełniona');
    player.setAnswers({ [S3]: id('optca') });
    await player.updateComplete;
    expect(arc()?.getAttribute('stroke-dasharray')).toBe('100 100');
    expect($$(player, '.contents-number')[2]?.dataset.progress).toBe('done');
    expect(named(rows(player)[2])).toBe('3 Ćwiczenie 1: oblicz, ćwiczenia, wszystko uzupełnione');
    expect([0, 1, 3].map((i) => $$(player, '.contents-number')[i]?.dataset.progress ?? null)).toEqual([
      null,
      null,
      null,
    ]);
  });

  it('opens the contents in a drawer on a narrow player; picking a page closes it and focuses the heading', async () => {
    await page.viewport(390, 844);
    const player = await mount();
    await expect.poll(() => $(player, '.root')?.dataset.contents).toBe('drawer');
    const open = $(player, '.contents-button') as HTMLButtonElement;
    expect(said(open)).toBe('Spis treści Strona 1 z 6');
    expect(open.getAttribute('aria-haspopup')).toBe('dialog');
    const drawer = $<HTMLDialogElement>(player, 'dialog.contents-drawer') as HTMLDialogElement;
    expect(drawer.open).toBe(false);
    await userEvent.click(open);
    expect(drawer.open).toBe(true);
    expect(drawer.matches(':modal')).toBe(true);
    // From the start edge, about four fifths of the screen, the whole height; the current page's row has the focus.
    const box = () => drawer.getBoundingClientRect();
    await expect.poll(() => Math.round(box().left)).toBe(0);
    expect([Math.round(box().width), Math.round(box().height)]).toEqual([312, 844]);
    expect(deepActive()).toBe(rows(player)[0]);
    expect($(player, '.contents-close')?.getAttribute('aria-label')).toBe('Zamknij spis treści');
    await noSeriousAxe(player);

    await userEvent.click(rows(player)[4] as HTMLElement);
    await player.updateComplete;
    expect(drawer.open).toBe(false);
    expect([player.page, shown(player)]).toEqual([4, [5]]);
    expect(deepActive()?.textContent).toBe('Ćwiczenie 2: z zasadą');
    expect(said(open)).toBe('Spis treści Strona 5 z 6');
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(document.documentElement.clientWidth);
  });

  it('closes the drawer with Escape, a click beside it or its close button, the focus back on the button', async () => {
    await page.viewport(390, 844);
    const player = await mount();
    await expect.poll(() => $(player, '.contents-button')).not.toBeNull();
    const open = $(player, '.contents-button') as HTMLButtonElement;
    const drawer = $<HTMLDialogElement>(player, 'dialog.contents-drawer') as HTMLDialogElement;

    await userEvent.click(open);
    await userEvent.keyboard('{Escape}');
    expect(drawer.open).toBe(false);
    expect(deepActive()).toBe(open);

    await userEvent.click(open);
    // Beside the drawer: its backdrop, the dimmed page on its end side.
    await userEvent.click(drawer, { position: { x: 370, y: 400 } });
    expect(drawer.open).toBe(false);
    expect(deepActive()).toBe(open);

    await userEvent.click(open);
    await userEvent.click($(player, '.contents-close') as HTMLElement);
    expect(drawer.open).toBe(false);
    expect(deepActive()).toBe(open);
    expect(player.page).toBe(0);
  });

  it('covers the screen when the host gives the drawer the whole width', async () => {
    await page.viewport(390, 844);
    const player = await mount();
    player.style.setProperty('--astl-contents-drawer-size', '100%');
    await expect.poll(() => $(player, '.contents-button')).not.toBeNull();
    await userEvent.click($(player, '.contents-button') as HTMLElement);
    const box = () => ($(player, 'dialog.contents-drawer') as HTMLElement).getBoundingClientRect();
    await expect.poll(() => Math.round(box().left)).toBe(0);
    expect(Math.round(box().width)).toBe(390);
  });

  it('only shows the pages under linear navigation: no row is a button', async () => {
    await page.viewport(1280, 900);
    const player = await mount({ policy: { ...TEST_POLICY, navigation: 'linear' } });
    await expect.poll(() => rows(player).length).toBe(6);
    expect(rows(player).map((r) => r.localName)).toEqual(['span', 'span', 'span', 'span', 'span', 'span']);
    expect(named(rows(player)[4])).toBe('5 Ćwiczenie 2: z zasadą, teoria i ćwiczenia, bez odpowiedzi');
    expect(rows(player)[0]?.getAttribute('aria-current')).toBe('step');
  });

  it('marks both pages of a spread current and keeps the room for a spread beside the contents', async () => {
    await page.viewport(1920, 900);
    const player = await mount({ view: BOOK });
    await expect.poll(() => shown(player)).toEqual([1, 2]);
    await expect.poll(() => $(player, '.root')?.dataset.contents).toBe('side');
    expect(rows(player).map((r) => r.getAttribute('aria-current'))).toEqual(['step', 'step', null, null]);
    expect($(player, 'nav.contents .contents-counter')?.textContent).toBe('Strony 1-2 z 4');
    // The reader's switch in the header, above the card, with the contents beside it.
    expect($(player, '.header .views')).not.toBeNull();
    // Room for a spread only without the contents beside it: they fold into their drawer, the switch stays.
    await page.viewport(1600, 900);
    await expect.poll(() => $(player, '.root')?.dataset.contents).toBe('drawer');
    expect(shown(player)).toEqual([1, 2]);
    expect($(player, '.contents-button .contents-counter')?.textContent).toBe('Strony 1-2 z 4');
    expect($(player, '.header .views')).not.toBeNull();
    // One page: the contents come back beside the card; two again: into the drawer.
    view(player, 'Jedna strona')?.click();
    await expect.poll(() => $(player, '.root')?.dataset.contents).toBe('side');
    expect(shown(player)).toEqual([1]);
    expect(rows(player).map((r) => r.getAttribute('aria-current'))).toEqual(['step', null, null, null]);
    view(player, 'Dwie strony')?.click();
    await expect.poll(() => $(player, '.root')?.dataset.contents).toBe('drawer');
    expect(shown(player)).toEqual([1, 2]);
    // Too narrow for a spread even without the contents (each page under 37.5rem): one page at a time, the contents
    // beside it, and no switch.
    await page.viewport(1280, 900);
    await expect.poll(() => shown(player)).toEqual([1]);
    await expect.poll(() => $(player, '.root')?.dataset.contents).toBe('side');
    expect($(player, '.views')).toBeNull();
    // Wide enough for both: the spread beside the contents.
    await page.viewport(1920, 900);
    await expect.poll(() => shown(player)).toEqual([1, 2]);
    await expect.poll(() => $(player, '.root')?.dataset.contents).toBe('side');
  });

  it('offers an exercise of several pages two pages, from one page, folding the contents where they need the room', async () => {
    await page.viewport(1600, 900);
    const player = await mount();
    await expect.poll(() => $(player, '.header .views')).not.toBeNull();
    expect(shown(player)).toEqual([1]);
    expect($(player, '.root')?.dataset.contents).toBe('side');
    expect(view(player, 'Jedna strona')?.getAttribute('aria-pressed')).toBe('true');
    view(player, 'Dwie strony')?.click();
    await expect.poll(() => shown(player)).toEqual([1, 2]);
    await expect.poll(() => $(player, '.root')?.dataset.contents).toBe('drawer');
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(document.documentElement.clientWidth);
  });

  it('switches between the bar and the contents at once; a view of one page shows neither', async () => {
    await page.viewport(1280, 900);
    const player = await mount();
    await expect.poll(() => rows(player).length).toBe(6);
    player.pageNav = 'bar';
    await player.updateComplete;
    expect([rows(player).length, $(player, '.root')?.dataset.contents]).toEqual([0, undefined]);
    expect($(player, '.header .counter')?.textContent).toBe('Strona 1 z 6');
    player.pageNav = 'contents';
    await expect.poll(() => rows(player).length).toBe(6);
    expect($(player, '.header')).toBeNull();

    const single = await mount({
      view: `<astl-doc format="1" lang="pl" dir="ltr"><astl-page id="${id('only')}" label="Jedna"><p>Tekst.</p></astl-page></astl-doc>`,
    });
    expect([
      $$(single, '.contents-item').length,
      $(single, '.contents-button'),
      $(single, '.header'),
    ]).toEqual([0, null, null]);
  });

  for (const theme of ['light', 'dark', 'hc'] as const) {
    it(`keeps the current row apart from the others in the ${theme} theme`, async () => {
      await page.viewport(1280, 900);
      const player = await mount({ attributes: { theme } });
      await expect.poll(() => rows(player).length).toBe(6);
      const [current, other] = rows(player) as [HTMLElement, HTMLElement];
      const look = (el: HTMLElement) => {
        const style = getComputedStyle(el);
        return `${style.backgroundColor} ${style.outlineStyle} ${style.outlineWidth}`;
      };
      expect(look(current)).not.toBe(look(other));
      // Not by colour alone: the current title is bolder.
      const weight = (el: HTMLElement) =>
        Number(getComputedStyle(el.querySelector('.contents-label') as Element).fontWeight);
      expect(weight(current)).toBeGreaterThan(weight(other));
      await noSeriousAxe(player);
    });
  }
});
