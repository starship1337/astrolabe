/**
 * The look of a table, as the approved design draws it: a module of its own, as box.ts, going only where tables are
 * drawn (the player's module of styles, the editor's surface).
 *
 * A table is as wide as its column, in a thin border with rounded corners; lines between its cells in the colour of
 * decorative lines, a stronger one under its head. Header cells are tinted: the head's in the soft accent, a row's
 * header (a `th` in a body) in a lighter mix of it with the surface; both start-aligned like the rest, in bold. Its
 * caption is a bold line above it. An author's styles (a cell's background, borders, padding, alignment) win over all
 * of it, being inline.
 *
 * The player puts each table in a box of its own (`.astl-table` around `.astl-table-scroll`) that scrolls sideways when
 * the table is wider than its column, so the page never does; a table that cannot fit even wrapped as tight as it goes
 * gets more room (`data-wide`, its width set by the player), its cells on fewer lines; a fading edge shows on the side
 * with more to see (`data-more-start`, `data-more-end`; the player keeps all three up to date), over the whole height
 * of its rows, dark enough to show on white rows too. The caption shows above the part that scrolls (the player's
 * `.astl-table-caption`, the caption itself visually hidden), so it stays in place and uncut. The editor's surface
 * draws a table as it is, without the box. In print the box shows the whole table; one too wide for its column then
 * fits the page, its columns shared out evenly.
 *
 * In high contrast (`hc`, the selector of the content there) the tints go and every line is the text colour. In
 * forced colours the browser takes the colours; the tints go with them.
 */

/** The rules of the tables in the content matched by `scope`; `hc` is that content in high contrast, or null. */
export function tableCss(scope: string, hc: string | null): string {
  const t = `${scope} table`;
  const fade = 'color-mix(in srgb, var(--astl-ink) 28%, transparent)';
  const contrast =
    hc === null
      ? ''
      : `${hc} table :is(thead th,tbody th){background-color:transparent}` +
        `${hc} table,${hc} table :is(th,td){border-color:var(--astl-ink)}`;
  return (
    `${t}{--astl-table-radius:var(--astl-radius-m);border-collapse:separate;border-spacing:0;inline-size:100%;` +
    'margin-block:0 var(--astl-space-4);border:1px solid var(--astl-outline);border-radius:var(--astl-table-radius);' +
    'overflow:hidden;font-variant-numeric:tabular-nums}' +
    `${t}>caption,${scope} .astl-table>.astl-table-caption{caption-side:top;padding-block:0 var(--astl-space-2);` +
    'text-align:start;font-weight:600}' +
    // Fields in a cell (a gap, a select, a drop, a solution) keep their size, at most the screen's rather than the
    // line's, and wrap between whole words: a table too wide for its column scrolls instead of squeezing them. What
    // follows a field there (its verdict, a player's buttons) goes under it where the column has no room for it.
    `${t} :is(caption,th,td){--astl-inline-line:100vw;--astl-inline-min:min-content;--astl-inline-wrap:normal;` +
    '--astl-inline-field-wrap:wrap;--astl-inline-hyphens:manual;overflow-wrap:normal}' +
    `${t} :is(th,td){padding:var(--astl-space-2) var(--astl-space-3);text-align:start;vertical-align:middle;` +
    'border-block-end:1px solid var(--astl-line);border-inline-end:1px solid var(--astl-line)}' +
    `${t} tr>:last-child{border-inline-end:0}` +
    // A question in a cell (a component's element carries its version, `v`) keeps the width at which it works, as an
    // inline one keeps its size: a table that gets too wide scrolls instead (inline elements take no width).
    `${t} td>[v]{min-inline-size:10em}` +
    // What a cell holds starts at its top and ends at its bottom: a paragraph's or a question's own margins go there.
    `${t} :is(th,td)>:first-child{margin-block-start:0}` +
    `${t} :is(th,td)>:last-child{margin-block-end:0}` +
    `${t}>:is(thead,tbody):last-child>tr:last-child>*{border-block-end:0}` +
    `${t}>thead th{background-color:var(--astl-accent-soft);font-weight:700}` +
    `${t}>thead>tr:last-child>*{border-block-end-color:var(--astl-outline)}` +
    `${t}>tbody th{background-color:color-mix(in srgb,var(--astl-accent-soft) 45%,var(--astl-surface));font-weight:600}` +
    // The box that scrolls: the table keeps its own margin inside it.
    `${scope} .astl-table{position:relative;margin-block:0 var(--astl-space-4)}` +
    // Positioned, so what is placed in it (a hidden verdict word) stays in it, never past the page.
    `${scope} .astl-table>.astl-table-scroll{position:relative;overflow-x:auto;overscroll-behavior-x:contain}` +
    `${scope} .astl-table>.astl-table-scroll>table{margin-block:0}` +
    `${scope} .astl-table[data-wide]>.astl-table-scroll>table{inline-size:var(--astl-table-wide,max-content);` +
    'max-inline-size:none}' +
    `${scope} .astl-table>.astl-table-scroll:focus-visible{outline:var(--astl-focus-width) solid var(--astl-focus);` +
    'outline-offset:2px;border-radius:var(--astl-radius-m)}' +
    `${scope} .astl-table::before,${scope} .astl-table::after{content:'';position:absolute;` +
    'inset-block:var(--astl-table-caption,0px) 0;' +
    'inline-size:2rem;pointer-events:none;opacity:0;transition:opacity 0.15s}' +
    `${scope} .astl-table::before{inset-inline-start:0;background:linear-gradient(to left,transparent,${fade});` +
    'border-start-start-radius:var(--astl-radius-m);border-end-start-radius:var(--astl-radius-m)}' +
    `${scope} .astl-table::after{inset-inline-end:0;background:linear-gradient(to right,transparent,${fade});` +
    'border-start-end-radius:var(--astl-radius-m);border-end-end-radius:var(--astl-radius-m)}' +
    `${scope} .astl-table:dir(rtl)::before{background:linear-gradient(to right,transparent,${fade})}` +
    `${scope} .astl-table:dir(rtl)::after{background:linear-gradient(to left,transparent,${fade})}` +
    `${scope} .astl-table[data-more-start]::before,${scope} .astl-table[data-more-end]::after{opacity:1}` +
    `@media (prefers-reduced-motion:reduce){${scope} .astl-table::before,${scope} .astl-table::after{transition:none}}` +
    // In print nothing scrolls: a table too wide for its column fits the page, its columns shared out evenly, its
    // fields and words wrapping as in running text.
    `@media print{${scope} .astl-table>.astl-table-scroll{overflow:visible}` +
    `${scope} .astl-table::before,${scope} .astl-table::after{display:none}` +
    `${scope} .astl-table[data-wide]>.astl-table-scroll>table{inline-size:100%;table-layout:fixed}` +
    `${scope} .astl-table[data-wide] table :is(caption,th,td){--astl-inline-line:100%;--astl-inline-min:auto;` +
    '--astl-inline-wrap:anywhere;--astl-inline-hyphens:auto;overflow-wrap:anywhere}}' +
    contrast
  );
}
