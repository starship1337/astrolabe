/**
 * Authors' styles and layouts in the player, across widths and themes: what is drawn, on real pages. The datasets are
 * the fixtures (`gap-styled`, `gap-style-rules`, `choice-in-columns`, `gap-columns-pages`, `callout-in-columns`,
 * `gap-hand-polish`, `gap-box-note-sketch`) and the editor's ready styles (`DEFAULT_STYLES`), which every author can
 * pick.
 */
import { isSafeUrl, PRACTICE_POLICY } from '@astl/core';
import { type AstlPlayer, definePlayer } from '@astl/player';
import type { Theme } from '@astl/tokens';
import { builtInStyleTemplates, tokens } from '@astl/tokens';
import { afterEach, beforeAll, describe, expect, it, onTestFinished } from 'vitest';
import { userEvent } from 'vitest/browser';
import { calloutElement } from '../../../components/src/callout/element.js';
import { categoriseElement } from '../../../components/src/categorise/element.js';
import { choiceElement } from '../../../components/src/choice/element.js';
import { drawingElement } from '../../../components/src/drawing/element.js';
import { gapElement } from '../../../components/src/gap/element.js';
import { longAnswerElement } from '../../../components/src/long-answer/element.js';
import { markWordsElement } from '../../../components/src/mark-words/element.js';
import { matchElement } from '../../../components/src/match/element.js';
import { orderElement } from '../../../components/src/order/element.js';
import { selectElement } from '../../../components/src/select/element.js';
import { fixtures } from '../../../components/src/testing/fixtures.js';
import { DEFAULT_STYLES } from '../../../editor/src/style-model.js';
import { expectNoSeriousViolations } from '../testing/invariants.js';
import { markPaper, markTables } from './styled.js';
import { isStyled, parseView, readView } from './view.js';

const id = (name: string) => `k${name.padEnd(16, 'a')}`;
const PAGE = id('page');
const doc = (body: string, attrs = '') =>
  `<astl-doc format="1" lang="en" dir="ltr"${attrs}><astl-page id="${PAGE}">${body}</astl-page></astl-doc>`;

const viewOf = (name: string): string => {
  const view = fixtures.find((f) => f.name === name)?.view;
  if (view === undefined || view === null) throw new Error(`No view for ${name}`);
  return view;
};

beforeAll(() => {
  definePlayer({
    elements: [
      gapElement,
      choiceElement,
      calloutElement,
      categoriseElement,
      markWordsElement,
      matchElement,
      orderElement,
      longAnswerElement,
      drawingElement,
      selectElement,
    ],
  });
});

afterEach(() => {
  definePlayer({ elements: [], urlPolicy: isSafeUrl });
  document.body.replaceChildren();
});

async function mount(view: string, width: number, theme: Theme | 'auto' = 'light'): Promise<AstlPlayer> {
  const player = document.createElement('astl-player');
  player.setAttribute('locale', 'en');
  player.setAttribute('theme', theme);
  player.style.inlineSize = `${width}px`;
  document.body.append(player);
  await player.load({ view, policy: PRACTICE_POLICY, checker: null, snapshot: null });
  await player.updateComplete;
  return player;
}

const canvas = (player: AstlPlayer) => player.shadowRoot?.querySelector('.canvas') as HTMLElement;
const find = (player: AstlPlayer, selector: string) => canvas(player).querySelector(selector) as HTMLElement;
const computed = (el: Element, pseudo?: string) => getComputedStyle(el, pseudo);

const channels = (color: string): [number, number, number] => {
  const match = /rgba?\((\d+)[, ]+(\d+)[, ]+(\d+)/.exec(color);
  if (match === null) throw new Error(`Not a colour: ${color}`);
  return [Number(match[1]), Number(match[2]), Number(match[3])];
};
const hexChannels = (hex: string): [number, number, number] => [
  Number.parseInt(hex.slice(1, 3), 16),
  Number.parseInt(hex.slice(3, 5), 16),
  Number.parseInt(hex.slice(5, 7), 16),
];
const luminance = ([r, g, b]: readonly [number, number, number]): number => {
  const c = (v: number) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * c(r) + 0.7152 * c(g) + 0.0722 * c(b);
};
const contrast = (a: readonly [number, number, number], b: readonly [number, number, number]): number => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
};

/** Nothing sticks out of the player, or scrolls sideways inside it: the card cuts what is wider at its padding edge. */
function expectInside(player: AstlPlayer): void {
  const root = player.shadowRoot?.querySelector('.root') as HTMLElement;
  expect(player.scrollWidth, 'the player').toBeLessThanOrEqual(player.clientWidth);
  expect(root.scrollWidth, '.root').toBeLessThanOrEqual(root.clientWidth);
  expect(computed(canvas(player)).overflowX, '.canvas').toBe('clip');
}

describe('without the module', () => {
  it('Given a view with no style and no layout, Then it does not ask for the module', () => {
    expect(isStyled(readView(viewOf('gap-picture')))).toBe(false);
    expect(isStyled(readView(viewOf('gap-styled')))).toBe(true);
    expect(isStyled(readView(viewOf('gap-columns-pages')))).toBe(true);
    // The columns of astl-match are its own.
    expect(isStyled(readView(viewOf('match-capitals')))).toBe(false);
  });

  it('Given only the cleaning, Then a style attribute is simply removed, on every element', () => {
    const fragment = parseView(
      doc(
        '<p style="color: #111111">x <span style="color: #111111">y</span> <img src="https://example.org/a.png" alt="" style="width: 50%"></p>' +
          '<figure style="width: 50%"><img src="https://example.org/a.png" alt="" style="width: 50%"><figcaption style="color: #111111">c</figcaption></figure>' +
          '<astl-columns style="gap: 8px"><astl-column style="flex-grow: 2"><p>1</p></astl-column><astl-column><p>2</p></astl-column></astl-columns>',
        ' style="color: #111111"',
      ),
      new Map(),
    );
    expect(fragment.querySelectorAll('[style]')).toHaveLength(0);
    expect(fragment.querySelectorAll('astl-columns > astl-column')).toHaveLength(2);
  });

  it('Given a layout in the wrong place of a tampered view, Then what is in it is still cleaned', () => {
    const fragment = parseView(
      doc(
        '<p><em><astl-columns onclick="x"><img src="https://example.org/a.png" alt=""><script>x</script></astl-columns></em></p>',
      ),
      new Map(),
    );
    expect(fragment.querySelector('astl-columns img')).not.toBeNull();
    expect(fragment.querySelector('astl-columns script')).toBeNull();
    expect(fragment.querySelector('astl-columns')?.hasAttribute('onclick')).toBe(false);
  });
});

describe('declarations', () => {
  it('Given a style, Then it is applied by the CSSOM, whatever the element', async () => {
    const player = await mount(viewOf('gap-styled'), 800);
    expect(computed(find(player, 'astl-doc')).fontFamily).toContain('Georgia');
    const heading = find(player, 'h2');
    expect(computed(heading).textAlign).toBe('center');
    expect(channels(computed(heading).color)).toEqual([47, 86, 217]);
    expect(computed(find(player, 'astl-gap')).fontWeight).toBe('700');
    expect(computed(find(player, 'figure')).cssFloat).toBe('right');
    expect(computed(find(player, 'ul')).listStylePosition).toBe('inside');
  });

  it('Given what a tampered view holds, Then what the allow-list refuses is not there, and the rest is', async () => {
    const player = await mount(
      doc(
        '<p id="x" style="position: fixed; top: 0; color: #111111; background-image: url(https://example.org/x.png); opacity: 0; display: none; width: calc(100vw + 1px); --astl-ink: #ff0000">x</p>' +
          `<p style="color: #111111 !important; font-size: 0; display: block">y</p>`,
        ' style="display: none; transform: scale(0)"',
      ),
      800,
    );
    const first = find(player, 'p');
    expect(computed(first).position).toBe('static');
    expect(computed(first).opacity).toBe('1');
    expect(computed(first).display).toBe('block');
    expect(computed(first).backgroundImage).toBe('none');
    expect(first.style.getPropertyValue('--astl-ink')).toBe('');
    expect(first.style.getPropertyValue('color')).toContain('#111111');
    expect(computed(find(player, 'astl-doc')).display).not.toBe('none');
    const second = canvas(player).querySelectorAll('p')[1] as HTMLElement;
    expect(second.style.getPropertyValue('color')).toBe('');
    expect(second.style.getPropertyValue('font-size')).toBe('');
    expect(computed(second).display).toBe('block');
  });

  it('Given an author writing display on a hidden page, Then the page stays hidden', async () => {
    const player = await mount(
      `<astl-doc format="1" lang="en" dir="ltr">` +
        `<astl-page id="${id('one')}" label="One" style="display: block"><p>first</p></astl-page>` +
        `<astl-page id="${id('two')}" label="Two" style="display: block"><p>second</p></astl-page></astl-doc>`,
      800,
    );
    const pages = canvas(player).querySelectorAll('astl-page');
    expect(pages[1]?.hasAttribute('hidden')).toBe(true);
    expect(computed(pages[1] as Element).display).toBe('none');
    expect(computed(pages[0] as Element).display).toBe('block');
  });

  it("Given list items whose text is in a paragraph, as the editor writes them, Then each starts on its marker's line and adds no space, the marker inside or outside", async () => {
    const items = '<li>bare</li><li><p>paragraph</p></li>';
    const player = await mount(
      doc(`<ul style="list-style-position: inside">${items}</ul><ol>${items}</ol>`),
      800,
    );
    for (const list of canvas(player).querySelectorAll('ul, ol')) {
      const [bare, paragraph] = [...list.children] as HTMLElement[];
      const height = (el: Element | null | undefined) => el?.getBoundingClientRect().height ?? 0;
      expect(height(paragraph), list.localName).toBeCloseTo(height(bare), 0);
      const first = paragraph?.querySelector('p')?.getBoundingClientRect().top ?? 0;
      expect(first - (paragraph?.getBoundingClientRect().top ?? 0), list.localName).toBeLessThan(
        height(bare) / 2,
      );
    }
  });

  it('Given a page, Then it holds its floats, and hidden ones stay hidden', async () => {
    const player = await mount(
      `<astl-doc format="1" lang="en" dir="ltr">` +
        `<astl-page id="${id('one')}" label="One"><p style="float: left; width: 40%; padding: 64px">tall float</p></astl-page>` +
        `<astl-page id="${id('two')}" label="Two"><p>second</p></astl-page></astl-doc>`,
      800,
    );
    const [one, two] = canvas(player).querySelectorAll('astl-page');
    expect(computed(one as Element).display).toBe('flow-root');
    expect(computed(two as Element).display).toBe('none');
    const float = find(player, 'p');
    expect((one as Element).getBoundingClientRect().bottom).toBeGreaterThanOrEqual(
      float.getBoundingClientRect().bottom,
    );
  });
});

