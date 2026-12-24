import type { ElementContext } from '@astl/core';
import type { ReactiveController, ReactiveControllerHost } from 'lit';
import { type Axis, arrowDelta } from './keys.js';

/** Pointer travel (px) that turns a press into a drag; anything shorter is a tap. */
export const DRAG_THRESHOLD = 6;

/**
 * The moments a student hears: an item is picked, a destination is chosen (arrow keys), the item is put somewhere,
 * or it goes back where it was.
 */
export type PickMoment = 'pick' | 'target' | 'put' | 'cancel';

/** The element a PickAndPlace works for: a component element (an `AstlElement`) or anything shaped like one. */
export interface PickAndPlaceHost extends ReactiveControllerHost, HTMLElement {
  readonly disabled: boolean;
  readonly context: Pick<ElementContext, 'announce'>;
}

/** What a component tells PickAndPlace. Read on every use, so a getter can follow an attribute. */
export interface PickAndPlaceOptions<D> {
  /** Where `item` can go, in the order the arrow keys step through. */
  destinations(item: string): readonly D[];
  /** Where `item` is now (its answer, or where it starts). */
  current(item: string): D;
  /** The destination under a pointer at viewport point `x`, `y` while `item` is dragged, or null. */
  at(x: number, y: number, item: string): D | null;
  /** Puts `item` at `to`: the answer changes (report it with `emitChange`). */
  commit(item: string, to: D): void;
  /**
   * The announcement of a moment, in the component's own messages. `to` is where the item is (or would go: `target`)
   * after the moment; `from` is where the student last knew it to be (where it was picked, or the last target).
   */
  say(moment: PickMoment, item: string, to: D, from: D): string;
  /** After an item is picked, gets a new target, is put or goes back: e.g. to move a roving tab stop along with it. */
  changed?(item: string): void;
  /** The arrow keys that step through the destinations. Default `both`. */
  readonly axis?: Axis;
  /** Past the last destination comes the first, and back. */
  readonly wrap?: boolean;
  /**
   * Page Up and Page Down move this many destinations forward and back (a timeline's step of snap places); without
   * it they stay with the page.
   */
  readonly page?: number;
  /**
   * `follow` (default): a dragged item stays where it is until it is put, `over` names the destination under the
   * pointer and the `box` around the pressed element moves with the pointer; a pick from before the drag stays until
   * the drag ends. Putting an item where it is changes nothing: it goes back.
   * `live`: the item is shown where it would go (a list being reordered): a drag picks the item and its target
   * follows the pointer, and putting it down is an answer even where it started.
   */
  readonly preview?: 'follow' | 'live';
  /** `follow`: a CSS selector for the box, around the pressed element, that moves with the pointer. */
  readonly box?: string;
  /**
   * Focus leaving the host (or a press outside it) with an item picked: `cancel` (default) puts it back without a
   * word; `drop` puts it at its target (announced) when it has one other than where it is, else puts it back.
   */
  readonly leave?: 'cancel' | 'drop';
  /** A touch drags only after it is held this long (ms) without moving; a touch that moves sooner scrolls the page. */
  readonly hold?: number;
  /**
   * The part of an item (CSS selector) touches drag it by at once: the page does not scroll from it. Elsewhere they
   * drag after the `hold`, without one never: they scroll, and are presses all the same (no menu, no drag of the
   * browser's). Mouse and pen drag anywhere.
   */
  readonly handle?: string | null;
  /**
   * Elements outside the host that take part, such as destinations elsewhere in the page (the gaps of a word bank):
   * focus moving to them and presses on them keep a pick. Items may sit there too (a gap holding a word).
   */
  parts?(): Iterable<Element>;
}

/** A pointer pressed on an item: a tap, or a drag once it travels DRAG_THRESHOLD px (a touch: once it is armed). */
interface Press {
  readonly item: string;
  readonly pointer: number;
  readonly x: number;
  readonly y: number;
  readonly box: HTMLElement | null;
  armed: boolean;
  dragging: boolean;
  timer?: ReturnType<typeof setTimeout>;
}

