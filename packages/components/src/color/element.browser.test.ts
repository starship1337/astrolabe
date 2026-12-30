/**
 * `<astl-color>` in a real browser, for what the fixture matrix does not see: painting with a pointer and with touch,
 * areas that lie on one another (by what shows on the screen), the arrow keys round a circle and along a rectangle,
 * also on a right-to-left page, the ring of the focus, names, descriptions and what is announced; the patterns, which
 * stand alone in high contrast and in forced colours; a hundred parts on a phone; and the student's scenarios in a
 * player.
 */
import { type Answers, type ChangeDetail, PlayerEvent } from '@astl/core';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { cdp, page, userEvent } from 'vitest/browser';
import {
  elementContext,
  expectNoOverflow,
  expectNoSeriousViolations,
  installTokens,
  questionCheck,
} from '../../../player/src/testing/index.js';
import { press } from '../matrix/testing/keyboard.js';
import { mountPlayer, settle } from '../matrix/testing/player.js';
import { type FixtureModel, fixtureModels } from '../testing/models.js';
import { centre, click, type Point, tap } from '../testing/pointer.js';
import { ColorElement, colorElement } from './element.js';
import { colorManifest } from './manifest.js';

const models = (await fixtureModels()).filter((m) => m.name.startsWith('color-'));
const byName = (name: string) => models.find((m) => m.name === name) as FixtureModel;

beforeAll(async () => {
  if (!customElements.get(colorManifest.tag)) customElements.define(colorManifest.tag, ColorElement);
  await page.viewport(1100, 1200);
});

afterEach(async () => {
  document.body.replaceChildren();
  await cdp().send('Emulation.setEmulatedMedia', { features: [] });
});

interface Mounted {
  readonly element: ColorElement;
  readonly root: ShadowRoot;
  readonly container: HTMLElement;
  readonly start: HTMLButtonElement;
  readonly changes: Answers[];
  readonly announced: string[];
}

interface Options {
  readonly locale?: string;
  readonly width?: number;
  readonly theme?: 'light' | 'dark' | 'hc';
  readonly dir?: 'ltr' | 'rtl';
  readonly disabled?: boolean;
}

/** The fixture's colouring in a `width` px canvas, attached like a player does, after a button (keys start there). */
async function mount(name: string, options: Options = {}): Promise<Mounted> {
  installTokens();
  const model = byName(name);
  const template = document.createElement('template');
  template.innerHTML = model.view;
  const source = template.content.querySelector(colorManifest.tag) as Element;
  const element = document.importNode(source, true) as ColorElement;
  customElements.upgrade(element);
  const announced: string[] = [];
  const context = { locale: options.locale ?? 'en', number: 0, seed: null };
  element.attach(elementContext([colorElement], colorManifest.tag, context, announced));
  element.disabled = options.disabled ?? false;
  const changes: Answers[] = [];
  element.addEventListener(PlayerEvent.change, (e) =>
    changes.push((e as CustomEvent<ChangeDetail>).detail.answers),
  );
  const container = document.createElement('div');
  container.className = 'astl-test-canvas astl-theme';
  container.dataset.theme = options.theme ?? 'light';
  container.dir = options.dir ?? 'ltr';
  container.lang = model.metadata.lang;
  container.style.inlineSize = `${options.width ?? 600}px`;
  container.append(element);
  const start = document.createElement('button');
  start.textContent = 'start';
  document.body.append(start, container);
  const m = { element, root: element.shadowRoot as ShadowRoot, container, start, changes, announced };
  await settled(m);
  return m;
}

const settled = async ({ element }: Pick<Mounted, 'element'>) => {
  await element.updateComplete;
  await new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));
};
const areas = (m: Pick<Mounted, 'root'>) => [...m.root.querySelectorAll<SVGPathElement>('[part~="area"]')];
const nameOf = (el: Element | null | undefined) => el?.getAttribute('aria-label') ?? null;
const area = (m: Pick<Mounted, 'root'>, name: string) =>
  areas(m).find((path) => nameOf(path) === name) as SVGPathElement;
