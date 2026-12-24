/**
 * `PickAndPlace` in a real browser, on two minimal hosts: cards in a bank and two zones (`follow`, like categorise)
 * and a list being reordered (`live`, like order). Keys, mouse and touch are trusted input through the DevTools
 * protocol. Announcements read `moment item to from` ('-' is the bank).
 */
import { html, LitElement, nothing, type PropertyDeclarations, type TemplateResult } from 'lit';
import { repeat } from 'lit/directives/repeat.js';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { cdp, page, userEvent } from 'vitest/browser';
import { DRAG_THRESHOLD, PickAndPlace, type PickAndPlaceOptions } from './pick-and-place.js';
import { RovingFocus } from './roving-focus.js';

const ITEMS = ['a', 'b', 'c'] as const;
/** The bank, then two zones: the order the arrow keys step through. */
const ZONES = ['', 'x', 'y'] as const;
const say = (moment: string, item: string, to: unknown, from: unknown) =>
  [moment, item, to === '' ? '-' : to, from === '' ? '-' : from].join(' ');
/** A cancelable event that crosses shadow roots, as the browser's own are. */
const INIT = { bubbles: true, cancelable: true, composed: true } as const;
/** A picture for the items: an `img` is one of the browser's own drag sources. */
const PICTURE = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24"><rect width="24" height="24" fill="teal"/></svg>',
)}`;

beforeAll(async () => {
  await page.viewport(1000, 800);
});

afterEach(() => {
  document.body.replaceChildren();
});

interface Host<D> extends LitElement {
  disabled: boolean;
  readonly announced: string[];
  readonly pick: PickAndPlace<D>;
}

interface ZonesHost extends Host<string> {
  readonly placed: Map<string, string>;
}

interface ListHost extends Host<number> {
  order: string[];
  /** The order as shown: with the picked item at its target. */
  readonly shown: string[];
}

let hosts = 0;

// Touches on cards scroll until a long press; list items drag from the grip at once (as categorise and order do).
const STYLES = html`<style>
  :host { display: block; }
  .zone { display: inline-block; vertical-align: top; inline-size: 260px; block-size: 220px; margin: 8px; border: 2px solid; }
  .card { display: inline-block; margin: 4px; }
  button { min-inline-size: 44px; min-block-size: 44px; touch-action: manipulation; }
  li { list-style: none; margin: 4px; }
  li button { inline-size: 240px; }
  .grip { display: inline-block; padding: 8px; touch-action: none; }
