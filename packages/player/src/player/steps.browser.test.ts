/**
 * Steps (`<astl-steps>`) in the player, on the fixtures `gap-steps-list`, `gap-steps-pictures-polish`, `gap-steps-strip`
 * and `choice-steps-in-box`, and on views written here: the list a screen reader reads, what to get ready beside the
 * steps or above them, each look in a row on a wide page and in a column on a phone, the strip's titles over their
 * cards, a title alone, questions as wide as the steps where there is little room, a layout again when the width, a
 * step or the faces change, words without a paragraph, nothing left of a layout given up, high contrast, forced colours
 * and axe.
 */
import { PRACTICE_POLICY } from '@astl/core';
import { type AstlPlayer, definePlayer } from '@astl/player';
import type { Theme } from '@astl/tokens';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { cdp } from 'vitest/browser';
import { choiceElement } from '../../../components/src/choice/element.js';
import { gapElement } from '../../../components/src/gap/element.js';
import { fixtures } from '../../../components/src/testing/fixtures.js';
import { expectNoOverflow, expectNoSeriousViolations } from '../testing/invariants.js';
import { shares } from './steps.js';

const viewOf = (name: string): string => {
  const view = fixtures.find((f) => f.name === name)?.view;
  if (view === undefined || view === null) throw new Error(`No view for ${name}`);
  return view;
};
const doc = (body: string) =>
  `<astl-doc format="1" lang="en" dir="ltr"><astl-page id="kpageaaaaaaaaaaaaa">${body}</astl-page></astl-doc>`;
const strip = (titles: readonly string[], text = '<p>What you do.</p>') =>
  doc(
    `<astl-steps variant="strip">${titles
      .map((title) => `<astl-step><astl-step-title>${title}</astl-step-title>${text}</astl-step>`)
      .join('')}</astl-steps>`,
  );

beforeAll(() => {
  definePlayer({ elements: [gapElement, choiceElement], urlPolicy: () => true });
});

afterEach(async () => {
  document.body.replaceChildren();
  await cdp().send('Emulation.setEmulatedMedia', { features: [] });
});

const frames = async (n = 4) => {
  for (let i = 0; i < n; i++) await new Promise((resolve) => requestAnimationFrame(resolve));
};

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
  await frames();
  return player;
}

const playerOf = (el: Element) => (el.getRootNode() as ShadowRoot).host as AstlPlayer;
const canvas = (player: AstlPlayer) => player.shadowRoot?.querySelector('.canvas') as HTMLElement;
const stepsOf = (player: AstlPlayer, at = 0) =>
  canvas(player).querySelectorAll<HTMLElement>('astl-steps')[at] as HTMLElement;
const listOf = (steps: HTMLElement) => steps.querySelector<HTMLElement>('.astl-steps-list') as HTMLElement;
const itemsOf = (steps: HTMLElement) => [...steps.querySelectorAll<HTMLElement>('astl-step')];
const titlesOf = (steps: HTMLElement) => [...steps.querySelectorAll<HTMLElement>('astl-step-title')];
const materialsOf = (steps: HTMLElement) => steps.querySelector<HTMLElement>('astl-materials') as HTMLElement;
const rect = (el: Element | null | undefined) => (el as Element).getBoundingClientRect();
const before = (el: Element) => getComputedStyle(el, '::before');
const after = (el: Element) => getComputedStyle(el, '::after');
const px = (value: string) => Number.parseFloat(value);
/** Whether every item starts where the first one does, along the block axis. */
const inRow = (items: readonly Element[]) =>
  items.every((item) => Math.abs(rect(item).top - rect(items[0]).top) < 1);
const inColumn = (items: readonly Element[]) =>
  items.every((item, i) => i === 0 || rect(item).top >= rect(items[i - 1]).bottom);

