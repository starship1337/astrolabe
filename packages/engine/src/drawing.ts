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
  type DrawingItem,
  drawItem,
  drawingBox,
  drawingPictureBox,
  drawPaper,
  readDrawing,
} from '@astl/core/drawing';
import { formulaText, type MathNode, readFormula } from '@astl/core/formula';

export interface DrawingSvgOptions {
  /** The paper of the question (its `paper`), as its view has it. Default `plain`. */
  readonly paper?: Paper;
  /**
   * The picture under the drawing, with its size in pixels: what the question gives, else the picture's own. The
   * document holds the address as it is given.
   */
  readonly picture?: { readonly href: string; readonly width: number; readonly height: number };
}

/** The light theme's colours. */
const INKS: Readonly<Record<DrawingColor, string>> = {
  ink: '#16191d',
  blue: '#1f4fa8',
  red: '#c22f1e',
  green: '#1a7a3c',
};

const ESCAPES: Readonly<Record<string, string>> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
const escaped = (text: string): string => text.replace(/[&<>"]/g, (ch) => ESCAPES[ch] as string);

function xml(node: MathNode): string {
  if (typeof node === 'string') return escaped(node);
  const attrs = Object.entries(node.attrs).map(([name, value]) => ` ${name}="${escaped(value)}"`);
  return `<${node.tag}${attrs.join('')}>${node.children.map(xml).join('')}</${node.tag}>`;
}

/** An item as markup; a formula with its text beside it, for renderers that draw no MathML. */
function markup(item: DrawingItem): string {
  const drawn = drawItem(item, INKS);
  if (item.type !== 'formula' || typeof drawn === 'string') return xml(drawn);
  const { 'font-size': font, color, ...box } = drawn.attrs;
  const mathml = 'http://www.w3.org/1998/Math/MathML';
  const [math] = drawn.children as [Exclude<MathNode, string>];
  const formula = readFormula(item.latex, { notation: item.notation ?? 'maths', decimalComma: true });
  const { x, y } = drawingBox(item);
  return xml({
    tag: 'switch',
    attrs: { 'font-size': font as string },
    children: [
      {
        tag: 'foreignObject',
        attrs: { ...box, requiredExtensions: mathml, color: color as string },
        children: [{ ...math, attrs: { xmlns: mathml, ...math.attrs } }],
      },
      {
        tag: 'text',
        attrs: { x: String(x), y: String(y + Number(font)), fill: color as string },
        children: [formulaText(formula)],
      },
    ],
  });
}

/**
 * The answer of a drawing slot as an SVG document, or null when it is none (unanswered, or not a drawing). It holds
 * shapes, text and MathML only: no script, no handler, no style, whatever the value holds.
 */
export function drawingSvg(value: string, options: DrawingSvgOptions = {}): string | null {
  const items = readDrawing(value);
  if (items === null) return null;
  const { paper = 'plain', picture } = options;
  const under = picture === undefined ? null : drawingPictureBox(picture.width, picture.height);
  const boxes: DrawingBox[] = [...items.map(drawingBox), ...(under === null ? [] : [under])];
  // To the next square past the last thing on it; a sheet starts at its corner, unless something lies before it.
  const start = (side: 'x' | 'y'): number =>
    Math.min(0, Math.floor(Math.min(...boxes.map((box) => box[side])) / DRAWING_SQUARE) * DRAWING_SQUARE);
  const end = (at: 'x' | 'y', size: 'width' | 'height'): number =>
    (Math.floor(Math.max(...boxes.map((box) => box[at] + box[size])) / DRAWING_SQUARE) + 2) * DRAWING_SQUARE;
  const [left, top] = [start('x'), start('y')];
  const [width, height] = [end('x', 'width') - left, end('y', 'height') - top];
  const rules = drawPaper(paper, width, height, paper === 'dots' ? '#c3c9d2' : '#dadee4');
  const image =
    picture === undefined || under === null
      ? ''
      : `<image x="${under.x}" y="${under.y}" width="${under.width}" height="${under.height}" href="${escaped(picture.href)}"></image>`;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${left} ${top} ${width} ${height}" font-family="sans-serif">` +
    `<rect x="${left}" y="${top}" width="${width}" height="${height}" fill="#ffffff"></rect>` +
    (rules === null ? '' : `<g transform="translate(${left} ${top})">${xml(rules)}</g>`) +
    `${image}${items.map(markup).join('')}</svg>`
  );
}