describe('the handwriting face', () => {
  const HOST_FACE = '"Astl Test Hand", cursive';

  it('Given the token in a style, Then the words are in the face the host sets for it, in every theme', async () => {
    for (const theme of ['light', 'dark', 'hc'] as const) {
      const player = await mount(viewOf('gap-hand-polish'), 800, theme);
      const title = find(player, 'h2');
      const item = find(player, 'li');
      // Without a face of the host's, the token's own: the systems' handwriting faces, else cursive.
      expect(computed(title).fontFamily, theme).toBe(tokens.scale['font-hand']);
      // A host bundles a face and sets the token on the player, as any token.
      player.style.setProperty('--astl-font-hand', HOST_FACE);
      expect(computed(title).fontFamily, theme).toBe(HOST_FACE);
      expect(computed(item).fontFamily, theme).toBe(HOST_FACE);
      // The names after the token are what a page without it would show.
      expect(computed(find(player, 'p span')).fontFamily, theme).toBe(`${HOST_FACE}, cursive`);
      player.remove();
    }
  });
});

describe('sizes', () => {
  const HOSTILE =
    '<h2 style="font-size: 96px">Averyveryverylongunbreakablewordthatisnotgoingtofit</h2>' +
    '<p style="font-size: 6em"><span style="font-size: 6em"><span style="font-size: 600%">Compounding</span></span></p>' +
    '<p style="width: 1200px; max-width: 1200px; padding: 64px; margin: 0 128px; border: 16px solid #111111">wide</p>' +
    '<p style="margin-left: 128px; margin-right: 128px">margins</p>' +
    '<p style="text-indent: 64px; letter-spacing: 16px">Letters spaced far apart</p>' +
    '<p style="display: inline-block; width: 100%; padding: 64px; border: 16px solid #111111">inline block</p>' +
    '<figure style="float: left; width: 100%; margin: 128px"><img src="https://example.org/a.png" alt="A" width="1200" height="800" style="float: right; margin: 128px; width: 1200px"><figcaption style="padding: 64px">caption</figcaption></figure>' +
    `<p>A <astl-gap id="${id('gap')}" v="1" size="60" style="font-size: 96px; width: 1200px; margin-left: 128px; display: block"></astl-gap>.</p>` +
    '<blockquote style="padding: 64px; margin: 128px; border: 16px solid #111111"><blockquote style="padding: 64px; margin: 128px; border: 16px solid #111111"><blockquote style="padding: 64px; margin: 128px; border: 16px solid #111111"><p>Deep in quotes.</p></blockquote></blockquote></blockquote>' +
    '<astl-columns style="gap: 64px"><astl-column style="width: 1200px; padding: 64px; margin: 128px"><p>one</p></astl-column><astl-column style="flex-grow: 12; min-width: 100%"><p>two</p></astl-column></astl-columns>' +
    '<ul style="margin: 128px; padding: 64px"><li style="margin: 128px; padding: 64px">item</li></ul>';

  it.each([320, 390, 768, 1280])('Given hostile sizes at %ipx, Then nothing overflows', async (width) => {
    const player = await mount(
      doc(HOSTILE, ' style="padding: 64px; margin: 128px; border: 16px solid #111111"'),
      width,
    );
    expectInside(player);
  });

  it('Given a relative size nested inside itself, Then it stays readable', async () => {
    const player = await mount(
      doc(
        '<p style="font-size: 600%"><span style="font-size: 600%"><span id="big" style="font-size: 600%">big</span></span></p>' +
          '<p style="font-size: 62.5%"><span style="font-size: 62.5%"><span id="small" style="font-size: 62.5%">small</span></span></p>',
      ),
      800,
    );
    const root = Number.parseFloat(computed(document.documentElement).fontSize);
    const size = (selector: string) => Number.parseFloat(computed(find(player, selector)).fontSize);
    expect(size('#big, p span span')).toBeLessThanOrEqual(6 * root);
    expect(size('p:nth-of-type(2) span span')).toBeGreaterThanOrEqual(0.625 * root);
  });

  // This test's window is narrower than the wide player: what counts is the player's width, not the window's.
  it('Given floats, Then they give way on a narrow player and stay on a wide one', async () => {
    const view = doc(
      '<figure id="f" style="float: right; width: 40%; margin: 0 0 8px 16px"><img src="https://example.org/a.png" alt="A"></figure>' +
        '<p><img src="https://example.org/a.png" alt="B" style="float: left; margin: 8px"> text</p>',
    );
    const wide = await mount(view, 800);
    expect(computed(find(wide, 'figure')).cssFloat).toBe('right');
    expect(computed(find(wide, 'p img')).cssFloat).toBe('left');
    document.body.replaceChildren();
    const narrow = await mount(view, 320);
    expect(computed(find(narrow, 'figure')).cssFloat).toBe('none');
    expect(computed(find(narrow, 'figure')).marginInlineStart).toBe('0px');
    const picture = find(narrow, 'p img');
    expect(computed(picture).cssFloat).toBe('none');
    expect(computed(picture).display).toBe('block');
  });

  it('Given an exercise placed at the end at 50%, Then text runs beside it from 30rem and it stacks above the text below', async () => {
    const choice = viewOf('choice-formatting')
      .replace(/^[\s\S]*?(<astl-choice[\s\S]*?<\/astl-choice>)[\s\S]*$/, '$1')
      .replace(
        '<astl-choice ',
        '<astl-choice style="float: inline-end; margin-inline-start: 16px; margin-block-end: 8px; width: 50%" ',
      );
    const view = doc(`${choice}<p>${'Owls hunt at night and sleep through the day. '.repeat(6)}</p>`);
    const wide = await mount(view, 800);
    const exercise = find(wide, 'astl-choice');
    const text = find(wide, 'p');
    expect(computed(exercise).cssFloat).toBe('inline-end');
    expect(exercise.getBoundingClientRect().width).toBeCloseTo(text.getBoundingClientRect().width * 0.5, -1);
    expect(exercise.getBoundingClientRect().right).toBeCloseTo(text.getBoundingClientRect().right, 0);
    // The text's first line is beside the exercise, not under it.
    const line = document.createRange();
    line.selectNodeContents(text);
    expect(line.getClientRects()[0]?.top ?? 0).toBeLessThan(exercise.getBoundingClientRect().bottom);
    expect(line.getClientRects()[0]?.right ?? 0).toBeLessThanOrEqual(exercise.getBoundingClientRect().left);
    await expectNoSeriousViolations(wide);
    document.body.replaceChildren();
    const narrow = await mount(view, 390);
    const stacked = find(narrow, 'astl-choice');
    expect(computed(stacked).cssFloat).toBe('none');
    expect(find(narrow, 'p').getBoundingClientRect().top).toBeGreaterThanOrEqual(
      stacked.getBoundingClientRect().bottom,
    );
    expectInside(narrow);
  });

  it.each([800, 390])(
    "Given a box of half the width in a question's prompt at %ipx, Then it is half of the question's line, as in a paragraph",
    async (width) => {
      const box = '<span style="display: inline-block; width: 50%">half</span>';
      const prompt = `<astl-prompt>${box}</astl-prompt>`;
      const parts = (tag: string, ...names: string[]) =>
        names.map((name) => `<${tag} id="${id(name)}">${name}</${tag}>`).join('');
      const player = await mount(
        doc(
          `<p>${box}</p>` +
            `<astl-choice id="${id('choice')}" v="1">${prompt}${parts('astl-option', 'one', 'two')}</astl-choice>` +
            `<astl-categorise id="${id('sort')}" v="1">${prompt}${parts('astl-category', 'sea', 'sky')}${parts('astl-card', 'gull', 'cod')}</astl-categorise>` +
            `<astl-match id="${id('match')}" v="1">${prompt}${parts('astl-column', 'nest', 'hive')}${parts('astl-row', 'bird', 'bee')}</astl-match>` +
            `<astl-order id="${id('order')}" v="1">${prompt}${parts('astl-item', 'egg', 'chick')}</astl-order>` +
            `<astl-long-answer id="${id('long')}" v="1">${prompt}</astl-long-answer>` +
            `<astl-drawing id="${id('board')}" v="1">${prompt}</astl-drawing>`,
        ),
        width,
      );
      const widths = Array.from(canvas(player).querySelectorAll('span[style]'), (el) => [
        el.closest('p, [v]')?.localName,
        Math.round(el.getBoundingClientRect().width),
      ]);
      const half = Math.round(find(player, 'p').getBoundingClientRect().width / 2);
      expect(widths).toEqual(
        [
          'p',
          'astl-choice',
          'astl-categorise',
          'astl-match',
          'astl-order',
          'astl-long-answer',
          'astl-drawing',
        ].map((tag) => [tag, half]),
      );
    },
  );

  it('Given a narrow player, Then a coloured word stays in its sentence and a centred picture stays centred', async () => {
    const player = await mount(
      doc(
        '<p>Some <span style="color: #aa0000">coloured</span> words.</p>' +
          '<p><img src="https://example.org/a.png" alt="A" style="display: block; width: 50%; margin-left: auto; margin-right: auto"></p>',
      ),
      320,
    );
    const word = computed(find(player, 'span'));
    expect([word.paddingInlineStart, word.paddingInlineEnd]).toEqual(['0px', '0px']);
    const picture = computed(find(player, 'img'));
    expect(Number.parseFloat(picture.marginInlineStart)).toBeGreaterThan(0);
    expect(picture.marginInlineStart).toBe(picture.marginInlineEnd);
    expectInside(player);
  });
});

