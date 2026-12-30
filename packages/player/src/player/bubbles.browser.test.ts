/**
 * Speech bubbles (`<astl-bubble>`) in the player, on the fixtures `gap-bubbles-polish` and `select-bubbles` and on views
 * written here: who speaks and the words as a screen reader gets them, the two sides on a wide page and on a phone, the
 * box as wide as its words, the tail at the speaker, a name alone, large text on a phone, an author's style on the box,
 * one Check after a dialogue, right to left, high contrast, forced colours and axe.
 */
import { PRACTICE_POLICY } from '@astl/core';
import { type AstlPlayer, definePlayer } from '@astl/player';
import type { Theme } from '@astl/tokens';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { cdp } from 'vitest/browser';
import { gapElement } from '../../../components/src/gap/element.js';
import { selectElement } from '../../../components/src/select/element.js';
import { fixtures } from '../../../components/src/testing/fixtures.js';
import { DRAWINGS } from '../../../core/src/testing/drawings.js';
import { expectNoOverflow, expectNoSeriousViolations } from '../testing/invariants.js';

const viewOf = (name: string): string => {
  const view = fixtures.find((f) => f.name === name)?.view;
  if (view === undefined || view === null) throw new Error(`No view for ${name}`);
  return view;
};
const doc = (body: string, attrs = 'lang="en" dir="ltr"') =>
  `<astl-doc format="1" ${attrs}><astl-page id="kpageaaaaaaaaaaaaa">${body}</astl-page></astl-doc>`;
const PICTURE =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='80' height='40'%3E%3Crect width='80' height='40' fill='teal'/%3E%3C/svg%3E";
const face = (alt: string) => `<img src="${PICTURE}" alt="${alt}">`;
const LONG = 'The octopus has got three hearts, and two of them stop when it swims, so it would rather walk.';

beforeAll(() => {
  definePlayer({ elements: [gapElement, selectElement], urlPolicy: () => true });
});

afterEach(async () => {
  document.body.replaceChildren();
  document.documentElement.style.fontSize = '';
  await cdp().send('Emulation.setEmulatedMedia', { features: [] });
});

async function mount(
  view: string,
  width: number,
  { theme = 'light', locale = 'en' }: { theme?: Theme; locale?: string } = {},
): Promise<AstlPlayer> {
  const player = document.createElement('astl-player');
  player.setAttribute('locale', locale);
  player.setAttribute('theme', theme);
  player.style.inlineSize = `${width}px`;
  document.body.append(player);
  await player.load({ view, policy: PRACTICE_POLICY, checker: null, snapshot: null });
  await player.updateComplete;
  for (let i = 0; i < 4; i++) await new Promise((resolve) => requestAnimationFrame(resolve));
  return player;
}

const canvas = (player: AstlPlayer) => player.shadowRoot?.querySelector('.canvas') as HTMLElement;
const bubblesOf = (player: AstlPlayer) => [...canvas(player).querySelectorAll<HTMLElement>('astl-bubble')];
const part = (bubble: HTMLElement | undefined, name: string) =>
  bubble?.querySelector<HTMLElement>(`.astl-bubble-${name}`) as HTMLElement;
const rect = (el: Element) => el.getBoundingClientRect();
const px = (value: string) => Number.parseFloat(value);
const middle = (el: Element) => (rect(el).top + rect(el).bottom) / 2;

/** Where a bubble's tail points: its tip, in the page's coordinates, and which way: left, unless `right` or `up`. */
function tail(bubble: HTMLElement | undefined): { x: number; y: number; right: boolean; up: boolean } {
  const words = part(bubble, 'words');
  const style = getComputedStyle(words, '::before');
  const box = rect(words);
  const border = getComputedStyle(words);
  const left = box.left + px(border.borderLeftWidth) + px(style.left);
  const right = style.scale === '-1 1';
  const y = box.top + px(border.borderTopWidth) + px(style.top) + px(style.height) / 2;
  // Turned about its middle: its tip was at the side it was drawn for.
  if (style.rotate === (right ? '-90deg' : '90deg'))
    return { x: left + px(style.width) / 2, y: y - px(style.width) / 2, right: false, up: true };
  return { x: right ? left + px(style.width) : left, y, right, up: false };
}

