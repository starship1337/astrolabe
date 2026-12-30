/**
 * `arrowDelta` and `RovingFocus` in a real browser, on a minimal host: a list or a grid of buttons with one tab stop.
 * The key rules are checked on the controller directly; focus moves with trusted keys and presses, and comes into
 * view in a box that scrolls and on the page.
 */
import { html, LitElement, type PropertyDeclarations, type TemplateResult } from 'lit';
import { afterEach, describe, expect, it } from 'vitest';
import { cdp, userEvent } from 'vitest/browser';
import { type Axis, arrowDelta } from './keys.js';
import { RovingFocus, type RovingFocusOptions } from './roving-focus.js';

afterEach(() => {
  document.body.replaceChildren();
});

const key = (name: string, modifiers: KeyboardEventInit = {}) =>
  new KeyboardEvent('keydown', { key: name, cancelable: true, ...modifiers });

describe('arrowDelta', () => {
  const ltr = document.createElement('div');
  const rtl = document.createElement('div');
  rtl.dir = 'rtl';

  it.each<[Axis, HTMLElement, Record<string, number>]>([
    ['block', ltr, { ArrowDown: 1, ArrowUp: -1, ArrowRight: 0, ArrowLeft: 0, Home: 0, a: 0 }],
    ['inline', ltr, { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 0, ArrowUp: 0 }],
    ['inline', rtl, { ArrowRight: -1, ArrowLeft: 1, ArrowDown: 0 }],
    ['both', ltr, { ArrowDown: 1, ArrowUp: -1, ArrowRight: 1, ArrowLeft: -1, End: 0 }],
    ['both', rtl, { ArrowDown: 1, ArrowUp: -1, ArrowRight: -1, ArrowLeft: 1 }],
  ])('%s, %o: arrows to steps, Left and Right in the writing direction', (axis, host, steps) => {
    document.body.append(host);
    for (const [name, step] of Object.entries(steps))
      expect(arrowDelta(key(name), axis, host), name).toBe(step);
  });
});

interface RovingHost extends LitElement {
  readonly roving: RovingFocus;
  generation: number;
}

let hosts = 0;

/**
 * A host with `count` buttons; each new generation renders new elements (the focused one is replaced). A press on a
 * button makes it the tab stop, as in a word search.
 */
function define(count: number, options: Partial<RovingFocusOptions> = {}): string {
  const tag = `x-roving-${++hosts}`;
  customElements.define(
    tag,
    class extends LitElement {
      static override properties: PropertyDeclarations = { generation: { type: Number } };
      declare generation: number;
      readonly roving: RovingFocus = new RovingFocus(this, {
        count: () => count,
        item: (i) => this.renderRoot.querySelector<HTMLElement>(`[data-i="${i}"]`),
        axis: 'block',
        ...options,
      });

      constructor() {
        super();
        this.generation = 0;
      }

      protected override render(): TemplateResult {
        const items = Array.from(
          { length: count },
          (_, i) =>
            html`<button
              data-i=${i}
              tabindex=${this.roving.tabIndex(i)}
              @keydown=${(e: KeyboardEvent) => this.roving.keydown(e, i)}
              @pointerdown=${() => this.roving.focus(i)}
            >${i}</button>`,
        );
        return this.generation % 2 === 0 ? html`<div>${items}</div>` : html`<p>${items}</p>`;
      }
    },
  );
  return tag;
}

async function mount(tag: string, dir: 'ltr' | 'rtl' = 'ltr'): Promise<RovingHost> {
  const host = document.createElement(tag) as RovingHost;
  host.dir = dir;
  document.body.append(host);
  await host.updateComplete;
  return host;
}

const buttons = (host: RovingHost) => [...(host.shadowRoot as ShadowRoot).querySelectorAll('button')];
const focused = (host: RovingHost) =>
  Number(((host.shadowRoot as ShadowRoot).activeElement as HTMLElement | null)?.dataset.i ?? -1);

/** Where each key, pressed on item `from`, puts the tab stop (null: the key is not used and not prevented). */
async function moves(
  host: RovingHost,
  from: number,
  keys: readonly (readonly [string, KeyboardEventInit?])[],
) {
  const out: (number | null)[] = [];
  for (const [name, modifiers] of keys) {
    host.roving.focus(from);
    await host.updateComplete;
    const event = key(name, modifiers);
    const used = host.roving.keydown(event, from);
    expect(event.defaultPrevented, `${name} prevented`).toBe(used);
    out.push(used ? host.roving.active : null);
  }
  return out;
}

