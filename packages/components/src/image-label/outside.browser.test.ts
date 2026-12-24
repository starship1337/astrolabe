/**
 * `<astl-image-label place="outside">` in a real browser, for what the fixture matrix does not see: where the fields
 * and the lines stand (beside their pins, in another text direction, on a scaled page, on a side longer than the
 * picture, once solutions push them), the list on a phone, the focus and the accessibility tree. The brief's Gherkin
 * scenarios are marked.
 */
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { cdp, page, userEvent } from 'vitest/browser';
import {
  deepActiveElement,
  elementContext,
  expectNoSeriousViolations,
  installTokens,
} from '../../../player/src/testing/index.js';
import { centre, click, type Point } from '../testing/pointer.js';
import { ImageLabelElement, imageLabelElement } from './element.js';

type Pin = readonly [id: string, x: number, y: number, side?: 'left' | 'right'];

/** Three pins a side, each with the room to stand at its pin's height; one goes right of itself, one by its `side`. */
const PLANT: readonly Pin[] = [
  ['petal', 37.5, 18.6],
  ['soil', 84.1, 78.6],
  ['root', 37.5, 86.2],
  ['stem', 49.7, 50.5, 'right'],
  ['leaf', 31.8, 47.6],
  ['bud', 68.2, 25.7],
];
/** Six on the left of a low picture, more than its height holds. */
const CROWD: readonly Pin[] = [
  ['bars', 59, 22.4, 'left'],
  ['saddle', 35.4, 27.5],
  ['rack', 18.8, 40],
  ['frame', 31.2, 50.3],
  ['chain', 40.8, 73.8],
  ['tyre', 9.2, 74.4],
  ['lamp', 76, 31.2],
];

interface Options {
  readonly pins?: readonly Pin[];
  /** The picture's width and height. */
  readonly size?: readonly [width: number, height: number];
  readonly width?: number;
  readonly dir?: 'ltr' | 'rtl';
  readonly hidden?: boolean;
}

beforeAll(async () => {
  if (!customElements.get('astl-image-label')) customElements.define('astl-image-label', ImageLabelElement);
  await page.viewport(1100, 1400);
});

afterEach(async () => {
  document.body.replaceChildren();
  await cdp().send('Emulation.setEmulatedMedia', { features: [] });
});

/** Until the sizes that the element follows have told it, and it has moved what they move. */
const frames = async (count = 4) => {
  for (let i = 0; i < count; i++) await new Promise((resolve) => requestAnimationFrame(resolve));
};

async function mount(options: Options = {}) {
  installTokens();
  const [width, height] = options.size ?? [352, 420];
  const container = document.createElement('div');
  container.className = 'astl-test-canvas astl-theme';
  container.dataset.theme = 'light';
  container.lang = 'en';
  container.dir = options.dir ?? 'ltr';
  container.hidden = options.hidden ?? false;
  container.style.inlineSize = `${options.width ?? 740}px`;
  container.innerHTML = `<astl-image-label id="parts" place="outside" width="${width}" height="${height}" alt="A drawing">
    <astl-prompt>Name the parts.</astl-prompt>
    ${(options.pins ?? PLANT)
      .map(
        ([id, x, y, side]) =>
          `<astl-image-label-pin id="${id}" x="${x}" y="${y}"${side ? ` side="${side}"` : ''}></astl-image-label-pin>`,
      )
      .join('')}
  </astl-image-label>`;
  document.body.append(container);
  const element = container.querySelector('astl-image-label') as ImageLabelElement;
  element.attach(
    elementContext([imageLabelElement], 'astl-image-label', { locale: 'en', number: 0, seed: null }),
  );
  await element.updateComplete;
  await frames();
  const root = element.shadowRoot as ShadowRoot;
  const all = <E extends Element>(selector: string) => [...root.querySelectorAll<E>(selector)];
  return {
    container,
    element,
    picture: () => (root.querySelector('.picture') as HTMLElement).getBoundingClientRect(),
    fields: () => all<HTMLInputElement>('input'),
    field: (id: string) => root.querySelector(`input[data-pin="${id}"]`) as HTMLInputElement,
    pins: () => all<HTMLElement>('[part~="pin"]'),
    pin: (id: string) => root.querySelector(`[part~="pin"][data-pin="${id}"]`) as HTMLElement,
    lines: () => all<SVGLineElement>('[part~="line"]'),
    numbers: () => all<HTMLElement>('.number').filter((el) => el.getClientRects().length > 0),
    hint: () => root.querySelector('.hint')?.textContent?.trim(),
  };
}
type Mounted = Awaited<ReturnType<typeof mount>>;

