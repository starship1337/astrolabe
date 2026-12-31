/**
 * The look of a diagram (`<astl-diagram>`) and its nodes (`<astl-node>`): a module of its own, as box.ts and ink.ts, for
 * where diagrams are drawn (the player's diagram module, the editor's surface).
 *
 * The diagram is a block that the drawing module lays out: it places each node (absolutely, through the CSSOM, which a
 * strict CSP allows), sets the diagram's height and draws the lines between the nodes in an SVG under them
 * (`svg.astl-diagram-lines`). Until that first layout the nodes stay out of sight: they would all stand at its start. A
 * node is a box in the outline colour on the surface, or in a slot of the author palette with its tint (`palette`); its
 * title, the bold words it opens with (the module marks such a node `data-title`), stands on a line of its own, in the
 * slot's colour. Lines and arrows are in `ink-muted`; a sketch draws the nodes' boxes with the lines, by hand, and the nodes have
 * no background of their own unless a palette slot tints them, so paper shows through. A mind map's nodes are words on
 * its branches, a T-chart's words under its heads, without boxes; the branches take their main branch's palette slot.
 *
 * In high contrast (`hc`, the selector of the content there) lines and branches are in the text colour; in forced colours
 * everything is CanvasText. Print keeps the colours.
 */
import { PALETTE } from './tokens.js';

/**
 * The rules of the diagrams in the content matched by `scope` (`.canvas`, `.astl-surface`), one selector; `hc` is the
 * selector of that content in high contrast, or null where there is none.
 */
export function diagramCss(scope: string, hc: string | null): string {
  const d = `${scope} astl-diagram`;
  const node = `${d}>astl-node`;
  // The lines' SVG: in the diagram in a player, beside it on the editor's surface.
  const lines = `${scope} svg.astl-diagram-lines`;
  const slots = PALETTE.map(
    (_, i) =>
      `${node}[palette='${i + 1}']{--astl-node-color:var(--astl-palette-${i + 1});` +
      `--astl-node-soft:var(--astl-palette-${i + 1}-soft)}` +
      `${lines} [data-palette='${i + 1}']{--astl-branch:var(--astl-palette-${i + 1})}`,
  ).join('');
  const contrast =
    hc === null
      ? ''
      : `${hc} svg.astl-diagram-lines{--astl-diagram-line:currentcolor}` +
        `${hc} svg.astl-diagram-lines [data-palette]{--astl-branch:currentcolor}`;
  return (
    `${d}{display:block;position:relative;clear:both;` +
    'margin-block:0 var(--astl-space-5);font-size:.9em}' +
    // Out of sight but in reach (a field in a node takes the focus at once), until the first layout places them.
    `${d}:not([data-laid])>astl-node{opacity:0}` +
    // The mark the module watches the diagram's width by: across it, no height.
    `${d}>.astl-diagram-width{display:block;block-size:0}` +
    `${node}{--astl-node-color:var(--astl-outline);--astl-node-soft:var(--astl-surface);position:absolute;` +
    'inset-block-start:0;inset-inline-start:0;z-index:1;box-sizing:border-box;margin:0;' +
    'max-inline-size:var(--astl-node-max,14em);padding-block:var(--astl-space-2);padding-inline:var(--astl-space-3);' +
    'border:var(--astl-outline-width) solid var(--astl-node-color);border-radius:var(--astl-radius-l);' +
    'background:var(--astl-node-soft);text-align:center;line-height:1.45;overflow-wrap:break-word}' +
    slots +
    // A box with a field keeps room for it and its verdict's icon: a box that takes its width from its content cannot
    // size a field whose width is a share of its line.
    `${node}[data-field]{min-inline-size:min(8em,100%)}` +
    `${node}>:first-child{margin-block-start:0}${node}>:last-child{margin-block-end:0}` +
    `${node}[data-title]>:is(strong,b):first-child{display:block}` +
    `${node}[data-title][palette]>:is(strong,b):first-child{color:var(--astl-node-color)}` +
    `${lines}{--astl-diagram-line:var(--astl-ink-muted);position:absolute;inset-block-start:0;inset-inline-start:0;` +
    'inline-size:100%;block-size:100%;overflow:visible;pointer-events:none}' +
    `${lines} path{fill:none;stroke:var(--astl-diagram-line);stroke-width:max(2px,.11em);stroke-linecap:round;` +
    'stroke-linejoin:round}' +
    `${lines} path.astl-diagram-head{fill:var(--astl-diagram-line)}` +
    `${lines} path.astl-diagram-box{stroke:var(--astl-branch,var(--astl-outline))}` +
    `${lines} path.astl-diagram-branch{fill:var(--astl-branch,var(--astl-diagram-line));stroke:none}` +
    `${lines} path.astl-diagram-under{stroke:var(--astl-branch,var(--astl-diagram-line))}` +
    `${lines} path.astl-diagram-centre{stroke:currentcolor}` +
    // A sketch: the module draws the boxes; no background of its own, unless a palette slot tints a node.
    `${d}[variant='sketch']>astl-node{border-color:transparent}` +
    `${d}[variant='sketch']>astl-node:not([palette]){background:transparent}` +
    // A radial diagram's centre: the accent, unless it has a slot of its own.
    `${d}[shape='radial']>astl-node:first-of-type:not([palette]){--astl-node-color:var(--astl-accent);` +
    '--astl-node-soft:var(--astl-accent-soft)}' +
    // A T-chart: words under two heads, each item with a dot in its head's colour.
    `${d}[shape='tchart']>astl-node{border:0;background:none;padding-block:var(--astl-space-1);` +
    'padding-inline:1.2em 0;text-align:start}' +
    `${d}[shape='tchart']>astl-node[level='0']{padding-inline:var(--astl-space-2);text-align:center;font-weight:700;` +
    'font-size:1.1em}' +
    `${d}[shape='tchart']>astl-node[level='0'][palette]{color:var(--astl-node-color)}` +
    `${d}[shape='tchart']>astl-node[level='1']::before{content:'';display:inline-block;inline-size:.44em;` +
    'block-size:.44em;margin-inline:-.84em .4em;vertical-align:.1em;border-radius:50%;' +
    'background:var(--astl-node-head,var(--astl-ink-muted))}' +
    // A mind map: words on the branches, the centre larger in its drawn ellipse.
    `${d}[shape='mindmap']>astl-node{max-inline-size:var(--astl-node-max,10em);border:0;background:none;` +
    'padding-block:0 .3em;padding-inline:.15em;text-align:start}' +
    // A map's words with a field: as wide as they are, the field as wide as in running text, so its branch's line ends
    // with it.
    `${d}[shape='mindmap']>astl-node[data-field]{min-inline-size:auto;--astl-inline-line:var(--astl-node-max,10em)}` +
    `${d}[shape='mindmap']>astl-node[level='0']{padding:0;font-size:1.35em;text-align:center}` +
    `${d}[shape='mindmap']>astl-node[level='1']{font-size:1.1em}` +
    // An outline (a tree, a map or a radial diagram on a narrow screen): the words start at their line.
    `${d}[data-layout='outline']>astl-node:not([level='0']){text-align:start}` +
    contrast +
    `@media (forced-colors:active){${node}{border-color:CanvasText}` +
    `${lines} path{stroke:CanvasText}${lines} path.astl-diagram-head,${lines} path.astl-diagram-branch{fill:CanvasText}}` +
    `@media print{${d}{print-color-adjust:exact}}`
  );
}