/**
 * Pick and place, with every way in (WCAG 2.2: 2.1.1 keyboard, 2.5.7 dragging movements):
 * - keyboard: Space or Enter on an item picks it (a native button click), the arrow keys choose a destination (Home
 *   and End: the first and the last), Space or Enter on it again puts it there, Escape puts it back;
 * - one pointer, no dragging: tap an item, then a destination (`put`) or another item (with a `place`: put there;
 *   without: pick that one instead);
 * - a drag once the pointer travels DRAG_THRESHOLD px, with pointer capture; the click after a drag is not a tap;
 *   a touch drags after a long press (`hold`) or from a handle (`handle`), so other touches scroll the page.
 * Escape and a press outside the host work wherever the focus is; held keys do not repeat a pick; Alt, Ctrl and Meta
 * shortcuts stay with the browser; a disabled host forgets any pick. Announcements go through `context.announce`.
 * While an item is pressed the browser opens no menu over it and drags nothing in it: a picture or a link is a drag
 * source of the browser's, whose drag would take the pointer away from the item.
 *
 * Wire each item: `@click=${(e) => pick.click(e, id)}`, `@keydown=${(e) => pick.keydown(e, id)}`,
 * `@pointerdown=${(e) => pick.pointerdown(e, id)}` and, on what a touch drags it by (its `handle`, else the item),
 * `@touchmove=${pick.touchmove}`. A press's moves, release and menu are heard on the document, also for items outside
 * the host.
 */
export class PickAndPlace<D> implements ReactiveController {
  readonly #host: PickAndPlaceHost;
  readonly #options: PickAndPlaceOptions<D>;
  #picked: string | null = null;
  #target: D | null = null;
  #said: D | null = null;
  #dragging: string | null = null;
  #over: D | null = null;
  #press: Press | null = null;
  /** A drag just ended: the click that follows its release is not a tap (keyboard clicks have detail 0). */
  #dragged = false;
  #listening = false;

  constructor(host: PickAndPlaceHost, options: PickAndPlaceOptions<D>) {
    this.#host = host;
    this.#options = options;
    host.addController(this);
  }

  /** The item picked with the keyboard or a tap, waiting for a destination. */
  get picked(): string | null {
    return this.#picked;
  }

  /** The destination the arrow keys chose for the picked item; null: where it is. */
  get target(): D | null {
    return this.#target;
  }

  /** The item being dragged. */
  get dragging(): string | null {
    return this.#dragging;
  }

  /** The destination under the dragged item. */
  get over(): D | null {
    return this.#over;
  }

