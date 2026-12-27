/**
 * The look of a frame (`<astl-box>`): a box that groups text and components under a title. A module of its own, as
 * badge.ts: it goes only where frames are drawn (the player's module of styles, the editor's surface).
 *
 * Its colour is the accent unless `palette` 1 to 8 names a slot of the author palette; `variant`: a border (`outline`,
 * the default), a tint (`soft`), a card with a soft shadow (`card`), a sticky note (`note`: the note colour with its
 * title in ink, or the palette slot's tint and colour, a soft shadow and a strip of tape across its top edge; the
 * player tilts it) or a sketch
 * (`sketch`: four strokes in its colour, each a little askew and past the corners, as if drawn by hand: its own
 * pseudo-elements, under its content, so nothing is drawn with a script or a picture). Its title (`astl-box-title`) is a row in its
 * colour: an icon, its words in one span (`astl-box-text`), then the tag (`astl-box-tag`, an outlined label) at the
 * end; the player puts the icon, the span and the tag in the title, the editor's surface draws the tag under it.
 * `title-place`: inside at the top (the default), on the top border (`border`), in a pill across it (`pill`) or in a
 * tab above it (`tab`): always in the flow, pulled out by negative margins of a fixed size, so a title that wraps on a
 * phone grows down, into the frame, never over what is above it. Such a frame keeps the room its title rises into
 * (`--astl-box-rise`) above it, plus the usual gap after a block unless it opens its page or column. A badge in a title
 * without a palette slot of its own takes the frame's colour, and on a filled title (a pill, a tab) the surface
 * colour, so it reads there.
 *
 * In high contrast (`hc`, the selector of the content there) a frame keeps its own colours (the palette's hc colours),
 * with a border where a card had a shadow and around a soft tab (hc soft fills are white); a note has a border and no
 * tape, a sketch a plain border. In forced colours its lines are the text colour and a filled title has a border, as
 * its fill goes; a note and a sketch draw nothing more.
 */
import { PALETTE } from './tokens.js';

/** The icons a frame may show before its title (`icon`), 20 by 20, drawn as strokes in the title's colour. */
export const BOX_ICON_PATHS: Readonly<Record<string, string>> = {
  info: 'M10 2.5a7.5 7.5 0 1 1 0 15a7.5 7.5 0 1 1 0-15zM10 9v5m0-7.5v.5',
  tip: 'M7.5 15.5h5M8.5 18h3M10 2.5a5 5 0 0 0-3 9c.6.5 1 1.2 1 2v.5h4v-.5c0-.8.4-1.5 1-2a5 5 0 0 0-3-9z',
  warning: 'M10 2.8 18 16.8H2zM10 8v4m0 2.4v.1',
  book: 'M3 4.5c2-1 4.5-1 7 .5 2.5-1.5 5-1.5 7-.5v11c-2-1-4.5-1-7 .5-2.5-1.5-5-1.5-7-.5zM10 5v11',
  pencil: 'M13.5 3.5l3 3-9 9H4.5v-3zM11.5 5.5l3 3',
  checklist: 'M4 6l2 2 3-3.5M4 13l2 2 3-3.5M11 7h5M11 14h5',
  star: 'M10 2.5l2.3 4.7 5.2.8-3.8 3.7.9 5.2-4.6-2.4-4.6 2.4.9-5.2-3.8-3.7 5.2-.8z',
};

/** Pulled out of the frame's padding and border, then this far. */
const out = (by: string): string => `calc(-1*(var(--astl-box-pad) + var(--astl-box-line)) - ${by})`;

/**
 * The rules of the frames in the content matched by `scope` (`.canvas`, `.astl-surface`), one selector; `hc` is the
 * selector of that content in high contrast, or null where there is none.
 */
