/** The board under a mouse, a stylus and fingers: drawing, picking, moving, stretching, rubbing out, restyling. */
import type { DrawingItem } from '@astl/core/drawing';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import {
  all,
  type BoardHost,
  boardWindow,
  button,
  click,
  drag,
  drawn,
  find,
  finger,
  mountBoard,
  Pointer,
  press,
  taken,
  touch,
} from '../testing/board.js';

beforeAll(() => boardWindow());
afterEach(() => document.body.replaceChildren());

const RECT: DrawingItem = { type: 'rect', at: [100, 100], size: [120, 80] };
const LINE: DrawingItem = { type: 'line', from: [300, 100], to: [400, 100] };
const TEXT: DrawingItem = { type: 'text', at: [300, 200], text: '24 m', size: [47, 26] };

const pressed = (host: BoardHost, name: string): string | null =>
  button(host, name).getAttribute('aria-pressed');
const picked = (host: BoardHost): number => all(host, '.picked').length;

describe('drawing', () => {
  it('starts with the pen: a stroke is one item, reported once it is done', async () => {
    const host = await mountBoard();
    expect(pressed(host, 'Rysuj')).toBe('true');
    const pen = new Pointer(host);
    await pen.down(103, 107);
    await pen.to([104, 107], [133, 121], [171, 163]);
    expect(host.reported, 'nothing until the pen is up').toEqual([]);
    expect(find(host, 'svg.drawing path'), 'and yet it shows').not.toBeNull();
    await pen.up();
    expect(host.reported).toHaveLength(1);
    const [item] = drawn(host);
    expect(item).toMatchObject({ type: 'pen' });
    const { points } = item as DrawingItem & { type: 'pen' };
    // A free hand keeps to no squares.
    expect(points[0]).toEqual([103, 107]);
    expect(points.at(-1)).toEqual([171, 163]);
  });

  it('a press of the pen alone leaves a dot', async () => {
    const host = await mountBoard();
    await click(host, [103, 107]);
    expect(drawn(host)).toEqual([{ type: 'pen', points: [[103, 107]] }]);
  });

  it('lines and shapes keep to the squares, and say how long and how large they are', async () => {
    const host = await mountBoard();
    await press(host, 'Linia');
    const pen = new Pointer(host);
    await pen.down(98, 103);
    await pen.to([99, 103], [203, 97]);
    expect(find(host, '.measure')?.textContent).toBe('5 kratek');
    await pen.up();
    expect(find(host, '.measure')).toBeNull();
    await press(host, 'Prostokąt');
    await pen.down(262, 178);
    await pen.to([261, 178], [198, 102]);
    expect(find(host, '.measure')?.textContent).toBe('3 × 4');
    await pen.up();
    // Drawn from any corner, a shape is where its upper left one is.
    expect(drawn(host)).toEqual([
      { type: 'line', from: [100, 100], to: [200, 100] },
      { type: 'rect', at: [200, 100], size: [60, 80] },
    ]);
  });

  it('a press is where the pointer is, also before the board has measured its new width', async () => {
    const host = await mountBoard();
    await press(host, 'Linia');
    const late: FrameRequestCallback[] = [];
    const frames = vi.spyOn(window, 'requestAnimationFrame').mockImplementation((done) => late.push(done));
    (host.parentElement as HTMLElement).style.setProperty('inline-size', '600px');
    const pen = new Pointer(host);
    // The sheet still shows 900 units on its 600 px: this is 40 px into it.
    await pen.down(60, 60);
    frames.mockRestore();
    for (const done of late) done(performance.now());
    await pen.to([41, 40], [200, 100]);
    await pen.up();
    expect(drawn(host)).toEqual([{ type: 'line', from: [40, 40], to: [200, 100] }]);
  });

  it('Alt lets go of the squares, and plain paper has none', async () => {
    const host = await mountBoard();
    await press(host, 'Strzałka');
    await drag(host, [103, 107], [171, 163], 'Alt');
    expect(drawn(host)).toEqual([{ type: 'arrow', from: [103, 107], to: [171, 163] }]);
    const plain = await mountBoard({ paper: 'plain' });
    await press(plain, 'Linia');
    await drag(plain, [103, 107], [171, 163]);
    expect(drawn(plain)).toEqual([{ type: 'line', from: [103, 107], to: [171, 163] }]);
  });

  it('Shift keeps a line straight and a shape as wide as high', async () => {
    const host = await mountBoard();
    await press(host, 'Linia');
    await drag(host, [100, 100], [240, 108], 'Shift');
    await press(host, 'Koło i elipsa');
    await drag(host, [100, 200], [180, 230], 'Shift');
    expect(drawn(host)).toEqual([
      { type: 'line', from: [100, 100], to: [240, 100] },
      { type: 'ellipse', at: [100, 200], size: [80, 80] },
    ]);
  });

  it('a press with no way made, and a shape with no height, are nothing', async () => {
    const host = await mountBoard();
    await press(host, 'Linia');
    await click(host, [100, 100]);
    await press(host, 'Prostokąt');
    await drag(host, [100, 100], [200, 104]);
    expect([host.reported, drawn(host)]).toEqual([[], []]);
  });

  it('nothing goes past the edges of the sheet', async () => {
    const host = await mountBoard();
    await press(host, 'Linia');
    await drag(host, [40, 40], [-60, -60]);
    expect(drawn(host)).toEqual([{ type: 'line', from: [40, 40], to: [0, 0] }]);
  });

  it('a new item gets the colour and the look last chosen, each of its own kind', async () => {
    const host = await mountBoard();
    await press(host, 'Linia');
    await press(host, 'Czerwony');
    await press(host, 'Gruba linia');
    await press(host, 'Linia przerywana');
    await drag(host, [100, 100], [200, 100]);
    await press(host, 'Rysuj');
    await click(host, [103, 107]);
    expect(drawn(host)).toEqual([
      { type: 'line', from: [100, 100], to: [200, 100], color: 'red', thick: true, dashed: true },
      { type: 'pen', points: [[103, 107]], color: 'red', thick: true },
    ]);
  });

  it('the sheet grows under the drawing, and never shrinks below what the author gave it', async () => {
    const host = await mountBoard({ rows: 14 });
    const height = (): number => (find(host, '.sheet') as HTMLElement).getBoundingClientRect().height;
    expect(height()).toBe(280);
    await press(host, 'Linia');
    await drag(host, [100, 100], [100, 260]);
    expect(height()).toBe(260 + 80);
    await press(host, 'Cofnij');
    expect(height()).toBe(280);
  });
});