describe('steps for a screen reader', () => {
  it('Given steps, Then they are a list whose items open with their number in words, and what to get ready is a group named by its heading', async () => {
    const player = await mount(viewOf('gap-steps-list'), 760, { locale: 'pl' });
    const steps = stepsOf(player);
    expect(listOf(steps).getAttribute('role')).toBe('list');
    expect(itemsOf(steps).map((step) => step.getAttribute('role'))).toEqual(Array(3).fill('listitem'));
    const said = itemsOf(steps).map((step) => step.firstElementChild as HTMLElement);
    expect(said.map((el) => el.textContent)).toEqual(['Krok 1:', 'Krok 2:', 'Krok 3:']);
    expect(said.every((el) => el.classList.contains('astl-vh') && el.lang === 'pl')).toBe(true);
    // The drawn number is a counter with an empty alternative text: a screen reader has it once.
    for (const step of itemsOf(steps)) {
      expect(before(step).content).toBe('counter(astl-step) / ""');
      expect(getComputedStyle(step).counterIncrement).toBe('astl-step 1');
    }
    const materials = materialsOf(steps);
    const head = materials.firstElementChild as HTMLElement;
    expect(materials.getAttribute('role')).toBe('group');
    expect(materials.getAttribute('aria-labelledby')).toBe(head.id);
    // Words on the page are in its language, whatever the language of the buttons.
    expect([head.textContent, head.lang]).toEqual(['You will need:', 'en']);
  });

  it('Given a Polish page in an English player, Then its heading is Polish and the numbers are said in English', async () => {
    const steps = stepsOf(await mount(viewOf('gap-steps-pictures-polish'), 760));
    expect(materialsOf(steps).firstElementChild?.textContent).toBe('Przygotuj:');
    expect(itemsOf(steps)[1]?.firstElementChild?.textContent).toBe('Step 2:');
  });
});

describe('a list of steps', () => {
  it('Given a wide page, Then what to get ready stands beside the steps, and on a phone above them', async () => {
    const wide = stepsOf(await mount(viewOf('gap-steps-list'), 760));
    expect(rect(materialsOf(wide)).left).toBeGreaterThan(rect(listOf(wide)).right);
    expect(Math.abs(rect(materialsOf(wide)).top - rect(listOf(wide)).top)).toBeLessThan(1);
    const phone = stepsOf(await mount(viewOf('gap-steps-list'), 360));
    expect(rect(materialsOf(phone)).bottom).toBeLessThan(rect(listOf(phone)).top);
    expect(rect(materialsOf(phone)).width).toBeCloseTo(rect(phone).width, 0);
  });

  it('Given its steps, Then the text stands after the number, and a line joins each number to the next one, but the last', async () => {
    const steps = stepsOf(await mount(viewOf('gap-steps-list'), 760));
    for (const [i, step] of itemsOf(steps).entries()) {
      const text = rect(step.querySelector('p')).left - rect(step).left;
      expect(text).toBeGreaterThan(px(before(step).width) + 8);
      expect(px(before(step).width)).toBeGreaterThanOrEqual(24);
      expect(after(step).content).toBe(i < 2 ? '""' : 'none');
    }
    const [first, second] = itemsOf(steps);
    const end = rect(first).top + px(after(first as Element).top) + px(after(first as Element).height);
    expect(end).toBeLessThan(rect(second).top);
    expect(end).toBeGreaterThan(rect(first).bottom);
  });

  it('Given little room, Then a question takes the whole width under its number, and its Check with it', async () => {
    const wide = stepsOf(await mount(viewOf('choice-steps-in-box'), 760), 1);
    const [gapStep, choiceStep] = itemsOf(wide) as [HTMLElement, HTMLElement];
    expect(rect(choiceStep.querySelector('astl-choice')).left).toBeGreaterThan(rect(choiceStep).left + 40);
    expect(rect(gapStep.querySelector('.astl-help')).left).toBeGreaterThan(rect(gapStep).left + 40);
    const phone = stepsOf(await mount(viewOf('choice-steps-in-box'), 360), 1);
    const [gap, choice] = itemsOf(phone) as [HTMLElement, HTMLElement];
    expect(phone.hasAttribute('data-narrow')).toBe(true);
    expect(rect(choice.querySelector('astl-choice')).left).toBeCloseTo(rect(choice).left, 0);
    expect(rect(choice.querySelector('.astl-help')).left).toBeCloseTo(rect(choice).left, 0);
    // The text, and the Check of a field in it, stay beside the number.
    expect(rect(choice.querySelector('p')).left).toBeGreaterThan(rect(choice).left + 40);
    expect(rect(gap.querySelector('.astl-help')).left).toBeGreaterThan(rect(gap).left + 40);
  });

  it('Given a question that opens a step where there is little room, Then it stands under the number', async () => {
    const steps = stepsOf(
      await mount(
        doc('<astl-steps><astl-step><table><tr><td>1</td></tr></table></astl-step></astl-steps>'),
        360,
      ),
    );
    const step = itemsOf(steps)[0] as HTMLElement;
    const table = rect(step.querySelector('td'));
    expect(table.top - rect(step).top).toBeGreaterThan(px(before(step).height));
    expect(table.left - rect(step).left).toBeLessThan(20);
  });

  it('Given a heading that opens a step, Then it stands beside the number', async () => {
    const steps = stepsOf(
      await mount(doc('<astl-steps><astl-step><h3>Mix</h3><p>All of it.</p></astl-step></astl-steps>'), 760),
    );
    const step = itemsOf(steps)[0] as HTMLElement;
    expect(rect(step.querySelector('h3')).top).toBeCloseTo(rect(step).top, 0);
  });
});

