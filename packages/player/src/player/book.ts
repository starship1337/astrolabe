/**
 * A book (`kind="book"`) in the player, in a module of its own: a view that is no book never loads it. It says when the
 * player is wide enough for a spread, two pages side by side, draws the spread and slides the pages of a new one in.
 * Without it (or when its chunk fails) a book plays one page at a time, as an exercise.
 */
import { css } from 'lit';

/** Narrowest player (rem) that shows a book a spread at a time; narrower, one page at a time. */
const SPREAD_MIN_REM = 56;
/** A spread's turn: its pages come in from the side of travel. */
const TURN_MS = 240;
const TURN_DISTANCE_REM = 1.5;

/** A spread: two pages side by side (the first on the start side), a line between them as the spine. */
const bookSheet = css`
  .root[data-spread] > * {
    max-inline-size: 1240px;
  }
  .root[data-spread] astl-doc {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    column-gap: var(--astl-space-5);
  }
  .root[data-spread] astl-doc > astl-page:not([hidden]) + astl-page:not([hidden]) {
    border-inline-start: var(--astl-outline-width) solid var(--astl-line);
    padding-inline-start: var(--astl-space-5);
  }
`.styleSheet;

/** Adopts the stylesheet of spreads in a player's root, once. */
export function adoptBookSheet(root: Node): void {
  if (bookSheet !== undefined && root instanceof ShadowRoot && !root.adoptedStyleSheets.includes(bookSheet)) {
    root.adoptedStyleSheets = [...root.adoptedStyleSheets, bookSheet];
  }
}

/**
 * Tells `spread` whether `host` is wide enough for a spread (in the root font size), less the `room` (px) something
 * beside the pages takes (a table of contents), now and on every resize. The observer is the caller's to disconnect,
 * and to observe `host` again when it is connected again.
 */
export function watchSpread(
  host: HTMLElement,
  spread: (wide: boolean) => void,
  room: () => number = () => 0,
): ResizeObserver {
  const measure = (width: number) => {
    const rem = Number.parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
    spread(width - room() >= SPREAD_MIN_REM * rem);
  };
  const observer = new ResizeObserver(([entry]) => {
    if (entry !== undefined) measure(entry.contentRect.width);
  });
  observer.observe(host);
  measure(host.clientWidth);
  return observer;
}

/**
 * The pages of a new spread come in from the side of travel (`direction` 1 forwards, mirrored right to left); they just
 * appear with reduced motion or forced colours.
 */
export function turn(pages: readonly HTMLElement[], direction: 1 | -1, rtl: boolean): void {
  if (matchMedia('(prefers-reduced-motion: reduce), (forced-colors: active)').matches) return;
  const offset = `translateX(${(rtl ? -direction : direction) * TURN_DISTANCE_REM}rem)`;
  for (const page of pages) {
    page.animate(
      [
        { opacity: 0, transform: offset },
        { opacity: 1, transform: 'none' },
      ],
      { duration: TURN_MS, easing: 'ease-out' },
    );
  }
}
