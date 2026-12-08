/**
 * The look of a task (`<astl-task>`): a numbered exercise of a page. A module of its own, as box.ts: it goes only where
 * tasks are drawn (the player's module of styles, the editor's surface).
 *
 * Its number stands in a circle in the task's colour (the accent unless `palette` 1 to 8 names a slot of the author
 * palette), its difficulty marks (`level`) under it, both in a gutter at the start, so the instruction and all the
 * task holds line up beside it. The instruction and its tags (`astl-tag`, soft pills with an icon) share a row, the
 * tags at its end, wrapping under it when there is no room. A sub-task (`astl-subtask`) has its letter and its level
 * (a pill) before its content. In a narrow container (a phone) the gutter goes: the number floats at the start of the
 * instruction, which wraps around it, and the rest of the task takes the whole width. A sub-task's letter and level do
 * the same at the start of its first paragraph; anything else (a question, a table, a picture) starts under them, so
 * its content gets the task's whole width too. The player draws the parts
 * (`.astl-task-gutter`, `.astl-task-number`, `.astl-task-marks`, `.astl-task-head`, `.astl-task-tags`,
 * `.astl-subtask-marker`, `.astl-subtask-level`, `.astl-subtask-body`); the editor's surface draws the same.
 *
 * In high contrast (`hc`, the selector of the content there) the number has no fill and a line instead, the tags and
 * the levels too. In forced colours the same, in system colours.
 */
import { PALETTE } from './tokens.js';

/** The icons a task's tag may show (`icon`), 20 by 20, drawn as strokes in the tag's text colour. */
export const TASK_ICON_PATHS: Readonly<Record<string, string>> = {
  pair: 'M7 4a2.5 2.5 0 1 1 0 5a2.5 2.5 0 1 1 0-5zM13.5 5.5a2 2 0 1 1 0 4a2 2 0 1 1 0-4zM2.5 16c.4-3 2.2-4.5 4.5-4.5s4.1 1.5 4.5 4.5M11 12.2c.8-.5 1.6-.7 2.5-.7 2 0 3.5 1.3 4 4',
  group:
    'M10 3.7a2.3 2.3 0 1 1 0 4.6a2.3 2.3 0 1 1 0-4.6zM4.5 6.2a1.8 1.8 0 1 1 0 3.6a1.8 1.8 0 1 1 0-3.6zM15.5 6.2a1.8 1.8 0 1 1 0 3.6a1.8 1.8 0 1 1 0-3.6zM6 16c.3-2.6 1.8-4 4-4s3.7 1.4 4 4M1.5 15.5c.2-1.8 1.2-2.8 2.8-3M18.5 15.5c-.2-1.8-1.2-2.8-2.8-3',
  notebook:
    'M5.5 2.5h9a1.5 1.5 0 0 1 1.5 1.5v12a1.5 1.5 0 0 1-1.5 1.5h-9a1.5 1.5 0 0 1-1.5-1.5V4a1.5 1.5 0 0 1 1.5-1.5zM7 2.5v15M9.5 6.5h4M9.5 9.5h4',
};

/** A difficulty mark: a star, filled in the task's colour. */
export const TASK_MARK_PATH = 'M10 1.8l2.5 5.2 5.7.8-4.1 4 1 5.6L10 14.7l-5.1 2.7 1-5.6-4.1-4 5.7-.8z';

/**
 * The rules of the tasks in the content matched by `scope` (`.canvas`, `.astl-surface`), one selector; `hc` is the
 * selector of that content in high contrast, or null where there is none; `narrow` is where the content is narrow:
 * a container query of its container (`(max-inline-size: 24rem)`), the selector of the content while narrow
 * (`.canvas[data-tight]`, which its host measures), or null for none.
 */