/** The part the focus is on, by its name. */
const at = (m: Pick<Mounted, 'root'>) => nameOf(m.root.activeElement);
const swatch = (m: Pick<Mounted, 'root'>, name: string) =>
  [...m.root.querySelectorAll<HTMLElement>('[part~="swatch"]')].find(
    (el) => el.querySelector('.name')?.textContent === name,
  ) as HTMLElement;
/** What describes a part to a screen reader: its colour, then its verdict. */
const about = (m: Pick<Mounted, 'root'>, el: Element) =>
  (el.getAttribute('aria-describedby') ?? '')
    .split(' ')
    .filter((id) => id !== '')
    .map((id) => m.root.getElementById(id)?.textContent?.trim())
    .join(', ');
/** The parts that say they are painted, each with its colour. */
const painted = (m: Pick<Mounted, 'root'>) =>
  Object.fromEntries(
    areas(m).flatMap((path) =>
      path.getAttribute('aria-pressed') === 'true' ? [[nameOf(path), about(m, path)]] : [],
    ),
  );
/** The view's id of the colour `color`, or of the area called `label`. */
const colorId = (m: Mounted, color: string) =>
  m.element.querySelector(`astl-color-swatch[color="${color}"]`)?.id as string;
const areaId = (m: Mounted, label: string) =>
  m.element.querySelector(`astl-color-region[label="${label}"]`)?.id as string;

