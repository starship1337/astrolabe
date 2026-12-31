/**
 * The look of a chart (`<astl-chart>`): a module of its own, as diagram.ts, for where charts are drawn (the player's
 * chart module, the editor's surface).
 *
 * The drawing module puts an SVG above the chart's table (`svg.astl-chart-svg`, hidden from assistive technology): its
 * axes and grid lines, its bars, lines, slices or rows of icons, and its labels as text in the page's face, so a
 * handwriting face reaches them. Series take the author palette's slots in order (`data-series`, 1 to 8), bars and
 * slices a pattern each as well (solid, stripes, dots, a grid, lines), a line's points a marker shape each, so no series
 * differs by colour alone. Numbers keep a halo of the ground over grid lines and paper, and the caption shows as the
 * chart's title above the drawing (`.astl-chart-title`), in sight whatever `data` says. A student's bar, point or row
 * (from a field in the table) is an outline with a question mark until they type, then drawn from their number; after
 * a check it takes the field's verdict colour and icon. Axes, a pie's edges and text are in `ink`, ticks in
 * `ink-muted`, grid lines in `outline` (a reader estimates values by them, so they keep 3:1); there is no background of
 * its own, so paper shows through. A sketch hatches its bars and draws every stroke by hand.
 *
 * In high contrast (`hc`) the series keep their patterns and markers, with strokes in the text colour; in forced colours
 * everything is CanvasText on Canvas, the patterns telling series apart. Print keeps the colours.
 */
import { PALETTE } from './tokens.js';