describe('RovingFocus, a list', () => {
  it('gives one item the tab stop', async () => {
    const host = await mount(define(4));
    expect(buttons(host).map((b) => b.tabIndex)).toEqual([0, -1, -1, -1]);
    host.roving.focus(2);
    await host.updateComplete;
    expect(buttons(host).map((b) => b.tabIndex)).toEqual([-1, -1, 0, -1]);
  });

  it('moves with Up and Down (block), stops at the ends, Home and End go there', async () => {
    const host = await mount(define(5));
    expect(
      await moves(host, 2, [['ArrowDown'], ['ArrowUp'], ['Home'], ['End'], ['ArrowLeft'], ['PageDown']]),
    ).toEqual([3, 1, 0, 4, null, null]);
    expect(await moves(host, 0, [['ArrowUp']])).toEqual([0]);
    expect(await moves(host, 4, [['ArrowDown']])).toEqual([4]);
  });

  it('wraps around when asked', async () => {
    const host = await mount(define(5, { wrap: true }));
    expect(await moves(host, 0, [['ArrowUp']])).toEqual([4]);
    expect(await moves(host, 4, [['ArrowDown']])).toEqual([0]);
  });

  it('moves with Left and Right along an inline list, mirrored right to left', async () => {
    const ltr = await mount(define(5, { axis: 'inline' }));
    expect(await moves(ltr, 2, [['ArrowRight'], ['ArrowLeft'], ['ArrowDown']])).toEqual([3, 1, null]);
    const rtl = await mount(define(5, { axis: 'inline' }), 'rtl');
    expect(await moves(rtl, 2, [['ArrowRight'], ['ArrowLeft']])).toEqual([1, 3]);
    const both = await mount(define(5, { axis: 'both' }), 'rtl');
    expect(await moves(both, 2, [['ArrowDown'], ['ArrowLeft'], ['ArrowRight']])).toEqual([3, 3, 1]);
  });

  it('leaves Alt, Ctrl and Meta shortcuts to the browser', async () => {
    const host = await mount(define(5));
    expect(
      await moves(host, 2, [
        ['ArrowDown', { altKey: true }],
        ['ArrowDown', { ctrlKey: true }],
        ['ArrowUp', { metaKey: true }],
        ['Home', { ctrlKey: true }],
      ]),
    ).toEqual([null, null, null, null]);
  });
});

describe('RovingFocus, a grid', () => {
  // 10 items in rows of 4: 0 1 2 3 / 4 5 6 7 / 8 9
  const grid = (options: Partial<RovingFocusOptions> = {}) =>
    define(10, { axis: 'grid', columns: 4, page: 1, ...options });

  it('moves along the row and the column, and stops at the edges', async () => {
    const host = await mount(grid());
    expect(await moves(host, 5, [['ArrowRight'], ['ArrowLeft'], ['ArrowDown'], ['ArrowUp']])).toEqual([
      6, 4, 9, 1,
    ]);
    expect(await moves(host, 4, [['ArrowLeft']])).toEqual([4]);
    expect(await moves(host, 7, [['ArrowRight']])).toEqual([7]);
    expect(await moves(host, 6, [['ArrowDown']])).toEqual([6]);
    expect(await moves(host, 1, [['ArrowUp']])).toEqual([1]);
  });

  it('goes to the ends of the row with Home and End, of the grid with Ctrl', async () => {
    const host = await mount(grid());
    expect(await moves(host, 6, [['Home'], ['End']])).toEqual([4, 7]);
    expect(await moves(host, 8, [['End']])).toEqual([9]);
    expect(
      await moves(host, 6, [
        ['Home', { ctrlKey: true }],
        ['End', { ctrlKey: true }],
      ]),
    ).toEqual([0, 9]);
  });

  it('moves `page` rows with PageUp and PageDown, within the column', async () => {
    const host = await mount(grid());
    expect(await moves(host, 1, [['PageDown'], ['PageUp']])).toEqual([5, 1]);
    const far = await mount(grid({ page: 5 }));
    expect(await moves(far, 1, [['PageDown']])).toEqual([9]);
    expect(await moves(far, 9, [['PageUp']])).toEqual([1]);
    expect(await moves(far, 6, [['PageDown']])).toEqual([6]);
  });

  it('wraps along the rows and around each column when asked', async () => {
    const host = await mount(grid({ wrap: true }));
    expect(await moves(host, 3, [['ArrowRight']])).toEqual([4]);
    expect(await moves(host, 9, [['ArrowRight']])).toEqual([0]);
    expect(await moves(host, 0, [['ArrowLeft']])).toEqual([9]);
    expect(await moves(host, 6, [['ArrowDown']])).toEqual([2]);
    expect(await moves(host, 1, [['ArrowUp']])).toEqual([9]);
    expect(await moves(host, 2, [['ArrowUp']])).toEqual([6]);
  });

  it('mirrors Left and Right right to left, but not on a drawing that never mirrors', async () => {
    const host = await mount(grid(), 'rtl');
    expect(await moves(host, 5, [['ArrowLeft'], ['ArrowRight']])).toEqual([6, 4]);
    const drawing = document.createElement('div');
    drawing.dir = 'ltr';
    document.body.append(drawing);
    const drawn = await mount(grid({ within: () => drawing }), 'rtl');
    expect(await moves(drawn, 5, [['ArrowLeft'], ['ArrowRight']])).toEqual([4, 6]);
    const list = await mount(define(5, { axis: 'both', within: () => drawing }), 'rtl');
    expect(await moves(list, 2, [['ArrowRight'], ['ArrowLeft']])).toEqual([3, 1]);
  });
});