describe('steps with pictures', () => {
  it('Given a wide page, Then the steps stand side by side, each under its round picture, an arrow in each gap', async () => {
    const steps = stepsOf(await mount(viewOf('gap-steps-pictures-polish'), 760));
    const items = itemsOf(steps);
    expect(steps.hasAttribute('data-row')).toBe(true);
    expect(inRow(items)).toBe(true);
    const pictures = items.map((step) => step.querySelector('img') as HTMLElement);
    for (const [i, picture] of pictures.entries()) {
      expect([rect(picture).width, rect(picture).height]).toEqual([128, 128]);
      expect(getComputedStyle(picture).borderRadius).toBe('50%');
      expect(rect(picture).bottom).toBeLessThan(rect(titlesOf(steps)[i]).top);
      // The number on the picture's top start.
      const number = rect(items[i]).left + px(before(items[i] as Element).left);
      expect(rect(picture).left - number).toBeCloseTo(4, 0);
      const arrow = after(items[i] as Element);
      expect(arrow.content).toBe(i < 2 ? '""' : 'none');
      if (i === 2) continue;
      const middle = rect(items[i]).left + px(arrow.left) + px(arrow.width) / 2;
      expect(middle).toBeGreaterThan(rect(items[i]).right);
      expect(middle).toBeLessThan(rect(items[i + 1]).left);
      expect(rect(items[i]).top + px(arrow.top) + px(arrow.height) / 2).toBeCloseTo(
        rect(picture).top + 64,
        0,
      );
    }
    expectNoOverflow(canvas(playerOf(steps)));
  });

  it('Given a phone or more steps than fit, Then they stand one under the other, the words beside the picture', async () => {
    const six = doc(
      `<astl-steps variant="pictures">${'<astl-step><astl-step-title>Mix</astl-step-title><p>All of it.</p></astl-step>'.repeat(6)}</astl-steps>`,
    );
    for (const [view, width] of [
      [viewOf('gap-steps-pictures-polish'), 320],
      [viewOf('gap-steps-pictures-polish'), 390],
      [six, 760],
    ] as const) {
      const player = await mount(view, width);
      const steps = stepsOf(player);
      expect(steps.hasAttribute('data-row')).toBe(false);
      expect(inColumn(itemsOf(steps))).toBe(true);
      for (const step of itemsOf(steps)) {
        const picture = step.querySelector('img');
        const right = picture === null ? rect(step).left + 112 : rect(picture).right;
        expect(rect(step.querySelector('astl-step-title')).left).toBeGreaterThan(right);
      }
      expectNoOverflow(canvas(player));
    }
  });

  it('Given a figure, a step without a picture and one with a question, Then the figure is drawn round with its caption in the text, the number stands in a ring, and on a phone the question is as wide as the steps', async () => {
    const wide = stepsOf(await mount(viewOf('choice-steps-in-box'), 760));
    const [figure, plain] = itemsOf(wide) as [HTMLElement, HTMLElement];
    expect(wide.hasAttribute('data-row')).toBe(true);
    expect(rect(figure.querySelector('img')).width).toBe(128);
    expect(rect(figure.querySelector('figcaption')).top).toBeGreaterThan(
      rect(figure.querySelector('img')).bottom,
    );
    expect([px(before(plain).width), px(before(plain).height)]).toEqual([128, 128]);
    const phone = stepsOf(await mount(viewOf('choice-steps-in-box'), 360));
    const step = itemsOf(phone)[1] as HTMLElement;
    expect(rect(step.querySelector('p')).left).toBeGreaterThan(rect(step).left + 112);
    expect(rect(step.querySelector('astl-choice')).left).toBeCloseTo(rect(step).left, 0);
    expect(rect(step.querySelector('astl-choice')).right).toBeCloseTo(rect(step).right, 0);
  });

  it.each([760, 390])(
    'Given music that opens a step, on a page %i px wide, Then it stays with the words, as large as they are, under a number in a ring',
    async (width) => {
      const music = '<astl-music kind="rhythm" music="L:1/4&#10;B B B2" alt="A rhythm"></astl-music>';
      const step = (opens: string) =>
        `<astl-step><astl-step-title>Clap</astl-step-title>${opens}<p>Twice.</p></astl-step>`;
      const player = await mount(
        doc(
          `<p>${music}</p><astl-steps variant="pictures">${step(`<p>${music}</p>`)}` +
            `${step(`<figure>${music}<figcaption>A rhythm</figcaption></figure>`)}</astl-steps>`,
        ),
        width,
      );
      const [alone, ...inSteps] = [...canvas(player).querySelectorAll('astl-music')];
      expect(inSteps).toHaveLength(2);
      const ems = (one: Element | undefined) =>
        rect(one).width / px(getComputedStyle((one as Element).parentElement as Element).fontSize);
      for (const one of inSteps) {
        // Not to a pixel: the lines of a staff stand on whole ones, whatever the text's size.
        expect(Math.abs(ems(one) / ems(alone) - 1)).toBeLessThan(0.1);
        expect(getComputedStyle(one).borderRadius).toBe('0px');
      }
      const items = itemsOf(stepsOf(player));
      for (const [i, item] of items.entries()) {
        const ring = before(item);
        expect([px(ring.width), px(ring.height)]).toEqual(width === 760 ? [128, 128] : [112, 112]);
        expect(item.querySelector('.astl-step-picture')).toBeNull();
        expect(rect(inSteps[i]).top).toBeGreaterThan(rect(titlesOf(stepsOf(player))[i]).bottom - 1);
      }
      expectNoOverflow(canvas(player));
    },
  );
});