describe('a finger and a stylus', () => {
  it('a finger draws', async () => {
    const host = await mountBoard();
    await press(host, 'Linia');
    await finger(host, [100, 100], [200, 100]);
    expect(drawn(host)).toEqual([{ type: 'line', from: [100, 100], to: [200, 100] }]);
  });

  it('one finger’s moves are the sheet’s; the browser has those of two, of the field one types in and of a locked board', async () => {
    const host = await mountBoard();
    const two = async (): Promise<void> => {
      await touch(host, 'touchStart', [200, 100], [300, 100]);
      await touch(host, 'touchMove', [200, 130], [300, 130]);
      await touch(host, 'touchEnd');
    };
    // Moves the browser would scroll with, were they not taken, spend the next tap where it scrolls nothing.
    expect(new Set(await taken(host, () => finger(host, [100, 100], [200, 100])))).toEqual(new Set([true]));
    expect(await taken(host, two)).not.toContain(true);
    await press(host, 'Tekst');
    await click(host, [400, 300]);
    expect(find(host, '.typing > textarea')).not.toBeNull();
    expect(await taken(host, () => finger(host, [404, 304], [404, 340]))).not.toContain(true);
    host.locked = true;
    await host.updateComplete;
    expect(await taken(host, () => finger(host, [100, 200], [200, 200]))).not.toContain(true);
  });

  it('once a stylus has drawn, what else touches the sheet is a palm', async () => {
    const host = await mountBoard();
    await press(host, 'Linia');
    await drag(host, [100, 100], [200, 100], null, 'pen');
    await finger(host, [100, 200], [200, 200]);
    await drag(host, [100, 140], [200, 140], null, 'pen');
    expect(drawn(host)).toEqual([
      { type: 'line', from: [100, 100], to: [200, 100] },
      { type: 'line', from: [100, 140], to: [200, 140] },
    ]);
  });

  it('a second finger draws nothing of its own', async () => {
    const host = await mountBoard();
    await press(host, 'Linia');
    await touch(host, 'touchStart', [100, 100]);
    await touch(host, 'touchMove', [140, 100]);
    await touch(host, 'touchStart', [140, 100], [300, 300]);
    // Over half a square, and still short of what the browser takes for its own zoom of the page.
    await touch(host, 'touchMove', [140, 100], [312, 300]);
    await touch(host, 'touchEnd');
    expect(drawn(host)).toEqual([{ type: 'line', from: [100, 100], to: [140, 100] }]);
  });

  it('a mouse draws nothing while a finger does', async () => {
    const host = await mountBoard();
    await press(host, 'Linia');
    await touch(host, 'touchStart', [100, 100]);
    await touch(host, 'touchMove', [140, 100]);
    await drag(host, [300, 300], [400, 300]);
    await touch(host, 'touchMove', [180, 100]);
    await touch(host, 'touchEnd');
    expect(drawn(host)).toEqual([{ type: 'line', from: [100, 100], to: [180, 100] }]);
  });
});