export function boxCss(scope: string, hc: string | null): string {
  const b = `${scope} astl-box`;
  const raised = `${b}:is([title-place='border'],[title-place='pill'],[title-place='tab'])`;
  const filled = `${b}:is([title-place='pill'],[title-place='tab']):not([variant='soft'])`;
  const palette = Array.from(
    { length: PALETTE.length },
    (_, i) =>
      `${b}[palette='${i + 1}']{--astl-box-color:var(--astl-palette-${i + 1});` +
      `--astl-box-soft:var(--astl-palette-${i + 1}-soft)}`,
  ).join('');
  const contrast =
    hc === null
      ? ''
      : `${hc} astl-box[variant]{border-color:var(--astl-box-color);box-shadow:none}` +
        `${hc} astl-box[variant='note']::before,${hc} astl-box[variant='sketch']::before,` +
        `${hc} astl-box[variant='sketch']::after{display:none}` +
        `${hc} astl-box[title-place='tab'][variant='soft']>astl-box-title{` +
        'border:var(--astl-box-line) solid var(--astl-box-color);border-block-end:0}';
  return (
    `${b}{--astl-box-color:var(--astl-accent);--astl-box-soft:var(--astl-accent-soft);` +
    '--astl-box-pad:var(--astl-space-4);--astl-box-line:var(--astl-outline-width);display:flow-root;clear:both;' +
    'margin-block:0 var(--astl-space-4);padding:var(--astl-box-pad);' +
    'border:var(--astl-box-line) solid var(--astl-box-color);border-radius:var(--astl-radius-l)}' +
    palette +
    `${b}[variant='soft']{border-color:transparent;background:var(--astl-box-soft)}` +
    `${b}[variant='card']{border-color:transparent;background:var(--astl-surface);box-shadow:` +
    '0 1px 2px color-mix(in srgb,var(--astl-ink) 10%,transparent),' +
    '0 4px 14px color-mix(in srgb,var(--astl-ink) 12%,transparent)}' +
    `${b}[variant='note']:not([palette]){--astl-box-color:var(--astl-ink);--astl-box-soft:var(--astl-note)}` +
    `${b}[variant='note']{position:relative;margin-block-start:var(--astl-space-5);border-color:transparent;` +
    'border-radius:var(--astl-radius-s);background:var(--astl-box-soft);box-shadow:' +
    '0 1px 2px color-mix(in srgb,var(--astl-ink) 12%,transparent),' +
    '0 10px 18px -8px color-mix(in srgb,var(--astl-ink) 30%,transparent)}' +
    `${b}[variant='note']::before{content:'';position:absolute;inset-block-start:-.75em;inset-inline-start:50%;` +
    'inline-size:min(6em,45%);block-size:1.5em;translate:-50% 0;rotate:-2.5deg;pointer-events:none;' +
    'background:color-mix(in srgb,var(--astl-outline) 35%,transparent);' +
    'box-shadow:0 1px 1px color-mix(in srgb,var(--astl-ink) 10%,transparent)}' +
    `${b}[variant='sketch']{--astl-box-stroke:calc(var(--astl-box-line)*1.25);position:relative;isolation:isolate;` +
    'border-color:transparent}' +
    `${b}[variant='sketch']::before,${b}[variant='sketch']::after{content:'';position:absolute;z-index:-1;` +
    'border:0 solid var(--astl-box-color);pointer-events:none}' +
    `${b}[variant='sketch']::before{inset:calc(-1*var(--astl-box-line)) -.4em;border-block-width:var(--astl-box-stroke);` +
    'border-radius:1.6em .4em 2.2em .3em/.25em .6em .2em .7em;rotate:-.45deg}' +
    `${b}[variant='sketch']::after{inset:-.4em calc(-1*var(--astl-box-line));border-inline-width:var(--astl-box-stroke);` +
    'border-radius:.4em 1.2em .3em 1.8em/1.4em .3em 1.1em .25em;rotate:.55deg}' +
    `${b}[variant='sketch']:nth-of-type(even)::before{rotate:.35deg;` +
    'border-radius:.4em 1.8em .3em 1.4em/.6em .2em .7em .25em}' +
    `${b}[variant='sketch']:nth-of-type(even)::after{rotate:-.5deg;` +
    'border-radius:1.4em .3em 1.6em .4em/.25em 1.2em .3em 1.5em}' +
    `${b}>:last-child{margin-block-end:0}` +
    `${b}>astl-box-title{display:flex;flex-wrap:wrap;align-items:center;gap:var(--astl-space-1) var(--astl-space-2);` +
    'margin-block:0 var(--astl-space-3);color:var(--astl-box-color);font-family:var(--astl-font-display);' +
    'font-size:1.05em;font-weight:700;line-height:1.3}' +
    `${b}>astl-box-title>.astl-box-text{min-inline-size:0}` +
    // A figure is drawn for the page's ground, not for a title's.
    `${b}>astl-box-title astl-figure{background:var(--astl-surface)}` +
    `${b}>astl-box-title>.astl-box-icon{flex:none;inline-size:1.3em;block-size:1.3em;fill:none;` +
    'stroke:currentcolor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}' +
    `${b} astl-box-tag{padding-block:.05em;padding-inline:.5em;border:var(--astl-box-line) solid currentcolor;` +
    'border-radius:var(--astl-radius-s);font-size:max(.7em,var(--astl-size-small));font-weight:700;letter-spacing:.06em;' +
    'text-transform:uppercase;white-space:nowrap}' +
    `${b}>astl-box-title>astl-box-tag{margin-inline-start:auto}` +
    `${b}>astl-box-tag{display:inline-block;margin-block:0 var(--astl-space-3);color:var(--astl-box-color)}` +
    `${raised}{margin-block-start:calc(var(--astl-box-rise) + var(--astl-space-4))}` +
    `${raised}:first-child{margin-block-start:var(--astl-box-rise)}` +
    `${raised}>astl-box-title{inline-size:fit-content;max-inline-size:100%}` +
    `${b}[title-place='border']{--astl-box-rise:.7em}` +
    `${b}[title-place='border']>astl-box-title{margin-block-start:${out('.65em')};` +
    'margin-inline-start:calc(-1*var(--astl-space-2));padding-inline:var(--astl-space-2);' +
    'background:var(--astl-surface)}' +
    `${b}[title-place='pill']{--astl-box-rise:.95em}` +
    `${b}[title-place='pill']>astl-box-title{margin-block-start:${out('.9em')};margin-inline:auto;` +
    'padding-block:.25em;padding-inline:.9em;border-radius:var(--astl-radius-pill);' +
    'background:var(--astl-box-color);color:var(--astl-surface)}' +
    `${b}[title-place='tab']{--astl-box-rise:2.1em;border-start-start-radius:0}` +
    `${b}[title-place='tab']>astl-box-title{margin-block:${out('2em')} calc(var(--astl-box-pad) + var(--astl-box-line));` +
    `margin-inline-start:${out('0px')};padding-block:.35em;padding-inline:.9em;` +
    'border-start-start-radius:var(--astl-radius-m);border-start-end-radius:var(--astl-radius-m);' +
    'background:var(--astl-box-color);color:var(--astl-surface)}' +
    `${b}[title-place='tab'][variant='soft']>astl-box-title{background:var(--astl-box-soft);color:var(--astl-box-color)}` +
    `${b}>astl-box-title astl-badge:not([palette]){--astl-badge-color:var(--astl-box-color);` +
    '--astl-badge-soft:var(--astl-box-soft)}' +
    `${filled}>astl-box-title astl-badge:not([palette]){--astl-badge-color:var(--astl-surface);` +
    '--astl-badge-soft:var(--astl-surface)}' +
    `${filled}>astl-box-title astl-badge:not([palette],[fill='outline']){--astl-badge-ink:var(--astl-box-color)}` +
    contrast +
    `@media (forced-colors:active){${b}{border-color:CanvasText}` +
    `${b}:is([variant='note'],[variant='sketch']){border-color:CanvasText}` +
    `${b}[variant='note']::before,${b}[variant='sketch']::before,${b}[variant='sketch']::after{display:none}` +
    `${b}:is([title-place='pill'],[title-place='tab'])>astl-box-title{border:var(--astl-box-line) solid CanvasText;` +
    'background:Canvas;color:CanvasText}}'
  );
}