describe('a strip of steps', () => {
  it('Given a wide page, Then the titles stand in one row, equally high, each pointing into the next, over a card for each step', async () => {
    const steps = stepsOf(await mount(viewOf('gap-steps-strip'), 760));
    const titles = titlesOf(steps);
    expect(steps.hasAttribute('data-row')).toBe(true);
    expect(inRow(titles)).toBe(true);
    expect(new Set(titles.map((title) => Math.round(rect(title).height)))).toEqual(new Set([52]));
    expect(rect(titles[0]).left).toBeCloseTo(rect(steps).left, 0);
    expect(rect(titles.at(-1)).right).toBeCloseTo(rect(steps).right, 0);
    for (const [i, title] of titles.entries()) {
      if (i > 0) expect(rect(titles[i - 1]).right - rect(title).left).toBeCloseTo(13, 0);
      expect(title.scrollWidth).toBeLessThanOrEqual(title.clientWidth + 1);
    }
    const cards = itemsOf(steps);
    expect(rect(cards[0]).top).toBeGreaterThan(rect(titles[0]).bottom);
    expect(inColumn(cards)).toBe(true);
  });

  it('Given its colours, Then each step has one of its own by its place, or the one it names, for its title and its number', async () => {
    const steps = stepsOf(
      await mount(
        doc(
          '<astl-steps variant="strip"><astl-step><p>a</p></astl-step><astl-step><p>b</p></astl-step>' +
            '<astl-step palette="1"><p>c</p></astl-step></astl-steps>',
        ),
        760,
      ),
    );
    const colours = titlesOf(steps).map((title) => getComputedStyle(title).backgroundColor);
    expect(colours[1]).not.toBe(colours[0]);
    expect(colours[2]).toBe(colours[0]);
    expect(itemsOf(steps).map((step) => before(step).backgroundColor)).toEqual(colours);
    // A step without a title has an empty one: its number still stands in the strip.
    expect(titlesOf(steps)).toHaveLength(3);
  });

  it('Given titles of unequal length, Then each has room for its longest word, the text of two lines at most', async () => {
    const steps = stepsOf(
      await mount(strip(['Research question', 'Idea', 'Observations and measurements', 'Results']), 760),
    );
    expect(steps.hasAttribute('data-row')).toBe(true);
    const titles = titlesOf(steps);
    expect(rect(titles[2]).width).toBeGreaterThan(rect(titles[1]).width);
    for (const title of titles) expect(title.scrollWidth).toBeLessThanOrEqual(title.clientWidth + 1);
    expect(rect(titles[0]).height).toBeLessThan(62);
  });

  it('Given a phone, or titles that do not fit in two lines, Then each title is a bar over its card, and nothing of the row is left', async () => {
    const many = strip(Array.from({ length: 9 }, () => 'Measurement'));
    const long = strip(Array.from({ length: 5 }, () => 'One very long title of a step in many words'));
    for (const [view, width] of [
      [viewOf('gap-steps-strip'), 360],
      [many, 760],
      [long, 760],
    ] as const) {
      const steps = stepsOf(await mount(view, width));
      expect(steps.hasAttribute('data-row')).toBe(false);
      for (const step of itemsOf(steps)) {
        const title = step.querySelector('astl-step-title') as HTMLElement;
        expect(rect(title).width).toBeCloseTo(rect(step).width, 0);
        expect(rect(title).top).toBeCloseTo(rect(step).top, 0);
        expect(rect(step.querySelector('p')).top).toBeGreaterThan(rect(title).bottom);
      }
      expect(steps.outerHTML).not.toContain('style=');
    }
  });

  it('Given steps that are titles alone, Then no card is drawn for them, and the numbers go on', async () => {
    const view = doc(
      '<astl-steps variant="strip"><astl-step><astl-step-title>Plan</astl-step-title></astl-step>' +
        '<astl-step><astl-step-title>Do</astl-step-title><p>All of it.</p></astl-step></astl-steps><p>Next.</p>',
    );
    const steps = stepsOf(await mount(view, 760));
    const [plan, act] = itemsOf(steps) as [HTMLElement, HTMLElement];
    expect(rect(plan).height).toBe(0);
    expect(before(plan).content).toBe('none');
    expect(getComputedStyle(plan).display).not.toBe('contents');
    expect(rect(act).top - rect(titlesOf(steps)[0]).bottom).toBeLessThan(16);
    // On a phone it is its bar alone.
    const bar = itemsOf(stepsOf(await mount(view, 360)))[0] as HTMLElement;
    expect(rect(bar).height - rect(bar.querySelector('astl-step-title')).height).toBeLessThan(3);
  });
});