describe('picking', () => {
  it('picks what is pressed on its line, and moves it by the squares', async () => {
    const host = await mountBoard({ items: [RECT, LINE] });
    await press(host, 'Zaznacz i przesuń');
    await click(host, [100, 140]);
    expect([picked(host), all(host, '.grip').length]).toEqual([1, 4]);
    await drag(host, [100, 140], [147, 163]);
    expect(drawn(host)).toEqual([{ ...RECT, at: [140, 120] }, LINE]);
    expect(host.reported).toHaveLength(1);
    expect(picked(host), 'still picked').toBe(1);
  });

  it('a press that slips a little moves nothing', async () => {
    const host = await mountBoard({ items: [RECT] });
    await press(host, 'Zaznacz i przesuń');
    const mouse = new Pointer(host, 'mouse', 'Alt');
    await mouse.down(100, 140);
    await mouse.to([102, 141]);
    await mouse.up();
    expect(host.reported).toEqual([]);
    expect(picked(host)).toBe(1);
  });

  it('Shift adds to what is picked and takes from it; a press on the empty sheet lets go', async () => {
    const host = await mountBoard({ items: [RECT, LINE, TEXT] });
    await press(host, 'Zaznacz i przesuń');
    await click(host, [100, 140]);
    await click(host, [310, 210], 'Shift');
    // Several have one frame around them, and no grips.
    const frame = find<SVGRectElement>(host, '.picked') as SVGRectElement;
    expect(all(host, '.grip')).toHaveLength(0);
    expect(frame.x.baseVal.value).toBeLessThan(100);
    expect(frame.x.baseVal.value + frame.width.baseVal.value).toBeGreaterThan(347);
    await click(host, [100, 140], 'Shift');
    await press(host, 'Usuń');
    expect(drawn(host)).toEqual([RECT, LINE]);
    await click(host, [100, 140]);
    await click(host, [600, 300]);
    expect(picked(host)).toBe(0);
  });

  it('a frame picks what lies wholly in it', async () => {
    const host = await mountBoard({ items: [RECT, LINE, TEXT] });
    await press(host, 'Zaznacz i przesuń');
    const mouse = new Pointer(host);
    await mouse.down(280, 60);
    await mouse.to([281, 60], [380, 240]);
    expect(find(host, '.marquee')).not.toBeNull();
    await mouse.up();
    expect(find(host, '.marquee')).toBeNull();
    // The line reaches out of it.
    await press(host, 'Usuń');
    expect(drawn(host)).toEqual([RECT, LINE]);
  });

  it('a grip stretches, the corner across stays', async () => {
    const host = await mountBoard({ items: [RECT] });
    await press(host, 'Zaznacz i przesuń');
    await click(host, [100, 140]);
    await drag(host, [100, 100], [62, 41]);
    expect(drawn(host)).toEqual([{ type: 'rect', at: [60, 40], size: [160, 140] }]);
    // Over the corner across, it is still the shape between the two.
    await drag(host, [60, 40], [260, 220]);
    expect(drawn(host)).toEqual([{ type: 'rect', at: [220, 180], size: [40, 40] }]);
  });

  it('an end of a line goes where it is pulled, straight with Shift', async () => {
    const host = await mountBoard({ items: [LINE] });
    await press(host, 'Zaznacz i przesuń');
    await click(host, [350, 100]);
    expect(all(host, '.grip')).toHaveLength(2);
    await drag(host, [400, 100], [306, 200], 'Shift');
    expect(drawn(host)).toEqual([{ type: 'line', from: [300, 100], to: [300, 200] }]);
  });

  it('nothing is moved off the sheet', async () => {
    const host = await mountBoard({ items: [RECT] });
    await press(host, 'Zaznacz i przesuń');
    await drag(host, [100, 140], [-100, -100]);
    expect(drawn(host)).toEqual([{ ...RECT, at: [0, 0] }]);
  });

  it('restyles what is picked, each item as far as it goes, and says whether all of it is so', async () => {
    const host = await mountBoard({ items: [RECT, TEXT] });
    await press(host, 'Zaznacz i przesuń');
    await drag(host, [60, 60], [500, 300]);
    expect(pressed(host, 'Kolor podstawowy')).toBe('true');
    await press(host, 'Zielony');
    expect([pressed(host, 'Kolor podstawowy'), pressed(host, 'Zielony')]).toEqual(['false', 'true']);
    await press(host, 'Gruba linia');
    await press(host, 'Większe pismo');
    const [rect, text] = drawn(host);
    expect(rect).toEqual({ ...RECT, color: 'green', thick: true });
    expect(text).toMatchObject({ text: '24 m', color: 'green', large: true });
    // The text has the size it takes now.
    expect((text as typeof TEXT & { size: number[] }).size[1]).toBe(37);
    await press(host, 'Gruba linia');
    expect(drawn(host)[0]).toEqual({ ...RECT, color: 'green' });
  });

  it('copies what is picked a square down and to the right, and the copy is picked', async () => {
    const host = await mountBoard({ items: [RECT] });
    await press(host, 'Zaznacz i przesuń');
    await click(host, [100, 140]);
    await press(host, 'Powiel');
    expect(drawn(host)).toEqual([RECT, { ...RECT, at: [120, 120] }]);
    await press(host, 'Usuń');
    expect(drawn(host)).toEqual([RECT]);
    expect(host.said).toEqual(['Powielono', 'Usunięto']);
  });

  it('without anything picked, the tool has nothing to be set to', async () => {
    const host = await mountBoard({ items: [RECT] });
    await press(host, 'Zaznacz i przesuń');
    expect(find(host, '[data-row="look"]')).toBeNull();
  });
});

