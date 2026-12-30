/**
 * The look of steps (`<astl-steps>`): the stages of making something or of an experiment. A module of its own, as box.ts
 * and diagram.ts, for where steps are drawn (the player's module of steps, the editor's surface).
 *
 * What to get ready (`astl-materials`) stands in a tinted box at the end of the steps' row, and above them where the row
 * has no room for both; its heading is the player's (`.astl-materials-head`), on the editor's surface written from
 * `data-head`. The steps stand in one box beside it (`.astl-steps-list`), numbered by a counter, so nothing writes the
 * numbers and none goes to the clipboard; for assistive technology the player says each in words.
 *
 * - `list` (the default): the number in a circle at the start of the step, a line down to the next one.
 * - `pictures`: with `data-row`, steps side by side, each under its round picture with the number on it, an arrow from
 *   one to the next; without it, one under the other, the picture beside the words. The picture is the block the step
 *   opens with after its title (`.astl-step-picture`), but music is never one: it stays with the words. A step without
 *   a picture shows its number in a ring of that size. All are of one size: a width or a place of its own does not count
 *   there.
 * - `strip`: with `data-row`, the titles in a row of arrow-shaped boxes over a card per step; without it, each title in a
 *   bar over its card. The titles of the row are placed by the module that watches the room (`--astl-steps-strip` is
 *   their height). Each step has a slot of the author palette: its `palette`, else one by its place.
 *
 * The module also marks steps with little room (`data-narrow`): there what is not text (a question, a table, a figure)
 * takes the whole width, under the number. In high contrast (`hc`, the selector of the content there) numbers have a
 * line and no fill, boxes a border, and the strip is in the text colour; in forced colours numbers and the strip are
 * filled with it, and boxes have a border as well. Print keeps the colours.
 */
import { PALETTE } from './tokens.js';

/** The palette slot of a step of a strip without its own, by its place: neighbours well apart. */
const SLOTS = [1, 3, 5, 6, 7, 2, 4, 8] as const;

/** An arrow of 22 by 16 px, a line with an open head, pointing to the end, to the start (right to left) and down. */
const ARROW = [
  [0, 7],
  [18, 7],
  [12.6, 1.4],
  [14, 0],
  [22, 8],
  [14, 16],
  [12.6, 14.6],
  [18, 9],
  [0, 9],
] as const;
const polygon = (points: readonly (readonly [number, number])[]): string =>
  `polygon(${points.map(([x, y]) => `${x}px ${y}px`).join()})`;
const TO_END = polygon(ARROW);
const TO_START = polygon(ARROW.map(([x, y]) => [22 - x, y] as const));
const DOWN = polygon(ARROW.map(([x, y]) => [y, x] as const));

/** How far the point of a strip's box reaches into the next one, in px, as the module that places them reads it too. */
export const STEP_POINT = 15;
const cut = (mirrored: boolean, first: boolean): string => {
  const x = (at: string) =>
    !mirrored ? at : at === '0' ? '100%' : at === '100%' ? '0' : `calc(100% - ${at})`;
  const back = `calc(100% - ${STEP_POINT}px)`;
  const near = mirrored ? `${STEP_POINT}px` : back;
  return (
    `polygon(${x('0')} 0,${near} 0,${x('100%')} 50%,${near} 100%,${x('0')} 100%` +
    `${first ? '' : `,${mirrored ? back : `${STEP_POINT}px`} 50%`})`
  );
};

/** What of a step is not text: a question, a table, a figure, a diagram. Help rows and Checks go with what they follow. */
const WIDE =
  ':not(p,ul,ol,h2,h3,h4,blockquote,hr,astl-step-title,astl-check,.astl-vh,.astl-step-picture,.astl-help,' +
  '.astl-help-top[data-line])';

/**
 * The rules of the steps in the content matched by `scope` (`.canvas`, `.astl-surface`), one selector; `hc` is the
 * selector of that content in high contrast, or null where there is none.
 */
