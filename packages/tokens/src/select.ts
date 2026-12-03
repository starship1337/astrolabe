/**
 * A native select's chevron. A module of its own: the player's first load takes `tokensCss`, and a bundler keeps all
 * of a module's exports in one chunk, so this goes only where a select needs it (the kit, a component's chunk).
 *
 * A host themes it with custom properties, which inherit through shadow roots: `--astl-select-arrow-color` (default
 * the text colour), `--astl-select-arrow-size` (half its width, its height; default 0.3125em), `--astl-select-arrow-stroke`
 * (default 0.1em) and `--astl-select-arrow-inset` (from the inner edge; default 0.75rem). The end padding follows the
 * inset and the size, so the text never runs under the chevron.
 */
const ARM = 'var(--astl-select-arrow-size,0.3125em)';
const INSET = 'var(--astl-select-arrow-inset,0.75rem)';
const HALF = 'var(--astl-select-arrow-stroke,.1em) / 2';
const COLOR = 'var(--astl-select-arrow-color,currentColor)';
/** The room between the chevron and the text. */
const ROOM = '0.375rem';
/**
 * One arm in the chevron's box, which is twice as wide as high: a stroke, its edges softened by half a pixel, along
 * the diagonal from a top corner to the middle of the bottom edge (a third of the way along a 45-degree gradient line
 * in such a box). Both arms in one box, so no seam parts them; its bottom edge cuts their tip flat.
 */
const arm = (angle: string): string =>
  `linear-gradient(${angle},transparent calc(100% / 3 - ${HALF} - .5px),${COLOR} calc(100% / 3 - ${HALF}) ` +
  `calc(100% / 3 + ${HALF}),transparent calc(100% / 3 + ${HALF} + .5px))`;

/**
 * Native selects with a chevron of their own, inset from the inline end: the platform's arrow keeps a few pixels from
 * the border whatever the padding (Chromium), so `appearance: none` drops it and two gradients draw a chevron in the
 * text colour, with end padding that keeps the text clear of it. Mirrored in right-to-left text. Forced colours drop
 * gradients, so the platform's own arrow comes back there. `selector` is one selector, not a list (the right-to-left
 * rule appends `:dir(rtl)` to it). Goes after the rules that give the select its padding and background.
 */
export function nativeSelectCss(selector: string): string {
  return (
    `${selector}{appearance:none;padding-inline-end:calc(${INSET} + 2 * ${ARM} + ${ROOM});` +
    `background-image:${arm('45deg')},${arm('-45deg')};background-size:calc(2 * ${ARM}) ${ARM};` +
    `background-repeat:no-repeat;background-position:right ${INSET} center}` +
    `${selector}:dir(rtl){background-position:left ${INSET} center}` +
    `@media (forced-colors:active){${selector}{appearance:auto;background-image:none}}`
  );
}