describe('paddings at the sides', () => {
  const sides = (el: Element) => {
    const { paddingLeft, paddingRight } = computed(el);
    return [paddingLeft, paddingRight].map((size) => Math.round(Number.parseFloat(size) * 10) / 10);
  };

  it('Given a narrow player, Then they get smaller, never larger, and a wide one leaves them as written', async () => {
    // The style, its paddings left and right as written, and those on a phone: 12 px at most.
    const cases: readonly [style: string, wide: readonly number[], narrow: readonly number[]][] = [
      ['padding: 0', [0, 0], [0, 0]],
      ['padding: 0px', [0, 0], [0, 0]],
      ['padding: 4px', [4, 4], [4, 4]],
      ['padding: 12px', [12, 12], [12, 12]],
      ['padding: 4px 30px', [30, 30], [12, 12]],
      ['padding: 1px 2px 3px', [2, 2], [2, 2]],
      ['padding: 30px 2px 30px 40px', [40, 2], [12, 2]],
      ['padding: 4px 2rem', [32, 32], [12, 12]],
      ['padding-left: 30px', [30, 0], [12, 0]],
      ['padding-right: 5px', [0, 5], [0, 5]],
      ['padding-inline: 6px 30px', [6, 30], [6, 12]],
      ['padding-inline: 30px', [30, 30], [12, 12]],
      ['padding-inline-start: 30px; padding-inline-end: 3px', [30, 3], [12, 3]],
      // Nothing said about the sides: what the element has without a style.
      ['padding-top: 8px', [0, 0], [0, 0]],
      ['padding-bottom: 8px', [0, 0], [0, 0]],
      ['padding-block: 8px', [0, 0], [0, 0]],
    ];
    const list = (style: string) => `<ul${style}><li>one</li></ul>`;
    const view = doc(
      cases.map(([style]) => `<p style="${style}">one</p>`).join('') +
        list('') +
        ['padding-top: 8px', 'padding-block: 8px 4px', 'padding-block-end: 0']
          .map((style) => list(` style="${style}"`))
          .join('') +
        list(' style="list-style: none; margin: 0; padding: 0"'),
    );
    for (const [room, at] of [
      [848, 1],
      [390, 2],
      [320, 2],
    ] as const) {
      document.body.replaceChildren();
      const player = await mount(view, room);
      const paragraphs = [...canvas(player).querySelectorAll('p')];
      cases.forEach((one, i) => {
        const el = paragraphs[i] as HTMLElement;
        expect(sides(el), `${one[0]} at ${room}px`).toEqual(one[at]);
      });
      // Above and below, every padding is as written.
      const heights = (n: number) => [
        computed(paragraphs[n] as Element).paddingTop,
        computed(paragraphs[n] as Element).paddingBottom,
      ];
      expect(heights(cases.findIndex(([style]) => style === 'padding: 30px 2px 30px 40px'))).toEqual([
        '30px',
        '30px',
      ]);
      expect(heights(cases.findIndex(([style]) => style === 'padding: 4px 30px'))).toEqual(['4px', '4px']);
      const lists = [...canvas(player).querySelectorAll('ul')];
      const plain = sides(lists[0] as Element);
      expect(plain[0]).toBeGreaterThan(12);
      expect(lists.slice(1, 4).map(sides), `lists at ${room}px`).toEqual([plain, plain, plain]);
      expect(sides(lists[4] as Element), `a list without padding at ${room}px`).toEqual([0, 0]);
      expectInside(player);
    }
  });

  it('Given a percentage, Then it is at most the same on a narrow player', async () => {
    const view = doc('<p style="padding: 10%">one</p><p style="padding: 1%">two</p>');
    const wide = await mount(view, 848);
    const room = find(wide, 'astl-page').getBoundingClientRect().width;
    const [ten, one] = [...canvas(wide).querySelectorAll('p')].map(sides);
    expect(ten?.[0]).toBeCloseTo(room / 10, 0);
    expect(one?.[0]).toBeCloseTo(room / 100, 0);
    document.body.replaceChildren();
    const narrow = await mount(view, 390);
    const within = find(narrow, 'astl-page').getBoundingClientRect().width;
    const [capped, small] = [...canvas(narrow).querySelectorAll('p')].map(sides);
    expect(capped).toEqual([12, 12]);
    expect(small?.[0]).toBeCloseTo(within / 100, 0);
  });

  /** The text of `el` past the box its paddings leave it, in px: 0 where it fits. */
  function over(el: Element): number {
    const text = document.createRange();
    text.selectNodeContents(el);
    const box = el.getBoundingClientRect();
    const [left, right] = sides(el) as [number, number];
    const marks = [...text.getClientRects()];
    return Math.max(
      0,
      ...marks.map((mark) => mark.right - (box.right - right)),
      ...marks.map((mark) => box.left + left - mark.left),
    );
  }

  it.each([848, 390, 320])(
    'Given cells with paddings at %ipx, Then every column is as wide as its words and no text leaves its cell',
    async (room) => {
      const words = ['rutherford', 'darmsztadt', 'protaktyn', 'prazeodym', 'mendelew', 'kaliforn'];
      const row = (style: string) => `<tr>${words.map((word) => `<td${style}>${word}</td>`).join('')}</tr>`;
      const table = (style: string) => `<table><tbody>${row(style)}${row(style)}</tbody></table>`;
      const styles = ['', ' style="padding: 4px 8px"', ' style="padding: 4px 30px"', ' style="padding: 0"'];
      const player = await mount(doc(styles.map(table).join('')), room);
      const tables = [...canvas(player).querySelectorAll('table')];
      const expected = room === 848 ? [12, 8, 30, 0] : [12, 8, 12, 0];
      tables.forEach((one, i) => {
        for (const cell of one.querySelectorAll('td')) {
          expect(sides(cell), `cells with${styles[i]} at ${room}px`).toEqual([expected[i], expected[i]]);
          expect(over(cell), `${cell.textContent} in cells with${styles[i]} at ${room}px`).toBeLessThan(1);
        }
      });
      expectInside(player);
      document.body.replaceChildren();
      const named = await mount(viewOf('gap-table-paddings-polish'), room);
      const cells = [...canvas(named).querySelectorAll('td')].filter((cell) => cell.children.length === 0);
      expect(cells).toHaveLength(14);
      for (const cell of cells) {
        expect(sides(cell), `${cell.textContent} at ${room}px`).toEqual([8, 8]);
        expect(over(cell), `${cell.textContent} at ${room}px`).toBeLessThan(1);
      }
    },
  );

  it('Given a padded word in a box as wide as its content, Then the box has room for it on a phone too', async () => {
    const word = '<span style="padding: 2px 10px; background-color: #fef3c7">two words</span>';
    const boxed =
      '<span style="display: inline-block; padding: 2px 10px; border: 1px solid #64748b">two words</span>';
    const player = await mount(
      doc(
        `<p><span style="display: inline-block">${word}</span></p>` +
          `<p><span style="display: inline-block">${boxed}</span></p>` +
          `<table><tbody><tr><td>${word}</td><td>${boxed}</td></tr></tbody></table>` +
          `<astl-categorise id="${id('sort')}" v="1"><astl-prompt>Sort.</astl-prompt><astl-category id="${id('a')}">A</astl-category><astl-category id="${id('b')}">B</astl-category><astl-card id="${id('one')}">${word}</astl-card><astl-card id="${id('two')}">${boxed}</astl-card></astl-categorise>`,
      ),
      390,
    );
    const sorting = find(player, 'astl-categorise') as HTMLElement & { updateComplete: Promise<boolean> };
    await sorting.updateComplete;
    const padded = [...canvas(player).querySelectorAll('span[style*="padding"]')];
    expect(padded).toHaveLength(6);
    const lines = padded.map((el) => {
      const text = document.createRange();
      text.selectNodeContents(el);
      return `${el.closest('astl-card, td, p')?.localName} ${text.getClientRects().length}`;
    });
    expect(lines).toEqual(['p 1', 'p 1', 'td 1', 'td 1', 'astl-card 1', 'astl-card 1']);
    expect(padded.map(sides)).toEqual(Array(6).fill([10, 10]));
    expectInside(player);
  });

  it('Given a copy of the content in the shadow root of a component, Then it is limited there too', async () => {
    const view = doc(
      `<astl-mark-words id="${id('mark')}" v="1"><p style="padding: 4px 30px">one <astl-mark-word id="${id('word')}">two</astl-mark-word> three</p><p style="padding: 3px">four</p></astl-mark-words>`,
    );
    for (const [room, expected] of [
      [848, [30, 3]],
      [390, [12, 3]],
    ] as const) {
      document.body.replaceChildren();
      const player = await mount(view, room);
      const element = find(player, 'astl-mark-words') as HTMLElement & { updateComplete: Promise<boolean> };
      await element.updateComplete;
      const copies = [...(element.shadowRoot?.querySelectorAll('p[style]') ?? [])];
      expect(copies.map((copy) => sides(copy)[0])).toEqual(expected);
    }
  });
});

