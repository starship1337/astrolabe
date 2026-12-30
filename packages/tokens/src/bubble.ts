/**
 * The look of speech bubbles (`<astl-bubble>`): who speaks on one side, the words in a box with a tail pointing there. A
 * module of its own, as box.ts and steps.ts, for where bubbles are drawn (the player's module of bubbles, the editor's
 * surface).
 *
 * The parts are the player's: `.astl-bubble-who` holds the speaker's picture (`.astl-bubble-face`, round) over their name
 * (`.astl-bubble-name`), or the name alone in its place, on the first line of the words; `.astl-bubble-say` is the room
 * beside it, and `.astl-bubble-words` in it the box, as wide as its words need (an `inline-block`, by which a field knows
 * a box that takes its width from what it holds). `side='end'` puts the speaker at the end of the row.
 *
 * The tail takes the box's own colours, an author's too: its two edges in the border's, and the background between them,
 * over the line of the box, which shows only through a fill that lets it. It points at the middle of the picture, or of
 * the first line of the words. The picture is smaller where there is little room: in a column, in a step of a row, and on
 * a phone (`narrow`). Where the words beside it would break in the middle, as in large text on a phone (`least`), the
 * speaker stands over them on the same side, the name beside the picture, and the tail points up. A bubble with a
 * `palette` has that slot's colours. High contrast needs nothing of its own, as its palette has light fills; forced
 * colours keep the tail, in the system's colours whatever an author's are; print keeps the colours.
 */
import { PALETTE } from './tokens.js';

/**
 * The properties of an author's style on a bubble that say where it stands, which are the whole row's; the others dress
 * the box of its words. Whoever draws a bubble splits its style so.
 */
export const BUBBLE_PLACE: RegExp = /^(?:margin|float|clear|(?:min-|max-)?(?:width|inline-size))/;

/** How far the tail reaches from the box's border; its sides rise by .6 of that, and its line is drawn along them. */
const TAIL = '.875rem';

/**
 * The rules of the bubbles in the content matched by `scope` (`.canvas`, `.astl-surface`), one selector. `narrow` is
 * where that content is as narrow as a phone's: a selector (`.canvas[data-tight]`) or a container query's condition.
 * `least` is where it has no room for a speaker beside the words: what the scope then has (`[data-tight='very']`), or a
 * condition too.
 */