describe('RovingFocus, the focus', () => {
  it('follows the keys, also into elements a render replaced', async () => {
    const host = await mount(define(4));
    await userEvent.tab();
    expect(focused(host)).toBe(0);
    await userEvent.keyboard('{ArrowDown}');
    await host.updateComplete;
    expect(focused(host)).toBe(1);
    const before = buttons(host)[1];
    host.roving.focus(3);
    host.generation++;
    await host.updateComplete;
    expect(buttons(host)[1]).not.toBe(before);
    expect([focused(host), buttons(host).map((b) => b.tabIndex)]).toEqual([3, [-1, -1, -1, 0]]);
  });

  it('is never pulled back into the host from elsewhere', async () => {
    const host = await mount(define(4));
    const outside = document.createElement('button');
    document.body.append(outside);
    outside.focus();
    host.roving.focus(2);
    await host.updateComplete;
    expect(document.activeElement).toBe(outside);
    expect(buttons(host)[2]?.tabIndex).toBe(0);
  });

  it('keeps the tab stop on an item that exists', async () => {
    let count = 5;
    const tag = `x-roving-${++hosts}`;
    customElements.define(
      tag,
      class extends LitElement {
        readonly roving: RovingFocus = new RovingFocus(this, {
          count: () => count,
          item: () => null,
          axis: 'block',
        });
      },
    );
    const host = await mount(tag);
    host.roving.focus(4);
    await host.updateComplete;
    count = 2;
    host.requestUpdate();
    await host.updateComplete;
    expect(host.roving.active).toBe(1);
  });
});

describe('RovingFocus, into view', () => {
  /** Six buttons 50 px wide in a row, in a box 120 px wide that scrolls sideways: the third shows in part. */
  async function row(): Promise<[RovingHost, HTMLElement]> {
    const box = document.createElement('div');
    box.style.cssText = 'inline-size: 120px; overflow-x: auto; white-space: nowrap';
    const host = document.createElement(define(6, { axis: 'inline' })) as RovingHost;
    box.append(host);
    document.body.append(box);
    await host.updateComplete;
    for (const b of buttons(host)) b.style.cssText = 'inline-size: 50px; margin: 0; border: 0; padding: 0';
    return [host, box];
  }
  /** A mouse press and release at `x`, `y` (page coordinates of this frame) through the DevTools protocol. */
  async function click(x: number, y: number): Promise<void> {
    const frame = window.frameElement?.getBoundingClientRect() ?? { x: 0, y: 0 };
    const at = { x: x + frame.x, y: y + frame.y };
    await cdp().send('Input.dispatchMouseEvent', { type: 'mouseMoved', ...at });
    for (const type of ['mousePressed', 'mouseReleased'] as const)
      await cdp().send('Input.dispatchMouseEvent', { type, ...at, button: 'left', clickCount: 1 });
  }

  it('brings the item a key moves to all into view, scrolling its box only as far as needed, and not the page', async () => {
    const [host, box] = await row();
    await userEvent.tab();
    const scrolled: number[] = [];
    for (const key of ['{ArrowRight}', '{ArrowRight}', '{ArrowLeft}', '{ArrowLeft}']) {
      await userEvent.keyboard(key);
      await host.updateComplete;
      scrolled.push(box.scrollLeft);
    }
    // 1 shows (no scroll), 2 shows in part (in by 30 px), 1 shows again, 0 shows in part (back by 30 px).
    expect([focused(host), scrolled, window.scrollX, window.scrollY]).toEqual([0, [0, 30, 30, 0], 0, 0]);
  });

  it('scrolls the page for an item it shows in part, as far as needed, and not for one it shows', async () => {
    const spacer = document.createElement('div');
    const host = document.createElement(define(3)) as RovingHost;
    document.body.append(spacer, host);
    await host.updateComplete;
    for (const b of buttons(host))
      b.style.cssText = 'display: block; block-size: 50px; margin: 0; border: 0; padding: 0';
    // The first item ends 25 px above the bottom of the window: the second shows its top half.
    const first = (buttons(host)[0] as HTMLButtonElement).getBoundingClientRect();
    spacer.style.blockSize = `${innerHeight - first.top - 75}px`;
    await userEvent.tab();
    const scrolled = [window.scrollY];
    for (const key of ['{ArrowDown}', '{ArrowUp}']) {
      await userEvent.keyboard(key);
      await host.updateComplete;
      scrolled.push(window.scrollY);
    }
    expect([focused(host), scrolled]).toEqual([0, [0, 25, 25]]);
  });

  it('never scrolls under the pointer: a press makes the item it lands on the tab stop where it is', async () => {
    const [host, box] = await row();
    await userEvent.tab();
    // After a key, a press on the part of the third item the box shows.
    const third = (buttons(host)[2] as HTMLButtonElement).getBoundingClientRect();
    await click((third.left + box.getBoundingClientRect().right) / 2, third.top + third.height / 2);
    await host.updateComplete;
    expect([focused(host), box.scrollLeft]).toEqual([2, 0]);
  });
});