describe('words in a step without a paragraph', () => {
  const PICTURE =
    `<img src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='40' height='40'/%3E" ` +
    'alt="A bowl" width="40" height="40">';
  const LOOKS = ['list', 'pictures', 'strip'].flatMap((look) =>
    [760, 360].map((width) => [look, width] as const),
  );
  const steps = (look: string, bodies: readonly string[]) =>
    doc(
      `<astl-steps variant="${look}">${bodies
        .map((body) => `<astl-step><astl-step-title>Mix it</astl-step-title>${body}</astl-step>`)
        .join('')}</astl-steps>`,
    );

  it.each(LOOKS)(
    'Given a bold word, a formula and a picture among them, in the look %s on a page %i px wide, Then the step is as one with its words in a paragraph',
    async (look, width) => {
      const words = `Mix it <strong>well</strong> with <math><mn>2</mn></math> or ${PICTURE} spoons`;
      const [written, loose] = await Promise.all(
        [`<p>${words}</p>`, words].map(async (body) => {
          const all = stepsOf(await mount(steps(look, [body, '<p>Bake it.</p>']), width));
          const [step] = itemsOf(all) as [HTMLElement];
          expect(step.querySelectorAll('p')).toHaveLength(1);
          return [step, ...step.querySelectorAll('p, strong, math, img')].map((el) => {
            const [at, from] = [rect(el), rect(all)];
            return [el.localName, at.left - from.left, at.top - from.top, at.width, at.height];
          });
        }),
      );
      expect(written).toHaveLength(5);
      expect(loose).toEqual(written);
    },
  );

  it('Given plain words in a strip, Then they are in their card, which is not that of a title alone', async () => {
    const all = stepsOf(await mount(strip(['One', 'Two'], 'What you do.'), 760));
    expect(all.hasAttribute('data-row')).toBe(true);
    for (const step of itemsOf(all)) {
      const words = step.querySelector('p');
      expect(words?.textContent).toBe('What you do.');
      expect(rect(words).height).toBeGreaterThan(0);
      expect(rect(words).top).toBeGreaterThanOrEqual(rect(step).top);
      expect(rect(words).bottom).toBeLessThanOrEqual(rect(step).bottom);
    }
  });

  it('Given a picture before them, Then it is drawn round over them; given one after some, it stays in their line', async () => {
    const all = stepsOf(
      await mount(
        steps('pictures', [`${PICTURE}Mix it <em>well</em>.`, `Mix ${PICTURE} <em>well</em>.`]),
        760,
      ),
    );
    const [opens, holds] = itemsOf(all) as [HTMLElement, HTMLElement];
    const parts = [opens, holds].map((step) => [...step.querySelectorAll<HTMLElement>('p, img')]);
    const [round, words] = parts[0] as [HTMLElement, HTMLElement];
    expect(parts.map((step) => step.map((el) => el.localName))).toEqual([
      ['img', 'p'],
      ['p', 'img'],
    ]);
    expect(getComputedStyle(round).borderTopLeftRadius).toBe('50%');
    expect(rect(round).bottom).toBeLessThanOrEqual(rect(words).top);
    const [line, inline] = parts[1] as [HTMLElement, HTMLElement];
    expect(inline.parentElement).toBe(line);
    expect([rect(inline).width, rect(inline).height]).toEqual([40, 40]);
  });

  it('Given nothing but spaces between blocks, Then no paragraph is added', async () => {
    const all = stepsOf(await mount(steps('list', ['\n<p>One</p>\n<ul><li>Two</li></ul>\n', '']), 760));
    expect(itemsOf(all).map((step) => step.querySelectorAll('p').length)).toEqual([1, 0]);
  });
});

