/**
 * `@astl/engine/drawing`: a drawing as one picture, for whoever shows or reads an answer without the player: a
 * teacher's list, a report, a model. It is the drawing the player shows (`@astl/core/drawing`), on white paper, as an
 * SVG document. Not in the main entry, which every page with answers in it loads.
 */
import type { Paper } from '@astl/core';
import {
  DRAWING_SQUARE,
  type DrawingBox,
  type DrawingColor,
  type DrawingFormula,
  type DrawingItem,
  drawFormula,
  drawItem,
  drawingBox,
  drawingPatch,
  drawingPictureBox,
  drawPaper,
  isFigure,
  readDrawing,
} from '@astl/core/drawing';
import { drawFigure, figureBox } from '@astl/core/figure';
import { formulaText, type MathNode, readFormula } from '@astl/core/formula';
import { drawAxes, GRAPH_NAME_FONT } from '@astl/core/graph';
import { escaped, markupOf } from './markup.js';

export interface DrawingSvgOptions {
  /** The paper of the question (its `paper`), as its view has it. Default `plain`. */
  readonly paper?: Paper;
  /**
   * The picture under the drawing, with its size in pixels: what the question gives, else the picture's own. The
   * document holds the address as it is given.
   */
  readonly picture?: { readonly href: string; readonly width: number; readonly height: number };
  /** Only the squares something is on and one more around them, as a drawing in a text shows. Default: the whole sheet. */
  readonly cropped?: boolean;
  /** The language of the question (its view's `lang`), for decimals and the mark of a right angle. Default `en`. */
  readonly lang?: string;
}

/** The light theme's colours. */
const INKS: Readonly<Record<DrawingColor, string>> = {
  ink: '#16191d',
  blue: '#1f4fa8',
  red: '#c22f1e',
  green: '#1a7a3c',
};

/** A formula as markup, its fractions as large as on a page, with its text beside it for renderers without MathML. */
function formulaMarkup(item: DrawingFormula, font?: number): string {
  const drawn = drawFormula(item, INKS[item.color ?? 'ink'], font) as Exclude<MathNode, string>;
  const { 'font-size': size, color, ...box } = drawn.attrs;
  const mathml = 'http://www.w3.org/1998/Math/MathML';
  const [math] = drawn.children as [Exclude<MathNode, string>];
  const formula = readFormula(item.latex, { notation: item.notation ?? 'maths', decimalComma: true });
  const { x, y } = drawingBox(item);
  return markupOf({
    tag: 'switch',
    attrs: { 'font-size': size as string },
    children: [
      {
        tag: 'foreignObject',
        attrs: { ...box, requiredExtensions: mathml, color: color as string },
        children: [{ ...math, attrs: { xmlns: mathml, displaystyle: 'true', ...math.attrs } }],
      },
      {
        tag: 'text',
        attrs: { x: String(x), y: String(y + Number(size)), fill: color as string },
        children: [formulaText(formula)],
      },
    ],
  });
}

function markup(item: DrawingItem, lang: string): string {
  const inks = { ...INKS, paper: '#ffffff' };
  if (item.type === 'formula') return formulaMarkup(item);
  if (isFigure(item)) return markupOf(drawFigure(item, inks, lang));
  if (item.type !== 'axes') return markupOf(drawItem(item, INKS));
  const { node, names } = drawAxes(item, inks, lang);
  return markupOf(node) + names.map((name) => formulaMarkup(name, GRAPH_NAME_FONT)).join('');
}

/**
 * The answer of a drawing slot as an SVG document, or null when it is none (unanswered, or not a drawing). It holds
 * shapes, text and MathML only: no script, no handler, no style, whatever the value holds.
 */
export function drawingSvg(value: string, options: DrawingSvgOptions = {}): string | null {
  const items = readDrawing(value);
  if (items === null) return null;
  const { paper = 'plain', picture, cropped = false, lang = 'en' } = options;
  const under = picture === undefined ? null : drawingPictureBox(picture.width, picture.height);
  const boxes: DrawingBox[] = [
    ...items.map((item) => (isFigure(item) ? figureBox(item, lang) : drawingBox(item))),
    ...(under === null ? [] : [under]),
  ];
  // To the next square past the last thing on it; a sheet starts at its corner, unless something lies before it.
  const start = (side: 'x' | 'y'): number =>
    Math.min(0, Math.floor(Math.min(...boxes.map((box) => box[side])) / DRAWING_SQUARE) * DRAWING_SQUARE);
  const end = (at: 'x' | 'y', size: 'width' | 'height'): number =>
    (Math.floor(Math.max(...boxes.map((box) => box[at] + box[size])) / DRAWING_SQUARE) + 2) * DRAWING_SQUARE;
  const [left, top] = [start('x'), start('y')];
  const sheet = { x: left, y: top, width: end('x', 'width') - left, height: end('y', 'height') - top };
  const { x, y, width, height } = cropped ? drawingPatch(boxes) : sheet;
  const rules = drawPaper(paper, width, height, paper === 'dots' ? '#c3c9d2' : '#dadee4');
  const image =
    picture === undefined || under === null
      ? ''
      : `<image x="${under.x}" y="${under.y}" width="${under.width}" height="${under.height}" href="${escaped(picture.href)}"></image>`;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${x} ${y} ${width} ${height}" font-family="sans-serif">` +
    `<rect x="${x}" y="${y}" width="${width}" height="${height}" fill="#ffffff"></rect>` +
    (rules === null ? '' : `<g transform="translate(${x} ${y})">${markupOf(rules)}</g>`) +
    `${image}${items.map((item) => markup(item, lang)).join('')}</svg>`
  );
}