describe('the eraser', () => {
  it('takes whole items away, by their lines alone, once the pointer is up', async () => {
    const host = await mountBoard({ items: [RECT, LINE, TEXT] });
    await press(host, 'Gumka');
    const mouse = new Pointer(host);
    // Inside the rectangle there is nothing to rub out.
    await mouse.down(160, 140);
    await mouse.to([161, 140], [180, 140]);
    await mouse.up();
    expect(host.reported).toEqual([]);
    // Each move is one report far from the last, over a line on its way.
    await mouse.down(160, 60);
    await mouse.to([160, 140]);
    expect(all(host, '.gone')).toHaveLength(1);
    await mouse.to([350, 60], [350, 140]);
    expect(all(host, '.gone')).toHaveLength(2);
    expect(host.reported).toEqual([]);
    await mouse.up();
    expect(drawn(host)).toEqual([TEXT]);
    // Back in one step.
    await press(host, 'Cofnij');
    expect(drawn(host)).toEqual([RECT, LINE, TEXT]);
  });

  it('shows where it rubs, also before the press', async () => {
    const host = await mountBoard({ items: [RECT] });
    await press(host, 'Gumka');
    const mouse = new Pointer(host);
    await mouse.over(300, 200);
    const circle = find<SVGCircleElement>(host, '.eraser');
    expect([circle?.cx.baseVal.value, circle?.cy.baseVal.value]).toEqual([300, 200]);
    await press(host, 'Rysuj');
    expect(find(host, '.eraser')).toBeNull();
  });
});

describe('undoing', () => {
  it('goes back and forth step by step, and a new change ends the way forth', async () => {
    const host = await mountBoard();
    const off = (name: string): string | null => button(host, name).getAttribute('aria-disabled');
    expect([off('Cofnij'), off('Ponów'), off('Wyczyść tablicę')]).toEqual(['true', 'true', 'true']);
    await press(host, 'Linia');
    await drag(host, [100, 100], [200, 100]);
    await drag(host, [100, 140], [200, 140]);
    const two = host.value;
    await press(host, 'Cofnij');
    expect(drawn(host)).toHaveLength(1);
    await press(host, 'Ponów');
    expect(host.value).toBe(two);
    await press(host, 'Cofnij');
    await press(host, 'Cofnij');
    expect([host.value, off('Cofnij'), off('Ponów')]).toEqual(['', 'true', null]);
    await drag(host, [100, 180], [200, 180]);
    expect(off('Ponów')).toBe('true');
    expect(host.said).toEqual(['Cofnięto', 'Ponowiono', 'Cofnięto', 'Cofnięto']);
  });

  it('a cleared board comes back whole', async () => {
    const host = await mountBoard({ items: [RECT, LINE] });
    await press(host, 'Wyczyść tablicę');
    expect(host.value).toBe('');
    await press(host, 'Cofnij');
    expect(drawn(host)).toEqual([RECT, LINE]);
  });
});
