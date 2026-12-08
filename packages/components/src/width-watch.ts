/**
 * A built-in's own width, followed without size containment: as a size container (`container-type`) an element takes
 * no width from its content, so in a float, an inline-block, a flex row or a grid column sized by its content it got
 * none (a floated true or false was 0 px wide). It follows a mark instead, a line of no height across the element
 * (`astl-width-mark` in block-styles.ts), which the element's own layout never resizes in the flow: measured at once
 * when watched, before it is painted; a resize applies a frame later, outside the observer's delivery (in a box sized
 * by its content a change of layout changes the element's width, which would loop: a ResizeObserver loop error); a
 * mark just shown (from a hidden page) applies at once, so a phone never sees the other layout for a frame. In a box
 * sized by its content that one change may still report the loop, once, as the player's own width may (it follows
 * its width the same way).
 */
export class WidthWatch {
  readonly #apply: (width: number) => void;
  #observer: ResizeObserver | null = null;
  #mark: Element | null = null;
  /** The mark's last width, 0 while hidden; and the frame a resize applies in. */
  #seen = 0;
  #frame = 0;

  /** `apply` gets the mark's width in px, never 0 (a hidden element keeps the layout it had). */
  constructor(apply: (width: number) => void) {
    this.#apply = apply;
  }

  /** Follows `mark`, or nothing when null; the mark it follows already changes nothing. */
  watch(mark: Element | null): void {
    if (mark === this.#mark) return;
    this.stop();
    this.#mark = mark;
    if (mark === null || typeof ResizeObserver !== 'function') return;
    this.#observer ??= new ResizeObserver((entries) => {
      const entry = entries.find((one) => one.target === this.#mark);
      if (entry === undefined) return;
      const width = entry.contentRect.width;
      const shown = this.#seen === 0;
      this.#seen = width;
      cancelAnimationFrame(this.#frame);
      if (shown) this.#use(width);
      else this.#frame = requestAnimationFrame(() => this.#use(width));
    });
    this.#seen = mark.clientWidth;
    this.#use(this.#seen);
    this.#observer.observe(mark);
  }

  /** Stops following (the element left the page); `watch` starts again. */
  stop(): void {
    this.#observer?.disconnect();
    cancelAnimationFrame(this.#frame);
    this.#mark = null;
    this.#seen = 0;
  }

  #use(width: number): void {
    if (width > 0) this.#apply(width);
  }
}

/** `px` in rem of the page's root font size, as a container query reads rem. */
export function rems(px: number): number {
  return px / (Number.parseFloat(getComputedStyle(document.documentElement).fontSize) || 16);
}