export function stepsCss(scope: string, hc: string | null): string {
  const all = `${scope} astl-steps`;
  const materials = `${all}>astl-materials`;
  const listOf = (steps: string) => `${steps}>.astl-steps-list`;
  const stepOf = (steps: string) => `${listOf(steps)}>astl-step`;
  const list = `${all}:not([variant='pictures'],[variant='strip'])`;
  const pictures = `${all}[variant='pictures']`;
  const strip = `${all}[variant='strip']`;
  /** One step: of a list, of a list with little room, of pictures and of a strip, in a row and in a column. */
  const item = stepOf(list);
  const tight = stepOf(`${list}[data-narrow]`);
  const picture = stepOf(pictures);
  const pictureRow = stepOf(`${pictures}[data-row]`);
  const pictureColumn = stepOf(`${pictures}:not([data-row])`);
  const card = stepOf(strip);
  const cardRow = stepOf(`${strip}[data-row]`);
  const cardColumn = stepOf(`${strip}:not([data-row])`);
  /** Whether a step holds more than text, whether it opens with a picture, whether it is a title alone. */
  const holds = `:has(>${WIDE})`;
  const drawn = ':has(>.astl-step-picture)';
  const bare = ':not(:has(>:not(astl-step-title,.astl-vh)))';
  /** The Checks of a block that is not text, after its help row or without one. */
  const checks = (step: string, inner = '') =>
    `${step}>${WIDE}+astl-check${inner},${step}>${WIDE}+.astl-help+astl-check${inner}`;
  /** The picture of a step: the paragraph or the image itself, or a figure's image (on the surface, in its box). */
  const image = (step: string) =>
    `${step}>.astl-step-picture,${step}>figure.astl-step-picture>:is(img,astl-figure,.astl-picture)`;
  const numbered = "content:counter(astl-step);content:counter(astl-step) / ''";
  const circle =
    `${numbered};box-sizing:border-box;display:flex;align-items:center;justify-content:center;border-radius:999px;` +
    'background:var(--astl-step-color);color:var(--astl-surface);font-weight:700;line-height:1;text-align:center';
  const ring = 'box-shadow:inset 0 0 0 var(--astl-outline-width) currentcolor';
  const colours = PALETTE.map((_, i) => {
    const own = `{--astl-step-color:var(--astl-palette-${i + 1});--astl-step-soft:var(--astl-palette-${i + 1}-soft)}`;
    const place = SLOTS.indexOf((i + 1) as (typeof SLOTS)[number]) + 1;
    return [`${card}:nth-child(${PALETTE.length}n+${place})${own}`, `${card}[palette='${i + 1}']${own}`];
  });
  const contrast = (content: string) => {
    const steps = `${content} astl-steps`;
    const step = stepOf(steps);
    return (
      `${step}{--astl-step-color:var(--astl-ink);--astl-step-line:var(--astl-ink)}` +
      `${steps}>astl-materials,${stepOf(`${steps}[variant='strip']`)}{background:none;border-color:var(--astl-ink)}` +
      `${step}::before{background:var(--astl-surface);color:var(--astl-ink);${ring}}`
    );
  };
  return (
    `${all}{--astl-step-gutter:2.45em;--astl-step-pic:7rem;display:flex;flex-flow:row-reverse wrap;` +
    'align-items:flex-start;gap:var(--astl-space-4) var(--astl-space-5);clear:both;' +
    'margin-block:0 var(--astl-space-5)}' +
    // Over whatever is behind it, so that it shows in a soft frame of the same colour too.
    `${materials}{flex:1 1 10em;box-sizing:border-box;min-inline-size:0;padding:var(--astl-space-3) var(--astl-space-4);` +
    'border:1px solid transparent;border-radius:var(--astl-radius-m);line-height:1.5;' +
    'background:color-mix(in srgb,var(--astl-accent) 11%,transparent)}' +
    `${materials}>.astl-materials-head,${materials}[data-head]::before{display:block;` +
    'margin-block:0 var(--astl-space-1);font-weight:700}' +
    `${materials}[data-head]::before{content:attr(data-head)}` +
    `${materials}>:is(ul,ol){padding-inline-start:1.1em}` +
    `${materials}>:last-child,${stepOf(all)}>:last-child{margin-block-end:0}` +
    `${listOf(all)}{display:grid;grid-template-columns:minmax(0,1fr);gap:var(--astl-space-4);flex:999 1 22em;` +
    'min-inline-size:0;counter-reset:astl-step}' +
    `${stepOf(all)}{--astl-step-color:var(--astl-accent);--astl-step-line:var(--astl-line);display:block;` +
    'position:relative;box-sizing:border-box;min-inline-size:0;counter-increment:astl-step}' +
    `${stepOf(all)}>astl-step-title{display:block;font-weight:700}` +
    `${stepOf(all)}>:is(:first-child,.astl-vh:first-child+*){margin-block-start:0}` +
    colours.map(([byPlace]) => byPlace).join('') +
    colours.map(([, own]) => own).join('') +
    // The list: the number at the start of the first line, the line from it down to the next number.
    `${item}{min-block-size:1.7em;padding-inline-start:var(--astl-step-gutter)}` +
    `${item}::before{${circle};position:absolute;inset-block-start:-.05em;inset-inline-start:0;` +
    'min-inline-size:1.87em;block-size:1.87em;padding-inline:.3em;font-size:.9em}' +
    `${item}:not(:last-of-type)::after{content:'';position:absolute;` +
    'inset-block:calc(1.65em + 6px) calc(5px - var(--astl-space-4));inset-inline-start:calc(.84em - 1px);' +
    'inline-size:2px;background:var(--astl-step-line)}' +
    `${tight}>${WIDE},${checks(tight)}{margin-inline-start:calc(-1*var(--astl-step-gutter))}` +
    // A help row has a smaller text than what it follows.
    `${tight}>${WIDE}+.astl-help{margin-inline-start:calc(-2.45*var(--astl-size-content))}` +
    `${tight}>:is(.astl-vh:first-child+${WIDE},${WIDE}:first-child){margin-block-start:2.2em}` +
    `${tight}${holds}::after{display:none}` +
    // Pictures: the number on the picture, at its top start; without a picture, in a ring of its size.
    `${picture}{--astl-step-line:var(--astl-ink-muted);display:flex;flex-direction:column}` +
    `${picture}::before{${circle};position:absolute;z-index:1;inset-block-start:-4px;inset-inline-start:-4px;` +
    'min-inline-size:1.9em;block-size:1.9em;padding-inline:.3em}' +
    `${picture}:not(${drawn})::before{position:static;inline-size:var(--astl-step-pic);` +
    `block-size:var(--astl-step-pic);background:var(--astl-surface);color:var(--astl-step-color);font-size:2.4rem;${ring}}` +
    `${picture}:not(:last-of-type)::after{content:'';position:absolute;background:var(--astl-step-line)}` +
    `${picture}>.astl-step-picture{margin:0;line-height:0}` +
    `${picture}>figure.astl-step-picture{display:contents;line-height:inherit}` +
    `${picture}>img.astl-step-picture,${picture}>.astl-step-picture img{box-sizing:border-box;display:block;flex:none;` +
    'inline-size:var(--astl-step-pic)!important;block-size:var(--astl-step-pic)!important;max-inline-size:none;' +
    'float:none!important;border-radius:50%;background:var(--astl-accent-soft);object-fit:cover}' +
    // A figure is whole in the ring: as large as the square in it.
    `${picture}>astl-figure.astl-step-picture,${picture}>.astl-step-picture astl-figure{--astl-picture-height:100%;` +
    'box-sizing:border-box;display:flex;flex:none;align-items:center;justify-content:center;' +
    'inline-size:var(--astl-step-pic)!important;block-size:var(--astl-step-pic)!important;' +
    'padding:calc(.15*var(--astl-step-pic));float:none!important;border-radius:50%;background:var(--astl-accent-soft)}' +
    `${picture}>.astl-step-picture :is(img,astl-figure){margin:0!important}` +
    `${picture}>:is(p,ul,ol,blockquote){font-size:var(--astl-size-ui);line-height:1.5}` +
    // Side by side: the picture over the words, which are centred under it; a question starts at its start.
    `${pictures}[data-row]{--astl-step-pic:8rem}` +
    `${listOf(`${pictures}[data-row]`)}{grid-template-columns:none;grid-auto-flow:column;` +
    'grid-auto-columns:minmax(min-content,1fr);column-gap:2.4rem;flex-basis:min-content}' +
    `${pictureRow}{min-inline-size:8.5rem;text-align:center}` +
    `${pictureRow}${holds}{min-inline-size:17rem}` +
    `${pictureRow}>.astl-help,${pictureRow}>astl-check>.astl-help{align-items:center}` +
    `${pictureRow}>${WIDE},${pictureRow}>${WIDE}+.astl-help,${checks(pictureRow)}{text-align:start}` +
    `${pictureRow}>${WIDE}+.astl-help,${checks(pictureRow, '>.astl-help')}{align-items:flex-start}` +
    `${image(pictureRow)},${pictureRow}:not(${drawn})::before{order:-1;align-self:center;` +
    'margin-block-end:var(--astl-space-2)}' +
    `${pictureRow}${drawn}::before{inset-inline-start:calc(50% - var(--astl-step-pic)/2 - 4px)}` +
    `${pictureRow}::after{inset-block-start:calc(var(--astl-step-pic)/2 - 8px);` +
    `inset-inline-start:calc(100% + 1.2rem - 11px);inline-size:22px;block-size:16px;clip-path:${TO_END}}` +
    `${pictureRow}:dir(rtl)::after{clip-path:${TO_START}}` +
    // One under the other: the picture at the start, the words beside its middle, the arrow under it.
    `${listOf(`${pictures}:not([data-row])`)}{row-gap:2.4rem}` +
    `${pictureColumn}{min-block-size:var(--astl-step-pic);justify-content:center;` +
    'padding-inline-start:calc(var(--astl-step-pic) + .9rem)}' +
    `${image(pictureColumn)},${pictureColumn}:not(${drawn})::before{position:absolute;inset-block-start:0;` +
    'inset-inline-start:0}' +
    `${pictureColumn}::after{inset-block-start:calc(100% + 1.2rem - 11px);` +
    `inset-inline-start:calc(var(--astl-step-pic)/2 - 8px);inline-size:16px;block-size:22px;clip-path:${DOWN}}` +
    // With a question: the title (or the first text) beside the picture, the rest under them, as wide as the steps.
    `${pictureColumn}${holds}{display:grid;grid-template-columns:var(--astl-step-pic) minmax(0,1fr);column-gap:.9rem;` +
    'align-items:center;padding-inline-start:0;min-block-size:0}' +
    `${pictureColumn}${holds}>*{grid-column:1/-1}` +
    `${image(`${pictureColumn}${holds}`)},${pictureColumn}${holds}:not(${drawn})::before{position:static;` +
    'grid-area:1/1;margin-block-end:var(--astl-space-3)}' +
    `${pictureColumn}${holds}>astl-step-title,${pictureColumn}${holds}:not(:has(>astl-step-title))` +
    '>:is(.astl-vh,.astl-step-picture)+:is(p,ul,ol,h2,h3,h4,blockquote):not(.astl-step-picture)' +
    '{grid-area:1/2;margin-block:0 var(--astl-space-3)}' +
    // The strip: a card per step in its tint, its title in its colour.
    `${listOf(strip)}{flex-basis:100%;gap:.5rem}` +
    `${card}{padding:.6rem .85rem;border:1px solid transparent;border-radius:var(--astl-radius-m);` +
    'background:var(--astl-step-soft)}' +
    `${card}>astl-step-title{box-sizing:border-box;max-inline-size:none;background:var(--astl-step-color);` +
    'color:var(--astl-surface);line-height:1.3}' +
    `${card}>astl-step-title::before{${numbered};margin-inline-end:.45em;unicode-bidi:isolate}` +
    `${card}>astl-step-title a[href]{color:inherit}` +
    `${card}>astl-step-title :is(astl-figure,astl-music){background:var(--astl-surface)}` +
    // A bar over its card, a notch pointing from it into the card.
    `${cardColumn}{padding-block-start:0}` +
    `${cardColumn}>astl-step-title{position:relative;margin-block:-1px 1.3rem;margin-inline:calc(-.85rem - 1px);` +
    'padding:.55rem .85rem;border-start-start-radius:inherit;border-start-end-radius:inherit}' +
    `${cardColumn}>astl-step-title::after{content:'';position:absolute;inset-block-start:calc(100% - 1px);` +
    'inset-inline-start:calc(50% - 17px);inline-size:34px;block-size:14px;background:inherit;' +
    'clip-path:polygon(0 0,100% 0,50% 100%)}' +
    `${cardColumn}${bare}{padding-block-end:0}${cardColumn}${bare}>astl-step-title{margin-block-end:-1px;` +
    `border-radius:inherit}${cardColumn}${bare}>astl-step-title::after{content:none}` +
    // In a row: the titles over the cards, each pointing into the next; the number again at the start of its card.
    `${listOf(`${strip}[data-row]`)}{position:relative;` +
    'padding-block-start:calc(var(--astl-steps-strip,3.25rem) + .85rem)}' +
    `${cardRow}{position:static;display:grid;grid-template-columns:auto minmax(0,1fr);column-gap:.85rem;` +
    'align-items:start}' +
    // A title alone has no card, and leaves no gap for one.
    `${cardRow}${bare}{position:absolute;inset-block-start:0;inset-inline:0;block-size:0;padding:0;border:0}` +
    `${cardRow}${bare}::before{content:none}` +
    `${listOf(`${strip}[data-row]`)}:not(:has(>astl-step>:not(astl-step-title,.astl-vh)))` +
    '{padding-block-start:var(--astl-steps-strip,3.25rem)}' +
    `${cardRow}>*{grid-column:2}` +
    `${cardRow}::before{${circle};grid-area:1/1;min-inline-size:1.75em;block-size:1.75em;` +
    'padding-inline:.3em;font-size:.9em}' +
    `${cardRow}>astl-step-title{position:absolute;inset-block-start:0;grid-column:auto;align-content:center;` +
    'block-size:var(--astl-steps-strip,auto);min-block-size:3.25rem;padding-block:.4rem;' +
    `padding-inline:${STEP_POINT + 9}px ${STEP_POINT + 5}px;font-size:.9em;clip-path:${cut(false, false)}}` +
    `${cardRow}>astl-step-title:dir(rtl){clip-path:${cut(true, false)}}` +
    `${cardRow}:first-child>astl-step-title{padding-inline-start:10px;` +
    'border-start-start-radius:var(--astl-radius-m);border-end-start-radius:var(--astl-radius-m);' +
    `clip-path:${cut(false, true)}}` +
    `${cardRow}:first-child>astl-step-title:dir(rtl){clip-path:${cut(true, true)}}` +
    (hc === null ? '' : contrast(hc)) +
    // The palette is CanvasText there already, and so is the text of the pictures' arrows.
    `@media (forced-colors:active){${stepOf(all)}{--astl-step-color:CanvasText;--astl-step-line:CanvasText}` +
    `${stepOf(all)}::before,${stepOf(all)}::after,${card}>astl-step-title{forced-color-adjust:none}}` +
    `@media print{${all}{print-color-adjust:exact}}`
  );
}
