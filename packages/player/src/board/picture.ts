/**
 * A drawing as a picture, away from its board: nothing in it works, and nothing takes the focus. Loads where a drawing
 * shows outside a board: the first time a task's scratchpad has something on it (player/scratchpad.ts), a text has a
 * drawing in it (`drawingPicture` of controls.ts), or a page has a figure its author drew (player/figure.ts). Axes and
 * figures bring what draws them with the first picture that has some.
 */
import type { Paper } from '@astl/core';
import {
  DRAWING_SQUARE,
  type DrawingBox,
  type DrawingFormula,
  type DrawingItem,
  type DrawingText,
  drawItem,
  drawingBounds,
  drawingBox,
  drawingPatch,
  drawnBox,
  drawPaper,
  isFigure,
  readDrawing,
} from '@astl/core/drawing';
import type { MathNode } from '@astl/core/formula';
import { mathCss } from '@astl/tokens';
import { css, unsafeCSS } from 'lit';
import { buildAxes } from './axes.js';
import { drawn, INKS, PAPER } from './drawn.js';
import { build, SVG_NAMESPACE } from './nodes.js';

const G = DRAWING_SQUARE;

/** How many squares a small picture is wide: little drawn is no larger in it than a hand writes, much is cut off. */
const SMALL_SQUARES = [12, 22] as const;

/** What a small picture shows, four by three: the top of what is drawn, from a square before it. */
function topOf(items: readonly DrawingItem[]): DrawingBox {
  const boxes = items.map(drawingBox);
  const [x, y] = (['x', 'y'] as const).map(
    (side) => Math.max(0, Math.floor(Math.min(...boxes.map((box) => box[side])) / G) - 1) * G,
  ) as [number, number];
  const end = Math.max(...boxes.map((box) => box.x + box.width));
  const [least, most] = SMALL_SQUARES;
  const width = Math.min(most, Math.max(least, Math.ceil((end - x) / G) + 1)) * G;
  return { x, y, width, height: (width * 3) / 4 };
}

/** A drawing as small as a button has room for, on its squares; null for no drawing. As wide as its place. */
export async function smallPicture(value: string, lang: string): Promise<SVGSVGElement | null> {
  const items = readDrawing(value) ?? [];
  if (items.length === 0) return null;
  await loadParts(items);
  return draw(partsOf(items, lang).nodes, topOf(items), 'squares');
}

/** A sheet with nothing on it that can be shown: what is no drawing, or one of a later version. */
const BLANK: DrawingBox = { x: 0, y: 0, width: 12 * G, height: 4 * G };

/** All of a drawing, on its squares and one more around it; as wide as it is drawn, or as its place where that is less. */
export async function wholePicture(value: string, lang: string): Promise<SVGSVGElement> {
  const items = readDrawing(value) ?? [];
  await loadParts(items);
  const box = items.length === 0 ? BLANK : drawingPatch(items.map(drawingBox));
  const picture = draw(partsOf(items, lang).nodes, box, 'squares');
  picture.style.inlineSize = `${box.width}px`;
  return picture;
}

/** The modules that draw axes and figures: each comes with the first drawing that has some, and stays. */
let graph: typeof import('@astl/core/graph') | undefined;
let figure: typeof import('@astl/core/figure') | undefined;
const needs = (items: readonly DrawingItem[]): readonly [axes: boolean, figures: boolean] => [
  graph === undefined && items.some(({ type }) => type === 'axes'),
  figure === undefined && items.some(isFigure),
];

/** Whether what draws these items is here already. */
export const isLoaded = (items: readonly DrawingItem[]): boolean => !needs(items).includes(true);

/** Loads what draws these items. */
export async function loadParts(items: readonly DrawingItem[]): Promise<void> {
  const [axes, figures] = needs(items);
  [graph, figure] = await Promise.all([
    axes ? import('@astl/core/graph') : graph,
    figures ? import('@astl/core/figure') : figure,
  ]);
}

/** Items as they are drawn, one element each, and the box each takes with its letters and numbers. */
interface Parts {
  readonly nodes: readonly Node[];
  readonly boxes: readonly DrawingBox[];
}

/** What a text or a formula takes once it is `grow` times as large, about its middle. */
function grown(
  item: DrawingText | DrawingFormula,
  grow: number,
): { readonly node: MathNode; readonly box: DrawingBox } {
  const { x, y, width, height } = drawingBox(item);
  const node = drawItem(item, INKS);
  if (grow === 1) return { node, box: { x, y, width, height } };
  const [cx, cy] = [x + width / 2, y + height / 2];
  const about = `translate(${cx} ${cy}) scale(${grow}) translate(${-cx} ${-cy})`;
  return {
    node: { tag: 'g', attrs: { transform: about }, children: [node] },
    box: {
      x: cx - (width * grow) / 2,
      y: cy - (height * grow) / 2,
      width: width * grow,
      height: height * grow,
    },
  };
}

/** Draws the items, whose parts are loaded, letters and numbers `grow` times as large. */
function partsOf(items: readonly DrawingItem[], lang: string, grow = 1): Parts {
  const inks = { ...INKS, paper: PAPER };
  const nodes: Node[] = [];
  const boxes: DrawingBox[] = [];
  for (const item of items) {
    if (item.type === 'axes') {
      if (graph === undefined) continue;
      const axes = graph.drawAxes(item, inks, lang, grow);
      nodes.push(buildAxes(axes, INKS, graph.GRAPH_NAME_FONT * grow));
      boxes.push(axes.box);
    } else if (isFigure(item)) {
      if (figure === undefined) continue;
      nodes.push(build(figure.drawFigure(item, inks, lang, grow)));
      boxes.push(figure.figureBox(item, lang, grow));
    } else if (item.type === 'text' || item.type === 'formula') {
      const { node, box } = grown(item, grow);
      nodes.push(build(node));
      boxes.push(box);
    } else {
      nodes.push(build(drawItem(item, INKS)));
      boxes.push(drawnBox(item));
    }
  }
  return { nodes, boxes };
}