</style>`;

/** Cards `a`, `b`, `c` in the bank, zones `x` and `y`; each card a button inside a `.card` box with a `.grip`. */
function zones(options: Partial<PickAndPlaceOptions<string>> = {}): string {
  const tag = `x-zones-${++hosts}`;
  customElements.define(
    tag,
    class extends LitElement {
      static override properties: PropertyDeclarations = { disabled: { type: Boolean } };
      declare disabled: boolean;
      readonly announced: string[] = [];
      readonly context = { announce: (message: string) => this.announced.push(message) };
      readonly placed = new Map<string, string>();
      readonly pick: PickAndPlace<string> = new PickAndPlace<string>(this, {
        destinations: () => ZONES,
        current: (item) => this.placed.get(item) ?? '',
        at: (x, y) =>
          [...(this.renderRoot as ShadowRoot).querySelectorAll<HTMLElement>('.zone')].find((zone) => {
            const r = zone.getBoundingClientRect();
            return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
          })?.dataset.zone ?? null,
        commit: (item, zone) => {
          this.placed.set(item, zone);
        },
        say,
        box: '.card',
        ...options,
      });

      constructor() {
        super();
        this.disabled = false;
      }

      protected override render(): TemplateResult {
        const pick = this.pick;
        return html`${STYLES}${ZONES.map(
          (zone) => html`<div
            class="zone"
            data-zone=${zone}
            ?data-target=${pick.picked !== null && pick.target === zone}
            ?data-over=${pick.over === zone}
          >
            ${repeat(
              ITEMS.filter((item) => (this.placed.get(item) ?? '') === zone),
              (item) => item,
              (item) => html`<span class="card" data-item=${item}
                ><button
                  type="button"
                  data-item=${item}
                  aria-pressed=${pick.picked === item ? 'true' : 'false'}
                  ?data-dragging=${pick.dragging === item}
                  ?disabled=${this.disabled}
                  @click=${(e: MouseEvent) => pick.click(e, item)}
                  @keydown=${(e: KeyboardEvent) => pick.keydown(e, item)}
                  @pointerdown=${(e: PointerEvent) => pick.pointerdown(e, item)}
                  @touchmove=${pick.touchmove}
                >
                  <span class="grip">::</span> ${item}
                </button></span
              >`,
            )}
            <button type="button" class="put" data-put=${zone} @click=${() => pick.put(zone)}>put</button>
          </div>`,
        )}`;
      }
    },
  );
  return tag;
}

/**
 * Items `a` to `e` in a list with one tab stop that follows the picked item; the picked item is shown at its target;
 * each item stands for its position. With `picture`, each item shows a picture after its grip.
 */
function list(options: Partial<PickAndPlaceOptions<number>> = {}, picture = false): string {
  const tag = `x-list-${++hosts}`;
  customElements.define(
    tag,
    class extends LitElement {
      static override properties: PropertyDeclarations = { disabled: { type: Boolean } };
      declare disabled: boolean;
      readonly announced: string[] = [];
      readonly context = { announce: (message: string) => this.announced.push(message) };
      order = ['a', 'b', 'c', 'd', 'e'];
      readonly roving: RovingFocus = new RovingFocus(this, {
        count: () => this.order.length,
        item: (k) => (this.renderRoot as ShadowRoot).querySelectorAll('button')[k] ?? null,
        axis: 'block',
      });
      readonly pick: PickAndPlace<number> = new PickAndPlace<number>(this, {
        changed: (item) => this.roving.focus(this.shown.indexOf(item)),
        destinations: () => this.order.map((_, k) => k),
        current: (item) => this.order.indexOf(item),
        at: (x, y) => {
          const rows = [...(this.renderRoot as ShadowRoot).querySelectorAll('li')];
          const k = rows.findIndex((row) => {
            const r = row.getBoundingClientRect();
            return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
          });
          return k < 0 ? null : k;
        },
        commit: (item, to) => {
          this.order = moved(this.order, item, to);
        },
        say,
        preview: 'live',
        leave: 'drop',
        axis: 'block',
        handle: '.grip',
        ...options,
      });

      constructor() {
        super();
        this.disabled = false;
      }

      get shown(): string[] {
        const { picked, target } = this.pick;
        return picked === null || target === null ? this.order : moved(this.order, picked, target);
      }

      protected override render(): TemplateResult {
        const pick = this.pick;
        return html`${STYLES}<ol>
          ${this.shown.map(
            (item, k) => html`<li>
              <button
                type="button"
                data-item=${item}
                tabindex=${this.roving.tabIndex(k)}
                aria-pressed=${pick.picked === item ? 'true' : 'false'}
                ?disabled=${this.disabled}
                @click=${(e: MouseEvent) => pick.click(e, item, k)}
                @keydown=${(e: KeyboardEvent) => pick.keydown(e, item) || this.roving.keydown(e, k)}
                @pointerdown=${(e: PointerEvent) => pick.pointerdown(e, item)}
              >
                <span class="grip">::</span>
                ${picture ? html`<img src=${PICTURE} alt="" width="24" height="24" />` : nothing} ${item}
              </button>
            </li>`,
          )}
        </ol>`;
      }
    },
  );
  return tag;
}

function moved(order: readonly string[], item: string, to: number): string[] {
  const out = order.filter((id) => id !== item);
  out.splice(to, 0, item);
  return out;
}

async function mount<H extends Host<unknown>>(tag: string, dir: 'ltr' | 'rtl' = 'ltr'): Promise<H> {
  const host = document.createElement(tag) as H;
  host.dir = dir;
  const outside = document.createElement('button');
  outside.className = 'outside';
  outside.textContent = 'Somewhere else';
  const text = document.createElement('p');
  text.className = 'elsewhere';
  text.textContent = 'Text on the page, which takes no focus';
  document.body.append(host, outside, text);
  await host.updateComplete;
  return host;
}

const root = (host: Host<unknown>) => host.shadowRoot as ShadowRoot;
const button = (host: Host<unknown>, item: string) =>
  root(host).querySelector<HTMLButtonElement>(`button[data-item="${item}"]`) as HTMLButtonElement;
const zone = (host: Host<unknown>, key: string) =>
  root(host).querySelector<HTMLElement>(`.zone[data-zone="${key}"]`) as HTMLElement;
const putButton = (host: Host<unknown>, key: string) =>
  root(host).querySelector<HTMLButtonElement>(`button[data-put="${key}"]`) as HTMLButtonElement;
const outside = () => document.querySelector('button.outside') as HTMLButtonElement;
const elsewhere = () => document.querySelector('p.elsewhere') as HTMLElement;
const settle = async (host: Host<unknown>) => {
  await host.updateComplete;
  await new Promise((resolve) => setTimeout(resolve, 0));
  await host.updateComplete;
};

/** A point of `el` in the coordinates of the top page (the tests run in a frame). */
function point(el: Element, dx = 0, dy = 0): { x: number; y: number } {
  const frame = window.frameElement?.getBoundingClientRect() ?? { x: 0, y: 0 };
  const r = el.getBoundingClientRect();
  return { x: r.x + r.width / 2 + dx + frame.x, y: r.y + r.height / 2 + dy + frame.y };
}

/** A mouse event with the left button; moves while it is `held` (the pointer keeps its capture only then). */
async function mouse(
  type: 'mouseMoved' | 'mousePressed' | 'mouseReleased',
  at: { x: number; y: number },
  held = type === 'mousePressed',
) {
  await cdp().send('Input.dispatchMouseEvent', {
    type,
    ...at,
    button: type === 'mouseMoved' && !held ? 'none' : 'left',
    buttons: held ? 1 : 0,
    ...(type === 'mouseMoved' ? {} : { clickCount: 1 }),
  });
}

/** A mouse press on `from`, moves to `to` in a few steps, and the release there (unless `release` is false). */
async function drag(from: Element, to: { x: number; y: number }, release = true): Promise<void> {
  const start = point(from);
  await mouse('mouseMoved', start);
  await mouse('mousePressed', start);
  for (const f of [0.25, 0.5, 0.75, 1]) {
    await mouse('mouseMoved', { x: start.x + (to.x - start.x) * f, y: start.y + (to.y - start.y) * f }, true);
  }
  if (release) await mouse('mouseReleased', to);
}

async function tap(at: { x: number; y: number }): Promise<void> {
  await mouse('mouseMoved', at);
  await mouse('mousePressed', at);
  await mouse('mouseReleased', at);
}

async function touch(type: 'touchStart' | 'touchMove' | 'touchEnd', at?: { x: number; y: number }) {
  await cdp().send('Input.dispatchTouchEvent', { type, touchPoints: at === undefined ? [] : [at] });
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

describe('PickAndPlace: keyboard', () => {
  it('Space picks, the arrows choose a zone, Enter puts; each moment is announced', async () => {
    const host = await mount<ZonesHost>(zones({ wrap: true }));
    button(host, 'a').focus();
    await userEvent.keyboard(' ');
    await settle(host);
    expect(button(host, 'a').getAttribute('aria-pressed')).toBe('true');
    await userEvent.keyboard('{ArrowDown}');
    await settle(host);
    expect(zone(host, 'x').hasAttribute('data-target')).toBe(true);
    await userEvent.keyboard('{ArrowRight}');
    await userEvent.keyboard('{Enter}');
    await settle(host);
    expect([...host.placed]).toEqual([['a', 'y']]);
    expect(host.announced).toEqual(['pick a - -', 'target a x -', 'target a y x', 'put a y y']);
    expect(button(host, 'a').getAttribute('aria-pressed')).toBe('false');
  });

  it('wraps through the zones, Home and End go to the first and the last, Up and Left go back', async () => {
    const host = await mount<ZonesHost>(zones({ wrap: true }));
    button(host, 'a').focus();
    await userEvent.keyboard(' ');
    const targets: string[] = [];
    for (const name of ['{End}', '{ArrowDown}', '{ArrowUp}', '{ArrowLeft}', '{Home}', '{ArrowUp}']) {
      await userEvent.keyboard(name);
      await settle(host);
      targets.push(host.pick.target ?? 'none');
    }
    expect(targets).toEqual(['y', '', 'y', 'x', '', 'y']);
  });

  it('stops at the ends without wrap-around, and says nothing when the target stays', async () => {
    const host = await mount<ZonesHost>(zones());
    button(host, 'a').focus();
    await userEvent.keyboard(' ');
    await userEvent.keyboard('{ArrowUp}');
    await userEvent.keyboard('{End}');
    await userEvent.keyboard('{ArrowDown}');
    await settle(host);
    expect([host.pick.target, host.announced]).toEqual(['y', ['pick a - -', 'target a y -']]);
  });

  it('with page, Page Up and Page Down move that many destinations, stopping at the ends', async () => {
    const host = await mount<ZonesHost>(zones({ page: 2 }));
    button(host, 'a').focus();
    await userEvent.keyboard(' ');
    const targets: string[] = [];
    for (const name of ['{PageUp}', '{PageUp}', '{PageDown}', '{ArrowUp}']) {
      await userEvent.keyboard(name);
      await settle(host);
      targets.push(host.pick.target ?? 'none');
    }
    expect(targets).toEqual(['y', 'y', '', '']);
  });

  it('from no destination (an item that stands at none of them), any move goes to the first', async () => {
    for (const key of ['{ArrowDown}', '{ArrowUp}', '{PageDown}']) {
      document.body.replaceChildren();
      const host = await mount<ZonesHost>(zones({ destinations: () => ['x', 'y'], page: 1 }));
      button(host, 'a').focus();
      await userEvent.keyboard(' ');
      await userEvent.keyboard(key);
      await settle(host);
      expect(host.pick.target, key).toBe('x');
    }
  });

  it('follows the writing direction: ArrowLeft goes on in right-to-left text', async () => {
    const host = await mount<ZonesHost>(zones(), 'rtl');
    button(host, 'a').focus();
    await userEvent.keyboard(' ');
    await userEvent.keyboard('{ArrowLeft}');
    await settle(host);
    expect(host.pick.target).toBe('x');
    await userEvent.keyboard('{ArrowRight}');
    await settle(host);
    expect(host.pick.target).toBe('');
  });

  it('Escape puts the item back, announced, wherever the focus is', async () => {
    const host = await mount<ZonesHost>(zones());
    button(host, 'a').focus();
    await userEvent.keyboard(' ');
    await userEvent.keyboard('{ArrowDown}');
    putButton(host, 'y').focus();
    await userEvent.keyboard('{Escape}');
    await settle(host);
    expect([host.pick.picked, host.pick.target, [...host.placed]]).toEqual([null, null, []]);
    expect(host.announced.at(-1)).toBe('cancel a - x');
    expect(root(host).querySelector('[data-target]')).toBeNull();
  });

  it('putting an item where it is puts it back (announced); Enter without a target too', async () => {
    const host = await mount<ZonesHost>(zones());
    button(host, 'a').focus();
    await userEvent.keyboard(' ');
    await userEvent.keyboard('{Enter}');
    await settle(host);
    expect([host.pick.picked, host.announced]).toEqual([null, ['pick a - -', 'cancel a - -']]);
    host.pick.put('x');
    expect(host.announced).toHaveLength(2);
  });

  it('a held Enter or Space does not pick and put again and again', async () => {
    const host = await mount<ZonesHost>(zones());
    button(host, 'a').focus();
    const session = cdp();
    const enter = { key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, text: '\r' };
    await session.send('Input.dispatchKeyEvent', { type: 'keyDown', ...enter });
    for (let i = 0; i < 3; i++)
      await session.send('Input.dispatchKeyEvent', { type: 'keyDown', ...enter, autoRepeat: true });
    await session.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter' });
    await settle(host);
    expect([host.pick.picked, host.announced]).toEqual(['a', ['pick a - -']]);
  });

  it('leaves Alt, Ctrl and Meta with the arrow keys to the browser', async () => {
    const host = await mount<ZonesHost>(zones());
    button(host, 'a').focus();
    await userEvent.keyboard(' ');
    await settle(host);
    for (const modifier of ['altKey', 'ctrlKey', 'metaKey']) {
      const event = new KeyboardEvent('keydown', { key: 'ArrowDown', [modifier]: true, cancelable: true });
      expect(host.pick.keydown(event, 'a'), modifier).toBe(false);
      expect(event.defaultPrevented, modifier).toBe(false);
    }
    expect(host.pick.target).toBeNull();
  });

  it('arrows on an item that is not picked are not used', async () => {
    const host = await mount<ZonesHost>(zones());
    const event = new KeyboardEvent('keydown', { key: 'ArrowDown', cancelable: true });
    expect([host.pick.keydown(event, 'a'), event.defaultPrevented]).toEqual([false, false]);
  });
});

describe('PickAndPlace: one pointer, no dragging (WCAG 2.5.7)', () => {
  it('a tap picks, a tap on a destination puts', async () => {
    const host = await mount<ZonesHost>(zones());
    await tap(point(button(host, 'b')));
    await settle(host);
    expect(host.pick.picked).toBe('b');
    await tap(point(putButton(host, 'x')));
    await settle(host);
    expect([[...host.placed], host.announced]).toEqual([[['b', 'x']], ['pick b - -', 'put b x -']]);
  });

  it('a tap on another item picks that one; a second tap on the picked one puts it back', async () => {
    const host = await mount<ZonesHost>(zones());
    await tap(point(button(host, 'a')));
    await tap(point(button(host, 'b')));
    await settle(host);
    expect(host.pick.picked).toBe('b');
    await tap(point(button(host, 'b')));
    await settle(host);
    expect([host.pick.picked, host.announced]).toEqual([null, ['pick a - -', 'pick b - -', 'cancel b - -']]);
  });

  it('with a place, a tap on another item puts the picked one there', async () => {
    const host = await mount<ListHost>(list());
    await tap(point(button(host, 'a')));
    await tap(point(button(host, 'd')));
    await settle(host);
    expect([host.order, host.announced]).toEqual([
      ['b', 'c', 'd', 'a', 'e'],
      ['pick a 0 0', 'put a 3 0'],
    ]);
    // On the picked item: put down where it is (live: an answer, also where it started).
    await tap(point(button(host, 'c')));
    await tap(point(button(host, 'c')));
    await settle(host);
    expect(host.announced.slice(-2)).toEqual(['pick c 1 1', 'put c 1 1']);
  });
});

describe('PickAndPlace: pointer drag', () => {
  it(`drags once the pointer travels ${DRAG_THRESHOLD}px: the box follows, the zone under it is named`, async () => {
    const host = await mount<ZonesHost>(zones());
    const card = root(host).querySelector<HTMLElement>('.card[data-item="a"]') as HTMLElement;
    await drag(button(host, 'a'), point(zone(host, 'y')), false);
    await settle(host);
    expect([host.pick.dragging, host.pick.over]).toEqual(['a', 'y']);
    expect(button(host, 'a').hasAttribute('data-dragging')).toBe(true);
    expect(card.style.translate).not.toBe('');
    expect(zone(host, 'y').hasAttribute('data-over')).toBe(true);
    await mouse('mouseReleased', point(zone(host, 'y')));
    await settle(host);
    expect([[...host.placed], host.announced]).toEqual([[['a', 'y']], ['put a y -']]);
    expect([card.style.translate, host.pick.dragging, host.pick.over]).toEqual(['', null, null]);
  });

  it('the click after a drag is not a tap: nothing is picked', async () => {
    const host = await mount<ZonesHost>(zones());
    const clicks: number[] = [];
    host.addEventListener('click', (event) => clicks.push(event.detail), true);
    // Released outside: the item stays, and the click lands on its button (it has the pointer).
    await drag(button(host, 'a'), point(outside()));
    await settle(host);
    expect(clicks).toEqual([1]);
    expect([host.pick.picked, host.announced]).toEqual([null, []]);
    // The next tap is one again.
    await tap(point(button(host, 'b')));
    await settle(host);
    expect(host.pick.picked).toBe('b');
  });

  it('the click after a drag in a list is not a tap either', async () => {
    const host = await mount<ListHost>(list());
    const clicks: number[] = [];
    host.addEventListener('click', (event) => clicks.push(event.detail), true);
    await drag(button(host, 'a'), point(root(host).querySelectorAll('li')[2] as Element));
    await settle(host);
    expect([clicks, host.order.join(''), host.pick.picked, host.announced]).toEqual([
      [1],
      'bcade',
      null,
      ['put a 2 0'],
    ]);
  });

  it(`a press that travels less than ${DRAG_THRESHOLD}px is a tap: no drag, the click picks`, async () => {
    const host = await mount<ZonesHost>(zones());
    const start = point(button(host, 'a'));
    await mouse('mouseMoved', start);
    await mouse('mousePressed', start);
    await mouse('mouseMoved', { x: start.x + DRAG_THRESHOLD - 2, y: start.y + 1 }, true);
    await settle(host);
    expect(host.pick.dragging).toBeNull();
    await mouse('mouseReleased', { x: start.x + DRAG_THRESHOLD - 2, y: start.y + 1 });
    await settle(host);
    expect([host.pick.picked, host.announced]).toEqual(['a', ['pick a - -']]);
  });

  it('a drop outside every zone, or on its own zone, leaves the item where it was and ends a pick', async () => {
    const host = await mount<ZonesHost>(zones());
    await tap(point(button(host, 'b')));
    await drag(button(host, 'a'), point(outside()));
    await settle(host);
    expect([[...host.placed], host.pick.picked, host.announced]).toEqual([[], null, ['pick b - -']]);
    await drag(button(host, 'a'), point(zone(host, ''), 0, 60));
    await settle(host);
    expect([[...host.placed], host.announced]).toEqual([[], ['pick b - -']]);
  });

  it('keeps a pick while another item is dragged, until the drop', async () => {
    const host = await mount<ZonesHost>(zones());
    await tap(point(button(host, 'a')));
    await drag(button(host, 'b'), point(zone(host, 'x')), false);
    await settle(host);
    expect([host.pick.picked, host.pick.dragging]).toEqual(['a', 'b']);
    await mouse('mouseReleased', point(zone(host, 'x')));
    await settle(host);
    expect([host.pick.picked, [...host.placed]]).toEqual([null, [['b', 'x']]]);
  });

  it('Escape ends a drag: no drop, and the release is not a tap', async () => {
    const host = await mount<ZonesHost>(zones());
    await drag(button(host, 'a'), point(zone(host, 'x')), false);
    await settle(host);
    await userEvent.keyboard('{Escape}');
    await mouse('mouseReleased', point(zone(host, 'x')));
    await settle(host);
    expect([host.pick.dragging, host.pick.picked, [...host.placed], host.announced]).toEqual([
      null,
      null,
      [],
      [],
    ]);
  });

  it('a cancelled pointer or a lost capture ends the drag without a drop', async () => {
    const host = await mount<ZonesHost>(zones());
    for (const type of ['pointercancel', 'lostpointercapture']) {
      let pointerId = 0;
      host.addEventListener('pointerdown', (event) => (pointerId = event.pointerId), { once: true });
      await drag(button(host, 'a'), point(zone(host, 'x')), false);
      button(host, 'a').dispatchEvent(new PointerEvent(type, { pointerId, bubbles: true, composed: true }));
      await mouse('mouseReleased', point(zone(host, 'x')));
      await settle(host);
      expect([host.pick.dragging, [...host.placed]], type).toEqual([null, []]);
    }
  });

  it('a press with a release that never came ends at the next move without the button down', async () => {
    const host = await mount<ZonesHost>(zones());
    let pointerId = 0;
    host.addEventListener('pointerdown', (event) => (pointerId = event.pointerId), { once: true });
    await drag(button(host, 'a'), point(zone(host, 'x')), false);
    button(host, 'a').dispatchEvent(
      new PointerEvent('pointermove', { pointerId, buttons: 0, bubbles: true, composed: true }),
    );
    await settle(host);
    expect([host.pick.dragging, [...host.placed]]).toEqual([null, []]);
    await mouse('mouseReleased', point(zone(host, 'x')));
  });

  it('no menu opens and the browser drags nothing while an item is pressed, and only then', async () => {
    const host = await mount<ZonesHost>(zones());
    const blocked = () =>
      [new MouseEvent('contextmenu', INIT), new DragEvent('dragstart', INIT)].map((event) => {
        button(host, 'a').dispatchEvent(event);
        return event.defaultPrevented;
      });
    expect(blocked()).toEqual([false, false]);
    await mouse('mousePressed', point(button(host, 'a')));
    expect(blocked()).toEqual([true, true]);
    await mouse('mouseReleased', point(button(host, 'a')));
    expect(blocked()).toEqual([false, false]);
  });

  it("a drag from a picture in an item moves the item: the browser's own drag of the picture is cancelled", async () => {
    const host = await mount<ListHost>(list({}, true));
    const picture = root(host).querySelector('button[data-item="a"] img') as HTMLImageElement;
    await picture.decode();
    const starts: boolean[] = [];
    const heard = (event: DragEvent) => starts.push(event.defaultPrevented);
    window.addEventListener('dragstart', heard);
    const from = point(picture);
    const to = point(root(host).querySelectorAll('li')[2] as Element);
    await mouse('mouseMoved', from);
    await mouse('mousePressed', from);
    // A hand starts a drag a pixel a move: the browser's drag would start after 4 px, before the item's.
    for (let dy = 1; dy <= DRAG_THRESHOLD + 2; dy++)
      await mouse('mouseMoved', { x: from.x, y: from.y + dy }, true);
    await mouse('mouseMoved', to, true);
    await mouse('mouseReleased', to);
    window.removeEventListener('dragstart', heard);
    await settle(host);
    expect([starts, host.order.join(''), host.announced]).toEqual([[true], 'bcade', ['put a 2 0']]);
  });
});

describe('PickAndPlace: touch', () => {
  it('drags after a long press (`hold`), and the page does not scroll meanwhile', async () => {
    const host = await mount<ZonesHost>(zones({ hold: 400 }));
    const from = point(button(host, 'a'));
    const to = point(zone(host, 'y'));
    let down = 0;
    host.addEventListener('pointerdown', () => (down = performance.now()), { once: true });
    await touch('touchStart', from);
    await settle(host);
    expect(host.pick.dragging).toBeNull();
    await expect.poll(() => host.pick.dragging, { interval: 20 }).toBe('a');
    expect(performance.now() - down).toBeGreaterThanOrEqual(390);
    expect(button(host, 'a').hasAttribute('data-dragging')).toBe(true);
    for (const f of [0.3, 0.7, 1])
      await touch('touchMove', { x: from.x + (to.x - from.x) * f, y: from.y + (to.y - from.y) * f });
    await touch('touchEnd');
    await settle(host);
    expect([[...host.placed], host.announced]).toEqual([[['a', 'y']], ['put a y -']]);
  });

  it('a touch that moves before the long press is a scroll: no drag, no pick', async () => {
    const host = await mount<ZonesHost>(zones({ hold: 400 }));
    const from = point(button(host, 'a'));
    await touch('touchStart', from);
    await touch('touchMove', { x: from.x, y: from.y + 30 });
    await wait(450);
    await touch('touchEnd');
    await settle(host);
    expect([host.pick.dragging, host.pick.picked, [...host.placed]]).toEqual([null, null, []]);
  });

  it('a short touch is a tap: it picks', async () => {
    const host = await mount<ZonesHost>(zones({ hold: 400 }));
    const from = point(button(host, 'a'));
    await touch('touchStart', from);
    await touch('touchEnd');
    await settle(host);
    expect([host.pick.picked, host.pick.dragging]).toEqual(['a', null]);
  });

  it('with a handle, touches drag from the handle only; a mouse drags from anywhere', async () => {
    const host = await mount<ListHost>(list());
    const grip = root(host).querySelector('button[data-item="a"] .grip') as Element;
    const text = point(button(host, 'a'), 60);
    const row = (k: number) => point(root(host).querySelectorAll('li')[k] as Element);
    await touch('touchStart', text);
    for (const f of [0.5, 1]) await touch('touchMove', { x: text.x, y: text.y + (row(2).y - text.y) * f });
    await touch('touchEnd');
    await settle(host);
    expect([host.order.join(''), host.pick.dragging]).toEqual(['abcde', null]);
    const start = point(grip);
    await touch('touchStart', start);
    for (const f of [0.5, 1]) await touch('touchMove', { x: start.x, y: start.y + (row(2).y - start.y) * f });
    await touch('touchEnd');
    await settle(host);
    expect(host.order.join('')).toBe('bcade');
    await drag(button(host, 'e'), row(0));
    await settle(host);
    expect(host.order.join('')).toBe('ebcad');
  });

  it('with a handle and a hold, a touch drags from the handle at once, from the rest after the hold', async () => {
    const host = await mount<ZonesHost>(zones({ hold: 300, handle: '.grip' }));
    const to = point(zone(host, 'y'));
    const swipe = async (from: { x: number; y: number }, held = 0): Promise<string> => {
      await touch('touchStart', from);
      await wait(held);
      for (const f of [0.3, 0.7, 1])
        await touch('touchMove', { x: from.x + (to.x - from.x) * f, y: from.y + (to.y - from.y) * f });
      await touch('touchEnd');
      await settle(host);
      return [...host.placed.keys()].join('');
    };
    // The letter of a card, beside its grip.
    const letter = (item: string) => point(button(host, item), 14);
    expect(await swipe(letter('a'))).toBe('');
    expect(await swipe(letter('a'), 400)).toBe('a');
    expect(await swipe(point(button(host, 'b').querySelector('.grip') as Element))).toBe('ab');
  });

  it('takes the moves of a drag from the browser, and not that of a tap that slips', async () => {
    const host = await mount<ZonesHost>(zones({ handle: '.grip' }));
    const taken: boolean[] = [];
    host.addEventListener('touchmove', (event) => taken.push(event.defaultPrevented));
    const grip = button(host, 'a').querySelector('.grip') as Element;
    await touch('touchStart', point(grip));
    // Chromium tells the page of no move this short; iOS does, and gives no click once the page has taken it.
    grip.dispatchEvent(new TouchEvent('touchmove', INIT));
    for (const dy of [20, 40]) await touch('touchMove', point(grip, 0, dy));
    await touch('touchEnd');
    expect(taken).toEqual([false, true, true]);
  });

  it('with a handle, a touch elsewhere drags nothing, but opens no menu and no drag of the browser while it lasts', async () => {
    const host = await mount<ListHost>(list({}, true));
    const picture = root(host).querySelector('button[data-item="a"] img') as HTMLImageElement;
    const blocked = () =>
      [new MouseEvent('contextmenu', INIT), new DragEvent('dragstart', INIT)].map((event) => {
        picture.dispatchEvent(event);
        return event.defaultPrevented;
      });
    await touch('touchStart', point(picture));
    expect(blocked()).toEqual([true, true]);
    await touch('touchEnd');
    await settle(host);
    expect(blocked()).toEqual([false, false]);
    expect([host.pick.dragging, host.order.join('')]).toEqual([null, 'abcde']);
  });
});

describe('PickAndPlace: leaving, outside presses, disabled', () => {
  it('focus leaving the host puts a pick back without a word (leave: cancel)', async () => {
    const host = await mount<ZonesHost>(zones());
    button(host, 'a').focus();
    await userEvent.keyboard(' ');
    await userEvent.keyboard('{ArrowDown}');
    outside().focus();
    await settle(host);
    expect([host.pick.picked, [...host.placed], host.announced]).toEqual([
      null,
      [],
      ['pick a - -', 'target a x -'],
    ]);
  });

  it('focus leaving puts a moved item down where it is (leave: drop), an unmoved one goes back', async () => {
    const host = await mount<ListHost>(list());
    button(host, 'a').focus();
    await userEvent.keyboard(' ');
    await userEvent.keyboard('{ArrowDown}');
    await userEvent.keyboard('{ArrowDown}');
    outside().focus();
    await settle(host);
    expect([host.order, host.announced.at(-1)]).toEqual([['b', 'c', 'a', 'd', 'e'], 'put a 2 2']);
    button(host, 'b').focus();
    await userEvent.keyboard(' ');
    outside().focus();
    await settle(host);
    expect([host.pick.picked, host.order.join(''), host.announced.at(-1)]).toEqual([
      null,
      'bcade',
      'pick b 0 0',
    ]);
  });

  it('a move to something inside the host is not leaving; a tap on what takes no focus neither', async () => {
    const host = await mount<ZonesHost>(zones());
    await tap(point(button(host, 'a')));
    putButton(host, 'x').focus();
    await tap(point(zone(host, 'y'), 0, 80));
    await settle(host);
    expect(host.pick.picked).toBe('a');
  });

  it('a press outside the host ends the pick like leaving: cancel, or drop a moved item', async () => {
    const zonesHost = await mount<ZonesHost>(zones());
    await tap(point(button(zonesHost, 'a')));
    await tap(point(elsewhere()));
    await settle(zonesHost);
    expect([zonesHost.pick.picked, zonesHost.announced]).toEqual([null, ['pick a - -']]);
    document.body.replaceChildren();
    const listHost = await mount<ListHost>(list());
    button(listHost, 'a').focus();
    await userEvent.keyboard(' ');
    await userEvent.keyboard('{ArrowDown}');
    await tap(point(elsewhere()));
    await settle(listHost);
    expect([listHost.order.join(''), listHost.announced.at(-1)]).toEqual(['bacde', 'put a 1 1']);
  });

  it('disabled: forgets a pick and a drag, and keys, taps and drags do nothing', async () => {
    const host = await mount<ZonesHost>(zones());
    await tap(point(button(host, 'a')));
    await drag(button(host, 'b'), point(zone(host, 'x')), false);
    await settle(host);
    host.disabled = true;
    await settle(host);
    expect([host.pick.picked, host.pick.dragging]).toEqual([null, null]);
    const card = root(host).querySelector<HTMLElement>('.card[data-item="b"]') as HTMLElement;
    expect(card.style.translate).toBe('');
    await mouse('mouseReleased', point(zone(host, 'x')));
    await tap(point(button(host, 'c')));
    await drag(button(host, 'c'), point(zone(host, 'y')));
    host.pick.put('x');
    const event = new KeyboardEvent('keydown', { key: 'ArrowDown', cancelable: true });
    host.pick.click(new MouseEvent('click', { detail: 0 }), 'c');
    host.pick.keydown(event, 'c');
    await settle(host);
    expect([host.pick.picked, host.pick.dragging, [...host.placed], host.announced]).toEqual([
      null,
      null,
      [],
      ['pick a - -'],
    ]);
  });

  it('reset forgets a pick without a word', async () => {
    const host = await mount<ZonesHost>(zones());
    await tap(point(button(host, 'a')));
    host.pick.reset();
    await settle(host);
    expect([host.pick.picked, host.announced]).toEqual([null, ['pick a - -']]);
  });
});

describe('PickAndPlace: live preview (a list)', () => {
  it('the arrows move the picked item, announced from where it was heard; Space puts it down', async () => {
    const host = await mount<ListHost>(list());
    button(host, 'b').focus();
    await userEvent.keyboard(' ');
    await userEvent.keyboard('{ArrowDown}');
    await userEvent.keyboard('{End}');
    await settle(host);
    expect([host.shown.join(''), host.order.join('')]).toEqual(['acdeb', 'abcde']);
    await userEvent.keyboard('{Home}');
    button(host, 'b').focus();
    await userEvent.keyboard(' ');
    await settle(host);
    expect([host.order.join(''), host.announced]).toEqual([
      'bacde',
      ['pick b 1 1', 'target b 2 1', 'target b 4 2', 'target b 0 4', 'put b 0 0'],
    ]);
  });

  it('Space twice puts an item down where it started: an answer all the same', async () => {
    const host = await mount<ListHost>(list());
    button(host, 'c').focus();
    await userEvent.keyboard(' ');
    await userEvent.keyboard(' ');
    await settle(host);
    expect(host.announced).toEqual(['pick c 2 2', 'put c 2 2']);
  });

  it('a drag picks the item without a word, shows it under the pointer and puts it there on release', async () => {
    const host = await mount<ListHost>(list());
    const rows = () => [...root(host).querySelectorAll('li')];
    await drag(button(host, 'a'), point(rows()[3] as Element), false);
    await settle(host);
    expect([host.pick.picked, host.pick.dragging, host.shown.join('')]).toEqual(['a', 'a', 'bcdae']);
    expect(host.announced).toEqual([]);
    await mouse('mouseReleased', point(rows()[3] as Element));
    await settle(host);
    expect([host.order.join(''), host.pick.picked, host.announced]).toEqual(['bcdae', null, ['put a 3 0']]);
    // Back to where it started: put down there.
    await drag(button(host, 'b'), point(rows()[0] as Element, 0, -2));
    await settle(host);
    expect(host.announced.at(-1)).toBe('put b 0 0');
  });

  it('a drag that is cancelled puts the item back, announced', async () => {
    const host = await mount<ListHost>(list());
    let pointerId = 0;
    host.addEventListener('pointerdown', (event) => (pointerId = event.pointerId), { once: true });
    await drag(button(host, 'a'), point(root(host).querySelectorAll('li')[2] as Element), false);
    await settle(host);
    button(host, 'a').dispatchEvent(
      new PointerEvent('pointercancel', { pointerId, bubbles: true, composed: true }),
    );
    await settle(host);
    await mouse('mouseReleased', { x: 0, y: 0 });
    expect([host.pick.picked, host.order.join(''), host.announced]).toEqual([
      null,
      'abcde',
      ['cancel a 0 0'],
    ]);
  });

  it('dragging another item ends the pick of the first', async () => {
    const host = await mount<ListHost>(list());
    await tap(point(button(host, 'a')));
    await drag(button(host, 'c'), point(root(host).querySelectorAll('li')[4] as Element), false);
    await settle(host);
    expect([host.pick.picked, host.shown.join('')]).toEqual(['c', 'abdec']);
    await mouse('mouseReleased', point(root(host).querySelectorAll('li')[4] as Element));
    await settle(host);
    expect([host.order.join(''), host.announced]).toEqual(['abdec', ['pick a 0 0', 'put c 4 2']]);
  });
});

interface PartsHost extends Host<string> {
  readonly placed: Map<string, string>;
  /** `tap(event)` of every click on a slot. */
  readonly taps: boolean[];
}

/**
 * Cards `a`, `b`, `c` in a bank (the host); slots `x` and `y` are elements of their own outside it, its parts (like the
 * gaps of a word bank). A slot's button holds its card: a press drags it, a click puts the picked card there.
 */
function parts(options: Partial<PickAndPlaceOptions<string>> = {}): string {
  const tag = `x-bank-${++hosts}`;
  const slotTag = `x-slot-${hosts}`;
  const slots = () => [...document.querySelectorAll<LitElement & { key: string }>(slotTag)];
  const inside = (el: Element, x: number, y: number) => {
    const r = el.getBoundingClientRect();
    return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
  };
  customElements.define(
    tag,
    class extends LitElement {
      static override properties: PropertyDeclarations = { disabled: { type: Boolean } };
      declare disabled: boolean;
      readonly announced: string[] = [];
      readonly context = { announce: (message: string) => this.announced.push(message) };
      readonly placed = new Map<string, string>();
      readonly taps: boolean[] = [];
      readonly pick: PickAndPlace<string> = new PickAndPlace<string>(this, {
        destinations: () => ZONES,
        current: (item) => this.placed.get(item) ?? '',
        at: (x, y) => slots().find((slot) => inside(slot, x, y))?.key ?? (inside(this, x, y) ? '' : null),
        commit: (item, key) => {
          this.placed.set(item, key);
          for (const slot of slots()) slot.requestUpdate();
        },
        say,
        box: '.card',
        hold: 400,
        parts: slots,
        ...options,
      });

      constructor() {
        super();
        this.disabled = false;
      }

      protected override render(): TemplateResult {
        const pick = this.pick;
        return html`${STYLES}${ITEMS.filter((item) => !this.placed.get(item)).map(
          (item) => html`<span class="card"
            ><button
              type="button"
              data-item=${item}
              aria-pressed=${pick.picked === item ? 'true' : 'false'}
              @click=${(e: MouseEvent) => pick.click(e, item)}
              @keydown=${(e: KeyboardEvent) => pick.keydown(e, item)}
              @pointerdown=${(e: PointerEvent) => pick.pointerdown(e, item)}
            >
              ${item}
            </button></span
          >`,
        )}`;
      }
    },
  );
  customElements.define(
    slotTag,
    class extends LitElement {
      get key(): string {
        return this.dataset.key ?? '';
      }

      protected override render(): TemplateResult {
        const host = document.querySelector(tag) as PartsHost;
        const item = [...host.placed].find(([, key]) => key === this.key)?.[0];
        const pick = host.pick;
        return html`${STYLES}<span class="card"
          ><button
            type="button"
            data-key=${this.key}
            @click=${(e: MouseEvent) => {
              host.taps.push(pick.tap(e));
              if (pick.picked !== null) pick.put(this.key);
            }}
            @pointerdown=${(e: PointerEvent) => item && pick.pointerdown(e, item)}
            @touchmove=${pick.touchmove}
          >
            ${item ?? 'empty'}
          </button></span
        >`;
      }
    },
  );
  return tag;
}

async function mountParts(options: Partial<PickAndPlaceOptions<string>> = {}): Promise<PartsHost> {
  const tag = parts(options);
  const host = await mount<PartsHost>(tag);
  for (const key of ['x', 'y']) {
    const slot = document.createElement(tag.replace('x-bank-', 'x-slot-')) as LitElement;
    slot.dataset.key = key;
    slot.style.cssText = 'display: inline-block; margin: 60px 40px;';
    document.body.append(slot);
    await slot.updateComplete;
  }
  return host;
}

const slotButton = (key: string) =>
  [...document.querySelectorAll<LitElement>('[data-key]')]
    .find((slot) => slot.dataset.key === key)
    ?.shadowRoot?.querySelector('button') as HTMLButtonElement;

const renderSlots = () => {
  for (const slot of document.querySelectorAll<LitElement>('[data-key]')) slot.requestUpdate();
};

describe('PickAndPlace: parts outside the host', () => {
  it('focus moving to a part keeps the pick; from a part to anything else puts it back', async () => {
    const host = await mountParts();
    button(host, 'a').focus();
    await userEvent.keyboard(' ');
    slotButton('x').focus();
    slotButton('y').focus();
    await settle(host);
    expect(host.pick.picked).toBe('a');
    await userEvent.keyboard('{Enter}');
    await settle(host);
    expect([[...host.placed], host.announced]).toEqual([[['a', 'y']], ['pick a - -', 'put a y -']]);
    button(host, 'b').focus();
    await userEvent.keyboard(' ');
    slotButton('x').focus();
    outside().focus();
    await settle(host);
    expect([host.pick.picked, host.announced.at(-1)]).toEqual([null, 'pick b - -']);
  });

  it('Escape works with the focus on a part; a press on a part keeps the pick, one elsewhere ends it', async () => {
    const host = await mountParts();
    button(host, 'a').focus();
    await userEvent.keyboard(' ');
    slotButton('x').focus();
    await userEvent.keyboard('{Escape}');
    await settle(host);
    expect([host.pick.picked, host.announced]).toEqual([null, ['pick a - -', 'cancel a - -']]);
    await tap(point(button(host, 'b')));
    await tap(point(slotButton('x')));
    await settle(host);
    expect([...host.placed]).toEqual([['b', 'x']]);
    await tap(point(button(host, 'c')));
    await tap(point(elsewhere()));
    await settle(host);
    expect([host.pick.picked, host.announced.at(-1)]).toEqual([null, 'pick c - -']);
  });

  it('a card in a part drags to another part and back to the host; the click a drag brings is no tap', async () => {
    const host = await mountParts();
    host.placed.set('a', 'x');
    renderSlots();
    await settle(host);
    await drag(slotButton('x'), point(slotButton('y')), false);
    const box = slotButton('x').parentElement as HTMLElement;
    expect([host.pick.dragging, box.style.translate !== '']).toEqual(['a', true]);
    await mouse('mouseReleased', point(slotButton('y')));
    await settle(host);
    expect([[...host.placed], host.announced, box.style.translate]).toEqual([
      [['a', 'y']],
      ['put a y x'],
      '',
    ]);
    await tap(point(slotButton('x')));
    expect(host.taps).toEqual([false, true]);
    await drag(slotButton('y'), point(button(host, 'b')));
    await settle(host);
    expect([[...host.placed], host.announced.at(-1)]).toEqual([[['a', '']], 'put a - y']);
  });

  it('a touch on a card in a part drags it after the long press', async () => {
    const host = await mountParts();
    host.placed.set('b', 'x');
    renderSlots();
    await settle(host);
    const from = point(slotButton('x'));
    const to = point(slotButton('y'));
    await touch('touchStart', from);
    await expect.poll(() => host.pick.dragging, { interval: 20 }).toBe('b');
    for (const f of [0.3, 0.7, 1])
      await touch('touchMove', { x: from.x + (to.x - from.x) * f, y: from.y + (to.y - from.y) * f });
    await touch('touchEnd');
    await settle(host);
    expect([[...host.placed], host.announced]).toEqual([[['b', 'y']], ['put b y x']]);
  });

  it('a touch drag brings no click: the next tap, on an empty part that is not pressed, is a tap', async () => {
    const host = await mountParts();
    host.placed.set('b', 'x');
    renderSlots();
    await settle(host);
    const from = point(slotButton('x'));
    const to = point(slotButton('y'));
    await touch('touchStart', from);
    await expect.poll(() => host.pick.dragging, { interval: 20 }).toBe('b');
    for (const f of [0.3, 0.7, 1])
      await touch('touchMove', { x: from.x + (to.x - from.x) * f, y: from.y + (to.y - from.y) * f });
    await touch('touchEnd');
    await settle(host);
    expect([...host.placed]).toEqual([['b', 'y']]);
    await touch('touchStart', point(slotButton('x')));
    await touch('touchEnd');
    await settle(host);
    expect(host.taps).toEqual([true]);
  });
});
