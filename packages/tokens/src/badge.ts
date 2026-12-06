/**
 * The look of a badge (`<astl-badge>`): a number or a short text in a shape, sized by the text around it. A module of
 * its own, as select.ts: it goes only where badges are drawn (the player's module of styles, a passage's copy, the
 * editor's surface).
 *
 * `shape`: `pill` (the default), `circle` and `square` (as tall as they are wide whatever the text size: one length
 * and an aspect ratio, never two lengths), `shield` and `tag` (clip paths; a border does not follow a clip, so their
 * outline is a ring of the same polygon, drawn by `::before`). `fill`: `solid` (the default: the colour, the surface
 * colour on it, which every theme's tokens keep at 4.5:1), `soft` (the colour on its soft tint) and `outline`.
 * `palette` 1 to 8 takes the author palette, else the accent. Its text is a little smaller than the text around it, never
 * under the small size (in a caption), and a badge wider than its line wraps inside, as a whole word would not fit.
 *
 * In high contrast a badge has no fill, a line and text in the text colour: the player sets `--astl-badge-off-line`,
 * `--astl-badge-off-fill` and `--astl-badge-off-ink` there, custom properties so they reach the copies components keep
 * of their content in shadow roots. In forced colours it is the same in system colours.
 */
import { PALETTE } from './tokens.js';

/** A line at least 2px wide: Chromium floors a border's width to whole pixels, so .125em alone drew 1px. */
const LINE = 'max(2px,.125em)';
/** The width of a tag's point. */
const POINT = '0.55em';

const SHIELD = 'polygon(0 0,100% 0,100% 64%,50% 100%,0 64%)';
/**
 * The shield's outline: its polygon, then the same one inset by a line (the slanted sides' corners worked out for the
 * shield's aspect ratio), the other way round, so the inside is a hole.
 */
const SHIELD_RING =
  `polygon(0 0,100% 0,100% 64%,50% 100%,0 64%,0 0,${LINE} ${LINE},${LINE} calc(64% - .06em),` +
  `50% calc(100% - .16em),calc(100% - ${LINE}) calc(64% - .06em),calc(100% - ${LINE}) ${LINE},${LINE} ${LINE})`;
const tag = (x: (at: string) => string): string =>
  `polygon(${x(POINT)} 0,${x('100%')} 0,${x('100%')} 100%,${x(POINT)} 100%,${x('0%')} 50%)`;
const tagRing = (x: (at: string) => string): string =>
  `polygon(${x(POINT)} 0,${x('100%')} 0,${x('100%')} 100%,${x(POINT)} 100%,${x('0%')} 50%,${x(POINT)} 0,` +
  `${x('.62em')} ${LINE},${x('.15em')} 50%,${x('.62em')} calc(100% - ${LINE}),` +
  `${x(`calc(100% - ${LINE})`)} calc(100% - ${LINE}),${x(`calc(100% - ${LINE})`)} ${LINE},${x('.62em')} ${LINE})`;
const ltr = (at: string): string => at;
const rtl = (at: string): string => (at === '0%' ? '100%' : at === '100%' ? '0%' : `calc(100% - ${at})`);

/** The rules of badges matched by `selector`, one selector, not a list. */
export function badgeCss(selector: string): string {
  const s = selector;
  const palette = Array.from(
    { length: PALETTE.length },
    (_, i) =>
      `${s}[palette='${i + 1}']{--astl-badge-color:var(--astl-palette-${i + 1});` +
      `--astl-badge-soft:var(--astl-palette-${i + 1}-soft)}`,
  ).join('');
  return (
    `${s}{--astl-badge-color:var(--astl-accent);--astl-badge-soft:var(--astl-accent-soft);` +
    '--astl-badge-line:var(--astl-badge-color);--astl-badge-fill:var(--astl-badge-color);' +
    '--astl-badge-ink:var(--astl-surface);position:relative;isolation:isolate;display:inline-flex;' +
    'align-items:center;justify-content:center;box-sizing:border-box;min-inline-size:1.75em;' +
    `min-block-size:1.75em;padding-block:.15em;padding-inline:.6em;border:${LINE} solid;` +
    'border-color:var(--astl-badge-off-line,var(--astl-badge-line));border-radius:999px;' +
    'background:var(--astl-badge-off-fill,var(--astl-badge-fill));color:var(--astl-badge-off-ink,var(--astl-badge-ink));' +
    'max-inline-size:100%;font-size:max(.8em,var(--astl-size-small));font-weight:700;line-height:1.15;' +
    'text-align:center;overflow-wrap:break-word}' +
    palette +
    `${s}[fill='soft']{--astl-badge-line:var(--astl-badge-soft);--astl-badge-fill:var(--astl-badge-soft);` +
    '--astl-badge-ink:var(--astl-badge-color)}' +
    `${s}[fill='outline']{--astl-badge-fill:transparent;--astl-badge-ink:var(--astl-badge-color)}` +
    `${s}:is([shape='circle'],[shape='square']){aspect-ratio:1;min-inline-size:1.9em;padding-inline:.3em}` +
    `${s}[shape='circle']{border-radius:50%}` +
    `${s}[shape='square']{border-radius:.3em}` +
    `${s}:is([shape='shield'],[shape='tag']){border:0;border-radius:0}` +
    `${s}[shape='shield']{aspect-ratio:.88;min-inline-size:1.8em;padding:0 .3em .3em;clip-path:${SHIELD}}` +
    `${s}[shape='tag']{padding-inline:calc(${POINT} + .4em) .6em;clip-path:${tag(ltr)}}` +
    `${s}[shape='tag']:dir(rtl){clip-path:${tag(rtl)}}` +
    `${s}:is([shape='shield'],[shape='tag'])::before{content:'';position:absolute;inset:0;z-index:-1;` +
    'background:var(--astl-badge-off-line,var(--astl-badge-line))}' +
    `${s}[shape='shield']::before{clip-path:${SHIELD_RING}}` +
    `${s}[shape='tag']::before{clip-path:${tagRing(ltr)}}` +
    `${s}[shape='tag']:dir(rtl)::before{clip-path:${tagRing(rtl)}}` +
    `@media (forced-colors:active){${s}{forced-color-adjust:none;border-color:CanvasText;background:Canvas;` +
    `color:CanvasText}${s}::before{background:CanvasText}}`
  );
}