/** The words that stand on more than one line. */
function brokenWords(el: HTMLElement): string[] {
  const text = [...el.childNodes].find((node) => node.nodeType === Node.TEXT_NODE) as Text;
  return [...text.data.matchAll(/\S+/g)].flatMap(({ 0: word, index }) => {
    const range = document.createRange();
    range.setStart(text, index);
    range.setEnd(text, index + word.length);
    return new Set([...range.getClientRects()].map(({ top }) => Math.round(top))).size > 1 ? [word] : [];
  });
}

describe('a speech bubble for a screen reader', () => {
  it('Given a dialogue, Then each bubble says who speaks before the words, a quotation, whichever side they are on', async () => {
    const player = await mount(viewOf('gap-bubbles-polish'), 760, { locale: 'en' });
    const bubbles = bubblesOf(player);
    expect(bubbles).toHaveLength(3);
    for (const [i, name] of ['Ola', 'Tomek', 'Ola'].entries()) {
      const who = part(bubbles[i], 'who');
      const words = part(bubbles[i], 'words');
      expect(who.compareDocumentPosition(words)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
      expect(part(bubbles[i], 'name').textContent).toBe(name);
      expect(words.getAttribute('role')).toBe('blockquote');
      expect(words.querySelectorAll('astl-gap')).toHaveLength(1);
      // The name in the language of the page, the word after it in the language of the buttons.
      const says = who.lastElementChild as HTMLElement;
      expect([says.className, says.lang, says.textContent]).toEqual(['astl-vh', 'en', 'says:']);
      expect((who.closest('[lang]') as HTMLElement).lang).toBe('pl');
    }
    expect(part(bubbles[0], 'face').getAttribute('alt')).toBe('Dziewczynka z brązowymi włosami');
    const polish = bubblesOf(await mount(viewOf('select-bubbles'), 760, { locale: 'pl' }));
    expect(part(polish[0], 'who').textContent).toBe('Mayamówi:');
  });

  it('Given a picture and no name, Then its alt says who speaks; a bubble of nobody only holds the words', async () => {
    const player = await mount(
      doc(
        `<astl-bubble>${face('A parrot')}Fly!</astl-bubble><astl-bubble>${face('')}Miaow!</astl-bubble><astl-bubble>Hello?</astl-bubble>`,
      ),
      760,
    );
    const [parrot, cat, nobody] = bubblesOf(player);
    expect(part(parrot, 'who').textContent).toBe('says:');
    expect(part(parrot, 'face').getAttribute('alt')).toBe('A parrot');
    expect(part(cat, 'who').textContent).toBe('');
    expect(part(cat, 'face')).not.toBeNull();
    expect(part(nobody, 'who').childElementCount).toBe(0);
    expect(part(nobody, 'words').textContent).toBe('Hello?');
  });

  it('Given a picture in formatting or after the first word, Then it is one of the words', async () => {
    const player = await mount(
      doc(
        `<astl-bubble speaker="Ola"><span>${face('A cat')}</span> is mine.</astl-bubble>` +
          `<astl-bubble speaker="Ola">My ${face('A cat')}.</astl-bubble>` +
          `<astl-bubble speaker="Ola">\n  ${face('Ola')} ${face('A cat')} is mine.</astl-bubble>`,
      ),
      760,
    );
    const alts = bubblesOf(player).map((bubble) =>
      ['who', 'words'].map((name) => [...part(bubble, name).querySelectorAll('img')].map((img) => img.alt)),
    );
    expect(alts).toEqual([
      [[], ['A cat']],
      [[], ['A cat']],
      [['Ola'], ['A cat']],
    ]);
  });

  it('Given music a bubble opens with, Then it is what they sing, as large as their words, and never their face', async () => {
    const music = '<astl-music kind="inline" music="L:1/4&#10;B B B2" alt="A rhythm"></astl-music>';
    const player = await mount(
      doc(
        `<p>${music}</p><astl-bubble speaker="Ola">${music}</astl-bubble><astl-bubble>${music}</astl-bubble>`,
      ),
      760,
    );
    const [alone, ...sung] = [...canvas(player).querySelectorAll('astl-music')];
    expect(bubblesOf(player).map((bubble) => part(bubble, 'face'))).toEqual([null, null]);
    expect(sung.map((one) => one.closest('.astl-bubble-words') !== null)).toEqual([true, true]);
    for (const one of sung) expect(rect(one).width).toBeCloseTo(rect(alone as Element).width, 0);
    expect(bubblesOf(player).map((bubble) => part(bubble, 'who').textContent)).toEqual(['Olasays:', '']);
  });
});

describe('the look of a speech bubble', () => {
  it.each([
    [760, 64],
    [390, 48],
    [320, 48],
  ])(
    'Given a page %i px wide, Then the speakers stand on their own sides, each over their name, and the tail points at their picture',
    async (width, size) => {
      const player = await mount(viewOf('gap-bubbles-polish'), width);
      const [ola, tomek, again] = bubblesOf(player) as [HTMLElement, HTMLElement, HTMLElement];
      for (const bubble of [ola, tomek, again]) {
        const picture = part(bubble, 'face');
        const name = part(bubble, 'name');
        expect([rect(picture).width, rect(picture).height]).toEqual([size, size]);
        expect(getComputedStyle(picture).borderRadius).toBe('50%');
        expect(rect(name).top).toBeGreaterThan(rect(picture).bottom);
        expect((rect(name).left + rect(name).right) / 2).toBeCloseTo(
          (rect(picture).left + rect(picture).right) / 2,
          0,
        );
        expect(tail(bubble).y).toBeCloseTo(middle(picture), 0);
      }
      for (const bubble of [ola, again]) {
        expect(rect(part(bubble, 'face')).right).toBeLessThan(tail(bubble).x);
        expect(tail(bubble).x).toBeLessThan(rect(part(bubble, 'words')).left - 10);
        expect(tail(bubble).right).toBe(false);
      }
      expect(rect(part(tomek, 'face')).left).toBeGreaterThan(tail(tomek).x);
      expect(tail(tomek).x).toBeGreaterThan(rect(part(tomek, 'words')).right + 10);
      expect(tail(tomek).right).toBe(true);
      expect([ola, tomek, again].some((bubble) => tail(bubble).up)).toBe(false);
      // Text reads from the start on both sides.
      expect(getComputedStyle(part(tomek, 'words')).textAlign).toBe('start');
      expectNoOverflow(canvas(player));
    },
  );

  it.each([
    [760, 64],
    [390, 48],
  ])(
    'Given a figure its author drew for a picture, on a page %i px wide, Then it is whole, in the middle of the round, and says who speaks',
    async (width, size) => {
      const figure = (name: 'garden' | 'sketch', alt: string) =>
        `<astl-figure drawing="${DRAWINGS[name].replaceAll('"', '&quot;')}" alt="${alt}"></astl-figure>`;
      const player = await mount(
        doc(
          `<astl-bubble>${figure('garden', 'Ola')}Hi!</astl-bubble>` +
            `<astl-bubble speaker="Tom" side="end">${figure('sketch', 'Tom')}My ${figure('sketch', 'A graph')}.</astl-bubble>`,
        ),
        width,
      );
      const [ola, tom] = bubblesOf(player) as [HTMLElement, HTMLElement];
      expect(part(ola, 'who').textContent).toBe('says:');
      expect(part(tom, 'words').querySelectorAll('astl-figure')).toHaveLength(1);
      for (const bubble of [ola, tom]) {
        const round = part(bubble, 'face');
        expect([round.localName, round.getAttribute('role')]).toEqual(['astl-figure', 'img']);
        expect([rect(round).width, rect(round).height]).toEqual([size, size]);
        expect([getComputedStyle(round).borderRadius, getComputedStyle(round).overflow]).toEqual([
          '50%',
          'visible',
        ]);
        const drawn = round.shadowRoot?.querySelector('svg') as SVGSVGElement;
        expect(rect(drawn).width).toBeCloseTo(size, 0);
        expect(rect(drawn).height).toBeGreaterThan(10);
        expect(rect(drawn).height).toBeLessThanOrEqual(size + 0.5);
        expect(middle(drawn)).toBeCloseTo(middle(round), 0);
        expect(tail(bubble).y).toBeCloseTo(middle(round), 0);
      }
      expectNoOverflow(canvas(player));
      await expectNoSeriousViolations(player);
    },
  );

  it('Given short and long words, Then the box is as wide as they need, next to its speaker, and never wider than the page', async () => {
    const player = await mount(
      doc(
        ['', ' side="end"']
          .flatMap((side) =>
            ['Hi!', LONG].map((words) => `<astl-bubble speaker="Ana"${side}>${words}</astl-bubble>`),
          )
          .join(''),
      ),
      600,
    );
    const [short, long, shortEnd, longEnd] = bubblesOf(player) as HTMLElement[];
    const page = rect(canvas(player).querySelector('astl-page') as Element);
    expect(rect(part(short, 'words')).width).toBeLessThan(80);
    expect(rect(part(shortEnd, 'words')).width).toBe(rect(part(short, 'words')).width);
    expect(rect(part(short, 'words')).left - rect(part(short, 'who')).right).toBeCloseTo(22, 0);
    expect(rect(part(shortEnd, 'who')).left - rect(part(shortEnd, 'words')).right).toBeCloseTo(22, 0);
    for (const bubble of [long, longEnd]) {
      expect(rect(bubble as Element).width).toBeCloseTo(page.width, 0);
      expect(rect(part(bubble, 'say')).right).toBeLessThanOrEqual(page.right + 0.5);
      expect(rect(part(bubble, 'words')).height).toBeGreaterThan(60);
    }
    expectNoOverflow(canvas(player));
  });

  it('Given a name alone, Then it stands level with the first line of the words, and a long one breaks in its room', async () => {
    const player = await mount(
      doc(
        `<astl-bubble speaker="Ana">${LONG}</astl-bubble><astl-bubble speaker="Kapitan Pietruszewicz-Wiśniewska">${LONG}</astl-bubble>`,
      ),
      390,
    );
    const [ana, captain] = bubblesOf(player) as [HTMLElement, HTMLElement];
    const range = document.createRange();
    range.selectNodeContents(part(ana, 'words'));
    const line = range.getClientRects()[0] as DOMRect;
    expect(middle(part(ana, 'name'))).toBeCloseTo((line.top + line.bottom) / 2, 0);
    expect(tail(ana).y).toBeCloseTo((line.top + line.bottom) / 2, 0);
    expect(rect(part(captain, 'who')).width).toBeLessThanOrEqual(120);
    expect(rect(part(captain, 'name')).height).toBeGreaterThan(rect(part(ana, 'name')).height * 1.5);
    expectNoOverflow(canvas(player));
  });

  it('Given a column, a step of a row and a wide page, Then only on the page is the picture large', async () => {
    const bubble = `<astl-bubble speaker="Ana">${face('')}Hello.</astl-bubble>`;
    const player = await mount(
      doc(
        `${bubble}<astl-columns><astl-column>${bubble}</astl-column><astl-column><p>Text.</p></astl-column></astl-columns>` +
          `<astl-steps variant="pictures"><astl-step>${bubble}</astl-step><astl-step><p>Text.</p></astl-step></astl-steps>`,
      ),
      760,
    );
    expect(bubblesOf(player).map((one) => rect(part(one, 'face')).width)).toEqual([64, 48, 48]);
    expectNoOverflow(canvas(player));
  });

  it.each([
    ['read from the left', 'lang="en" dir="ltr"'],
    ['read from the right', 'lang="he" dir="rtl"'],
  ])(
    'Given text twice as large on a phone, on a page %s, Then the speaker stands over the words, whole words in lines, and the tail points up at them',
    async (_name, attrs) => {
      document.documentElement.style.fontSize = '200%';
      const player = await mount(
        doc(
          `<astl-bubble speaker="Ana">${face('')}${LONG}</astl-bubble>` +
            `<astl-bubble speaker="Tom" side="end">${face('')}${LONG}</astl-bubble>` +
            `<astl-bubble speaker="Eve">Hi!</astl-bubble><astl-bubble>Hello?</astl-bubble>`,
          attrs,
        ),
        390,
      );
      const [ana, tom, eve, nobody] = bubblesOf(player) as HTMLElement[];
      const page = rect(canvas(player).querySelector('astl-page') as Element);
      for (const bubble of [ana, tom, eve, nobody] as HTMLElement[]) {
        const [who, words] = [rect(part(bubble, 'who')), rect(part(bubble, 'words'))];
        expect(tail(bubble).up).toBe(true);
        expect(tail(bubble).y).toBeGreaterThan(who.bottom);
        expect(tail(bubble).y).toBeLessThan(words.top - 10);
        expect(tail(bubble).x).toBeGreaterThan(words.left + 20);
        expect(tail(bubble).x).toBeLessThan(words.right - 20);
      }
      for (const bubble of [ana, tom] as HTMLElement[]) {
        const [picture, name] = [part(bubble, 'face'), part(bubble, 'name')];
        expect(tail(bubble).x).toBeCloseTo((rect(picture).left + rect(picture).right) / 2, 0);
        expect(middle(name)).toBeCloseTo(middle(picture), 0);
        expect(rect(part(bubble, 'words')).width).toBeGreaterThan(page.width - 60);
      }
      // Each on their own side, with the name on the inner side of the picture.
      const [left, right] = attrs.includes('rtl') ? [tom, ana] : [ana, tom];
      expect(rect(part(left, 'face')).left).toBeCloseTo(page.left, 0);
      expect(rect(part(left, 'name')).left).toBeGreaterThan(rect(part(left, 'face')).right);
      expect(rect(part(right, 'face')).right).toBeCloseTo(page.right, 0);
      expect(rect(part(right, 'name')).right).toBeLessThan(rect(part(right, 'face')).left);
      expect(brokenWords(part(ana, 'words'))).toEqual([]);
      expectNoOverflow(canvas(player));
      await expectNoSeriousViolations(player);
    },
  );

  it('Given a gap of many boxes in a bubble on a phone, Then the boxes break on the line the bubble may take', async () => {
    const gap = '<astl-gap id="kgapaaaaaaaaaaaaa" v="1" variant="boxes" size="12" boxes="12"></astl-gap>';
    const player = await mount(doc(`<astl-bubble speaker="Ana" side="end">It is ${gap}</astl-bubble>`), 320);
    const [bubble] = bubblesOf(player) as [HTMLElement];
    const boxes = [
      ...((bubble.querySelector('astl-gap') as HTMLElement).shadowRoot as ShadowRoot).querySelectorAll(
        '.box',
      ),
    ];
    expect(boxes).toHaveLength(12);
    const words = rect(part(bubble, 'words'));
    for (const box of boxes) {
      expect(rect(box).left).toBeGreaterThan(words.left);
      expect(rect(box).right).toBeLessThan(words.right);
      expect(rect(box).width).toBeGreaterThanOrEqual(24);
    }
    expectNoOverflow(canvas(player));
  });

  it.each([760, 390])(
    'Given fields in short sentences at %ipx, Then each is as wide in a bubble as on the page, and goes on to a line of its own only where the bubble may be no wider',
    async (width) => {
      const gap = (letter: string, size: number) =>
        `<astl-gap id="kgap${letter.repeat(13)}" v="1" size="${size}"></astl-gap>`;
      const player = await mount(
        doc(
          `<p>${gap('a', 4)}</p><p>${gap('b', 24)}</p><astl-bubble speaker="Ana">In a ${gap('c', 4)}!</astl-bubble>` +
            `<astl-bubble speaker="Ben" side="end">It has ${gap('d', 24)}!</astl-bubble>`,
        ),
        width,
      );
      const fields = [...canvas(player).querySelectorAll('astl-gap')].map((el) =>
        rect((el.shadowRoot as ShadowRoot).querySelector('input') as Element),
      ) as [DOMRect, DOMRect, DOMRect, DOMRect];
      const [short, long] = bubblesOf(player).map((bubble) => part(bubble, 'words')) as [
        HTMLElement,
        HTMLElement,
      ];
      expect(fields[2].width).toBeCloseTo(fields[0].width, 0);
      expect(rect(short).height).toBeLessThan(2 * fields[2].height);
      if (width === 760) {
        expect(fields[3].width).toBeCloseTo(fields[1].width, 0);
        expect(rect(long).height).toBeCloseTo(rect(short).height, 0);
      } else {
        expect(rect(long).width).toBeCloseTo(rect(long.parentElement as Element).width, 0);
        expect(fields[3].width).toBeGreaterThan(0.7 * rect(long).width);
      }
      expectNoOverflow(canvas(player));
    },
  );

  it('Given a page read from the right, Then the first speaker stands on the right, and both tails point at them', async () => {
    const player = await mount(
      doc(
        `<astl-bubble speaker="A">${face('')}ab</astl-bubble><astl-bubble speaker="B" side="end">${face('')}cd</astl-bubble>`,
        'lang="he" dir="rtl"',
      ),
      600,
    );
    const [first, second] = bubblesOf(player) as [HTMLElement, HTMLElement];
    expect(tail(first).right).toBe(true);
    expect(rect(part(first, 'face')).left).toBeGreaterThan(tail(first).x);
    expect(tail(second).right).toBe(false);
    expect(rect(part(second, 'face')).right).toBeLessThan(tail(second).x);
  });

  it('Given a colour, Then the box and its tail have it, and without one the look of the page', async () => {
    const player = await mount(viewOf('gap-bubbles-polish'), 760);
    const plain = await mount(doc('<astl-bubble speaker="Ana">Hi!</astl-bubble>'), 760);
    const looks = [...bubblesOf(player), ...bubblesOf(plain)].map((bubble) => {
      const words = part(bubble, 'words');
      const [box, line, fill] = [
        getComputedStyle(words),
        getComputedStyle(words, '::before'),
        getComputedStyle(words, '::after'),
      ];
      expect(line.borderLeftColor).toBe(box.borderLeftColor);
      expect(fill.backgroundColor).toBe(box.backgroundColor);
      return `${box.borderLeftColor} ${box.backgroundColor}`;
    });
    expect(looks[0]).toBe(looks[2]);
    expect(new Set(looks).size).toBe(3);
    expect(looks[3]).toBe('rgb(107, 115, 128) rgb(255, 255, 255)');
  });

  it("Given an author's style, Then it dresses the box and its tail, and only its place is the row's", async () => {
    const style =
      'color: #123456; background-color: #fff3c4; border: 3px solid #a03000; font-size: 24px; margin-top: 40px';
    const player = await mount(doc(`<astl-bubble speaker="Ana" style="${style}">Hi!</astl-bubble>`), 760);
    const [bubble] = bubblesOf(player) as [HTMLElement];
    const words = getComputedStyle(part(bubble, 'words'));
    expect([words.color, words.backgroundColor, words.fontSize, words.marginTop]).toEqual([
      'rgb(18, 52, 86)',
      'rgb(255, 243, 196)',
      '24px',
      '0px',
    ]);
    expect([words.borderLeftWidth, words.borderLeftColor]).toEqual(['3px', 'rgb(160, 48, 0)']);
    expect(getComputedStyle(part(bubble, 'words'), '::before').borderLeftColor).toBe('rgb(160, 48, 0)');
    expect(getComputedStyle(part(bubble, 'words'), '::after').backgroundColor).toBe('rgb(255, 243, 196)');
    const row = getComputedStyle(bubble);
    expect([row.marginTop, row.borderLeftWidth, row.backgroundColor]).toEqual([
      '40px',
      '0px',
      'rgba(0, 0, 0, 0)',
    ]);
    expect(getComputedStyle(part(bubble, 'name')).color).not.toBe('rgb(18, 52, 86)');
  });
});

describe('a dialogue of questions', () => {
  it('Given a gap in each bubble, Then one Check stands after the last one, not in it', async () => {
    const player = document.createElement('astl-player');
    document.body.append(player);
    await player.load({
      view: viewOf('gap-bubbles-polish'),
      policy: PRACTICE_POLICY,
      checker: {
        check: () => Promise.reject(new Error('unused')),
        submit: () => Promise.reject(new Error('unused')),
      },
      snapshot: null,
    });
    await player.updateComplete;
    const rows = canvas(player).querySelectorAll('.astl-help[data-check]');
    expect(rows).toHaveLength(1);
    const [row, last] = [rows[0], bubblesOf(player)[2]] as [Element, HTMLElement];
    expect(row.parentElement).toBe(last.parentElement);
    expect(last.compareDocumentPosition(row)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(rect(row).top).toBeGreaterThan(rect(last).bottom);
  });
});

// The parrot of `select-bubbles` speaks in an author's colours.
describe.each(['gap-bubbles-polish', 'select-bubbles'])('speech bubbles in every theme: %s', (fixture) => {
  it('Given high contrast, Then the box is white with a dark line, its tail too', async () => {
    const player = await mount(viewOf(fixture), 760, { theme: 'hc' });
    for (const bubble of bubblesOf(player)) {
      const words = part(bubble, 'words');
      expect(getComputedStyle(words).backgroundColor).toBe('rgb(255, 255, 255)');
      expect(getComputedStyle(words, '::after').backgroundColor).toBe('rgb(255, 255, 255)');
      expect(getComputedStyle(words, '::before').borderLeftColor).toBe(
        getComputedStyle(words).borderLeftColor,
      );
    }
  });

  it('Given forced colours, Then the box has a line and its tail is drawn in the same colours, the system ones', async () => {
    await cdp().send('Emulation.setEmulatedMedia', {
      features: [{ name: 'forced-colors', value: 'active' }],
    });
    const player = await mount(viewOf(fixture), 760);
    const ground = getComputedStyle(canvas(player)).backgroundColor;
    for (const bubble of bubblesOf(player)) {
      const words = part(bubble, 'words');
      const line = getComputedStyle(words).borderLeftColor;
      expect(line).not.toBe(ground);
      expect(getComputedStyle(words).backgroundColor).toBe(ground);
      expect(getComputedStyle(words, '::before').borderLeftColor).toBe(line);
      expect(getComputedStyle(words, '::after').backgroundColor).toBe(ground);
    }
  });

  it('Given light and dark, wide and on a phone, Then axe finds nothing serious', async () => {
    for (const [width, theme] of [
      [760, 'light'],
      [360, 'dark'],
    ] as const) {
      await expectNoSeriousViolations(await mount(viewOf(fixture), width, { theme }));
      document.body.replaceChildren();
    }
  });
});