export function taskCss(scope: string, hc: string | null, narrow: string | null): string {
  const t = `${scope} astl-task`;
  const palette = Array.from(
    { length: PALETTE.length },
    (_, i) =>
      `${t}[palette='${i + 1}']{--astl-task-color:var(--astl-palette-${i + 1});` +
      `--astl-task-soft:var(--astl-palette-${i + 1}-soft)}`,
  ).join('');
  const contrast =
    hc === null
      ? ''
      : `${hc} astl-task .astl-task-number{background:none;color:var(--astl-ink);` +
        'box-shadow:inset 0 0 0 var(--astl-outline-width) currentcolor}' +
        `${hc} astl-task astl-tag{background:none;box-shadow:inset 0 0 0 1px currentcolor}`;
  const phoneRules = (n: string) =>
    `${n}:is([number],[level]){padding-inline-start:0}` +
    `${n}>.astl-task-gutter{position:static;float:inline-start;flex-direction:row;inline-size:auto;` +
    'margin-inline-end:var(--astl-space-2)}' +
    // A number no taller than a line of text, so the instruction's next line runs under it.
    `${n}>.astl-task-gutter .astl-task-number{min-inline-size:1.5em;block-size:1.5em;margin-block:.15em -.15em}` +
    `${n}>.astl-task-head{display:block}${n}>.astl-task-head>.astl-task-tags{margin-block-start:var(--astl-space-1)}` +
    `${n}>.astl-task-head~*{clear:inline-start}` +
    // A sub-task's marker floats as the number does: a paragraph's text runs beside it and under it, and any other
    // block starts under it at the task's full width (beside a float a question's box would stay narrow).
    `${n} astl-subtask{display:flow-root}` +
    `${n} .astl-subtask-marker{float:inline-start;margin-inline-end:var(--astl-space-2)}` +
    `${n} .astl-subtask-body>:not(p){clear:inline-start}`;
  const phone =
    narrow === null
      ? ''
      : narrow.startsWith('(')
        ? `@container ${narrow}{${phoneRules(t)}}`
        : phoneRules(`${narrow} astl-task`);
  return (
    `${t}{--astl-task-color:var(--astl-accent);--astl-task-soft:var(--astl-accent-soft);` +
    '--astl-task-gutter:2.6em;position:relative;display:flow-root;clear:both;margin-block:0 var(--astl-space-5)}' +
    palette +
    `${t}:is([number],[level]){padding-inline-start:var(--astl-task-gutter)}` +
    `${t}>:last-child{margin-block-end:0}` +
    `${t}>.astl-task-gutter{position:absolute;inset-block-start:0;inset-inline-start:0;` +
    'inline-size:calc(var(--astl-task-gutter) - var(--astl-space-2));display:flex;flex-direction:column;' +
    'align-items:center;gap:4px}' +
    `${t} .astl-task-number{display:inline-flex;align-items:center;justify-content:center;box-sizing:border-box;` +
    'min-inline-size:1.75em;block-size:1.75em;padding-inline:.35em;border-radius:999px;background:var(--astl-task-color);' +
    'color:var(--astl-surface);font-weight:700;font-size:.95em;line-height:1}' +
    `${t} .astl-task-marks{display:flex;gap:1px;color:var(--astl-task-color)}` +
    `${t} .astl-task-marks>svg{inline-size:.75em;block-size:.75em;fill:currentcolor}` +
    `${t}>.astl-task-head{display:flex;flex-wrap:wrap;align-items:baseline;justify-content:space-between;` +
    'gap:var(--astl-space-1) var(--astl-space-3);margin-block:0 var(--astl-space-3)}' +
    `${t}>.astl-task-head>astl-instruction{display:block;flex:1 1 18em;min-inline-size:0}` +
    `${t}>.astl-task-head>.astl-task-tags{display:flex;flex-wrap:wrap;gap:var(--astl-space-1);margin-inline-start:auto}` +
    `${t} astl-tag{display:inline-flex;align-items:center;gap:5px;box-sizing:border-box;max-inline-size:100%;` +
    'padding-block:1px;padding-inline:7px 9px;border-radius:999px;background:var(--astl-task-soft);color:var(--astl-ink);' +
    'font-size:var(--astl-size-small);line-height:1.5;overflow-wrap:anywhere}' +
    `${t} astl-tag>svg{flex:none;inline-size:16px;block-size:16px;fill:none;stroke:currentcolor;stroke-width:1.8;` +
    'stroke-linecap:round;stroke-linejoin:round}' +
    `${t} astl-subtask{display:flex;gap:var(--astl-space-2);margin-block:0 var(--astl-space-3)}` +
    `${t} .astl-subtask-marker{flex:none;display:inline-flex;align-items:baseline;gap:6px;font-weight:700}` +
    `${t} .astl-subtask-level{display:inline-flex;align-items:center;justify-content:center;box-sizing:border-box;` +
    'min-inline-size:1.6em;padding-inline:.4em;border:var(--astl-outline-width) solid var(--astl-task-color);' +
    'border-radius:999px;color:var(--astl-task-color);font-size:max(.75em,var(--astl-size-small));line-height:1.35}' +
    `${t} .astl-subtask-body{flex:1 1 auto;min-inline-size:0}` +
    `${t} .astl-subtask-body>:last-child{margin-block-end:0}` +
    contrast +
    phone +
    `@media (forced-colors:active){${t} .astl-task-number{forced-color-adjust:none;background:Canvas;color:CanvasText;` +
    'box-shadow:inset 0 0 0 2px CanvasText}}'
  );
}