/** The rules of the charts in the content matched by `scope` (`.canvas`, `.astl-surface`); `hc` as for diagrams. */
export function chartCss(scope: string, hc: string | null): string {
  // The element (its box, its table behind a button or hidden), and where its drawing stands: the chart itself in a
  // player, the host the surface puts round it (with its type and look) beside the chart there.
  const chart = `${scope} astl-chart`;
  const c = `${scope} :is(astl-chart,.astl-chart-host)`;
  const svg = `${c} svg.astl-chart-svg`;
  // The drawing's shapes and the legend's swatches alike.
  const shapes = `${c} svg`;
  const slots = PALETTE.map(
    (_, i) =>
      `${c} [data-series='${i + 1}']{--astl-series:var(--astl-palette-${i + 1});` +
      `--astl-series-soft:var(--astl-palette-${i + 1}-soft)}`,
  ).join('');
  const contrast =
    hc === null
      ? ''
      : `${hc} svg.astl-chart-svg .astl-chart-grid{stroke:var(--astl-ink-muted)}` +
        `${hc} :is(astl-chart,.astl-chart-host) svg :is(.astl-chart-bar,.astl-chart-slice){stroke:var(--astl-ink);stroke-width:1.5px}`;
  return (
    `${chart}{display:block;clear:both;margin-block:0 var(--astl-space-5)}` +
    // The title above the drawing (the caption's copy for the eyes), as a table's caption looks.
    `${chart}>.astl-chart-title{margin-block:0 var(--astl-space-2);text-align:start;font-weight:600}` +
    `${c}{--astl-series:var(--astl-palette-1);--astl-series-soft:var(--astl-palette-1-soft)}` +
    slots +
    // The drawing and its legend: the legend under the drawing, beside a pie where there is room.
    `${c}>.astl-chart-figure{display:flex;flex-wrap:wrap;align-items:center;gap:var(--astl-space-3) var(--astl-space-5);` +
    'margin-block-end:var(--astl-space-3)}' +
    `${svg}{display:block;flex:1 1 100%;inline-size:100%;block-size:auto;overflow:visible}` +
    `${c}[type='pie'] svg.astl-chart-svg{flex:0 0 auto;inline-size:auto;max-inline-size:100%}` +
    `${svg} text{fill:var(--astl-ink);font-size:.85em}` +
    `${svg} text.astl-chart-tick{fill:var(--astl-ink-muted)}` +
    `${svg} text.astl-chart-axis-title{fill:var(--astl-ink-muted);font-weight:600}` +
    // A number keeps a halo of the ground, so a grid line or the paper under it never crosses it.
    `${svg} text.astl-chart-value{font-weight:700;paint-order:stroke;stroke:var(--astl-surface);stroke-width:.3em;` +
    'stroke-linejoin:round}' +
    `${svg} text.astl-chart-ask{fill:var(--astl-ink-muted);font-weight:700;font-size:1.25em}` +
    `${svg} .astl-chart-axis,${svg} .astl-chart-zero{fill:none;stroke:var(--astl-ink);stroke-width:2px;stroke-linecap:round;` +
    'stroke-linejoin:round}' +
    // Grid lines a reader estimates values by: thin, at the 3:1 of a control's edge.
    `${svg} .astl-chart-grid{fill:none;stroke:var(--astl-outline);stroke-width:1px}` +
    // Bars and slices take their fill from their series' pattern (an attribute); icons the slot's colour.
    `${shapes} .astl-chart-icon{fill:var(--astl-series)}` +
    `${shapes} .astl-chart-slice{stroke:var(--astl-ink);stroke-width:1.5px;stroke-linejoin:round}` +
    `${shapes} .astl-chart-rim{fill:none;stroke:var(--astl-ink);stroke-width:1.5px}` +
    `${shapes} .astl-chart-line{fill:none;stroke:var(--astl-series);stroke-width:3px;stroke-linecap:round;stroke-linejoin:round}` +
    `${shapes} .astl-chart-marker{fill:var(--astl-series);stroke:var(--astl-series);stroke-width:1px}` +
    // Patterns: the slot's tint behind the slot's colour.
    `${shapes} .astl-chart-ground{fill:var(--astl-series-soft)}` +
    `${shapes} .astl-chart-ink{fill:var(--astl-series);stroke:var(--astl-series)}` +
    // A sketch: hatching and outlines in the slot's colour, drawn by hand.
    `${shapes} .astl-chart-hatch,${shapes} .astl-chart-outline{fill:none;stroke:var(--astl-series);stroke-linecap:round;stroke-linejoin:round}` +
    `${shapes} .astl-chart-hatch{stroke-width:1.8px}${shapes} .astl-chart-outline{stroke-width:2.4px}` +
    // A student's bar, point or row: an outline until they type, their number after; a verdict after a check.
    `${svg} .astl-chart-ask-box{fill:var(--astl-surface);stroke:var(--astl-outline);stroke-width:2px}` +
    `${svg} [data-verdict='correct']{--astl-verdict:var(--astl-success)}` +
    `${svg} [data-verdict='incorrect']{--astl-verdict:var(--astl-danger)}` +
    `${svg} [data-verdict='partial']{--astl-verdict:var(--astl-warning)}` +
    `${svg} .astl-chart-frame{fill:none;stroke:var(--astl-verdict);stroke-width:3px}` +
    `${svg} .astl-chart-mark{fill:none;stroke:var(--astl-verdict);stroke-width:2.6px;stroke-linecap:round;stroke-linejoin:round}` +
    `${svg} text.astl-chart-value[data-verdict]{fill:var(--astl-verdict)}` +
    // The legend: a swatch and the series' name (a pie's share, a pictogram's icon).
    `${c} .astl-chart-legend{display:flex;flex:1 1 12em;flex-wrap:wrap;gap:var(--astl-space-2) var(--astl-space-4);` +
    'margin:0;padding:0;list-style:none}' +
    `${c}[type='pie'] .astl-chart-legend{flex-direction:column}` +
    `${c} .astl-chart-legend[hidden]{display:none}` +
    `${c} .astl-chart-legend>li{display:flex;align-items:center;gap:var(--astl-space-2)}` +
    `${c} .astl-chart-legend svg{inline-size:1.3em;block-size:1.3em;flex:none;overflow:visible}` +
    `${c} .astl-chart-legend .astl-chart-swatch{stroke:var(--astl-ink);stroke-width:1px}` +
    // The table behind a button, or for assistive technology only.
    // The button that shows the table: the player's own buttons' look (`.button`).
    `${chart}>.astl-chart-toggle{box-sizing:border-box;display:inline-flex;align-items:center;` +
    'min-inline-size:var(--astl-target-min);min-block-size:var(--astl-target-min);margin:0 0 var(--astl-space-3);' +
    'padding-block:var(--astl-space-2);padding-inline:var(--astl-space-4);' +
    'border:var(--astl-outline-width) solid var(--astl-outline);border-radius:var(--astl-radius-m);' +
    'background:var(--astl-surface);color:var(--astl-ink);font:inherit;font-size:var(--astl-size-ui);font-weight:600;' +
    'cursor:pointer}' +
    `${chart}>.astl-chart-toggle:hover{background:var(--astl-accent-soft)}` +
    `${chart}>.astl-chart-toggle:focus-visible{outline:var(--astl-focus-width,3px) solid var(--astl-focus);` +
    'outline-offset:2px}' +
    `${chart}[data='hidden']>:is(table,.astl-table){position:absolute;inline-size:1px;block-size:1px;overflow:hidden;` +
    'clip-path:inset(50%);' +
    'white-space:nowrap}' +
    `${chart}>.astl-table[hidden]{display:none}` +
    contrast +
    // Forced colours: CanvasText on Canvas, the patterns and markers keeping series apart.
    `@media (forced-colors:active){${svg} text{fill:CanvasText}${svg} text.astl-chart-value{stroke:Canvas}` +
    `${shapes} :is(.astl-chart-axis,.astl-chart-zero,.astl-chart-grid,.astl-chart-line,.astl-chart-rim,.astl-chart-hatch,` +
    '.astl-chart-outline,.astl-chart-frame,.astl-chart-mark,.astl-chart-bar,.astl-chart-swatch){stroke:CanvasText}' +
    `${shapes} :is(.astl-chart-icon,.astl-chart-ink,.astl-chart-marker){fill:CanvasText;stroke:CanvasText}` +
    `${shapes} :is(.astl-chart-ground,.astl-chart-ask-box){fill:Canvas}${shapes} .astl-chart-slice{stroke:CanvasText}}` +
    `@media print{${chart},${svg}{print-color-adjust:exact}}`
  );
}
