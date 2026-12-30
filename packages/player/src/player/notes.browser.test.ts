/**
 * Margin notes (`<astl-note>`) in the player, on the fixtures `choice-notes-polish` and `gap-notes` and on views written
 * here: their labels and what ties them to what they are about, as a screen reader gets them; the margin a wide card
 * grows by, level with what a note is about, and the arrows; a phone, two pages side by side, the table of contents and
 * the scratchpad; columns, frames and steps; a question in a note; right to left, paper, print, high contrast, forced
 * colours and axe.
 */
import { type AttemptPolicy, PRACTICE_POLICY } from '@astl/core';
import { type AstlPlayer, definePlayer } from '@astl/player';
import type { Theme } from '@astl/tokens';
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { cdp, page, userEvent } from 'vitest/browser';
import { choiceElement } from '../../../components/src/choice/element.js';
import { gapElement } from '../../../components/src/gap/element.js';
import { longAnswerElement } from '../../../components/src/long-answer/element.js';
import { fixtures } from '../../../components/src/testing/fixtures.js';
import { expectNoOverflow, expectNoSeriousViolations } from '../testing/invariants.js';
import { arrowPath } from './notes.js';

const viewOf = (name: string): string => {
  const view = fixtures.find((f) => f.name === name)?.view;
  if (view === undefined || view === null) throw new Error(`No view for ${name}`);
  return view;
};
/** An opaque id, as the compiler gives one: `k` and 16 letters. */
const id = (name: string) => `k${name.padEnd(16, 'a')}`;
const onPage = (name: string, body: string, attrs = '') =>
  `<astl-page id="${id(name)}"${attrs}>${body}</astl-page>`;
const doc = (body: string, attrs = 'lang="en" dir="ltr"') =>
  `<astl-doc format="1" ${attrs}>${body.startsWith('<astl-page') ? body : onPage('page', body)}</astl-doc>`;
const note = (words: string, attrs = '') => `<astl-note${attrs}><p>${words}</p></astl-note>`;
const about = (name: string, attrs = '') => ` for="${id(name)}"${attrs}`;
const LONG =
  'Rain falls on the hills, runs down in streams, and the streams meet in a river. The river is slow and wide by ' +
  'the sea, where it leaves all the sand that it has carried from the hills.';

/** The least width of a player whose card has a margin: the text, the gap, a note, and the edges of the card. */
const ROOM = 1012;
/** What the margin adds to the card's 760 px. */
const MARGIN = 25.25 * 16;

beforeAll(() => {
  definePlayer({ elements: [gapElement, choiceElement, longAnswerElement], urlPolicy: () => true });
});

beforeEach(async () => {
  await page.viewport(1920, 1000);
});

afterEach(async () => {
  document.body.replaceChildren();
  document.documentElement.style.removeProperty('font-size');
  await cdp().send('Emulation.setEmulatedMedia', { media: '', features: [] });
});

interface MountOptions {
  readonly theme?: Theme;
  readonly locale?: string;
  readonly policy?: AttemptPolicy;
  readonly attributes?: Readonly<Record<string, string>>;
}

const frames = async (count = 4) => {
  for (let i = 0; i < count; i++) await new Promise((resolve) => requestAnimationFrame(resolve));
};

async function mount(
  view: string,
  width: number,
  { theme = 'light', locale = 'en', policy = PRACTICE_POLICY, attributes = {} }: MountOptions = {},
): Promise<AstlPlayer> {
  const player = document.createElement('astl-player');
  for (const [name, value] of Object.entries({ locale, theme, ...attributes }))
    player.setAttribute(name, value);
  player.style.inlineSize = `${width}px`;
  document.body.append(player);
  await player.load({ view, policy, checker: null, snapshot: null });
  await player.updateComplete;
  await frames();
  return player;
}

const $$ = (player: AstlPlayer, selector: string) => [
  ...(player.shadowRoot as ShadowRoot).querySelectorAll<HTMLElement>(selector),
];
const $ = (player: AstlPlayer, selector: string) => $$(player, selector)[0] as HTMLElement;
const named = (player: AstlPlayer, name: string) => $(player, `#${id(name)}`);
const canvas = (player: AstlPlayer) => $(player, '.root > .canvas');
const notesOf = (player: AstlPlayer) => $$(player, 'astl-note') as [HTMLElement, ...HTMLElement[]];
const inMargin = (player: AstlPlayer) => player.matches(':state(margin-notes)');
const rect = (el: Element) => el.getBoundingClientRect();
const middle = (box: DOMRect) => (box.top + box.bottom) / 2;