describe('pictures with a width', () => {
  /** A picture whose file is 400 by 300, which loads at once. */
  const FILE = `data:image/svg+xml,${encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300"><path d="M0 0H400V300H0z"/></svg>',
  )}`;
  const picture = (how: string) => `<img src="${FILE}" alt="A" ${how}>`;
  const width = (el: Element | null | undefined) => el?.getBoundingClientRect().width ?? Number.NaN;

  /** What sizes to its content around a picture: an inline block, a float, a column of a table and a sorting card. */
  async function around(how: string, room: number): Promise<Readonly<Record<string, number>>> {
    document.body.replaceChildren();
    definePlayer({ elements: [], urlPolicy: (url) => url === FILE });
    const cards = [id('one'), id('two')].map(
      (card) => `<astl-card id="${card}">${picture(how)} one</astl-card>`,
    );
    const player = await mount(
      doc(
        `<p><span style="display: inline-block">${picture(how)}</span></p>` +
          `<p style="float: left">${picture(how)}</p>` +
          `<table><tbody><tr><td>${picture(how)}</td><td>${picture(how)}</td><td>Words beside them, enough to fill a line</td></tr></tbody></table>` +
          `<astl-categorise id="${id('sort')}" v="1"><astl-prompt>Sort.</astl-prompt><astl-category id="${id('a')}">A</astl-category><astl-category id="${id('b')}">B</astl-category>${cards.join('')}</astl-categorise>`,
      ),
      room,
    );
    const pictures = [...canvas(player).querySelectorAll('img')];
    for (const img of pictures) {
      img.loading = 'eager';
      await img.decode();
    }
    expect(pictures.map((img) => img.naturalWidth)).toEqual(Array(6).fill(400));
    const sorting = find(player, 'astl-categorise') as HTMLElement & { updateComplete: Promise<boolean> };
    await sorting.updateComplete;
    expectInside(player);
    return {
      picture: width(pictures[0]),
      'inline block': width(find(player, 'p span')),
      float: width(find(player, 'p:nth-of-type(2)')),
      column: width(find(player, 'td')),
      'picture in the column': width(find(player, 'td img')),
      card: width(sorting.shadowRoot?.querySelector('.card')),
    };
  }

  it.each([848, 390])(
    'Given a width in its style at %ipx, Then what sizes to its content around it is as wide as with the attribute',
    async (room) => {
      const attribute = await around('width="120" height="90"', room);
      expect(attribute['inline block']).toBeCloseTo(120, 0);
      // Its border and its padding, the picture and a short word: nothing like the 400 px of the file.
      expect(attribute.card).toBeLessThan(260);
      for (const style of [
        'width: 120px',
        'inline-size: 120px',
        'width: 7.5rem',
        'width: 120px; max-width: 300px',
        'max-inline-size: 300px; inline-size: 120px',
        'width: 120px; max-width: none',
        'width: 120px; max-inline-size: none',
      ]) {
        const styled = await around(`style="${style}"`, room);
        for (const [what, size] of Object.entries(attribute))
          expect(styled[what], `${what}, ${style}`).toBeCloseTo(size, 0);
      }
    },
  );

  it.each([848, 390, 320])(
    'Given a picture wider than its place at %ipx, Then it shrinks to it, whatever its style says',
    async (room) => {
      const styles = [
        'width: 1100px',
        'inline-size: 1100px',
        'width: 1100px; max-width: none',
        'max-inline-size: none; width: 1100px',
        'width: 1100px; max-width: 1200px',
        'max-width: none',
      ];
      definePlayer({ elements: [], urlPolicy: (url) => url === FILE });
      const player = await mount(
        doc(
          styles
            .map(
              (style) =>
                `<p>${picture(`style="${style}"`)}</p>` +
                `<p><span style="display: inline-block">${picture(`style="${style}"`)}</span></p>` +
                `<astl-columns><astl-column><p>${picture(`style="${style}"`)}</p></astl-column><astl-column><p>two</p></astl-column></astl-columns>`,
            )
            .join(''),
        ),
        room,
      );
      const pictures = [...canvas(player).querySelectorAll('img')];
      expect(pictures).toHaveLength(18);
      for (const img of pictures) {
        img.loading = 'eager';
        await img.decode();
      }
      pictures.forEach((img, i) => {
        const around = img.closest('astl-column, p') as HTMLElement;
        const box = around.getBoundingClientRect();
        const { left, right, height } = img.getBoundingClientRect();
        const label = `${styles[Math.floor(i / 3)]}, ${['a paragraph', 'an inline block', 'a column'][i % 3]}`;
        expect(right, label).toBeLessThanOrEqual(box.right + 0.5);
        // As wide as its place (the file itself where no width is asked), its proportions kept.
        const asked = styles[Math.floor(i / 3)] === 'max-width: none' ? 400 : 1100;
        expect(right - left, label).toBeCloseTo(Math.min(asked, box.width), 0);
        expect((right - left) / height, label).toBeCloseTo(4 / 3, 1);
      });
      expectInside(player);
    },
  );

  it('Given a copy of it in the shadow root of a component, Then it stays within its place there too', async () => {
    definePlayer({ elements: [], urlPolicy: (url) => url === FILE });
    const items = ['one', 'two', 'three'].map((item) => id(item));
    const player = await mount(
      doc(
        `<astl-order id="${id('order')}" v="1">${items.map((item) => `<astl-item id="${item}">${picture('style="width: 700px"')} ${item}</astl-item>`).join('')}</astl-order>`,
      ),
      320,
    );
    const order = find(player, 'astl-order') as HTMLElement & {
      solution: Readonly<Record<string, string>>;
      updateComplete: Promise<boolean>;
    };
    order.solution = Object.fromEntries(items.map((item, i) => [item, `${i + 1}`]));
    await order.updateComplete;
    const copies = [...(order.shadowRoot?.querySelectorAll('.solution img') ?? [])] as HTMLImageElement[];
    expect(copies).toHaveLength(3);
    for (const copy of copies) {
      copy.loading = 'eager';
      await copy.decode();
      expect(width(copy)).toBeGreaterThan(100);
      expect(copy.getBoundingClientRect().right).toBeLessThanOrEqual(player.getBoundingClientRect().right);
    }
    expectInside(player);
  });
});

describe('focus', () => {
  /** The parent of `el` in the flat tree: a shadow root's host, a slotted element's slot. */
  const parentOf = (el: Element): Element | null =>
    el.assignedSlot ?? el.parentElement ?? (el.parentNode instanceof ShadowRoot ? el.parentNode.host : null);

  /**
   * The first box around `el` that cuts its focus ring (its outline, at its offset) at the sides, or null: a box that
   * clips sideways clips at its padding edge. `overflow-clip-margin` counts for nothing: Chromium honours it only when
   * both axes clip.
   */
  function cutBy(el: Element): string | null {
    const ring = computed(el);
    const reach = Number.parseFloat(ring.outlineWidth) + Number.parseFloat(ring.outlineOffset);
    const { left, right } = el.getBoundingClientRect();
    for (let box = parentOf(el); box !== null; box = parentOf(box)) {
      const style = computed(box);
      if (style.overflowX === 'visible') continue;
      const edge = box.getBoundingClientRect();
      const start = edge.left + Number.parseFloat(style.borderInlineStartWidth);
      const end = edge.right - Number.parseFloat(style.borderInlineEndWidth);
      if (left - reach < start - 0.5 || right + reach > end + 0.5) return `${box.localName}.${box.className}`;
    }
    return null;
  }

  it.each([320, 800])(
    'Given a page with a style at %ipx, Then the focus ring of a control as wide as the page is drawn whole',
    async (width) => {
      const player = await mount(
        doc(
          '<p style="color: #111111">Styled.</p>' +
            `<astl-long-answer id="${id('long')}" v="1"><astl-prompt>Why?</astl-prompt></astl-long-answer>` +
            `<astl-choice id="${id('choice')}" v="1"><astl-prompt>Which?</astl-prompt>` +
            `<astl-option id="${id('one')}">One</astl-option><astl-option id="${id('two')}">Two</astl-option></astl-choice>`,
        ),
        width,
      );
      const box = find(player, 'astl-long-answer').shadowRoot?.querySelector(
        'textarea',
      ) as HTMLTextAreaElement;
      const option = find(player, 'astl-choice').shadowRoot?.querySelector('.astl-ring') as HTMLElement;
      // Chromium shows a ring on a script's focus only after a keyboard interaction.
      await userEvent.tab();
      for (const [ringed, focus] of [
        [box, box],
        [option, option.querySelector('input') as HTMLInputElement],
      ] as const) {
        focus.focus({ preventScroll: true });
        expect(Number.parseFloat(computed(ringed).outlineWidth), ringed.localName).toBeGreaterThanOrEqual(2);
        expect(ringed.getBoundingClientRect().width, ringed.localName).toBeCloseTo(
          find(player, 'astl-page').getBoundingClientRect().width,
          0,
        );
        expect(cutBy(ringed), ringed.localName).toBeNull();
      }
    },
  );
});

