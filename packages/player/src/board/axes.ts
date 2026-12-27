/**
 * Axes as an element: on their board and in a picture of a drawing. Apart from the look of a drawing (drawn.ts), which
 * whatever is worked on in a frame has, so that a text without a drawing never loads the format of drawings.
 */
import { type DrawingColor, drawFormula } from '@astl/core/drawing';
import type { DrawnAxes } from '@astl/core/graph';
import { build, SVG_NAMESPACE } from './nodes.js';

/** The axes with the names of their graphs beside them: formulas of the size `font`. */
export function buildAxes(
  { node, names }: DrawnAxes,
  inks: Readonly<Record<DrawingColor, string>>,
  font: number,
): Node {
  const group = document.createElementNS(SVG_NAMESPACE, 'g');
  const formulas = names.map((name) => build(drawFormula(name, inks[name.color ?? 'ink'], font)));
  group.append(build(node), ...formulas);
  return group;
}