/** The lines of text in an element, a rectangle for each run of letters of one look. */
function lines(el: Element): DOMRect[] {
  const range = document.createRange();
  const texts = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  const found: DOMRect[] = [];
  while (texts.nextNode()) {
    range.selectNodeContents(texts.currentNode);
    found.push(...[...range.getClientRects()].filter((box) => box.width > 0));
  }
  return found;
}
const firstLine = (el: Element) => lines(el)[0] as DOMRect;
/** The first line a note says: its label, or its first words. */
const firstOf = (el: HTMLElement) => firstLine(el.querySelector('.astl-note-label > span') ?? el);
/**
 * Two heights that are one to the eye. The letters of a face stand up to a pixel off the middle of their line, as the
 * browser rounds the height of the face: in the smaller text of a note by another part of it than on the page.
 */
const expectLevel = (one: number | undefined, other: number) =>
  expect(Math.abs((one ?? Number.NaN) - other)).toBeLessThan(1.5);

/** Where an arrow starts and where its tip is, in the page's coordinates; null for a note without one. */
function arrowOf(el: HTMLElement | undefined): { from: DOMPoint; to: DOMPoint } | null {
  const path = el?.querySelector<SVGPathElement>('.astl-note-arrow > path');
  if (!path?.hasAttribute('d') || path.getClientRects().length === 0) return null;
  const at = path.getScreenCTM() as DOMMatrix;
  // The curve is the first of the path's pieces; its head has the tip in the middle.
  const points = (path.getAttribute('d') as string).split('M').at(-1)?.split('L') as string[];
  const [x, y] = (points[1] as string).split(' ').map(Number) as [number, number];
  return { from: path.getPointAtLength(0).matrixTransform(at), to: new DOMPoint(x, y).matrixTransform(at) };
}