type Rgb = readonly [number, number, number];
/** The pixels of a square of `side` px round `point`, as they show: a pattern repeats every 14 px. */
async function pixels(m: Pick<Mounted, 'container'>, point: Point, side = 14): Promise<Rgb[]> {
  const png = await page.elementLocator(m.container).screenshot({ base64: true, save: false });
  const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${png}`)).blob());
  const context = new OffscreenCanvas(image.width, image.height).getContext(
    '2d',
  ) as OffscreenCanvasRenderingContext2D;
  context.drawImage(image, 0, 0);
  const box = m.container.getBoundingClientRect();
  const [x, y] = [Math.round(point.x - box.x - side / 2), Math.round(point.y - box.y - side / 2)];
  const { data } = context.getImageData(x, y, side, side);
  return Array.from(
    { length: side * side },
    (_, i): Rgb => [data[4 * i] ?? 0, data[4 * i + 1] ?? 0, data[4 * i + 2] ?? 0],
  );
}
const WHITE: Rgb = [255, 255, 255];
const same = (a: Rgb, b: Rgb) => a.every((level, i) => Math.abs(level - (b[i] ?? 0)) < 3);
const shareOf = (all: readonly Rgb[], colour: Rgb) => all.filter((p) => same(p, colour)).length / all.length;

const forcedColors = (scheme: 'light' | 'dark') =>
  cdp().send('Emulation.setEmulatedMedia', {
    features: [
      { name: 'forced-colors', value: 'active' },
      { name: 'prefers-color-scheme', value: scheme },
    ],
  });

describe('painting with a pointer', () => {
  it('[student] Given a circle and one colour, When a part is pressed, Then it is painted, and pressed again it is clear', async () => {
    const m = await mount('color-circle');
    const blue = colorId(m, 'blue');
    await click(centre(area(m, 'Part 2')));
    await tap(centre(area(m, 'Part 5')));
    await settled(m);
    expect(painted(m)).toEqual({ 'Part 2': 'blue', 'Part 5': 'blue' });
    await tap(centre(area(m, 'Part 2')));
    await settled(m);
    expect(painted(m)).toEqual({ 'Part 5': 'blue' });
    expect(m.changes).toEqual([{ [blue]: '2' }, { [blue]: '2 5' }, { [blue]: '5' }]);
    expect(m.element.getAnswers()).toEqual({ [blue]: '5' });
  });

  it('[student] Given several colours, When another one is chosen, Then a painted part takes it, and both colours count their parts anew', async () => {
    const m = await mount('color-two-colours');
    const [green, red] = [colorId(m, 'green'), colorId(m, 'red')];
    // The first colour is held from the start: a press paints at once.
    await click(centre(area(m, 'Part 1')));
    await click(centre(area(m, 'Part 2')));
    await click(centre(swatch(m, 'red')));
    await settled(m);
    expect(m.root.querySelectorAll('[data-held]')).toHaveLength(1);
    expect(swatch(m, 'red').matches('[data-held]:has(input:checked)')).toBe(true);
    await click(centre(area(m, 'Part 2')));
    await settled(m);
    expect(painted(m)).toEqual({ 'Part 1': 'green', 'Part 2': 'red' });
    expect(m.changes).toEqual([{ [green]: '1' }, { [green]: '1 2' }, { [red]: '2', [green]: '1' }]);
    expect(m.element.units()).toEqual({ answered: 1, total: 1 });
  });

  it('[student] Given an area on another, Then a press paints the one that shows there, and each shows its own colour or none', async () => {
    const m = await mount('color-robot', { locale: 'pl' });
    const [body, button] = [area(m, 'Tułów'), area(m, 'Guzik')];
    const beside = centre(body, -60, 0);
    await click(centre(swatch(m, 'czworokąty')));
    await click(beside);
    await settled(m);
    expect(painted(m)).toEqual({ Tułów: 'czworokąty' });
    // Blue beside the button, and the button white: the paint of the body does not cover it.
    const blue = await pixels(m, beside);
    expect(shareOf(blue, WHITE)).toBe(0);
    expect(blue.every(([r, , b]) => b > r + 40)).toBe(true);
    expect(shareOf(await pixels(m, centre(button)), WHITE)).toBe(1);

    await click(centre(swatch(m, 'trójkąty')));
    // The middle of the body is under the button.
    await click(centre(body));
    await settled(m);
    expect(painted(m)).toEqual({ Tułów: 'czworokąty', Guzik: 'trójkąty' });
    expect((await pixels(m, centre(button))).every(([r, , b]) => r > b + 40)).toBe(true);
  });

  it('[screen reader student] Given an area on another, When the one below is activated by its name, Then that one is painted', async () => {
    const m = await mount('color-robot', { locale: 'pl' });
    const body = area(m, 'Tułów');
    const { x, y } = centre(body);
    // A click a screen reader sends: in the middle of what it reads, with no press before it.
    body.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: x, clientY: y }));
    await settled(m);
    expect(Object.keys(painted(m))).toEqual(['Tułów']);
  });

  it('takes a press on a polygon only on its shape, not in the corners of its box', async () => {
    const m = await mount('color-robot', { locale: 'pl' });
    const hat = area(m, 'Czapka').getBoundingClientRect();
    await click({ x: hat.x + 4, y: hat.y + 4 });
    await settled(m);
    expect(painted(m)).toEqual({});
  });

  it('locked, takes no press and no key, holds no colour and keeps what is painted', async () => {
    const m = await mount('color-two-colours', { disabled: true });
    m.element.setAnswers({ [colorId(m, 'red')]: '3' });
    await settled(m);
    await click(centre(area(m, 'Part 1')));
    await click(centre(area(m, 'Part 3')));
    m.start.focus();
    await press(['Tab', 'Space']);
    await settled(m);
    expect(painted(m)).toEqual({ 'Part 3': 'red' });
    expect(m.changes).toEqual([]);
    expect(m.root.querySelectorAll('input, [tabindex], [data-held]')).toHaveLength(0);
    expect(m.root.querySelector('[part~="swatches"]')?.getAttribute('role')).toBe('group');
    expect(areas(m).every((path) => path.getAttribute('aria-disabled') === 'true')).toBe(true);
  });
});

describe('the keyboard', () => {
  it('[keyboard student] has a stop for the colours and one for the drawing; Space or Enter paints, held down only once', async () => {
    const m = await mount('color-two-colours');
    m.start.focus();
    await press(['Tab', 'ArrowDown', 'Tab']);
    await settled(m);
    expect(at(m)).toBe('Part 1');
    await press(['Space', 'ArrowRight', 'Enter']);
    await settled(m);
    expect(painted(m)).toEqual({ 'Part 1': 'red', 'Part 2': 'red' });
    // A key held down repeats: it clears the part, and does not paint it again.
    for (const repeat of [false, true])
      m.root.activeElement?.dispatchEvent(
        new KeyboardEvent('keydown', { key: ' ', repeat, bubbles: true, cancelable: true }),
      );
    await settled(m);
    expect(painted(m)).toEqual({ 'Part 1': 'red' });
    await press(['Tab']);
    expect(m.root.activeElement).toBeNull();
  });

  it('[keyboard student] goes round a circle with the arrow keys, and to its first and last part with Home and End', async () => {
    const m = await mount('color-circle');
    m.start.focus();
    const walk: (string | null)[] = [];
    for (const key of ['Tab', 'ArrowRight', 'ArrowDown', 'ArrowLeft', 'End', 'ArrowUp', 'Home'] as const) {
      await press([key]);
      await settled(m);
      walk.push(at(m));
    }
    expect(walk).toEqual(['Part 1', 'Part 2', 'Part 3', 'Part 2', 'Part 8', 'Part 7', 'Part 1']);
  });

  it('[keyboard student] moves along the rows and columns of a rectangle, never past its edges', async () => {
    const m = await mount('color-two-colours');
    area(m, 'Part 1').focus();
    const walk: (string | null)[] = [];
    for (const key of ['ArrowDown', 'ArrowDown', 'End', 'ArrowRight', 'ArrowUp', 'Home'] as const) {
      await press([key]);
      await settled(m);
      walk.push(at(m));
    }
    expect(walk).toEqual(['Part 5', 'Part 5', 'Part 8', 'Part 8', 'Part 4', 'Part 1']);
    await userEvent.keyboard('{Control>}{End}{/Control}');
    await settled(m);
    expect(at(m)).toBe('Part 8');
  });

  it('never mirrors the drawing on a right-to-left page: the right arrow key goes to the right', async () => {
    const m = await mount('color-two-colours', { dir: 'rtl' });
    const x = (name: string) => centre(area(m, name)).x;
    expect(x('Part 1')).toBeLessThan(x('Part 2'));
    area(m, 'Part 1').focus();
    await press(['ArrowRight']);
    await settled(m);
    expect(at(m)).toBe('Part 2');
  });

  it('draws the ring round the shape that has the focus, for the keyboard and not for a press', async () => {
    const m = await mount('color-robot', { locale: 'pl' });
    const ring = () => m.root.querySelector('.ring') as SVGPathElement;
    expect(getComputedStyle(ring()).display).toBe('none');
    m.start.focus();
    await press(['Tab', 'Tab', 'ArrowRight']);
    await settled(m);
    const focused = m.root.activeElement as SVGPathElement;
    expect(getComputedStyle(ring()).display).not.toBe('none');
    expect(ring().getAttribute('d')).toBe(focused.getAttribute('d'));
    expect(Number.parseFloat(getComputedStyle(ring()).strokeWidth)).toBeGreaterThanOrEqual(3);
    // No box of the browser's own round it.
    expect(getComputedStyle(focused).outlineColor).toBe('rgba(0, 0, 0, 0)');
    await click(centre(area(m, 'Czapka')));
    await settled(m);
    expect(at(m)).toBe('Czapka');
    expect(getComputedStyle(ring()).display).toBe('none');
  });
});

describe('names and what is said', () => {
  it('names the drawing by its shape and parts in the UI language, a picture by its alt text and areas by their labels', async () => {
    const circle = await mount('color-circle');
    expect(page.getByRole('group', { name: 'A circle in 8 equal parts' }).element()).toBe(
      circle.root.querySelector('[part~="drawing"]'),
    );
    // One colour: nothing to choose, only its name.
    expect(circle.root.querySelector('input')).toBeNull();
    expect(circle.root.querySelector('[part~="swatches"]')?.textContent?.trim()).toBe('blue');
    document.body.replaceChildren();

    const rect = await mount('color-two-colours', { locale: 'pl' });
    const name = 'Prostokąt podzielony na 8 równych części, po 4 w rzędzie';
    expect(page.getByRole('group', { name }).element()).toBe(rect.root.querySelector('[part~="drawing"]'));
    expect(page.getByRole('radiogroup', { name: 'Kolor' }).getByRole('radio').elements()).toHaveLength(3);
    expect(page.getByRole('radio', { name: 'zielony' }).element()).toBe(
      swatch(rect, 'zielony').querySelector('input'),
    );
    document.body.replaceChildren();

    const picture = await mount('color-regions');
    const alt = 'Outlines of a tree, a fish, a house and a ball';
    expect(page.getByRole('group', { name: alt }).element()).toBe(
      picture.root.querySelector('[part~="picture"]'),
    );
    // In reading order of their centres, whatever the order of the source.
    expect(areas(picture).map(nameOf)).toEqual(['The tree', 'The fish', 'The ball', 'The house']);
    await expectNoSeriousViolations(picture.container);
  });

  it('describes a painted part by its colour, in the language of its name', async () => {
    const m = await mount('color-names', { locale: 'en' });
    m.element.setAnswers({ [colorId(m, 'blue')]: '2 4' });
    await settled(m);
    expect(page.getByRole('button', { name: 'Part 4' }).element().getAttribute('aria-pressed')).toBe('true');
    expect(about(m, area(m, 'Part 4'))).toBe('ptaki');
    expect(swatch(m, 'ptaki').querySelector('.name')?.getAttribute('lang')).toBe('pl');
    expect(area(m, 'Part 4').getAttribute('lang')).toBe('en');
  });

  it('[screen reader student] hears the colour of what is painted, in a shape how many parts have it now, and what is cleared', async () => {
    const shape = await mount('color-two-colours');
    await click(centre(area(shape, 'Part 1')));
    await click(centre(area(shape, 'Part 7')));
    await click(centre(area(shape, 'Part 1')));
    await settled(shape);
    expect(shape.announced).toEqual([
      'Part 1: green. Parts in this colour: 1',
      'Part 7: green. Parts in this colour: 2',
      'Part 1: no colour',
    ]);
    document.body.replaceChildren();
    const picture = await mount('color-regions');
    await click(centre(area(picture, 'The tree')));
    expect(picture.announced).toEqual(['The tree: green']);
  });

  it('takes answers as they are kept, less what it cannot show: no such colour or part, a part in two colours', async () => {
    const shape = await mount('color-two-colours');
    const [green, red] = [colorId(shape, 'green'), colorId(shape, 'red')];
    shape.element.setAnswers({ [green]: '1 2 9 x', [red]: '2 3', other: '4' });
    expect(shape.element.getAnswers()).toEqual({ [green]: '1', [red]: '2 3' });
    shape.element.setAnswers({ [red]: '' });
    expect(shape.element.getAnswers()).toEqual({ [green]: '1' });
    document.body.replaceChildren();
    const picture = await mount('color-regions');
    const [tree, fish] = [areaId(picture, 'The tree'), areaId(picture, 'The fish')];
    picture.element.setAnswers({ [tree]: colorId(picture, 'green'), [fish]: 'blue' });
    expect(picture.element.getAnswers()).toEqual({ [tree]: colorId(picture, 'green') });
  });
});

describe('patterns: no colour is told by colour alone', () => {
  it('has one of its own for each of the nine colours', async () => {
    const lines: (string | null)[] = [];
    for (const name of ['color-rainbow', 'color-hundred']) {
      const m = await mount(name);
      lines.push(
        ...[...m.root.querySelectorAll('pattern')].map((p) => p.firstElementChild?.getAttribute('d') ?? null),
      );
      document.body.replaceChildren();
    }
    expect(lines).toHaveLength(9);
    expect(new Set(lines).size).toBe(9);
  });

  it('shows on the crayon in light and dark, and alone on the paper in high contrast', async () => {
    for (const theme of ['light', 'dark', 'hc'] as const) {
      const m = await mount('color-two-colours', { theme });
      m.element.setAnswers({ [colorId(m, 'green')]: '1', [colorId(m, 'red')]: '2' });
      await settled(m);
      const paper = (await pixels(m, centre(area(m, 'Part 8'))))[0] as Rgb;
      for (const part of ['Part 1', 'Part 2']) {
        const shown = await pixels(m, centre(area(m, part)));
        // Two colours at least, the lines and what is between them.
        expect(
          shown.some((p) => !same(p, shown[0] as Rgb)),
          `${theme}, ${part}: a pattern`,
        ).toBe(true);
        const bare = shareOf(shown, paper);
        if (theme === 'hc') expect(bare, `${theme}, ${part}: paper between the lines`).toBeGreaterThan(0.2);
        else expect(bare, `${theme}, ${part}: painted all over`).toBe(0);
      }
      document.body.replaceChildren();
    }
  });

  it.each(['light', 'dark'] as const)(
    'draws them in the text colour of a %s forced palette, on a shape and on a picture',
    async (scheme) => {
      await forcedColors(scheme);
      const shape = await mount('color-two-colours', { theme: scheme });
      const ink = (await inkOf(shape)) as Rgb;
      shape.element.setAnswers({ [colorId(shape, 'green')]: '1', [colorId(shape, 'red')]: '2' });
      await settled(shape);
      for (const part of ['Part 1', 'Part 2'])
        expect(shareOf(await pixels(shape, centre(area(shape, part))), ink), part).toBeGreaterThan(0.1);
      expect(shareOf(await pixels(shape, centre(area(shape, 'Part 8'))), ink)).toBe(0);
      document.body.replaceChildren();
      const picture = await mount('color-regions', { theme: scheme });
      picture.element.setAnswers({ [areaId(picture, 'The tree')]: colorId(picture, 'green') });
      await settled(picture);
      expect(shareOf(await pixels(picture, centre(area(picture, 'The tree'))), ink)).toBeGreaterThan(0.1);
      expect(shareOf(await pixels(picture, centre(area(picture, 'The ball'))), ink)).toBe(0);
    },
  );
});

/** The colour of the text round an element, as the browser gives it. */
async function inkOf(m: Mounted): Promise<Rgb> {
  const [r = 0, g = 0, b = 0] = (getComputedStyle(m.element).color.match(/\d+/g) ?? []).map(Number);
  return [r, g, b];
}

describe('a hundred parts on a phone', () => {
  it('[student with a phone] presses parts of 24 px at least, all in view where ten fit', async () => {
    const m = await mount('color-hundred', { width: 260 });
    expectNoOverflow(m.container);
    const field = m.root.querySelector('.field') as HTMLElement;
    expect(field.scrollWidth).toBeLessThanOrEqual(field.clientWidth);
    for (const path of areas(m)) {
      const { width, height } = path.getBoundingClientRect();
      expect(Math.min(width, height)).toBeGreaterThanOrEqual(23.99);
    }
  });

  it('[keyboard student] scrolls its own box where they do not, each part coming all into view with its ring', async () => {
    const m = await mount('color-hundred', { width: 180 });
    expectNoOverflow(m.container);
    const field = m.root.querySelector('.field') as HTMLElement;
    expect(field.scrollWidth).toBeGreaterThan(field.clientWidth);
    area(m, 'Part 1').focus();
    for (const [key, name] of [
      ['End', 'Part 10'],
      ['Home', 'Part 1'],
    ] as const) {
      await press([key]);
      await settled(m);
      expect(at(m)).toBe(name);
      const part = area(m, name).getBoundingClientRect();
      const box = field.getBoundingClientRect();
      const half =
        Number.parseFloat(getComputedStyle(m.root.querySelector('.ring') as Element).strokeWidth) / 2;
      expect(part.left - half, `${name}, left`).toBeGreaterThanOrEqual(box.left);
      expect(part.right + half, `${name}, right`).toBeLessThanOrEqual(box.right);
    }
  });
});

describe('in a player', () => {
  const inPlayer = async (name: string, locale: 'en' | 'pl' = 'en') => {
    const mounted = await mountPlayer(byName(name), { locale, theme: 'light', width: 768 });
    const element = mounted.root.querySelector(colorManifest.tag) as ColorElement;
    return { mounted, m: { element, root: element.shadowRoot as ShadowRoot } as Mounted };
  };
  const check = async ({ mounted, m }: Awaited<ReturnType<typeof inPlayer>>) => {
    await userEvent.click(questionCheck(mounted.root));
    await vi.waitFor(() => expect(m.element.feedback).not.toBeNull());
    await settle(mounted);
  };
  const result = (m: Mounted) => m.root.querySelector('.group-verdict')?.textContent?.trim();

  it('[student] Given a circle in 8 equal parts and "3/8 blue", When any three parts are painted, Then the answer is correct', async () => {
    for (const parts of [
      ['Part 1', 'Part 2', 'Part 3'],
      ['Part 2', 'Part 5', 'Part 8'],
    ]) {
      const played = await inPlayer('color-circle');
      for (const part of parts) await click(centre(area(played.m, part)));
      await check(played);
      expect(result(played.m), parts.join(', ')).toBe('Correct');
      document.body.replaceChildren();
    }
  });

  it('[student] Given a picture with four areas, green and red, When each is painted and checked, Then each gets its verdict, and a new colour clears its own alone', async () => {
    const played = await inPlayer('color-regions');
    const { m, mounted } = played;
    await click(centre(area(m, 'The tree')));
    await click(centre(area(m, 'The ball')));
    await click(centre(swatch(m, 'red')));
    await click(centre(area(m, 'The fish')));
    await click(centre(area(m, 'The house')));
    await check(played);
    const verdicts = () => Object.fromEntries(areas(m).map((path) => [nameOf(path), about(m, path)]));
    expect(verdicts()).toEqual({
      'The tree': 'green, Correct',
      'The ball': 'green, Not yet',
      'The fish': 'red, Not yet',
      'The house': 'red, Correct',
    });
    expect(result(m)).toBe('Partly correct');
    // An icon and a style of line of its own, not the colour alone.
    const marks = () => [...m.root.querySelectorAll<HTMLElement>('[part~="mark"]')];
    expect(
      marks().map((mark) => [mark.dataset.verdict, getComputedStyle(mark).borderBlockStartStyle]),
    ).toEqual([
      ['correct', 'solid'],
      ['incorrect', 'dashed'],
      ['incorrect', 'dashed'],
      ['correct', 'solid'],
    ]);
    expect(marks().every((mark) => mark.querySelector('.astl-verdict-icon') !== null)).toBe(true);
    await click(centre(area(m, 'The ball')));
    await settle(mounted);
    expect(verdicts()).toMatchObject({ 'The ball': 'red', 'The fish': 'red, Not yet' });
    expect(marks()).toHaveLength(3);
  });

  it('[student] sees by each colour of a shape whether as many parts have it as asked, and one right answer after the hand-in', async () => {
    const played = await inPlayer('color-two-colours');
    const { m, mounted } = played;
    for (const part of ['Part 1', 'Part 2', 'Part 5', 'Part 6']) await click(centre(area(m, part)));
    await click(centre(swatch(m, 'red')));
    for (const part of ['Part 3', 'Part 4']) await click(centre(area(m, part)));
    await check(played);
    const verdict = (color: string) =>
      swatch(m, color).querySelector('.astl-verdict')?.textContent?.trim() ?? null;
    expect(['green', 'red', 'blue'].map(verdict)).toEqual(['Correct', 'Not yet', null]);
    const said = () => m.root.querySelector('[part~="solution"] p')?.textContent?.replace(/\s+/g, ' ').trim();
    expect(said()).toBeUndefined();
    const [green, red] = [colorId(m, 'green'), colorId(m, 'red')];
    m.element.solution = { [green]: '1 2 3 4', [red]: '5' };
    await settle(mounted);
    expect(said()).toBe('One correct answer: green: 4 of 8, red: 1 of 8');
    // Other parts, as many in each colour, are as right: nothing to show.
    m.element.setAnswers({ [red]: '8' });
    await settle(mounted);
    expect(said()).toBeUndefined();
  });
});