/** A line's two ends on the page: at its field, and at its pin. */
function ends(line: SVGLineElement): readonly [field: Point, pin: Point] {
  const box = (line.ownerSVGElement as SVGSVGElement).getBoundingClientRect();
  const mirrored = line.ownerSVGElement?.dataset.side === 'right';
  // The layer has no viewBox: its unit is the element's own pixel, a percent is of its box.
  const scale = box.width / Number.parseFloat(getComputedStyle(line.ownerSVGElement as Element).width);
  const at = (x: number, y: number): Point => ({
    x: mirrored ? box.right - x * scale : box.left + x * scale,
    y: box.top + y * scale,
  });
  const value = (name: 'x1' | 'y1' | 'x2' | 'y2') => line[name].baseVal.value;
  return [at(value('x1'), value('y1')), at(value('x2'), value('y2'))];
}

/** Every field stands beside the picture, on its side, and its line runs from its middle to the pin's place. */
function expectJoined(m: Mounted, sides: Readonly<Record<string, 'left' | 'right'>>, scale = 1): void {
  const picture = m.picture();
  expect(m.lines()).toHaveLength(m.fields().length);
  for (const field of m.fields()) {
    const id = field.dataset.pin ?? '';
    const box = field.getBoundingClientRect();
    const left = sides[id] === 'left';
    expect(left ? picture.left - box.right : box.left - picture.right, `${id}: beside`).toBeGreaterThan(0);
    const line = m.lines().filter((one) => one.dataset.pin === id);
    expect(line, `${id}: one line`).toHaveLength(1);
    const [start, end] = ends(line[0] as SVGLineElement);
    // From just off the field, at its middle.
    expect(left ? start.x - box.right : box.left - start.x, `${id}: gap`).toBeCloseTo(4 * scale, 0);
    expect(Math.abs(start.y - (box.top + box.height / 2)), `${id}: middle`).toBeLessThan(1);
    // To its place on the picture, which its dot covers.
    const source = m.element.querySelector(`#${id}`) as Element;
    const place = {
      x: picture.left + (picture.width * Number(source.getAttribute('x'))) / 100,
      y: picture.top + (picture.height * Number(source.getAttribute('y'))) / 100,
    };
    const dot = centre(m.pin(id));
    for (const [what, point] of [
      ['line', end],
      ['dot', dot],
    ] as const)
      expect(Math.hypot(point.x - place.x, point.y - place.y), `${id}: ${what} on its place`).toBeLessThan(1);
  }
}

/** The lines cross nowhere, and no field covers another. */
function expectApart(m: Mounted): void {
  const lines = m.lines().map(ends);
  const turn = (a: Point, b: Point, c: Point) =>
    Math.sign((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x));
  const crossing = lines.flatMap(([a, b], i) =>
    lines.slice(i + 1).filter(([c, d]) => turn(a, b, c) !== turn(a, b, d) && turn(c, d, a) !== turn(c, d, b)),
  );
  expect(crossing).toEqual([]);
  const boxes = m.fields().map((field) => (field.closest('li') as HTMLElement).getBoundingClientRect());
  for (const [i, a] of boxes.entries())
    for (const b of boxes.slice(i + 1))
      expect(a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top).toBe(true);
}

const SIDES = {
  petal: 'left',
  leaf: 'left',
  root: 'left',
  bud: 'right',
  stem: 'right',
  soil: 'right',
} as const;

describe('Gherkin: fields around a picture', () => {
  it('Given place outside and six pins, Then six fields stand beside the picture, each joined to its point', async () => {
    const m = await mount();
    expect(m.fields()).toHaveLength(6);
    expectJoined(m, SIDES);
    expectApart(m);
    // Where each has the room, its line is level.
    for (const line of m.lines()) {
      const [start, end] = ends(line);
      expect(Math.abs(start.y - end.y), line.dataset.pin).toBeLessThan(1);
    }
    // The lines tell what the numbers do elsewhere.
    expect([m.numbers().length, m.pins().map((pin) => pin.textContent?.trim())]).toEqual([
      0,
      Array(6).fill(''),
    ]);
    expect(m.hint()).toBe('Write the name at each line.');
  });

  it('Then Tab goes down the left side, then down the right, and the names count along', async () => {
    const m = await mount();
    const order = ['petal', 'leaf', 'root', 'bud', 'stem', 'soil'];
    m.fields()[0]?.focus();
    for (const [i, id] of order.entries()) {
      expect(deepActiveElement(), id).toBe(m.field(id));
      expect(m.field(id).getAttribute('aria-label')).toBe(`Pin ${i + 1}`);
      await userEvent.tab();
    }
  });

  it('When a field has the focus, Then its pin and its line stand out; a press by a pin focuses its field', async () => {
    const m = await mount();
    const width = (id: string) =>
      Number.parseFloat(
        getComputedStyle(m.lines().find((line) => line.dataset.pin === id) as Element).strokeWidth,
      );
    m.field('leaf').focus();
    await m.element.updateComplete;
    const active = () => [
      m.pins().flatMap((pin) => (pin.hasAttribute('data-active') ? pin.dataset.pin : [])),
      m.lines().flatMap((line) => (line.hasAttribute('data-active') ? line.dataset.pin : [])),
    ];
    expect(active()).toEqual([['leaf'], ['leaf']]);
    expect(width('leaf')).toBeGreaterThan(width('stem'));
    await click(centre(m.pin('soil'), 9, 5));
    await m.element.updateComplete;
    expect(deepActiveElement()).toBe(m.field('soil'));
    expect(active()).toEqual([['soil'], ['soil']]);
  });
});