describe('the room of steps', () => {
  it('Given room for every title in one line, Then the boxes are equal, but one that needs more gets it from the others', () => {
    const least = [40, 40, 40];
    expect(shares(300, least, [50, 60, 70])).toEqual([100, 100, 100]);
    expect(shares(300, least, [140, 50, 50])).toEqual([140, 80, 80]);
    expect(shares(300, least, [140, 85, 60])).toEqual([140, 85, 75]);
  });

  it('Given less room, Then each box has its longest word and a part of the rest by what its text wants, and no row where the words do not fit', () => {
    expect(shares(300, [100, 50, 50], [300, 50, 150])).toEqual([100 + 200 / 3, 50, 50 + 100 / 3]);
    expect(shares(300, [100, 100, 100], [300, 150, 150])).toEqual([100, 100, 100]);
    expect(shares(300, [140, 90, 80], [140, 90, 80])).toBeNull();
  });

  it('Given a width that changes, Then the look follows it, there and back', async () => {
    for (const name of ['gap-steps-strip', 'gap-steps-pictures-polish']) {
      const player = await mount(viewOf(name), 760);
      const steps = stepsOf(player);
      expect(steps.hasAttribute('data-row')).toBe(true);
      player.style.inlineSize = '360px';
      await expect.poll(() => steps.hasAttribute('data-row')).toBe(false);
      expect(steps.outerHTML).not.toContain('style=');
      player.style.inlineSize = '760px';
      await expect.poll(() => steps.hasAttribute('data-row')).toBe(true);
    }
  });

  it('Given faces that load late, Then the titles of a strip are placed again', async () => {
    const steps = stepsOf(await mount(strip(['Plan', 'Do', 'Check']), 760));
    const title = titlesOf(steps)[0] as HTMLElement;
    const width = rect(title).width;
    (title.lastChild as Text).data = 'Counterrevolutionaries-and-others';
    document.fonts.dispatchEvent(new Event('loadingdone'));
    await frames();
    expect(rect(title).width).toBeGreaterThan(width + 20);
    expect(title.scrollWidth).toBeLessThanOrEqual(title.clientWidth + 1);
  });

  it('Given a page hidden at first, Then its steps are laid out when it shows', async () => {
    const view = `<astl-doc format="1" lang="en" dir="ltr"><astl-page id="kpageaaaaaaaaaaaaa"><p>One.</p></astl-page><astl-page id="kpagebbbbbbbbbbbbb">${/<astl-steps.*<\/astl-steps>/s.exec(strip(['Plan', 'Do']))?.[0]}</astl-page></astl-doc>`;
    const player = await mount(view, 760);
    const steps = stepsOf(player);
    expect(steps.hasAttribute('data-row')).toBe(false);
    player.goTo(1);
    await expect.poll(() => steps.hasAttribute('data-row')).toBe(true);
  });
});

