/**
 * A box of a built-in that scrolls sideways (`astl-scroll`), with a cue that it does: a shadow at each side with more
 * to see, as wide as what is hidden there up to 12 px, on whatever the page has under the box. The style alone cannot
 * tell whether there is more. Its usual stand-in, covers in the page's colour that scroll away from over shadows that
 * stay, painted that colour over a page's paper, beside a grid that fits too.
 */
import { type CSSResult, css, type ReactiveControllerHost } from 'lit';

/** The widest a shadow gets, in px. */
const WIDEST = 12;

/** The mark is a rem narrower than the box: a new text size, which changes what scrolls, then changes it too. */
export const scrollShadowStyles: CSSResult = css`
  .astl-scroll {
    overflow-x: auto;
    background:
      radial-gradient(farthest-side at 0 50%, color-mix(in srgb, var(--astl-ink) 35%, transparent), transparent)
        left / 0 100% no-repeat,
      radial-gradient(farthest-side at 100% 50%, color-mix(in srgb, var(--astl-ink) 35%, transparent), transparent)
        right / 0 100% no-repeat;
    scrollbar-color: var(--astl-outline) transparent;
  }
  .astl-scroll > .astl-width-mark {
    inline-size: calc(100% - 1rem);
  }
`;

/**
 * Keeps the shadows of the host's `astl-scroll` box up to date: as it scrolls, as the host updates, and with the width
 * of the mark the box holds (`astl-width-mark`, of no height). Never with the size of the box or of what scrolls in it:
 * a host fits that to a new width, and so changes their height, in an observer of its own, which browsers report as a
 * ResizeObserver loop. A box with nothing in it to focus (`bare`) takes the focus itself while there is more to see, so
 * that a keyboard scrolls it too.
 */
export function followScroll(
  host: ReactiveControllerHost & { readonly renderRoot: ParentNode },
  { bare = false }: { readonly bare?: boolean } = {},
): void {
  let box: HTMLElement | null = null;
  let observer: ResizeObserver | null = null;
  const draw = () => {
    if (box === null) return;
    const more = box.scrollWidth - box.clientWidth;
    // Right to left, it counts down from 0 at the right side.
    const left = box.scrollLeft + (getComputedStyle(box).direction === 'rtl' ? more : 0);
    // Both widths are whole numbers, so a pixel more may be none. Through the CSSOM, which a strict CSP allows.
    const shadow = (hidden: number) => `${Math.min(WIDEST, Math.max(0, hidden - 1))}px 100%`;
    box.style.setProperty('background-size', `${shadow(left)}, ${shadow(more - left)}`);
    if (!bare) return;
    if (more > 1) box.tabIndex = 0;
    else box.removeAttribute('tabindex');
  };
  // A frame later: a host sizes what scrolls once it has updated, or in that observer.
  const drawSoon = () => requestAnimationFrame(draw);
  const stop = () => {
    observer?.disconnect();
    box?.removeEventListener('scroll', draw);
    box = null;
  };
  const watch = () => {
    const found = host.renderRoot.querySelector<HTMLElement>('.astl-scroll');
    if (found !== box) {
      stop();
      box = found;
      box?.addEventListener('scroll', draw, { passive: true });
      const mark = box?.querySelector('.astl-width-mark');
      if (mark && typeof ResizeObserver === 'function') {
        observer ??= new ResizeObserver(drawSoon);
        observer.observe(mark);
      }
    }
    drawSoon();
  };
  host.addController({ hostConnected: watch, hostUpdated: watch, hostDisconnected: stop });
}