describe('Gherkin: a phone', () => {
  it('Given 320 px, Then the fields list under the picture with the numbers of numbered markers', async () => {
    const m = await mount({ width: 320 });
    const bottom = m.picture().bottom;
    const boxes = m.fields().map((field) => field.getBoundingClientRect());
    for (const [i, box] of boxes.entries())
      expect(box.top).toBeGreaterThan(i === 0 ? bottom : (boxes[i - 1]?.bottom ?? 0));
    expect(m.lines()).toHaveLength(0);
    const numbers = ['1', '2', '3', '4', '5', '6'];
    expect(m.numbers().map((el) => el.textContent)).toEqual(numbers);
    expect(m.pins().map((pin) => pin.textContent?.trim())).toEqual(numbers);
    expect(m.fields().map((field) => field.dataset.pin)).toEqual(m.pins().map((pin) => pin.dataset.pin));
    expect(m.hint()).toBe('Write the name of each numbered pin.');
  });

  it('keeps what is typed, and the focus, when a turned phone gets the room for the lines, and back', async () => {
    const m = await mount({ width: 400 });
    const field = m.field('stem');
    await userEvent.type(field, 'ste');
    for (const [width, lines] of [
      [740, 6],
      [400, 0],
    ] as const) {
      m.container.style.inlineSize = `${width}px`;
      await frames();
      expect(m.lines()).toHaveLength(lines);
      expect(deepActiveElement()).toBe(field);
      expect(field.isConnected && field.value).toBe('ste');
      // What moved the fields around the picture leaves none of it behind in the list.
      if (lines === 0)
        expect(m.fields().map((one) => one.closest('li')?.style.marginBlockStart)).toEqual(Array(6).fill(''));
      else expectJoined(m, SIDES);
    }
  });
});

describe('where the fields and the lines stand', () => {
  it('takes less room for fields on one side only', async () => {
    const one: readonly Pin[] = [
      ['crust', 60, 16],
      ['mantle', 64, 34],
    ];
    const m = await mount({ pins: one, width: 600 });
    expectJoined(m, { crust: 'right', mantle: 'right' });
    expect((await mount({ width: 600 })).lines()).toHaveLength(0);
  });

  it('keeps more fields than the picture is high apart, the picture in their middle, and their lines uncrossed', async () => {
    const m = await mount({ pins: CROWD, size: [480, 320] });
    const sides = {
      ...Object.fromEntries(CROWD.map(([id]) => [id, 'left'] as const)),
      lamp: 'right' as const,
    };
    const expectMiddle = () => {
      expectJoined(m, sides);
      expectApart(m);
      const items = m
        .fields()
        .slice(0, -1)
        .map((field) => field.closest('li') as HTMLElement);
      const top = items[0]?.getBoundingClientRect().top ?? 0;
      const bottom = items.at(-1)?.getBoundingClientRect().bottom ?? 0;
      expect(bottom - top).toBeGreaterThan(m.picture().height);
      expect(
        Math.abs(centre(m.pins()[0]?.closest('.picture') as Element).y - (top + bottom) / 2),
      ).toBeLessThan(1);
    };
    expectMiddle();
    // Tab goes by the fields, not by the pins: the last two trade places, so that their lines do not cross.
    expect(m.fields().map((field) => field.dataset.pin)).toEqual([
      'bars',
      'saddle',
      'rack',
      'frame',
      'tyre',
      'chain',
      'lamp',
    ]);
    m.element.feedback = {
      group: 'incorrect',
      slots: { chain: 'incorrect', tyre: 'incorrect', rack: 'correct' },
    };
    m.element.solution = { chain: 'chain', tyre: 'tyre', bars: 'handlebars' };
    await m.element.updateComplete;
    await frames();
    expect(m.element.shadowRoot?.querySelectorAll('[part~="solution"]')).toHaveLength(3);
    expectMiddle();
  });

  it('keeps the sides of the picture where the text runs from the right', async () => {
    const m = await mount({ dir: 'rtl' });
    expectJoined(m, SIDES);
    expect(m.fields()[0]?.dataset.pin).toBe('petal');
  });

  it('joins them on a page shown at a scale, and on one that was hidden at first', async () => {
    const scaled = await mount();
    scaled.container.style.transform = 'scale(0.5)';
    scaled.container.style.inlineSize = '760px';
    await frames();
    expectJoined(scaled, SIDES, 0.5);
    document.body.replaceChildren();
    const hidden = await mount({ hidden: true });
    hidden.container.hidden = false;
    await frames();
    expectJoined(hidden, SIDES);
  });

  it('shows a side of the picture alone when every pin goes to the other', async () => {
    const m = await mount({ pins: PLANT.map(([id, x, y]) => [id, x, y, 'left']) });
    expectJoined(m, Object.fromEntries(PLANT.map(([id]) => [id, 'left'])));
    expectApart(m);
    // The picture takes the room of the fields that are not there.
    const [picture, layout] = [
      m.picture(),
      m.element.shadowRoot?.querySelector('.layout')?.getBoundingClientRect(),
    ];
    expect(Math.abs(picture.right - (layout?.right ?? 0))).toBeLessThan(1);
  });
});