describe('steps in every theme', () => {
  it('Given high contrast, Then numbers have a line and no fill, boxes a border, and the strip is in the text colour', async () => {
    const list = stepsOf(await mount(viewOf('gap-steps-list'), 760, { theme: 'hc' }));
    const number = before(itemsOf(list)[0] as HTMLElement);
    expect([number.color, number.backgroundColor]).toEqual(['rgb(0, 0, 0)', 'rgb(255, 255, 255)']);
    expect(number.boxShadow).toContain('inset');
    expect(getComputedStyle(materialsOf(list)).borderTopColor).toBe('rgb(0, 0, 0)');
    const strips = stepsOf(await mount(viewOf('gap-steps-strip'), 760, { theme: 'hc' }));
    for (const title of titlesOf(strips)) {
      expect(getComputedStyle(title).backgroundColor).toBe('rgb(0, 0, 0)');
      expect(getComputedStyle(title).color).toBe('rgb(255, 255, 255)');
    }
    expect(getComputedStyle(itemsOf(strips)[0] as HTMLElement).borderTopColor).toBe('rgb(0, 0, 0)');
  });

  it('Given forced colours, Then the numbers, the lines, the arrows and the strip keep a fill of their own', async () => {
    await cdp().send('Emulation.setEmulatedMedia', {
      features: [{ name: 'forced-colors', value: 'active' }],
    });
    for (const name of ['gap-steps-list', 'gap-steps-pictures-polish', 'gap-steps-strip']) {
      const steps = stepsOf(await mount(viewOf(name), 760));
      const ink = getComputedStyle(steps).color;
      const surface = getComputedStyle(canvas(playerOf(steps))).backgroundColor;
      expect(ink).not.toBe(surface);
      const [step] = itemsOf(steps) as [HTMLElement];
      expect([before(step).backgroundColor, before(step).color]).toEqual([ink, surface]);
      if (name === 'gap-steps-strip') {
        const title = getComputedStyle(titlesOf(steps)[0] as HTMLElement);
        expect([title.backgroundColor, title.color]).toEqual([ink, surface]);
      } else expect(after(step).backgroundColor).toBe(ink);
    }
  });

  it('Given each look on a wide page and a phone, Then axe finds nothing serious', async () => {
    for (const name of [
      'gap-steps-list',
      'gap-steps-pictures-polish',
      'gap-steps-strip',
      'choice-steps-in-box',
    ]) {
      for (const width of [760, 360]) {
        const player = await mount(viewOf(name), width);
        await expectNoSeriousViolations(player);
        document.body.replaceChildren();
      }
    }
  });
});