describe('a margin note for a screen reader', () => {
  it('Given notes of every kind, Then each has a label in the language of its text, and is a note by that name', async () => {
    const kinds = ['hint', 'tip', 'materials'].map((kind) => note('Tak.', ` kind="${kind}"`)).join('');
    const player = await mount(doc(`<p>Tekst.</p>${kinds}${note('Tak.')}`, 'lang="pl" dir="ltr"'), 1280, {
      locale: 'en',
    });
    const labels = notesOf(player).map((el) => {
      expect(el.getAttribute('role')).toBe('note');
      const by = el.getAttribute('aria-labelledby');
      if (by === null) return null;
      const label = $(player, `#${by}`);
      expect(label.closest('astl-note')).toBe(el);
      expect(label.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
      return [label.textContent, label.lang];
    });
    expect(labels).toEqual([['Podpowiedź', 'pl'], ['Dobra rada', 'pl'], ['Przygotuj', 'pl'], null]);
  });

  it("Given a text in a language without strings, Then the labels are in the buttons' language, and say so", async () => {
    const view = doc(`<p>Text.</p>${note('Ja.', ' kind="hint"')}`, 'lang="de" dir="ltr"');
    const label = $(await mount(view, 1280, { locale: 'pl' }), '.astl-note-label');
    expect([label.textContent, label.lang]).toEqual(['Podpowiedź', 'pl']);
    const english = $(await mount(view, 1280, { locale: 'en' }), '.astl-note-label');
    expect([english.textContent, english.lang]).toEqual(['Hint', 'en']);
  });

  it('Given notes about something, Then it points at them all, and they are read right after its block, wide or narrow', async () => {
    for (const width of [1280, 390]) {
      const player = await mount(viewOf('gap-notes'), width);
      const [scale, north, pirate, way] = notesOf(player) as [
        HTMLElement,
        HTMLElement,
        HTMLElement,
        HTMLElement,
      ];
      for (const [target, notes] of [
        [$(player, 'strong[id]'), [scale]],
        [$(player, 'img'), [north, pirate]],
        [$$(player, 'astl-gap')[2] as HTMLElement, [way]],
      ] as const) {
        expect(target.getAttribute('aria-details')?.split(' ')).toEqual(notes.map((one) => one.id));
        // A question's Check stands with the question, before the note.
        let next = (target.closest('p') as HTMLElement).nextElementSibling;
        while (next?.matches('.astl-help')) next = next.nextElementSibling;
        expect(next).toBe(notes[0]);
      }
      expect(north.nextElementSibling).toBe(pirate);
      for (const one of notesOf(player))
        expect(one.querySelector('.astl-note-arrow')?.getAttribute('aria-hidden')).toBe('true');
    }
  });

  it('Given a note without a target, Then nothing points at it, and it has no arrow', async () => {
    const player = await mount(doc(`<p>Text.</p>${note('Yes.')}`), 1280);
    expect($$(player, '[aria-details]')).toEqual([]);
    expect(notesOf(player)[0].querySelector('.astl-note-arrow')).toBeNull();
  });

  it('Given ids in a view, Then only opaque ones stay, so that a note may name any element', async () => {
    const player = await mount(
      doc(
        `<p id="${id('para')}" onclick="x()">A <em id="${id('word')}">word</em>.</p>${note('Yes.', about('word'))}` +
          `<p id="mine">B</p><ul id="${id('list')}"><li id="root">C</li></ul>`,
      ),
      1280,
    );
    expect(named(player, 'para').localName).toBe('p');
    expect(named(player, 'para').hasAttribute('onclick')).toBe(false);
    expect(named(player, 'list').localName).toBe('ul');
    expect($$(player, 'astl-page [id="mine"], astl-page [id="root"]')).toEqual([]);
    expect(named(player, 'word').getAttribute('aria-details')).toBe(notesOf(player)[0].id);
  });
});

describe('the place of a margin note', () => {
  it('Given room beside the text, Then the card grows by a margin and each note stands in it, level with what it is about', async () => {
    const player = await mount(
      doc(
        `<h2>Rivers</h2><p id="${id('one')}">One.</p>${note('About one.', about('one', ' kind="tip"'))}<p>${LONG}</p>` +
          `<p>Two <strong id="${id('two')}">words</strong> of ${LONG}</p>${note('About two.', about('two'))}` +
          `<p>${LONG}</p><p>Before.</p>${note('Beside the block before it.')}`,
      ),
      1280,
    );
    expect(inMargin(player)).toBe(true);
    expect(rect(canvas(player)).width).toBeCloseTo(760 + MARGIN, 0);
    const [one, two, before] = notesOf(player) as [HTMLElement, HTMLElement, HTMLElement];
    const text = $$(player, 'astl-page > p');
    for (const el of [one, two, before]) {
      expect(rect(el).width).toBeCloseTo(19.25 * 16, 0);
      expect(rect(el).left - Math.max(...text.map((p) => rect(p).right))).toBeCloseTo(6 * 16, 0);
      expect(rect(canvas(player)).right - rect(el).right).toBeCloseTo(26, 0);
    }
    expect(rect(text[0] as HTMLElement).width).toBeCloseTo(760 - 52, 0);
    expectLevel(middle(firstOf(one)), middle(firstLine(named(player, 'one'))));
    expectLevel(middle(firstOf(two)), middle(firstLine(named(player, 'two'))));
    expectLevel(middle(firstOf(before)), middle(firstLine(text[4] as HTMLElement)));
    expectNoOverflow(canvas(player));
  });

  it('Given notes that would meet, Then they stand one under another, and the page grows to hold the last one', async () => {
    const player = await mount(
      doc(
        `<p id="${id('one')}">One.</p>${note(LONG, about('one'))}${note(LONG, about('one'))}<p>Two.</p>${note(LONG)}`,
      ),
      1280,
    );
    const [first, second, third] = notesOf(player).map(rect) as [DOMRect, DOMRect, DOMRect];
    expect(second.top - first.bottom).toBeCloseTo(16, 0);
    expect(third.top - second.bottom).toBeCloseTo(16, 0);
    expect(rect($(player, 'astl-page')).bottom).toBeCloseTo(third.bottom, 0);
    expect(rect(canvas(player)).bottom - third.bottom).toBeCloseTo(26, 0);
    // The text goes on as if they were not there.
    const [one, two] = $$(player, 'astl-page > p').map(rect) as [DOMRect, DOMRect];
    expect(two.top - one.bottom).toBeLessThan(32);
  });

  it('Given notes written in another order than the text has, Then each stands by its own line', async () => {
    const player = await mount(
      doc(
        `<p>Read.</p><h2>Rivers</h2>${note('First of all.')}<p>${LONG}</p><ul><li id="${id('one')}">One</li><li id="${id('two')}">Two</li></ul>` +
          `${note('Two.', about('two'))}${note('One.', about('one'))}`,
      ),
      1280,
    );
    const [first, two, one] = notesOf(player) as [HTMLElement, HTMLElement, HTMLElement];
    expectLevel(middle(firstOf(first)), middle(firstLine($(player, 'h2'))));
    expectLevel(middle(firstOf(one)), middle(firstLine(named(player, 'one'))));
    expect(rect(two).top - rect(one).bottom).toBeCloseTo(16, 0);
  });

  it('Given an open question with a model answer, Then a note after it stands by the question, not by what the player puts under it', async () => {
    const view = doc(
      `<p>${LONG}</p><astl-long-answer id="${id('why')}" v="1" rubric="model-answer"><astl-prompt>Why?</astl-prompt>` +
        `</astl-long-answer>${note('Look at the map.')}`,
    );
    // The button that shows the model answer; or nothing yet, where a check of everything brings it.
    for (const checkScope of ['interaction', 'exercise'] as const) {
      const player = await mount(view, 1280, { policy: { ...PRACTICE_POLICY, checkScope } });
      expect($(player, '.astl-rubric').hidden).toBe(checkScope === 'exercise');
      expect(rect(notesOf(player)[0]).top, checkScope).toBeCloseTo(rect(named(player, 'why')).top, 0);
      document.body.replaceChildren();
    }
  });

  it('Given a note that grows, words that change and faces that load late, Then the places follow', async () => {
    const player = await mount(
      doc(
        `<h2>Rivers</h2><p id="${id('one')}">One.</p>${note('Yes.', about('one'))}` +
          `<p id="${id('two')}">Two.</p>${note('No.', about('two'))}`,
      ),
      1280,
    );
    const [first, second] = notesOf(player) as [HTMLElement, HTMLElement];
    const gap = () => rect(second).top - rect(first).bottom;
    expect(gap()).toBeCloseTo(16, 0);
    first.append(Object.assign(document.createElement('p'), { textContent: LONG }));
    await expect.poll(gap).toBeCloseTo(16, 0);
    expect(rect(first).height).toBeGreaterThan(100);
    // The text above grows by a line.
    named(player, 'one').textContent = LONG;
    await expect
      .poll(() => Math.abs(middle(firstOf(first)) - middle(firstLine(named(player, 'one')))))
      .toBeLessThan(1.5);
    await frames();
    // A line that changes and moves nothing else is measured again with the page's faces.
    named(player, 'two').textContent = 'Two, three and four.';
    document.fonts.dispatchEvent(new Event('loadingdone'));
    await frames();
    expect(arrowOf(second)?.to.x).toBeCloseTo(firstLine(named(player, 'two')).right + 10, 0);
  });

  it("Given a reader's larger text, Then the notes grow with it, and the margin needs more room", async () => {
    document.documentElement.style.fontSize = '20px';
    const player = await mount(viewOf('gap-notes'), 1280);
    expect(inMargin(player)).toBe(true);
    for (const el of notesOf(player)) expect(rect(el).width).toBeCloseTo(19.25 * 20, 0);
    expectNoOverflow(canvas(player));
    document.documentElement.style.fontSize = '32px';
    const large = await mount(viewOf('gap-notes'), 1280);
    expect(inMargin(large)).toBe(false);
    expectNoOverflow(canvas(large));
  });
});

describe('the arrow of a margin note', () => {
  it('Given a target, Then it runs from the note to the end of its line, across what is empty', async () => {
    const player = await mount(
      doc(
        `<p id="${id('one')}">One.</p>${note('A.', about('one'))}<p>${LONG}</p>` +
          `<ul><li>One</li><li id="${id('item')}">Two</li></ul>${note('B.', about('item'))}<p>${LONG}</p>` +
          `<p id="${id('long')}">${LONG} ${LONG}</p>${note('C.', about('long'))}`,
      ),
      1280,
    );
    for (const [i, name] of ['one', 'item', 'long'].entries()) {
      const el = notesOf(player)[i] as HTMLElement;
      const arrow = arrowOf(el);
      const line = firstLine(named(player, name));
      expect(arrow?.from.x).toBeCloseTo(rect(el).left - 6, 0);
      expectLevel(arrow?.from.y, middle(firstOf(el)));
      expect(arrow?.to.x).toBeCloseTo(line.right + 10, 0);
      expectLevel(arrow?.to.y, middle(line));
    }
  });

  it('Given some words, Then it ends where their line does; given a picture, at its edge, not far down', async () => {
    const picture =
      "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='600' height='400'%3E%3C/svg%3E";
    const player = await mount(
      doc(
        `<p>A <strong id="${id('word')}">word</strong> in the middle of a line.</p>${note('A.', about('word'))}` +
          `<p>${LONG}</p><p><img id="${id('tall')}" src="${picture}" alt="A square" width="600" height="400"></p>${note('B.', about('tall'))}`,
      ),
      1280,
    );
    const [word, tall] = notesOf(player).map(arrowOf);
    expect(word?.to.x).toBeCloseTo((lines($(player, 'astl-page > p')).at(-1) as DOMRect).right + 10, 0);
    const image = rect(named(player, 'tall'));
    expect(image.height).toBe(400);
    expect(tall?.to.x).toBeCloseTo(image.right + 10, 0);
    expect((tall?.to.y ?? 0) - image.top).toBeCloseTo(4.5 * 16, 0);
    // The note is at the top of what is tall.
    expect(rect(notesOf(player)[1] as HTMLElement).top).toBeCloseTo(image.top, 0);
  });

  it('Given a frame around its target, Then it stops at the edge of the frame', async () => {
    const player = await mount(
      doc(
        `<astl-box variant="soft"><p id="${id('one')}">One.</p>${note('A.', about('one'))}</astl-box>` +
          `<p id="${id('two')}" data-s="background-color: rgb(255, 243, 196)">Two.</p>${note('B.', about('two'))}`.replace(
            'data-s',
            'style',
          ),
      ),
      1280,
    );
    const [box, coloured] = notesOf(player).map(arrowOf);
    expect(box?.to.x).toBeCloseTo(rect($(player, 'astl-box')).right + 10, 0);
    expect(coloured?.to.x).toBeCloseTo(rect(named(player, 'two')).right + 10, 0);
  });

  it('Given something else on the way, Then there is none, and the note stands where it did', async () => {
    const view = (materials: string) =>
      doc(
        `<astl-steps>${materials}<astl-step><astl-step-title>Mix</astl-step-title><p id="${id('mix')}">Mix it.</p>` +
          `${note('Slowly.', about('mix'))}</astl-step><astl-step><p>Wait.</p></astl-step></astl-steps>`,
      );
    const free = await mount(view(''), 1280);
    const line = firstLine(named(free, 'mix'));
    expect(arrowOf(notesOf(free)[0])?.to.x).toBeCloseTo(line.right + 10, 0);
    const player = await mount(
      view('<astl-materials><ul><li>a cup</li><li>water</li><li>salt</li></ul></astl-materials>'),
      1280,
    );
    const materials = rect($(player, 'astl-materials'));
    const mix = firstLine(named(player, 'mix'));
    expect(materials.left).toBeGreaterThan(mix.right);
    expect(materials.bottom).toBeGreaterThan(middle(mix));
    expect(arrowOf(notesOf(player)[0])).toBeNull();
    expectLevel(middle(firstOf(notesOf(player)[0])), middle(mix));
  });

  it('Given a target close to the margin or far from it, Then the arrow is one curve or runs along the line, with a head', () => {
    const near = arrowPath(500, 100, 420, 100, 420);
    expect(near).toMatch(/^M500 100Q\S+ \S+ 420 100M\S+ \S+L420 100L\S+ \S+$/);
    const far = arrowPath(500, 100, 200, 140, 420);
    expect(far).toMatch(/^M500 100C\S+ \S+ \S+ 140 420 140L200 140M\S+ \S+L200 140L\S+ \S+$/);
  });
});

describe('the room for a margin', () => {
  it('Given a player with room for the text, a gap and a note, Then the card has a margin, and a pixel less has none', async () => {
    const player = await mount(viewOf('choice-notes-polish'), ROOM, { locale: 'pl' });
    expect(inMargin(player)).toBe(true);
    const wide = rect(canvas(player)).width;
    player.style.inlineSize = `${ROOM - 1}px`;
    await expect.poll(() => inMargin(player)).toBe(false);
    expect(rect(canvas(player)).width).toBe(760);
    expect(wide).toBeGreaterThan(760);
    expectNoOverflow(canvas(player));
  });

  it('Given a phone, Then each note is a block right after what it is about, as wide as the text, without an arrow', async () => {
    const player = await mount(viewOf('gap-notes'), 390);
    expect(inMargin(player)).toBe(false);
    for (const el of notesOf(player)) {
      const parent = el.parentElement as HTMLElement;
      const before = el.previousElementSibling as HTMLElement;
      expect(rect(el).left).toBeCloseTo(rect(before).left, 0);
      expect(rect(el).right).toBeCloseTo(rect(parent).right, 0);
      expect(rect(el).top).toBeGreaterThanOrEqual(rect(before).bottom);
      expect(arrowOf(el)).toBeNull();
      expect(el.hasAttribute('style')).toBe(false);
    }
    expectNoOverflow(canvas(player));
  });

  it('Given a width that changes there and back, Then the notes leave the margin without a trace and come back', async () => {
    const player = await mount(viewOf('choice-notes-polish'), 1280, { locale: 'pl' });
    const places = () => notesOf(player).map((el) => [rect(el).left, rect(el).top]);
    const wide = places();
    player.style.inlineSize = '390px';
    await expect.poll(() => inMargin(player)).toBe(false);
    await frames();
    expect($$(player, 'astl-page[style], astl-note[style]')).toEqual([]);
    player.style.inlineSize = '1280px';
    await expect.poll(() => inMargin(player)).toBe(true);
    await frames();
    expect(places()).toEqual(wide);
  });

  it('Given pages with and without notes, Then the card is as wide on each, and a page without one has its text in the middle', async () => {
    const player = await mount(
      doc(
        onPage('one', `<p id="${id('para')}">${LONG}</p>${note('Yes.', about('para'))}`) +
          onPage('two', `<p>${LONG}</p>`) +
          onPage('three', `<p>${LONG}</p><p>Last.</p>${note('No.')}`),
      ),
      1280,
    );
    const at = () => {
      const card = rect(canvas(player));
      const text = rect($(player, 'astl-page:not([hidden]) > p'));
      return { card: [card.left, card.right], text: [text.left, text.right] };
    };
    const one = at();
    expect(one.card[1] as number).toBeCloseTo((one.card[0] as number) + 760 + MARGIN, 0);
    player.goTo(1);
    await frames();
    const two = at();
    expect(two.card).toEqual(one.card);
    const [left, right] = two.text as [number, number];
    expect(left - (two.card[0] as number)).toBeCloseTo((two.card[1] as number) - right, 0);
    expect(right - left).toBeCloseTo(760 - 52, 0);
    player.goTo(2);
    await player.updateComplete;
    await frames(1);
    // In its place when the page is first painted.
    expect(at()).toEqual(one);
    const [, last] = notesOf(player) as [HTMLElement, HTMLElement];
    expectLevel(middle(firstOf(last)), middle(firstLine($(player, 'astl-page:not([hidden]) > p + p'))));
  });

  it('Given a table of contents beside the card, Then the margin needs its room too, and no more', async () => {
    const view = doc(
      onPage('one', `<p id="${id('para')}">${LONG}</p>${note('Yes.', about('para'))}`, ' label="One"') +
        onPage('two', `<p>${LONG}</p>`, ' label="Two"'),
    );
    const attributes = { 'page-nav': 'contents', 'book-switch': 'none' };
    // The room of the margin, the contents and the gap between them and the card.
    const room = ROOM + 320 + 24;
    const player = await mount(view, room - 1, { attributes });
    await expect.poll(() => $(player, '.root').dataset.contents).toBe('side');
    expect(inMargin(player)).toBe(false);
    expect(rect(canvas(player)).width).toBe(760);
    player.style.inlineSize = `${room}px`;
    await expect.poll(() => inMargin(player)).toBe(true);
    await frames();
    expect($(player, '.root').dataset.contents).toBe('side');
    const [el] = notesOf(player);
    expect(rect(el).right).toBeLessThan(rect(canvas(player)).right);
    expect(rect(canvas(player)).right).toBeLessThanOrEqual(rect(player).right - 16);
    expectLevel(middle(firstOf(el)), middle(firstLine(named(player, 'para'))));
    expectNoOverflow(canvas(player));
  });

  it('Given two pages side by side, Then the notes are in the text, and one page at a time has the margin', async () => {
    const view = doc(
      onPage('one', `<p>${LONG}</p>${note('Yes.')}`, ' label="One"') +
        onPage('two', `<p>${LONG}</p>`, ' label="Two"') +
        onPage('three', `<p>${LONG}</p>`, ' label="Three"'),
      'lang="en" dir="ltr" kind="book"',
    );
    const player = await mount(view, 1600);
    await expect.poll(() => $(player, '.root').hasAttribute('data-spread')).toBe(true);
    expect(inMargin(player)).toBe(false);
    expect(rect(notesOf(player)[0]).top).toBeGreaterThan(rect($(player, 'astl-page > p')).bottom);
    const one = $$(player, '.views button').at(-1) as HTMLElement;
    await userEvent.click(one);
    await expect.poll(() => inMargin(player)).toBe(true);
    await frames();
    expect(rect(notesOf(player)[0]).left).toBeGreaterThan(rect($(player, 'astl-page > p')).right);
    expect(player.matches(':state(spread)')).toBe(false);
  });

  it('Given the scratchpad beside the card, Then the notes are in the text until it closes', async () => {
    const player = await mount(viewOf('choice-notes-polish'), 1700, {
      locale: 'pl',
      attributes: { scratchpad: '' },
    });
    expect(inMargin(player)).toBe(true);
    await userEvent.click($(player, '.scratchpad-button'));
    await expect.poll(() => player.matches(':state(scratchpad)')).toBe(true);
    await expect.poll(() => inMargin(player)).toBe(false);
    await frames();
    const [saturn] = notesOf(player);
    expect(rect(saturn).top).toBeGreaterThan(rect($(player, 'figure')).bottom);
    await userEvent.click($(player, '.scratchpad-button'));
    await expect.poll(() => inMargin(player)).toBe(true);
  });

  it('Given another view without notes, Then the card is as it always was, and says so', async () => {
    const player = await mount(viewOf('choice-notes-polish'), 1280, { locale: 'pl' });
    expect(inMargin(player)).toBe(true);
    await player.load({
      view: doc('<p>Text.</p>'),
      policy: PRACTICE_POLICY,
      checker: null,
      snapshot: null,
    });
    await player.updateComplete;
    await frames();
    expect(inMargin(player)).toBe(false);
    expect($(player, '.root').hasAttribute('data-margin')).toBe(false);
    expect(rect(canvas(player)).width).toBe(760);
  });
});

describe('margin notes in what lays out a page', () => {
  it('Given columns, Then only a note in the last one leaves the text', async () => {
    const column = (name: string) =>
      `<astl-column><p id="${id(name)}">Some text.</p>${note('A note.', about(name))}</astl-column>`;
    const player = await mount(doc(`<astl-columns>${column('left')}${column('right')}</astl-columns>`), 1280);
    const [left, right] = notesOf(player) as [HTMLElement, HTMLElement];
    expect(rect(left).top).toBeGreaterThan(rect(named(player, 'left')).bottom);
    expect(rect(left).right).toBeLessThanOrEqual(rect(named(player, 'left')).right + 1);
    expect(arrowOf(left)).toBeNull();
    expect(rect(right).left).toBeGreaterThan(rect(named(player, 'right')).right);
    expect(arrowOf(right)?.to.x).toBeCloseTo(firstLine(named(player, 'right')).right + 10, 0);
  });

  it('Given steps in a row, Then their notes stay in their steps, and those of a list go out', async () => {
    const steps = (attrs: string) =>
      doc(
        `<astl-steps${attrs}><astl-step><astl-step-title>One</astl-step-title><p>Text.</p>${note('A.')}</astl-step>` +
          '<astl-step><astl-step-title>Two</astl-step-title><p>Text.</p></astl-step></astl-steps>',
      );
    for (const variant of ['pictures', 'strip']) {
      const player = await mount(steps(` variant="${variant}"`), 1280);
      // No note may stand in the margin, so there is none.
      expect(inMargin(player), variant).toBe(false);
      expect(rect(notesOf(player)[0]).top, variant).toBeGreaterThan(rect($(player, 'astl-step > p')).top);
    }
    const list = await mount(steps(''), 1280);
    expect(inMargin(list)).toBe(true);
    expect(rect(notesOf(list)[0]).left).toBeGreaterThan(rect($(list, 'astl-steps')).right);
  });

  it('Given a sticky note on the page with a note about it, Then it hangs straight only while its note is in the margin', async () => {
    const player = await mount(
      doc(
        `<astl-box variant="note"><p id="${id('one')}">One.</p>${note('A.', about('one'))}</astl-box><p>Text.</p>`,
      ),
      1280,
    );
    expect(getComputedStyle($(player, 'astl-box')).rotate).toBe('none');
    expectLevel(middle(firstOf(notesOf(player)[0])), middle(firstLine(named(player, 'one'))));
    player.style.inlineSize = '600px';
    await expect.poll(() => inMargin(player)).toBe(false);
    expect(getComputedStyle($(player, 'astl-box')).rotate).not.toBe('none');
  });

  it.each([
    ['a page', (inside: string) => inside, 'astl-page'],
    ['a frame', (inside: string) => `<astl-box variant="soft">${inside}</astl-box>`, 'astl-box'],
    [
      'the last column',
      (inside: string) =>
        `<astl-columns><astl-column><p>A.</p></astl-column><astl-column>${inside}</astl-column></astl-columns>`,
      'astl-column:last-child',
    ],
    [
      'a task',
      (inside: string) =>
        `<astl-task number="1"><astl-instruction>Read.</astl-instruction>${inside}</astl-task>`,
      'astl-task',
    ],
    [
      'a sub-task',
      (inside: string) => `<astl-task number="1"><astl-subtask>${inside}</astl-subtask></astl-task>`,
      '.astl-subtask-body',
    ],
    ['a step', (inside: string) => `<astl-steps><astl-step>${inside}</astl-step></astl-steps>`, 'astl-step'],
  ])(
    'Given a note at the end of %s, Then in the margin it leaves no space under the text',
    async (_, around, holder) => {
      const text = '<p>Some text.</p>';
      const heights = [];
      for (const inside of [text, text + note('A.')]) {
        const player = await mount(doc(`${around(inside)}<p>After.</p>`), 1280);
        heights.push(rect($$(player, holder).at(-1) as HTMLElement).height);
        document.body.replaceChildren();
      }
      // A page holds its notes; what is in it is as tall as without them.
      if (holder === 'astl-page') expect(heights[1]).toBeGreaterThanOrEqual(heights[0] as number);
      else expect(heights[1]).toBeCloseTo(heights[0] as number, 0);
    },
  );

  it('Given a page on lined paper, Then the text and the notes keep to its margins', async () => {
    const body = `<p>${LONG}</p><p id="${id('one')}">One.</p>${note('A.', about('one'))}<p>Two.</p>`;
    const player = await mount(doc(onPage('page', body, ' paper="lines"')), 1280);
    const card = rect(canvas(player));
    const [el] = notesOf(player);
    const text = rect($(player, 'astl-page > p'));
    expect(text.left - card.left).toBeCloseTo(26, 0);
    expect(card.right - rect(el).right).toBeCloseTo(26, 0);
    // The lines go from edge to edge.
    expect(rect($(player, 'astl-page')).width).toBeCloseTo(card.width - 4, 0);
    expectLevel(middle(firstOf(el)), middle(firstLine(named(player, 'one'))));
    expect(arrowOf(el)?.to.x).toBeCloseTo(firstLine(named(player, 'one')).right + 10, 0);
  });

  it('Given a page read from the right, Then the margin is on the left, and the arrows point to the right', async () => {
    const player = await mount(
      doc(
        `<p id="${id('one')}">אחת</p>${note('כן', about('one', ' kind="hint"'))}<p>${LONG}</p>`,
        'lang="he" dir="rtl"',
      ),
      1280,
    );
    const [el] = notesOf(player);
    const line = firstLine(named(player, 'one'));
    expect(rect(el).right).toBeCloseTo(rect($$(player, 'astl-page > p')[1] as HTMLElement).left - 96, 0);
    const arrow = arrowOf(el);
    expect(arrow?.from.x).toBeCloseTo(rect(el).right + 6, 0);
    expect(arrow?.to.x).toBeCloseTo(line.left - 10, 0);
    expectLevel(arrow?.to.y, middle(line));
  });
});

describe('a question in a margin note', () => {
  it('Given a choice in a note and a gap in the text, Then each has its Check where it stands, in the order of the text', async () => {
    const player = document.createElement('astl-player');
    player.setAttribute('locale', 'pl');
    player.style.inlineSize = '1280px';
    document.body.append(player);
    await player.load({
      view: viewOf('choice-notes-polish'),
      policy: PRACTICE_POLICY,
      checker: {
        check: () => Promise.reject(new Error('unused')),
        submit: () => Promise.reject(new Error('unused')),
      },
      snapshot: null,
    });
    await player.updateComplete;
    await frames();
    const rows = $$(player, '.canvas .astl-help').filter((row) =>
      /^Sprawdź/.test(row.querySelector('button')?.textContent?.trim() ?? ''),
    );
    expect(rows).toHaveLength(2);
    const [, about] = notesOf(player) as [HTMLElement, HTMLElement];
    const [inNote, inText] = rows as [HTMLElement, HTMLElement];
    expect(inNote.parentElement).toBe(about);
    expect(rect(inNote).bottom).toBeLessThanOrEqual(rect(about).bottom);
    expect(inText.closest('astl-note')).toBeNull();
    expect(inNote.compareDocumentPosition(inText)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    // The question keeps its size: options no narrower than a finger.
    const options = [...(about.querySelector('astl-choice')?.shadowRoot?.querySelectorAll('label') ?? [])];
    expect(options).toHaveLength(3);
    for (const option of options) expect(rect(option).height).toBeGreaterThanOrEqual(44);
    expectNoOverflow(canvas(player));
  });
});

describe('margin notes in every look', () => {
  it('Given kinds and colours, Then each has its own ground, and one without either is outlined', async () => {
    const attrs = [
      '',
      ' kind="hint"',
      ' kind="tip"',
      ' kind="materials"',
      ' palette="3"',
      ' kind="hint" palette="3"',
    ];
    const player = await mount(doc(`<p>Text.</p>${attrs.map((a) => note('A.', a)).join('')}`), 1280);
    const looks = notesOf(player).map((el) => {
      const { backgroundColor, borderTopColor } = getComputedStyle(el);
      return [backgroundColor, borderTopColor === 'rgba(0, 0, 0, 0)'] as const;
    });
    expect(looks[0]).toEqual([getComputedStyle(canvas(player)).backgroundColor, false]);
    expect(looks.slice(1).map(([, plain]) => plain)).toEqual([true, true, true, true, true]);
    expect(new Set(looks.map(([ground]) => ground)).size).toBe(5);
    // A colour wins over the kind's.
    expect(looks[5]).toEqual(looks[4]);
  });

  it('Given a coloured block around it, Then a note keeps the ink of the page on its own ground', async () => {
    const player = await mount(
      doc(`<astl-box variant="soft" style="color: rgb(160, 0, 0)"><p>Text.</p>${note('A.')}</astl-box>`),
      390,
    );
    const ink = getComputedStyle(canvas(player)).color;
    expect(getComputedStyle($(player, 'astl-box')).color).toBe('rgb(160, 0, 0)');
    expect(getComputedStyle(notesOf(player)[0]).color).toBe(ink);
  });

  it('Given high contrast and forced colours, Then every note has a line around it', async () => {
    const hc = await mount(viewOf('gap-notes'), 1280, { theme: 'hc' });
    for (const el of notesOf(hc)) {
      const { borderTopColor, backgroundColor } = getComputedStyle(el);
      expect([borderTopColor, backgroundColor]).toEqual(['rgb(0, 0, 0)', 'rgb(255, 255, 255)']);
    }
    await cdp().send('Emulation.setEmulatedMedia', {
      features: [{ name: 'forced-colors', value: 'active' }],
    });
    const forced = await mount(viewOf('gap-notes'), 1280);
    for (const el of notesOf(forced)) {
      const { borderTopColor, backgroundColor, color } = getComputedStyle(el);
      expect(borderTopColor).toBe(color);
      expect(borderTopColor).not.toBe(backgroundColor);
    }
  });

  it('Given print, Then the notes are in the text, without arrows, and the page has no margin', async () => {
    const player = await mount(viewOf('gap-notes'), 1280);
    expect(inMargin(player)).toBe(true);
    await cdp().send('Emulation.setEmulatedMedia', { media: 'print' });
    await frames();
    const at = getComputedStyle($(player, 'astl-page'));
    expect([at.paddingInlineEnd, at.minBlockSize]).toEqual(['0px', '0px']);
    for (const el of notesOf(player)) {
      expect(getComputedStyle(el).position).not.toBe('absolute');
      expect(rect(el).top).toBeGreaterThanOrEqual(rect(el.previousElementSibling as Element).bottom);
      expect(arrowOf(el)).toBeNull();
    }
  });

  it.each(['light', 'dark', 'hc'] as const)(
    'Given the %s theme, a wide page and a phone, Then axe finds nothing serious',
    async (theme) => {
      for (const name of ['gap-notes', 'choice-notes-polish']) {
        for (const width of [1280, 390]) {
          await expectNoSeriousViolations(await mount(viewOf(name), width, { theme }));
          document.body.replaceChildren();
        }
      }
    },
  );
});