describe('layouts', () => {
  const tops = (player: AstlPlayer, selector = 'astl-columns > astl-column') =>
    Array.from(canvas(player).querySelectorAll(selector), (el) => el.getBoundingClientRect());

  it.each([320, 390])('Given %ipx, Then a phone gets one column, in reading order', async (width) => {
    const player = await mount(viewOf('choice-in-columns'), width);
    const [one, two] = tops(player) as [DOMRect, DOMRect];
    expect(two.top).toBeGreaterThanOrEqual(one.bottom);
    expect(Math.round(one.left)).toBe(Math.round(two.left));
    expectInside(player);
  });

  it('Given a wide player, Then columns sit side by side, and flex-grow shares the room', async () => {
    const player = await mount(viewOf('choice-in-columns'), 800);
    const [one, two] = tops(player) as [DOMRect, DOMRect];
    expect(Math.round(one.top)).toBe(Math.round(two.top));
    expect(one.right).toBeLessThanOrEqual(two.left);
    expect(one.width).toBeGreaterThan(two.width);
    expect(computed(find(player, 'astl-columns')).alignItems).toBe('start');
    expect(computed(find(player, 'astl-columns')).columnGap).toBe('24px');
  });

  it('Given something floated before a layout, Then the layout starts below it, its columns side by side', async () => {
    const player = await mount(
      doc(
        `<p style="float: right; width: 40%">${'word '.repeat(60)}</p>` +
          '<astl-columns><astl-column><p>one</p></astl-column><astl-column><p>two</p></astl-column></astl-columns>',
      ),
      800,
    );
    const [left, right] = tops(player) as [DOMRect, DOMRect];
    expect(left.top).toBeGreaterThanOrEqual(find(player, 'p').getBoundingClientRect().bottom);
    expect(left.top).toBe(right.top);
  });

  it('Given four columns at 800px, Then they all fit on a line', async () => {
    const player = await mount(viewOf('gap-columns-pages'), 800);
    player.goTo(2);
    await player.updateComplete;
    const columns = tops(player, 'astl-page:last-of-type astl-columns > astl-column');
    expect(columns).toHaveLength(4);
    expect(new Set(columns.map((box) => Math.round(box.top))).size).toBe(1);
  });

  it('Given components in columns, Then they are found and answered, page by page', async () => {
    const player = await mount(viewOf('gap-columns-pages'), 800);
    const gaps = canvas(player).querySelectorAll('astl-gap');
    expect(gaps).toHaveLength(4);
    const input = gaps[0]?.shadowRoot?.querySelector('input') as HTMLInputElement;
    input.value = 'hive';
    input.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
    await player.updateComplete;
    expect(Object.values(player.getAnswers())).toContain('hive');
  });

  it('Given a page with a layout, Then the page finds what is focused in it', async () => {
    const player = await mount(viewOf('choice-in-columns'), 800);
    expect(canvas(player).querySelectorAll('astl-page')).toHaveLength(1);
    expect(find(player, 'astl-columns astl-choice').shadowRoot).not.toBeNull();
  });

  it('Given astl-match in a view that has a layout, Then its own columns are not a layout', async () => {
    const match = /<astl-match[\s\S]*<\/astl-match>/.exec(viewOf('match-capitals'))?.[0] ?? '';
    const player = await mount(
      doc(
        `<astl-columns><astl-column><p>x</p></astl-column><astl-column><p>y</p></astl-column></astl-columns>${match}`,
      ),
      800,
    );
    expect(computed(find(player, 'astl-columns > astl-column')).flexGrow).toBe('1');
    const own = find(player, 'astl-match astl-column');
    expect(own.parentElement?.localName).toBe('astl-match');
    expect(computed(own).flexGrow).toBe('0');
  });
});

describe('themes', () => {
  const SURFACE = (theme: 'light' | 'dark') => hexChannels(tokens.themes[theme].surface);
  const INK = (theme: 'light' | 'dark' | 'hc') => hexChannels(tokens.themes[theme].ink);

  it('Given light, Then the author colours are as written', async () => {
    const player = await mount(doc('<p style="color: #2f56d9; background-color: #fff8e1">x</p>'), 800);
    const p = find(player, 'p');
    expect(channels(computed(p).color)).toEqual([47, 86, 217]);
    expect(channels(computed(p).backgroundColor)).toEqual([255, 248, 225]);
  });

  it('Given dark, Then lightness is inverted with hue and saturation kept', async () => {
    const player = await mount(doc('<p style="background-color: #fff8e1">x</p>'), 800, 'dark');
    const fill = channels(computed(find(player, 'p')).backgroundColor);
    // #fff8e1 is 94% light: its inverse is dark, and still warmer than it is blue.
    expect(luminance(fill)).toBeLessThan(0.1);
    expect(fill[0]).toBeGreaterThan(fill[2]);
  });

  it.each(['#2f56d9', '#808080', '#000000', '#16191d', '#ff0000', '#ffff00', '#ffffff', '#777777'])(
    'Given the text colour %s in dark, Then it can be read on the surfaces of the theme and of every built-in look',
    async (color) => {
      const player = await mount(doc(`<p style="color: ${color}">x</p>`), 800, 'dark');
      const ink = channels(computed(find(player, 'p')).color);
      const schemes = [tokens.themes.dark, ...builtInStyleTemplates.map((template) => template.dark)];
      const grounds = schemes.flatMap((scheme) => [scheme?.surface, scheme?.['surface-raised']]);
      for (const ground of grounds) {
        if (ground !== undefined) expect(contrast(ink, hexChannels(ground))).toBeGreaterThanOrEqual(4.5);
      }
    },
  );

  it.each([
    ['#2f56d9', '#ffffff'],
    ['#ffffff', '#2f56d9'],
    ['#000000', '#ffffff'],
    ['#ffffff', '#000000'],
    ['#3b2f00', '#fff8e1'],
    ['#ffffff', '#808080'],
  ])('Given %s on %s in dark, Then the text can be read on its ground', async (color, fill) => {
    const player = await mount(
      doc(`<blockquote style="background-color: ${fill}"><p style="color: ${color}">x</p></blockquote>`),
      800,
      'dark',
    );
    const ink = channels(computed(find(player, 'p')).color);
    const ground = channels(computed(find(player, 'blockquote')).backgroundColor);
    expect(contrast(ink, ground)).toBeGreaterThanOrEqual(4.5);
  });

  it.each(['#808080', '#2f56d9', '#ffffff', '#000000'])(
    'Given only the fill %s in dark, Then the theme ink can be read on it',
    async (fill) => {
      const player = await mount(doc(`<p style="background-color: ${fill}">x</p>`), 800, 'dark');
      const p = find(player, 'p');
      expect(
        contrast(channels(computed(p).color), channels(computed(p).backgroundColor)),
      ).toBeGreaterThanOrEqual(4.5);
    },
  );

  it('Given hc, Then author colours are off, and sizes and layout stay', async () => {
    const player = await mount(
      doc(
        '<p style="color: #2f56d9; background-color: #ffeb3b; border: 4px solid #ff0000; box-shadow: 1px 1px 2px #ff0000; text-decoration: underline wavy #ff0000; font-size: 24px; padding: 8px; text-align: center">x</p>',
      ),
      800,
      'hc',
    );
    const p = find(player, 'p');
    const style = computed(p);
    const ink = channels(computed(find(player, 'astl-page')).color);
    expect(channels(style.color)).toEqual(ink);
    expect(style.backgroundColor).toBe('rgba(0, 0, 0, 0)');
    expect(channels(style.borderTopColor)).toEqual(ink);
    expect(channels(style.textDecorationColor)).toEqual(ink);
    expect(style.boxShadow).toContain('rgba(0, 0, 0, 0)');
    expect(style.fontSize).toBe('24px');
    expect(style.paddingTop).toBe('8px');
    expect(style.borderTopWidth).toBe('4px');
    expect(style.textAlign).toBe('center');
    expect(ink).toEqual(INK('hc'));
  });

  it('Given hc, Then palette tokens stay', async () => {
    const player = await mount(
      doc('<p style="color: var(--astl-palette-2); background-color: var(--astl-palette-2-soft)">x</p>'),
      800,
      'hc',
    );
    const p = find(player, 'p');
    expect(channels(computed(p).color)).toEqual(hexChannels(tokens.themes.hc['palette-2']));
    expect(channels(computed(p).backgroundColor)).toEqual(hexChannels(tokens.themes.hc['palette-2-soft']));
  });

  it('Given hc, Then author colours are off in the copies a component keeps in its shadow root too', async () => {
    const view = doc(
      `<astl-mark-words id="${id('mark')}" v="1"><p><span style="color: #ff0000">one <astl-mark-word id="${id('word')}">two</astl-mark-word></span> three</p></astl-mark-words>`,
    );
    const inHc = await mount(view, 800, 'hc');
    const element = find(inHc, 'astl-mark-words') as HTMLElement & { updateComplete: Promise<boolean> };
    await element.updateComplete;
    const copy = element.shadowRoot?.querySelector('span[style]') as HTMLElement;
    expect(copy).not.toBeNull();
    expect(channels(computed(copy).color)).toEqual(channels(computed(copy.parentElement as Element).color));
    document.body.replaceChildren();
    const inLight = await mount(view, 800, 'light');
    const same = find(inLight, 'astl-mark-words') as HTMLElement & { updateComplete: Promise<boolean> };
    await same.updateComplete;
    const painted = same.shadowRoot?.querySelector('span[style]') as HTMLElement;
    expect(channels(computed(painted).color)).toEqual([255, 0, 0]);
  });

  it('Given a theme change on a mounted player, Then colours follow without another load', async () => {
    const player = await mount(doc('<p style="color: #2f56d9">x</p>'), 800, 'light');
    expect(channels(computed(find(player, 'p')).color)).toEqual([47, 86, 217]);
    player.setAttribute('theme', 'hc');
    await player.updateComplete;
    expect(channels(computed(find(player, 'p')).color)).toEqual(INK('hc'));
    player.setAttribute('theme', 'dark');
    await player.updateComplete;
    expect(contrast(channels(computed(find(player, 'p')).color), SURFACE('dark'))).toBeGreaterThanOrEqual(
      4.5,
    );
  });

  describe('horizontal rules', () => {
    const DARK_GROUNDS = [
      tokens.themes.dark,
      ...builtInStyleTemplates.map((template) => template.dark),
    ].flatMap((scheme) => [scheme?.surface, scheme?.['surface-raised']].filter((one) => one !== undefined));

    it.each(['light', 'dark', 'hc'] as const)(
      'Given a rule without a style in %s, Then it is a thin solid line in the muted ink, as wide as its column',
      async (theme) => {
        const player = await mount(doc('<p>One</p><hr><p>Two</p>'), 800, theme);
        const rule = find(player, 'hr');
        const style = computed(rule);
        expect([style.borderTopStyle, style.borderTopWidth]).toEqual(['solid', '1px']);
        expect([style.borderBottomStyle, style.borderLeftStyle]).toEqual(['none', 'none']);
        expect(channels(style.borderTopColor)).toEqual(hexChannels(tokens.themes[theme]['ink-muted']));
        expect(rule.getBoundingClientRect().width).toBeCloseTo(
          find(player, 'p').getBoundingClientRect().width,
          0,
        );
        expect(rule.getAttribute('role') ?? 'separator').toBe('separator');
      },
    );

    it('Given a dashed rule of a middle blue at half width in dark, Then it stays dashed and half as wide, its line at 3:1', async () => {
      const player = await mount(
        doc('<p>One</p><hr style="border-top: 3px dashed #2f6bd8; width: 50%">'),
        800,
        'dark',
      );
      const rule = find(player, 'hr');
      const style = computed(rule);
      expect([style.borderTopStyle, style.borderTopWidth]).toEqual(['dashed', '3px']);
      const column = find(player, 'p').getBoundingClientRect().width;
      expect(rule.getBoundingClientRect().width).toBeCloseTo(column / 2, 0);
      for (const ground of DARK_GROUNDS)
        expect(contrast(channels(style.borderTopColor), hexChannels(ground))).toBeGreaterThanOrEqual(3);
      // In the light theme the colour is as written.
      document.body.replaceChildren();
      const light = await mount(doc('<hr style="border-top: 3px dashed #2f6bd8">'), 800, 'light');
      expect(channels(computed(find(light, 'hr')).borderTopColor)).toEqual([47, 107, 216]);
    });

    it.each(['#2f6bd8', '#808080', '#000000', '#16191d', '#b7791f', '#ffffff'])(
      'Given a rule of %s in dark, Then its line keeps 3:1 on the surfaces of the theme and of every built-in look',
      async (color) => {
        const player = await mount(doc(`<hr style="border-top-color: ${color}">`), 800, 'dark');
        const line = channels(computed(find(player, 'hr')).borderTopColor);
        for (const ground of DARK_GROUNDS)
          expect(contrast(line, hexChannels(ground))).toBeGreaterThanOrEqual(3);
      },
    );

    it("Given a styled rule in hc, Then its line takes the rule's text colour and keeps its width and style", async () => {
      const player = await mount(doc('<hr style="border-top: 3px dashed #2f6bd8">'), 800, 'hc');
      const style = computed(find(player, 'hr'));
      expect(channels(style.borderTopColor)).toEqual(channels(style.color));
      expect([style.borderTopStyle, style.borderTopWidth]).toEqual(['dashed', '3px']);
    });
  });

  describe("the editor's ready styles", () => {
    /** What is behind an element: the first fill from it outwards, out of the player's shadow root too. */
    const groundOf = (el: Element): [number, number, number] => {
      for (
        let at: Element | null = el;
        at !== null;
        at = at.parentElement ?? (at.getRootNode() as ShadowRoot).host
      ) {
        const fill = computed(at).backgroundColor;
        if (fill !== 'rgba(0, 0, 0, 0)' && fill !== 'transparent') return channels(fill);
      }
      throw new Error('nothing is behind it');
    };

    it.each(
      (['light', 'dark'] as const).flatMap((theme) =>
        DEFAULT_STYLES.map((preset) => [preset.name, theme, preset] as const),
      ),
    )('Given %s in %s, Then its text reads at 4.5:1 on what is behind it', async (name, theme, preset) => {
      // As the engine inlines it: a box on a paragraph, a style of words on a span.
      const styled =
        preset.text === true
          ? `<p>Words <span style="${preset.style}">styled ${name}</span> in a sentence.</p>`
          : `<p style="${preset.style}">A paragraph styled ${name}.</p>`;
      const player = await mount(doc(styled), 800, theme);
      const el = find(player, preset.text === true ? 'span' : 'p');
      expect(contrast(channels(computed(el).color), groundOf(el))).toBeGreaterThanOrEqual(4.5);
    });
  });

  describe.each([320, 800])('axe at %ipx', (width) => {
    it.each(
      (['light', 'dark', 'hc'] as const).flatMap((theme) =>
        ['gap-styled', 'gap-style-rules', 'choice-in-columns', 'gap-columns-pages', 'callout-in-columns'].map(
          (name) => [name, theme] as const,
        ),
      ),
    )('Given %s in %s, Then 0 serious or critical', async (name, theme) => {
      const player = await mount(viewOf(name), width, theme);
      await expectNoSeriousViolations(player);
      expectInside(player);
    });
  });
});