export function bubbleCss(scope: string, narrow: string, least: string): string {
  const b = `${scope} astl-bubble`;
  const small = '{--astl-bubble-face:3rem;--astl-bubble-who:3.25rem}';
  const phone = narrow.startsWith('(')
    ? `@container ${narrow}{${b}${small}}`
    : `${narrow} astl-bubble${small}`;
  const faced = `${b}:has(>.astl-bubble-who>.astl-bubble-face)`;
  const words = (bubble: string) => `${bubble}>.astl-bubble-say>.astl-bubble-words`;
  /** Where the speaker is on the right: the end of a page read from the left, the start of one read from the right. */
  const right = (bubble: string) => words(`${bubble}:is(:dir(ltr)[side='end'],:dir(rtl):not([side='end']))`);
  /** The speaker over the words. It is written last, and `s` repeats the scope, to win over every rule before. */
  const s = `${scope}${scope}${least.startsWith('(') ? scope : least} astl-bubble`;
  const at = 'calc(var(--astl-bubble-face)/2 - var(--astl-bubble-line) - (var(--astl-bubble-tail) + 1px)/2)';
  const over =
    `${s}{flex-wrap:wrap}${s}>.astl-bubble-say{flex-basis:100%}` +
    `${s}>.astl-bubble-who{display:flex;align-items:center;gap:var(--astl-space-2);inline-size:100%;` +
    'max-inline-size:none;padding-block-start:0}' +
    `${s}[side='end']>.astl-bubble-who{flex-direction:row-reverse}` +
    `${s}>.astl-bubble-who>.astl-bubble-face{flex:none;margin:0!important}` +
    `${s}>.astl-bubble-who>.astl-bubble-name{margin:0}` +
    // The same tail, turned to point at the middle of the picture from under it.
    `${words(s)}::before,${words(s)}::after{inset-block-start:calc(.5px - 1.1*var(--astl-bubble-tail));` +
    `inset-inline-start:${at};rotate:90deg}` +
    `${words(`${s}[side='end']`)}::before,${words(`${s}[side='end']`)}::after{inset-inline:auto ${at}}` +
    `${right(s)}::before,${right(s)}::after{rotate:-90deg}`;
  return (
    `${b}{--astl-bubble-color:var(--astl-outline);--astl-bubble-soft:var(--astl-surface);` +
    '--astl-bubble-ground:var(--astl-accent-soft);--astl-bubble-line:var(--astl-outline-width);' +
    '--astl-bubble-face:4rem;--astl-bubble-who:4.75rem;display:flex;align-items:flex-start;gap:1.375rem;' +
    'clear:both;margin-block:0 var(--astl-space-4);print-color-adjust:exact}' +
    PALETTE.map(
      (_, i) =>
        `${b}[palette='${i + 1}']{--astl-bubble-color:var(--astl-palette-${i + 1});` +
        `--astl-bubble-soft:var(--astl-palette-${i + 1}-soft);--astl-bubble-ground:var(--astl-bubble-soft)}`,
    ).join('') +
    `${scope} :is(astl-column,astl-steps[data-row]) astl-bubble${small}${phone}` +
    `${b}[side='end']{flex-direction:row-reverse}${faced}{gap:1.125rem}` +
    // The name alone: its first line level with that of the words.
    `${b}>.astl-bubble-who{position:relative;flex:none;box-sizing:border-box;max-inline-size:min(7.5rem,35%);` +
    'padding-block-start:calc(.7rem + var(--astl-bubble-line) + .5lh - .5525em);text-align:end}' +
    `${b}[side='end']>.astl-bubble-who{text-align:start}` +
    `${b}>.astl-bubble-who>.astl-bubble-name{display:block;font-size:.85em;font-weight:600;line-height:1.3;` +
    'overflow-wrap:anywhere}' +
    // Under the picture: smaller, in the middle.
    `${faced}>.astl-bubble-who{inline-size:var(--astl-bubble-who);max-inline-size:none;padding-block-start:0;` +
    'text-align:center}' +
    `${faced}>.astl-bubble-who>.astl-bubble-name{margin-block-start:var(--astl-space-1);color:var(--astl-ink-muted);` +
    'font-size:var(--astl-size-small)}' +
    // A picture fills the round; a figure its author drew is whole, in the middle of it.
    `${b}>.astl-bubble-who>.astl-bubble-face{--astl-picture-width:100%;--astl-picture-height:var(--astl-bubble-face);` +
    'box-sizing:border-box;display:grid;align-content:center;max-inline-size:none;' +
    'inline-size:var(--astl-bubble-face)!important;block-size:var(--astl-bubble-face)!important;' +
    'margin:0 auto!important;float:none!important;border-radius:50%;background:var(--astl-bubble-ground);' +
    'object-fit:cover}' +
    `${b}>.astl-bubble-say{flex:1 1 0;min-inline-size:0}${b}[side='end']>.astl-bubble-say{text-align:end}` +
    `${words(b)}{--astl-bubble-at:calc(.7rem + .5lh);position:relative;display:inline-block;vertical-align:top;` +
    'box-sizing:border-box;max-inline-size:100%;padding:.7rem 1rem;' +
    'border:var(--astl-bubble-line) solid var(--astl-bubble-color);' +
    'border-radius:min(var(--astl-radius-l) + .25rem,1.25rem);background:var(--astl-bubble-soft);' +
    'text-align:start}' +
    `${words(faced)}{--astl-bubble-at:calc(var(--astl-bubble-face)/2 - var(--astl-bubble-line))}` +
    // The tail's box ends a pixel inside the border, so that no line shows where the two fills meet.
    `${words(b)}::before,${words(b)}::after{--astl-bubble-tail:calc(${TAIL} + var(--astl-bubble-line));content:'';` +
    'position:absolute;box-sizing:border-box;inset-block-start:calc(var(--astl-bubble-at) - .6*var(--astl-bubble-tail));' +
    'inset-inline-start:calc(-1*var(--astl-bubble-tail));inline-size:calc(var(--astl-bubble-tail) + 1px);' +
    'block-size:calc(1.2*var(--astl-bubble-tail));forced-color-adjust:none;pointer-events:none}' +
    `${words(`${b}[side='end']`)}::before,${words(`${b}[side='end']`)}::after{` +
    'inset-inline:auto calc(-1*var(--astl-bubble-tail))}' +
    // The edges: a box all border, as only a border can take the colour of its parent's, cut to the two of them, a little
    // way under the fill, so that nothing shows between.
    `${words(b)}::before{border:0 solid;border-color:inherit;` +
    'border-inline-start-width:calc(var(--astl-bubble-tail) + 1px);' +
    'clip-path:polygon(calc(100% - 1px) .6px,0 50%,calc(100% - 1px) calc(100% - .6px),' +
    'calc(100% - 1px) calc(100% - 1.17*var(--astl-bubble-line) - 1px),calc(1.94*var(--astl-bubble-line) + 1px) 50%,' +
    'calc(100% - 1px) calc(1.17*var(--astl-bubble-line) + 1px))}' +
    `${words(b)}::after{background:inherit;clip-path:polygon(100% calc(1.17*var(--astl-bubble-line)),` +
    'calc(1.94*var(--astl-bubble-line)) 50%,100% calc(100% - 1.17*var(--astl-bubble-line)))}' +
    `${right(b)}::before,${right(b)}::after{scale:-1 1}` +
    (least.startsWith('(') ? `@container ${least}{${over}}` : over) +
    // The tail is drawn as it is written, and takes the box's colours as they are written: so are these, for both.
    `@media (forced-colors:active){${words(b)}{border-color:var(--astl-bubble-color)!important;` +
    'background:var(--astl-bubble-soft)!important}}'
  );
}