/** Room around a drawing that stands without squares, for the width of its lines. */
const AROUND = 4;
/** The least size of a letter or a number, in pixels. */
const LEAST = 12;
/**
 * The smallest letters, in units, and how much larger they get at the most: the numbers on axes, which cover the graphs
 * soon, and what stands at the angles and the sides of a figure, clear of it at any size.
 */
const [NUMBERS, LABELS] = [
  [14, 2.5],
  [18, 4],
] as const;

/** How a drawing shows that stands on a page by itself. */
export interface Close {
  readonly lang: string;
  readonly paper: Paper;
  /** How many pixels wide it shows; 0 where nobody knows yet. */
  readonly width: number;
  /** It keeps the proportions it was drawn with, in a place that says how high it may be. */
  readonly keeps: boolean;
}

/** The squares of the sheet that a box is on; ruled paper has a line at every second one. */
function squaresUnder({ x, y, width, height }: DrawingBox, paper: Paper): DrawingBox {
  const rule = paper === 'lines' ? 2 * G : G;
  const [left, top] = [Math.floor(x / G) * G, Math.floor(y / rule) * rule];
  return {
    x: left,
    y: top,
    width: Math.ceil((x + width - left) / G) * G,
    height: Math.ceil((y + height - top) / rule) * rule,
  };
}

/**
 * A drawing no larger than what is on it, on the whole squares of its paper where it has one. It is as wide as it was
 * drawn, or as its place where that is less; its letters and numbers can still be read there, drawn as much larger as
 * that takes. `enough`: from which width on they are as they were drawn.
 */
export function closePicture(
  items: readonly DrawingItem[],
  { lang, paper, width, keeps }: Close,
): { readonly picture: SVGSVGElement; readonly enough: number } {
  const at = (grow: number): { readonly nodes: readonly Node[]; readonly box: DrawingBox } => {
    const { nodes, boxes } = partsOf(items, lang, grow);
    const { x, y, width, height } = drawingBounds(boxes);
    const close = { x: x - AROUND, y: y - AROUND, width: width + 2 * AROUND, height: height + 2 * AROUND };
    return { nodes, box: paper === 'plain' ? close : squaresUnder(close, paper) };
  };
  const drawn = at(1);
  const sides = drawn.box.width / drawn.box.height;
  /** What shows of the sheet: this box, or the one with the sides it was drawn with that has it in the middle. */
  const framed = (box: DrawingBox): DrawingBox => {
    if (!keeps) return box;
    const [width, height] = [
      Math.max(box.width, box.height * sides),
      Math.max(box.height, box.width / sides),
    ];
    return { x: box.x - (width - box.width) / 2, y: box.y - (height - box.height) / 2, width, height };
  };
  const [letters, most] = items.some(({ type }) => type === 'axes') ? NUMBERS : LABELS;
  const enough = (LEAST * drawn.box.width) / letters;
  let shown = drawn;
  let grow = 1;
  // Larger letters take more room, which makes all of it a little smaller again.
  for (let round = 0; round < 6 && width > 0; round++) {
    const needed = (LEAST * framed(shown.box).width) / (letters * width);
    if (needed <= grow) break;
    grow = Math.min(most, needed * 1.02);
    shown = at(grow);
  }
  const box = framed(shown.box);
  const picture = draw(shown.nodes, box, paper);
  picture.setAttribute('width', String(drawn.box.width));
  picture.setAttribute('height', String((drawn.box.width * box.height) / box.width));
  return { picture, enough };
}

/** What of the drawn items is in `box`, on its paper. */
function draw(nodes: readonly Node[], box: DrawingBox, on: Paper): SVGSVGElement {
  const { x, y, width, height } = box;
  const svg = document.createElementNS(SVG_NAMESPACE, 'svg');
  svg.setAttribute('viewBox', `${x} ${y} ${width} ${height}`);
  svg.setAttribute('class', 'astl-picture');
  svg.setAttribute('aria-hidden', 'true');
  const paper = drawPaper(on, width, height, 'var(--rule)');
  if (paper !== null) {
    // Its lines stand on the squares of the sheet, where the box begins.
    const under = document.createElementNS(SVG_NAMESPACE, 'g');
    under.setAttribute('class', 'astl-picture-paper');
    under.setAttribute('transform', `translate(${x} ${y})`);
    under.append(build(paper));
    svg.append(under);
  }
  svg.append(...nodes);
  return svg;
}

const pictureSheet = css`
  ${unsafeCSS(mathCss('.astl-picture'))}
  .astl-picture {
    ${drawn}
    display: block;
    inline-size: 100%;
    max-inline-size: 100%;
    block-size: auto;
    direction: ltr;
    white-space: normal;
  }
  .astl-picture foreignObject {
    font-weight: 400;
    line-height: normal;
  }
`.styleSheet;

/** Adopts the look of pictures in a root, once. */
export function adoptPictureSheet(root: ShadowRoot): void {
  if (pictureSheet !== undefined && !root.adoptedStyleSheets.includes(pictureSheet)) {
    root.adoptedStyleSheets = [...root.adoptedStyleSheets, pictureSheet];
  }
}