describe('tables', () => {
  const frames = async (n = 3) => {
    for (let i = 0; i < n; i++) await new Promise((resolve) => requestAnimationFrame(resolve));
  };
  const boxes = (player: AstlPlayer) => [...canvas(player).querySelectorAll<HTMLElement>('.astl-table')];

  it('Given a table, Then it stands in a box of its own, as wide as its column, its head tinted and its row headers lighter', async () => {
    const player = await mount(viewOf('gap-table'), 800);
    await frames();
    const [box] = boxes(player);
    const scroller = box?.querySelector(':scope > .astl-table-scroll') as HTMLElement;
    const table = scroller.firstElementChild as HTMLTableElement;
    expect([scroller.className, table.localName, table.caption?.textContent]).toEqual([
      'astl-table-scroll',
      'table',
      'Rocky planets',
    ]);
    expect(table.getBoundingClientRect().width).toBeCloseTo(scroller.clientWidth, 0);
    // The caption shows above the part that scrolls, a copy for the eyes; the table keeps it as its name.
    const shown = box?.querySelector(':scope > .astl-table-caption') as HTMLElement;
    expect([
      shown.textContent,
      shown.getAttribute('aria-hidden'),
      table.caption?.classList.contains('astl-vh'),
    ]).toEqual(['Rocky planets', 'true', true]);
    expect(shown.getBoundingClientRect().bottom).toBeLessThanOrEqual(
      scroller.getBoundingClientRect().top + 0.5,
    );
    expect(computed(shown).fontWeight).toBe('600');
    expect([
      box?.hasAttribute('data-more-end'),
      box?.hasAttribute('data-wide'),
      scroller.hasAttribute('tabindex'),
    ]).toEqual([false, false, false]);
    const head = table.querySelector('thead th') as HTMLElement;
    const rowHead = table.querySelector('tbody th') as HTMLElement;
    const cell = table.querySelector('tbody td') as HTMLElement;
    expect(computed(head).backgroundColor).not.toBe(computed(rowHead).backgroundColor);
    expect(computed(cell).backgroundColor).toBe('rgba(0, 0, 0, 0)');
    expect([computed(head).textAlign, computed(head).fontWeight]).toEqual(['start', '700']);
    // An author's alignment wins.
    expect(computed(cell).textAlign).toBe('right');
    expectInside(player);
  });

  it('Given a table too wide for a phone, Then it scrolls in its box at its content width, fades at the end, and is a named stop of the keyboard', async () => {
    const player = await mount(viewOf('gap-table-wide'), 360);
    await frames();
    const [box] = boxes(player);
    const scroller = box?.querySelector(':scope > .astl-table-scroll') as HTMLElement;
    expect(scroller.scrollWidth).toBeGreaterThan(scroller.clientWidth);
    expect(box?.hasAttribute('data-wide')).toBe(true);
    // Its content width: no cell of text wraps.
    const cell = scroller.querySelector('tbody td') as HTMLElement;
    expect(cell.getClientRects()).toHaveLength(1);
    expect(scroller.querySelector('tbody td:nth-child(5)')?.getBoundingClientRect().height).toBeLessThan(60);
    expect([box?.hasAttribute('data-more-start'), box?.hasAttribute('data-more-end')]).toEqual([false, true]);
    expect([scroller.tabIndex, scroller.getAttribute('role'), scroller.getAttribute('aria-label')]).toEqual([
      0,
      'region',
      'Table',
    ]);
    await new Promise((resolve) => setTimeout(resolve, 250));
    expect(computed(box as HTMLElement, '::after').opacity).toBe('1');
    // Scrolled to its end: the fade moves to the start.
    scroller.scrollLeft = scroller.scrollWidth;
    scroller.dispatchEvent(new Event('scroll'));
    expect([box?.hasAttribute('data-more-start'), box?.hasAttribute('data-more-end')]).toEqual([true, false]);
    expectInside(player);
  });

  it('Given a wide table that comes to the page long after it was prepared, as in a reference sheet whose module is late, Then it is a stop of the keyboard and fades at the end all the same', async () => {
    const player = await mount(viewOf('gap-table'), 360);
    const sheet = document.createElement('div');
    sheet.innerHTML = `<table><tbody><tr>${'<td>Element</td>'.repeat(18)}</tr></tbody></table>`;
    markTables(sheet, (key) => key);
    await frames();
    canvas(player).append(sheet);
    await frames();
    const box = sheet.querySelector<HTMLElement>('.astl-table');
    expect([box?.hasAttribute('data-wide'), box?.hasAttribute('data-more-end')]).toEqual([true, true]);
    expect(box?.querySelector('.astl-table-scroll')?.getAttribute('tabindex')).toBe('0');
    expectInside(player);
  });

  it('Given the player widened again, Then the table goes back to its column and stops being a stop', async () => {
    const player = await mount(viewOf('gap-table'), 300);
    await frames();
    const [box] = boxes(player);
    const scroller = box?.querySelector(':scope > .astl-table-scroll') as HTMLElement;
    expect(box?.hasAttribute('data-wide')).toBe(true);
    expect(scroller.getAttribute('aria-label')).toBe('Rocky planets');
    // Scrolled, the caption stays where it is, whole, and the fades start under it.
    const shown = box?.querySelector(':scope > .astl-table-caption') as HTMLElement;
    const left = shown.getBoundingClientRect().left;
    scroller.scrollLeft = scroller.scrollWidth;
    scroller.dispatchEvent(new Event('scroll'));
    expect(shown.getBoundingClientRect().left).toBe(left);
    expect(left).toBeGreaterThanOrEqual((box as HTMLElement).getBoundingClientRect().left);
    expect(computed(box as HTMLElement, '::before').top).toBe(`${shown.offsetHeight}px`);
    player.style.inlineSize = '900px';
    await frames(3);
    expect([
      box?.hasAttribute('data-wide'),
      box?.hasAttribute('data-more-end'),
      scroller.hasAttribute('tabindex'),
    ]).toEqual([false, false, false]);
  });

  it('Given a periodic table (19 columns), Then it is drawn whole where there is room, and else scrolls in its own box, at twice the text too, never the page', async () => {
    onTestFinished(() => {
      document.documentElement.style.fontSize = '';
    });
    for (const size of ['', '200%']) {
      document.documentElement.style.fontSize = size;
      for (const width of [320, 390, 640, 768, 1024, 1280]) {
        const at = `${width} px, text ${size || '100%'}`;
        const player = await mount(viewOf('gap-table-periodic'), width);
        await frames();
        const [box] = boxes(player);
        const scroller = box?.querySelector(':scope > .astl-table-scroll') as HTMLElement;
        const table = scroller.firstElementChild as HTMLTableElement;
        expect(
          [...table.rows].map((line) => [...line.cells].reduce((sum, cell) => sum + cell.colSpan, 0)),
          at,
        ).toEqual([19, 19, 19, 19, 19]);
        expectInside(player);
        // Scrolled to its end, the last column shows whole.
        const scrolls = scroller.scrollWidth > scroller.clientWidth;
        expect(box?.hasAttribute('data-more-end'), at).toBe(scrolls);
        expect(scroller.hasAttribute('tabindex'), at).toBe(scrolls);
        if (width < 500) expect(scrolls, at).toBe(true);
        if (width >= 768 && size === '') expect(scrolls, at).toBe(false);
        scroller.scrollLeft = scroller.scrollWidth;
        const last = table.rows[1]?.cells[3] as HTMLElement;
        expect(last.textContent, at).toBe('2He');
        expect(last.getBoundingClientRect().right, at).toBeLessThanOrEqual(
          scroller.getBoundingClientRect().right + 1,
        );
        player.remove();
      }
    }
  });

  it('Given gaps and selects in cells of a narrow table, Then they keep their size and scroll with it instead of being squeezed', async () => {
    const player = await mount(viewOf('gap-table-wide'), 360);
    await frames();
    const gap = canvas(player).querySelectorAll('astl-gap')[1] as HTMLElement;
    const input = gap.shadowRoot?.querySelector('input') as HTMLInputElement;
    // size="12": twelve characters and its edges.
    expect(input.getBoundingClientRect().width).toBeGreaterThan(130);
  });

  it.each(['light', 'dark', 'hc'] as const)(
    'Given tables in %s, Then axe finds nothing serious and nothing sticks out',
    async (theme) => {
      for (const name of ['gap-table', 'gap-table-wide', 'gap-table-periodic', 'gap-table-styled-polish']) {
        const player = await mount(viewOf(name), 360, theme);
        await frames();
        await expectNoSeriousViolations(player);
        expectInside(player);
        document.body.replaceChildren();
      }
    },
  );

  it('Given a question in each row on a phone, Then each keeps a width it works at and the table gets a third more room at most', async () => {
    const player = await mount(viewOf('choice-table'), 360);
    await frames();
    const [box] = boxes(player);
    const scroller = box?.querySelector(':scope > .astl-table-scroll') as HTMLElement;
    const table = scroller.firstElementChild as HTMLElement;
    const choice = canvas(player).querySelector('astl-choice') as HTMLElement;
    const em = Number.parseFloat(computed(choice).fontSize);
    expect(choice.getBoundingClientRect().width).toBeGreaterThanOrEqual(10 * em - 1);
    expect(box?.hasAttribute('data-wide')).toBe(true);
    const tightest = Number(box?.dataset.tightest);
    expect(table.getBoundingClientRect().width).toBeLessThanOrEqual(Math.round((tightest * 4) / 3) + 1);
    // Every option shows its text whole.
    for (const text of choice.shadowRoot?.querySelectorAll<HTMLElement>('.text') ?? []) {
      expect(text.scrollWidth).toBeLessThanOrEqual(text.clientWidth + 1);
    }
  });

  it('Given hc, Then the tints go and the lines take the text colour', async () => {
    const player = await mount(viewOf('gap-table'), 800, 'hc');
    await frames();
    const head = find(player, 'thead th');
    expect(computed(head).backgroundColor).toBe('rgba(0, 0, 0, 0)');
    expect(computed(head).borderBlockEndColor).toBe(computed(head).color);
  });
});