describe('accessibility', () => {
  it.each([740, 320])('has no serious violation at %d px, at rest and with its verdicts', async (width) => {
    const m = await mount({ width });
    await expectNoSeriousViolations(m.container);
    m.element.setAnswers({ petal: 'petal', leaf: 'root' });
    m.element.disabled = true;
    m.element.feedback = { group: 'partial', slots: { petal: 'correct', leaf: 'incorrect' } };
    m.element.solution = { leaf: 'leaf', root: 'root' };
    await m.element.updateComplete;
    await frames();
    await expectNoSeriousViolations(m.container);
    // Each correct answer says what it is, whether or not the page has the room to show it.
    const solutions = [...(m.element.shadowRoot?.querySelectorAll('[part~="solution"]') ?? [])];
    expect(solutions.map((el) => el.textContent?.replace(/\s+/g, ' ').trim())).toEqual([
      'Correct answer: leaf',
      'Correct answer: root',
    ]);
  });

  it('keeps the lines, the pins and the numbers from assistive technology: the names count the fields', async () => {
    const m = await mount();
    const root = m.element.shadowRoot as ShadowRoot;
    expect(
      [...root.querySelectorAll('svg.lines, svg.halos')].map((el) => el.getAttribute('aria-hidden')),
    ).toEqual(Array(4).fill('true'));
    expect(m.pins().every((pin) => pin.getAttribute('aria-hidden') === 'true')).toBe(true);
    expect(page.getByRole('textbox', { name: 'Pin 4' }).element()).toBe(m.field('bud'));
  });

  it('cuts only the halos at the picture: round corners would cut the lines too in Safari', async () => {
    const m = await mount();
    const look = (layer: 'halos' | 'lines') => {
      const drawing = m.element.shadowRoot?.querySelector(`svg.${layer}`) as Element;
      const { overflow, borderTopLeftRadius } = getComputedStyle(drawing);
      return { overflow, round: borderTopLeftRadius !== '0px' };
    };
    expect(look('halos')).toEqual({ overflow: 'hidden', round: true });
    expect(look('lines')).toEqual({ overflow: 'visible', round: false });
  });

  it('draws the lines and the pins in forced colours, and lifts the active ones by their width too', async () => {
    await cdp().send('Emulation.setEmulatedMedia', {
      features: [{ name: 'forced-colors', value: 'active' }],
    });
    const m = await mount();
    m.field('leaf').focus();
    await m.element.updateComplete;
    const look = (id: string) => {
      const line = getComputedStyle(m.lines().find((one) => one.dataset.pin === id) as Element);
      return { line: line.stroke, width: line.strokeWidth, pin: getComputedStyle(m.pin(id)).backgroundColor };
    };
    const probe = document.createElement('i');
    document.body.append(probe);
    const system = (color: string) => {
      probe.style.color = color;
      return getComputedStyle(probe).color;
    };
    expect(look('stem')).toEqual({ line: system('CanvasText'), width: '2px', pin: system('CanvasText') });
    expect(look('leaf')).toEqual({ line: system('Highlight'), width: '4px', pin: system('Highlight') });
  });
});