  /**
   * Once a touch drags, its moves are the item's: the page does not scroll (after a `hold` it still could), and the
   * browser takes a drag that ends fast for no scroll of its own (`ownTouch`). Bound on items, not the host: a
   * non-passive touch listener makes the browser wait for it before scrolling.
   */
  readonly touchmove: AddEventListenerOptions & EventListenerObject = {
    handleEvent: (event: TouchEvent): void => {
      if (this.#press?.dragging && event.cancelable) event.preventDefault();
    },
    passive: false,
  };

  hostDisconnected(): void {
    this.reset();
    this.#fresh();
  }

  hostUpdate(): void {
    if (this.#host.disabled && (this.#picked !== null || this.#press !== null)) this.reset();
  }

  /** Picks `item`, announced. */
  pick(item: string): void {
    const at = this.#options.current(item);
    this.#picked = item;
    this.#target = null;
    this.#said = at;
    this.#say('pick', item, at, at);
    this.#changed(item);
  }

  /** Puts the picked item at `to`, announced; where it already is, it goes back (unless the preview is `live`). */
  put(to: D): void {
    const item = this.#picked;
    if (item === null || this.#host.disabled) return;
    if (this.#options.preview !== 'live' && to === this.#options.current(item)) this.cancel();
    else this.#place(item, to);
  }

  /** Puts the picked item back where it is, announced. */
  cancel(): void {
    this.#cancel(true);
  }

  /** Forgets any pick and drag without a word, e.g. when answers are set from outside. */
  reset(): void {
    this.#endPress();
    this.#picked = null;
    this.#target = null;
    this.#sync();
  }

  /**
   * A click on `item` (a tap, or Space or Enter on its button) picks it. While an item is picked: with a `place` (the
   * clicked item stands for a destination, like a position in a list) the picked item is put there; without, a click
   * on the picked item puts it at its target (or back), and a click on another item picks that one instead.
   */
  click(event: MouseEvent, item: string, place?: D): void {
    if (!this.tap(event) || this.#host.disabled) return;
    const picked = this.#picked;
    if (picked === null) this.pick(item);
    else if (place !== undefined) this.put(place);
    else if (picked !== item) this.pick(item);
    else this.put(this.#target ?? this.#options.current(item));
  }

  /**
   * Whether a click is a tap (or Space or Enter on a button), not the click a drag's release brings, which it uses up:
   * for clicks that do more than `click`.
   */
  tap(event: MouseEvent): boolean {
    if (!this.#dragged || event.detail === 0) return true;
    this.#fresh();
    return false;
  }

  /**
   * Arrow keys (and Home, End, and Page Up and Page Down with `page`) on the picked `item` choose its target; from an
   * item that stands at none of its destinations (a card not yet on a timeline), any move goes to the first. Returns
   * true when the key was used.
   */
  keydown(event: KeyboardEvent, item: string): boolean {
    if (this.#host.disabled) return false;
    // A held key repeats clicks: it would pick and put items one after another.
    if (event.repeat && (event.key === 'Enter' || event.key === ' ')) {
      event.preventDefault();
      return true;
    }
    if (event.altKey || event.ctrlKey || event.metaKey || this.#picked !== item) return false;
    const options = this.#options;
    const list = options.destinations(item);
    const n = list.length;
    const known = list.indexOf(this.#target ?? options.current(item));
    const at = Math.max(0, known);
    const paged = options.page !== undefined && (event.key === 'PageUp' || event.key === 'PageDown');
    const delta = paged
      ? (event.key === 'PageUp' ? 1 : -1) * (options.page ?? 1)
      : arrowDelta(event, options.axis ?? 'both', this.#host);
    let next: number;
    if (delta !== 0 && known < 0) next = 0;
    else if (delta !== 0)
      next = options.wrap ? (((at + delta) % n) + n) % n : Math.min(Math.max(at + delta, 0), n - 1);
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = n - 1;
    else return false;
    event.preventDefault();
    const to = list[next];
    if ((next !== at || known < 0) && to !== undefined) {
      const from = this.#said ?? to;
      this.#target = to;
      this.#said = to;
      this.#say('target', item, to, from);
      this.#changed(item);
    }
    return true;
  }

  /** A press on `item` with the primary button, a finger or a pen: a tap or the start of a drag. */
  pointerdown(event: PointerEvent, item: string): void {
    // A press whose release never came must not leave an item hanging.
    this.#endPress();
    this.#fresh();
    const options = this.#options;
    const touch = event.pointerType === 'touch';
    const { handle, hold } = options;
    if (this.#host.disabled || !event.isPrimary || event.button !== 0) return;
    // A touch that may scroll the page (off the handle, or before the hold) is a press all the same, for what the
    // browser would do meanwhile (a menu, a drag of a picture).
    const armed =
      !touch ||
      (handle ? event.composedPath().some((node) => node instanceof Element && node.matches(handle)) : !hold);
    const target = event.currentTarget as HTMLElement;
    const press: Press = {
      item,
      pointer: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      box: options.box ? target.closest<HTMLElement>(options.box) : null,
      armed,
      dragging: false,
    };
    this.#press = press;
    this.#hear('addEventListener');
    if (!armed) {
      if (!hold) return;
      press.timer = setTimeout(() => {
        if (this.#press === press && !this.#host.disabled) this.#start(press);
      }, hold);
    } else if (!touch) {
      // Moves and the release outside the item still reach it (touches are captured anyway).
      try {
        target.setPointerCapture(event.pointerId);
      } catch {
        // A synthetic pointer (not active in the browser) cannot be captured; its events reach the document anyway.
      }
    }
  }

  readonly #move = (event: PointerEvent): void => {
    const press = this.#press;
    if (press === null || event.pointerId !== press.pointer) return;
    if ((event.buttons & 1) === 0) {
      this.#lost(event);
      return;
    }
    const dx = event.clientX - press.x;
    const dy = event.clientY - press.y;
    const far = Math.hypot(dx, dy) >= DRAG_THRESHOLD;
    if (!press.armed) {
      // A touch that moves before the long press, or off the handle, scrolls the page: let it go.
      if (far) this.#endPress();
      return;
    }
    if (!press.dragging) {
      if (!far) return;
      this.#start(press);
    }
    event.preventDefault();
    if (press.box !== null) press.box.style.translate = `${dx}px ${dy}px`;
    const over = this.#options.at(event.clientX, event.clientY, press.item);
    if (over !== this.#over) {
      this.#over = over;
      this.#host.requestUpdate();
    }
    if (this.#options.preview === 'live' && over !== null && over !== this.#target) {
      this.#target = over;
      this.#changed(press.item);
    }
  };

  readonly #up = (event: PointerEvent): void => {
    const press = this.#press;
    if (press === null || event.pointerId !== press.pointer) return;
    const over = this.#over;
    this.#endPress();
    // Not dragged: a tap, and the click that follows picks or puts.
    if (!press.dragging) return;
    const item = press.item;
    const at = this.#options.current(item);
    if (this.#options.preview === 'live') this.#place(item, this.#target ?? at);
    else if (over !== null && over !== at) this.#place(item, over);
    // A drag is a move of its own: a pick from before it goes back.
    else this.#cancel(false);
  };

  /** The pointer was cancelled, lost its capture, or its release was missed. */
  readonly #lost = (event: PointerEvent): void => {
    const press = this.#press;
    if (press === null || event.pointerId !== press.pointer) return;
    this.#endPress();
    if (press.dragging && this.#options.preview === 'live') this.#cancel(true);
  };

  /**
   * A pressed item is ours: a long press opens no menu over it, and a picture or a link in it starts no drag of the
   * browser's (`dragstart`), which would cancel the pointer and so the item's own drag.
   */
  readonly #native = (event: Event): void => {
    if (this.#press !== null) event.preventDefault();
  };

  /**
   * Focus moving to anything outside the host and its parts. A move to nothing (a tap on something that takes no
   * focus, like a zone) is not leaving: presses outside are handled on their own.
   */
  readonly #focusin = (event: FocusEvent): void => {
    if (!this.#press?.dragging && !this.#owns(event.composedPath())) this.#leave();
  };

  /** The next press anywhere starts afresh: a touch drag's release brings no click that would use the flag up. */
  readonly #fresh = (): void => {
    this.#dragged = false;
    document.removeEventListener('pointerdown', this.#fresh, true);
  };

  readonly #outside = (event: PointerEvent): void => {
    if (!this.#owns(event.composedPath())) this.#leave();
  };

  /** Escape cancels a pick or a drag wherever the focus is (a destination button, or nowhere after a tap). */
  readonly #escape = (event: KeyboardEvent): void => {
    if (event.key !== 'Escape') return;
    event.preventDefault();
    event.stopPropagation();
    this.#endPress();
    this.#cancel(true);
  };

  #start(press: Press): void {
    press.armed = true;
    press.dragging = true;
    this.#dragging = press.item;
    if (this.#options.preview === 'live' && this.#picked !== press.item) {
      this.#cancel(false);
      this.#picked = press.item;
      this.#target = null;
      this.#said = this.#options.current(press.item);
    }
    this.#changed(press.item);
  }

  #place(item: string, to: D): void {
    const from = (item === this.#picked ? this.#said : null) ?? this.#options.current(item);
    this.#picked = null;
    this.#target = null;
    this.#options.commit(item, to);
    this.#say('put', item, to, from);
    this.#changed(item);
  }

  #cancel(announce: boolean): void {
    const item = this.#picked;
    if (item === null) return;
    const at = this.#options.current(item);
    const from = this.#said ?? at;
    this.#picked = null;
    this.#target = null;
    if (announce) this.#say('cancel', item, at, from);
    this.#changed(item);
  }

  #leave(): void {
    const item = this.#picked;
    const to = this.#target;
    if (item === null) return;
    if (this.#options.leave === 'drop' && to !== null && to !== this.#options.current(item))
      this.#place(item, to);
    else this.#cancel(false);
  }

  #endPress(): void {
    const press = this.#press;
    if (press === null) return;
    clearTimeout(press.timer);
    press.box?.style.removeProperty('translate');
    this.#hear('removeEventListener');
    if (press.dragging) {
      this.#dragged = true;
      document.addEventListener('pointerdown', this.#fresh, true);
    }
    this.#press = null;
    this.#dragging = null;
    this.#over = null;
    this.#sync();
  }

  #say(moment: PickMoment, item: string, to: D, from: D): void {
    this.#host.context.announce(this.#options.say(moment, item, to, from));
  }

  #changed(item: string): void {
    this.#options.changed?.(item);
    this.#sync();
  }

  /** Requests a render; Escape, presses and focus outside are heard on the document only while something is picked. */
  #sync(): void {
    this.#listen();
    this.#host.requestUpdate();
  }

  #listen(): void {
    const on = this.#host.isConnected && (this.#picked !== null || this.#dragging !== null);
    if (on === this.#listening) return;
    this.#listening = on;
    const method = on ? 'addEventListener' : 'removeEventListener';
    document[method]('pointerdown', this.#outside as EventListener, true);
    document[method]('keydown', this.#escape as EventListener, true);
    document[method]('focusin', this.#focusin as EventListener, true);
  }

  /**
   * The moves, release, menu and drag start of a press, heard on the document while it lasts (the item may be
   * anywhere, its picture in the light DOM or in a shadow root).
   */
  #hear(method: 'addEventListener' | 'removeEventListener'): void {
    document[method]('pointermove', this.#move as EventListener);
    document[method]('pointerup', this.#up as EventListener);
    document[method]('pointercancel', this.#lost as EventListener);
    document[method]('lostpointercapture', this.#lost as EventListener);
    document[method]('contextmenu', this.#native);
    document[method]('dragstart', this.#native);
  }

  /** Whether an event's composed path runs through the host or one of its parts. */
  #owns(path: readonly EventTarget[]): boolean {
    return [this.#host, ...(this.#options.parts?.() ?? [])].some((el) => path.includes(el));
  }
}