describe('paper', () => {
  const frames = async (n = 4) => {
    for (let i = 0; i < n; i++) await new Promise((resolve) => requestAnimationFrame(resolve));
  };
  const page = (player: AstlPlayer) => find(player, 'astl-page:not([hidden])');
  /** The line of a page's paper in px: the line height of its text. */
  const line = (el: Element) => Number.parseFloat(computed(el).lineHeight);

  it('Given a page with paper, Then it reaches the edges of the card at every width, its pattern drawn by kind', async () => {
    for (const width of [320, 390, 800]) {
      const player = await mount(viewOf('gap-paper-squares-polish'), width);
      const card = canvas(player).getBoundingClientRect();
      const border = Number.parseFloat(computed(canvas(player)).borderTopWidth);
      const sheet = page(player).getBoundingClientRect();
      expect(sheet.left - card.left, `${width}`).toBeCloseTo(border, 0);
      expect(card.right - sheet.right, `${width}`).toBeCloseTo(border, 0);
      expect(sheet.top - card.top, `${width}`).toBeCloseTo(border, 0);
      expect(computed(page(player)).backgroundImage).toMatch(/^linear-gradient.*, linear-gradient/);
      expectInside(player);
      player.remove();
    }
    const dotted = await mount(viewOf('gap-paper-dots-doc'), 800);
    expect(computed(page(dotted)).backgroundImage).toMatch(/^radial-gradient/);
  });

  it("Given the document's paper and a page of its own plain, Then that page has none", async () => {
    const player = await mount(viewOf('gap-paper-dots-doc'), 800);
    const [first, second] = canvas(player).querySelectorAll('astl-page');
    expect(first?.getAttribute('paper')).toBe('dots');
    expect(second?.hasAttribute('paper')).toBe(false);
    expect(computed(second as Element).backgroundImage).toBe('none');
  });

  it('Given lines, Then text sits a line apart and every block after a frame or a list starts on a rule', async () => {
    for (const width of [390, 800]) {
      const player = await mount(viewOf('gap-paper-lines'), width);
      await frames();
      const sheet = page(player);
      const top = sheet.getBoundingClientRect().top + Number.parseFloat(computed(sheet).paddingTop);
      const step = line(find(player, 'p'));
      expect(step).toBeGreaterThan(30);
      for (const block of sheet.querySelectorAll<HTMLElement>(':scope > :is(h2, p, ul, astl-box)')) {
        const offset = (block.getBoundingClientRect().top - top) / step;
        expect(Math.abs(offset - Math.round(offset)), `${width}: ${block.localName}`).toBeLessThan(0.02);
      }
      // The frame keeps its own fill over the page's rules.
      const frame = find(player, 'astl-box');
      expect(computed(frame).backgroundImage).toBe('none');
      expect(computed(frame).backgroundColor).not.toBe('rgba(0, 0, 0, 0)');
      expectInside(player);
      await expectNoSeriousViolations(player);
      player.remove();
    }
  });

  it('Given lines that come to the page long after they were prepared, as in a reference sheet whose module is late, Then every block starts on a rule all the same', async () => {
    const player = await mount(viewOf('gap-paper-lines'), 390);
    const sheet = document.createElement('div');
    sheet.innerHTML =
      '<astl-reference paper="lines"><p>One</p><ul><li>Two</li></ul><p>Three</p></astl-reference>';
    markPaper(sheet);
    await frames();
    canvas(player).append(sheet);
    await frames();
    const blocks = [...sheet.querySelectorAll<HTMLElement>('astl-reference > *')];
    const [first, ...others] = blocks.map((block) => block.getBoundingClientRect().top);
    const step = line(blocks[0] as HTMLElement);
    for (const top of others) {
      const offset = (top - (first as number)) / step;
      expect(Math.abs(offset - Math.round(offset))).toBeLessThan(0.02);
    }
    expect(blocks.map((block) => block.style.marginBlockStart !== '')).toEqual([false, true, true]);
  });

  it('Given a frame on lines on a page of squares, Then its text sits on its own rules, and nothing in it overflows', async () => {
    const player = await mount(viewOf('gap-paper-squares-polish'), 800);
    await frames();
    const frame = find(player, 'astl-box');
    expect(computed(frame).backgroundImage).toMatch(/^linear-gradient/);
    expect(computed(frame).backgroundColor).toBe(computed(canvas(player)).backgroundColor);
    const title = frame.querySelector('astl-box-title') as HTMLElement;
    expect(line(title)).toBeCloseTo(line(frame.querySelector('p') as Element), 1);
  });

  it('Given frames without paper on squares, Then the paper shows through an outlined one and a soft one, not a card', async () => {
    const player = await mount(
      `<astl-doc format="1" lang="en" dir="ltr"><astl-page id="${PAGE}" paper="squares">` +
        '<astl-box><p>Outlined</p></astl-box><astl-box variant="soft"><p>Soft</p></astl-box>' +
        '<astl-box variant="card"><p>Card</p></astl-box></astl-page></astl-doc>',
      800,
    );
    const [outlined, soft, card] = canvas(player).querySelectorAll('astl-box');
    expect(computed(outlined as Element).backgroundColor).toBe('rgba(0, 0, 0, 0)');
    expect(computed(soft as Element).backgroundColor).toMatch(
      /^color\(srgb .* \/ 0\.7\)$|^rgba\(.*, 0\.7\)$/,
    );
    expect(computed(card as Element).backgroundColor).toBe(computed(canvas(player)).backgroundColor);
    // On lines the frames cover the rules.
    const lined = await mount(viewOf('gap-paper-lines'), 800);
    expect(computed(find(lined, 'astl-box')).backgroundColor).not.toMatch(/0\.7\)$|rgba\(0, 0, 0, 0\)/);
  });

  it('Given high contrast, Then no paper is drawn', async () => {
    const player = await mount(viewOf('gap-paper-squares-polish'), 800, 'hc');
    expect(computed(page(player)).backgroundImage).toBe('none');
    expect(computed(find(player, 'astl-box')).backgroundImage).toBe('none');
  });

  it('Given larger text, Then the rules grow with it', async () => {
    const player = await mount(viewOf('gap-paper-lines'), 800);
    await frames();
    const before = line(find(player, 'p'));
    document.documentElement.style.fontSize = '125%';
    try {
      await frames();
      expect(line(find(player, 'p'))).toBeCloseTo(before * 1.25, 0);
    } finally {
      document.documentElement.style.removeProperty('font-size');
    }
  });
});

