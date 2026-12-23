/** What a text or a formula takes on this screen: measured in a hidden box of the sheet (`.ruler`), in its own font. */
import { DRAWING_LINE_HEIGHT, type DrawingFormula, type DrawingText, drawingFont } from '@astl/core/drawing';

/** What is typed on a board. */
export type Written = DrawingText | DrawingFormula;

/** As `drawItem` draws them. */
export const weightOf = (item: Written): string =>
  item.type === 'formula' ? '400' : item.bold ? '850' : '600';

/**
 * `item` with its size, and a text with a line for each it wraps into in `room` units: a drawing keeps its lines on
 * every screen. `formula` is a formula drawn. As it was in a box that is not shown.
 */
export function measured<I extends Written>(
  ruler: HTMLElement,
  item: I,
  formula: readonly Node[],
  room: number,
): I {
  if (ruler.offsetParent === null) return item;
  const font = drawingFont(item);
  if (item.type === 'text') ruler.replaceChildren(item.text);
  else ruler.replaceChildren(...formula);
  ruler.toggleAttribute('data-formula', item.type === 'formula');
  ruler.style.setProperty('font-size', `${font}px`);
  ruler.style.setProperty('font-weight', weightOf(item));
  ruler.style.setProperty('max-inline-size', Number.isFinite(room) ? `${room}px` : 'none');
  // Computed, not the box on the screen: a zoomed sheet scales that one.
  const { width, height } = getComputedStyle(ruler);
  const size = [Math.ceil(Number.parseFloat(width)), Math.ceil(Number.parseFloat(height))] as const;
  const wraps =
    item.type === 'text' && size[1] > (item.text.split('\n').length + 0.5) * font * DRAWING_LINE_HEIGHT;
  const text = wraps ? { text: linesOf(ruler.firstChild as Text) } : {};
  ruler.replaceChildren();
  return { ...item, ...text, size };
}

/** A text laid out in a box, with a line break wherever the box wrapped it. */
function linesOf(node: Text): string {
  const text = node.data;
  const range = document.createRange();
  let lines = '';
  let top = Number.NaN;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i] as string;
    range.setStart(node, i);
    range.setEnd(node, i + 1);
    const box = range.getClientRects()[0];
    if (ch === '\n') top = Number.NaN;
    else if (box !== undefined) {
      if (box.top > top + box.height / 2) lines = `${lines.replace(/ +$/, '')}\n`;
      top = box.top;
    }
    lines += ch;
  }
  return lines;
}
