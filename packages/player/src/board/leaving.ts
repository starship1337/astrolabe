/**
 * Tells when the focus has left a frame, what `selector` finds, for good: once the press that took it is over, after its
 * click. What goes then (the dock, the field a text is typed in) would move the page under the pointer sooner, and the
 * press would miss what it was for.
 */
export class Leaving {
  readonly #root: ShadowRoot;
  readonly #selector: string;
  readonly #left: () => void;
  /** A pointer is down on the page. */
  #held = false;
  #out = false;

  constructor(root: ShadowRoot, selector: string, left: () => void) {
    this.#root = root;
    this.#selector = selector;
    this.#left = left;
  }

  /** Follows the presses while the element is on the page. */
  listen(signal: AbortSignal): void {
    const options = { capture: true, signal };
    const release = (): void => {
      this.#held = false;
      if (this.#out) this.#check();
    };
    document.addEventListener('pointerdown', () => (this.#held = true), options);
    document.addEventListener('pointerup', release, options);
    document.addEventListener('pointercancel', release, options);
  }

  /** The focus goes out of something in the frame, maybe to something else in it. */
  readonly focusOut = (): void => {
    this.#out = true;
    if (!this.#held) this.#check();
  };

  #check(): void {
    this.#out = false;
    // After the click that ends the press.
    setTimeout(() => {
      const inside = this.#root.activeElement?.closest(this.#selector) != null;
      if (!inside && document.hasFocus()) this.#left();
    });
  }
}