describe('note and sketch frames', () => {
  const boxes = (player: AstlPlayer) => [
    ...canvas(player).querySelectorAll<HTMLElement>('astl-page:not([hidden]) astl-box'),
  ];
  /** A frame's tilt in degrees, from its computed `rotate`. */
  const tilt = (el: Element) => {
    const rotate = computed(el).rotate;
    return rotate === 'none' ? 0 : Number.parseFloat(rotate);
  };

  it('Given a sketch and a note side by side, Then the note leans by at most 2 degrees, has tape on top and covers neither the sketch nor the page edge, at every width', async () => {
    for (const width of [320, 768, 1280]) {
      const player = await mount(viewOf('gap-box-note-sketch'), width);
      const [sketch, note] = boxes(player) as [HTMLElement, HTMLElement];
      expect(note.getAttribute('variant')).toBe('note');
      expect(Math.abs(tilt(note)), `${width}`).toBeGreaterThan(0);
      expect(Math.abs(tilt(note)), `${width}`).toBeLessThanOrEqual(2);
      const tape = computed(note, '::before');
      expect(tape.content).toBe('""');
      expect(Number.parseFloat(tape.top)).toBeLessThan(0);
      // Its box as drawn, corners and all: clear of the sketch, inside the page.
      const [a, b] = [sketch.getBoundingClientRect(), note.getBoundingClientRect()];
      const overlap = a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
      expect(overlap, `${width}`).toBe(false);
      const page = find(player, 'astl-page:not([hidden])').getBoundingClientRect();
      expect(b.left, `${width}`).toBeGreaterThanOrEqual(page.left);
      expect(b.right, `${width}`).toBeLessThanOrEqual(page.right);
      expectInside(player);
      player.remove();
    }
  });

  it('Given notes, Then each is its paper, the note colour or its palette tint, under a soft shadow; one holding a question stands straight', async () => {
    const player = await mount(viewOf('gap-box-note-sketch'), 800);
    const [, plain, question] = boxes(player) as [HTMLElement, HTMLElement, HTMLElement];
    expect(computed(plain).backgroundColor).toBe(`rgb(${hexChannels(tokens.themes.light.note).join(', ')})`);
    expect(computed(question).backgroundColor).toBe(
      `rgb(${hexChannels(tokens.themes.light['palette-5-soft']).join(', ')})`,
    );
    expect(computed(plain).boxShadow).not.toBe('none');
    expect(computed(plain).borderTopColor).toBe('rgba(0, 0, 0, 0)');
    expect(question.querySelector('astl-gap')).not.toBeNull();
    expect(tilt(question)).toBe(0);
    // A note's title: the palette slot's colour, else ink, so no accent has to read on the yellow.
    expect(computed(question.querySelector('astl-box-title') as Element).color).toBe(
      `rgb(${hexChannels(tokens.themes.light['palette-5']).join(', ')})`,
    );
    const titled = await mount(
      doc('<astl-box variant="note"><astl-box-title>Hint</astl-box-title><p>Count in tens.</p></astl-box>'),
      800,
    );
    expect(computed(find(titled, 'astl-box-title')).color).toBe(
      `rgb(${hexChannels(tokens.themes.light.ink).join(', ')})`,
    );
    titled.remove();
    await expectNoSeriousViolations(player);
    const dark = await mount(viewOf('gap-box-note-sketch'), 800, 'dark');
    expect(computed(boxes(dark)[1] as Element).backgroundColor).toBe(
      `rgb(${hexChannels(tokens.themes.dark.note).join(', ')})`,
    );
  });

  it('Given a sketch, Then four strokes in its colour run past its corners, a little askew, under its content, the same on every render', async () => {
    const draw = async () => {
      const player = await mount(viewOf('gap-box-note-sketch'), 800);
      const [sketch, , , remember] = boxes(player) as [HTMLElement, HTMLElement, HTMLElement, HTMLElement];
      const drawn = [sketch, remember].map((box) => {
        const [across, down] = [computed(box, '::before'), computed(box, '::after')];
        return {
          border: computed(box).borderTopColor,
          across: [across.borderTopWidth, across.borderTopColor, across.rotate, across.zIndex, across.left],
          down: [down.borderLeftWidth, down.borderLeftColor, down.rotate, down.zIndex, down.top],
        };
      });
      player.remove();
      return drawn;
    };
    const first = await draw();
    const [sketch, remember] = first as [(typeof first)[0], (typeof first)[0]];
    expect(sketch.border).toBe('rgba(0, 0, 0, 0)');
    const accent = `rgb(${hexChannels(tokens.themes.light.accent).join(', ')})`;
    const clay = `rgb(${hexChannels(tokens.themes.light['palette-2']).join(', ')})`;
    // A little heavier than a frame's line (2.5px; Chromium rounds a border down to whole device pixels).
    for (const stroke of [sketch.across, sketch.down]) {
      expect(Number.parseFloat(stroke[0] as string)).toBeGreaterThanOrEqual(2);
      expect(stroke[1]).toBe(accent);
    }
    expect(remember.across[1]).toBe(clay);
    for (const stroke of [sketch.across, sketch.down]) {
      expect(stroke[2]).not.toBe('none');
      expect(stroke[3]).toBe('-1');
      // Past the corner: the stroke starts outside the frame.
      expect(Number.parseFloat(stroke[4] as string)).toBeLessThan(0);
    }
    expect(await draw()).toEqual(first);
  });

  it('Given high contrast, Then the note stands straight with a border and no tape or shadow, and the sketch has a plain border', async () => {
    const player = await mount(viewOf('gap-box-note-sketch'), 800, 'hc');
    const [sketch, note] = boxes(player) as [HTMLElement, HTMLElement];
    expect(tilt(note)).toBe(0);
    expect(computed(note).boxShadow).toBe('none');
    expect(computed(note).borderTopColor).not.toBe('rgba(0, 0, 0, 0)');
    expect(computed(note, '::before').display).toBe('none');
    expect(computed(sketch).borderTopStyle).toBe('solid');
    expect(computed(sketch).borderTopColor).not.toBe('rgba(0, 0, 0, 0)');
    expect(computed(sketch, '::before').display).toBe('none');
    expect(computed(sketch, '::after').display).toBe('none');
  });

  it('Given print, Then a note stands straight', async () => {
    const player = await mount(viewOf('gap-box-note-sketch'), 800);
    const rules = (player.shadowRoot?.adoptedStyleSheets ?? []).flatMap((sheet) => [...sheet.cssRules]);
    const print = rules.filter(
      (rule): rule is CSSMediaRule => rule instanceof CSSMediaRule && rule.conditionText === 'print',
    );
    const straight = print
      .flatMap((rule) => [...rule.cssRules])
      .find(
        (rule) =>
          (rule as CSSStyleRule).selectorText?.includes("astl-box[variant='note']") ||
          (rule as CSSStyleRule).selectorText?.includes('astl-box[variant="note"]'),
      ) as CSSStyleRule | undefined;
    expect(straight?.style.rotate).toBe('none');
  });

  it('Given a sketch on lines, Then it covers the rules; on squares it lets them show through', async () => {
    const player = await mount(viewOf('gap-box-note-sketch'), 800);
    // The second page's (its styles apply while it waits to be shown).
    const lined = canvas(player).querySelector<HTMLElement>(
      'astl-page[paper="lines"] astl-box[variant="sketch"]',
    );
    expect(lined).not.toBeNull();
    expect(computed(lined as Element).backgroundColor).toBe(computed(canvas(player)).backgroundColor);
    const squares = await mount(
      `<astl-doc format="1" lang="en" dir="ltr"><astl-page id="${PAGE}" paper="squares">` +
        '<astl-box variant="sketch"><p>Sketch</p></astl-box></astl-page></astl-doc>',
      800,
    );
    expect(computed(find(squares, 'astl-box')).backgroundColor).toBe('rgba(0, 0, 0, 0)');
  });
});
