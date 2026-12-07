/**
 * The look of a hand-drawn mark (`<astl-ink>`) around words: a module of its own, as badge.ts, for where marks are drawn
 * (the player's module of styles, the editor's surface).
 *
 * Its colour is the accent unless `palette` 1 to 8 names a slot of the author palette (`--astl-ink-color`); a highlight
 * takes the slot's tint, else the note colour (`--astl-ink-soft`). A highlight is a stroke behind the lower part of the
 * text, line by line (`box-decoration-break: clone`), so the text keeps its colours on it, in a frame too. The other
 * shapes are drawn by the player, an SVG in the mark (`svg.astl-ink`, one path per line of its text); where nothing
 * draws them (`plain`: the editor's surface) a plain line stands in, which takes no room: a ring for a circle and a box
 * (a shadow, so the text does not move), a line under or through the text for the others.
 *
 * In high contrast (`hc`, the selector of the content there) the strokes are in the text colour and a highlight is a
 * thick underline, as its tint goes white there. In forced colours the strokes are CanvasText and a highlight is the
 * system's Mark.
 */
import { PALETTE } from './tokens.js';

/** The line of the plain stand-ins: at least 2px, as a badge's. */
const LINE = 'max(2px,.11em)';

/**
 * The rules of the marks in the content matched by `scope` (`.canvas`, `.astl-surface`), one selector; `hc` is the
 * selector of that content in high contrast, or null where there is none; `plain` draws the stand-ins.
 */
export function inkCss(scope: string, hc: string | null, plain: boolean): string {
  const m = `${scope} astl-ink`;
  const palette = PALETTE.map(
    (_, i) =>
      `${m}[palette='${i + 1}']{--astl-ink-color:var(--astl-palette-${i + 1});` +
      `--astl-ink-soft:var(--astl-palette-${i + 1}-soft)}`,
  ).join('');
  const stand = plain
    ? `${m}:not([shape]),${m}:is([shape='circle'],[shape='box']){-webkit-box-decoration-break:clone;` +
      `box-decoration-break:clone;border-radius:1em;box-shadow:0 0 0 ${LINE} var(--astl-ink-color)}` +
      `${m}[shape='box']{border-radius:.15em}` +
      `${m}:is([shape='underline'],[shape='double'],[shape='wavy'],[shape='strike']){` +
      'text-decoration-color:var(--astl-ink-color);' +
      'text-decoration-thickness:max(2px,.09em);text-decoration-skip-ink:none}' +
      `${m}[shape='underline']{text-decoration-line:underline;text-underline-offset:.2em}` +
      `${m}[shape='double']{text-decoration-line:underline;text-decoration-style:double;text-underline-offset:.15em}` +
      `${m}[shape='wavy']{text-decoration-line:underline;text-decoration-style:wavy;text-underline-offset:.2em}` +
      `${m}[shape='strike']{text-decoration-line:line-through}`
    : '';
  const contrast =
    hc === null
      ? ''
      : `${hc} astl-ink>svg.astl-ink path{stroke:currentcolor}` +
        `${hc} astl-ink{--astl-ink-color:currentcolor}` +
        `${hc} astl-ink[shape='highlight']{background:none;text-decoration:underline currentcolor .2em;` +
        'text-decoration-skip-ink:none;text-underline-offset:.15em}';
  return (
    `${m}{position:relative;--astl-ink-color:var(--astl-accent);--astl-ink-soft:var(--astl-note)}` +
    palette +
    `${m}[shape='highlight']{-webkit-box-decoration-break:clone;box-decoration-break:clone;padding-inline:.12em;` +
    'margin-inline:-.12em;border-radius:.3em .15em .35em .2em;' +
    'background:linear-gradient(to bottom,transparent 48%,var(--astl-ink-soft) 48% 92%,transparent 92%)}' +
    `${m}>svg.astl-ink{position:absolute;inset-block-start:0;inset-inline-start:0;inline-size:1px;block-size:1px;` +
    'overflow:visible;pointer-events:none}' +
    `${m}>svg.astl-ink path{fill:none;stroke:var(--astl-ink-color);stroke-linecap:round;stroke-linejoin:round}` +
    stand +
    contrast +
    `@media (forced-colors:active){${m}{--astl-ink-color:CanvasText}${m}>svg.astl-ink path{stroke:CanvasText}` +
    `${m}[shape='highlight']{forced-color-adjust:none;background:Mark;color:MarkText}}` +
    `@media print{${m}[shape='highlight']{print-color-adjust:exact}}`
  );
}
