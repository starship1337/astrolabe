/**
 * A drawing as a picture, away from its board: nothing in it works, and nothing takes the focus. Loads where a drawing
 * shows outside a board: the first time a task's scratchpad has something on it (player/scratchpad.ts). Axes bring what
 * draws them with the first picture that has some.
 */
import {
  DRAWING_SQUARE,
  type DrawingBox,
  type DrawingItem,
  drawItem,
  drawingBox,
  drawPaper,
  readDrawing,
} from '@astl/core/drawing';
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
  return items.length === 0 ? null : draw(items, topOf(items), lang);
}

/** The part of a drawing in `box`. */
async function draw(items: readonly DrawingItem[], box: DrawingBox, lang: string): Promise<SVGSVGElement> {
  const axes = items.some(({ type }) => type === 'axes') ? await import('@astl/core/graph') : null;
  const { x, y, width, height } = box;
  const svg = document.createElementNS(SVG_NAMESPACE, 'svg');
  svg.setAttribute('viewBox', `${x} ${y} ${width} ${height}`);
  svg.setAttribute('class', 'astl-picture');
  svg.setAttribute('aria-hidden', 'true');
  const paper = drawPaper('squares', width, height, 'var(--rule)');
  if (paper !== null) {
    // Its lines stand on the squares of the sheet, where the box begins.
    const under = document.createElementNS(SVG_NAMESPACE, 'g');
    under.setAttribute('transform', `translate(${x} ${y})`);
    under.append(build(paper));
    svg.append(under);
  }
  for (const item of items) {
    if (item.type !== 'axes') svg.append(build(drawItem(item, INKS)));
    else if (axes !== null) {
      const drawing = axes.drawAxes(item, { ...INKS, paper: PAPER }, lang);
      svg.append(buildAxes(drawing, INKS, axes.GRAPH_NAME_FONT));
    }
  }
  return svg;
}

const pictureSheet = css`
  ${unsafeCSS(mathCss('.astl-picture'))}
  .astl-picture {
    ${drawn}
    display: block;
    inline-size: 100%;
    block-size: auto;
    direction: ltr;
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
