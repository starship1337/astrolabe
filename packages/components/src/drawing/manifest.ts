import type { ComponentManifest } from '@astl/core';

/**
 * An answer drawn on a board: under the question lies a sheet of squared paper where the student draws, writes and
 * works out, with a pen, lines and shapes, texts, formulas and chemistry, and axes for a graph, for the teacher. One
 * `drawing` slot, stored with the attempt as a vector scene and never graded. The sheet grows down with what is on it,
 * and the board opens over the whole window; on a phone the page shows the drawing and a button that opens it.
 */
export const drawingManifest: ComponentManifest = {
  tag: 'astl-drawing',
  version: 1,
  display: 'block',
  graded: false,
  attributes: [
    /**
     * What the sheet is ruled with: `squares`, `lines`, `dots`, or `plain` for nothing. Lines and shapes keep to the
     * squares, 20 px each, on every paper but the plain one, and there on axes.
     */
    {
      name: 'paper',
      type: 'enum',
      values: ['squares', 'lines', 'dots', 'plain'],
      default: 'squares',
      visibility: 'public',
    },
    /** How high the sheet is on the page, in squares; it grows down when the drawing needs more. */
    { name: 'rows', type: 'integer', min: 6, max: 60, default: 22, visibility: 'public' },
    /**
     * What the student gets: `draw` (the pen, lines, arrows, shapes, and figures with their labels: triangles, angles,
     * solids, a number line), `text`, `formula` (formulas, calculations and chemistry), `axes` (a coordinate system: its
     * ends, and what a square is worth, are the student's to set). Moving, erasing and undoing come with any of them.
     */
    {
      name: 'tools',
      type: 'tokens',
      values: ['draw', 'text', 'formula', 'axes'],
      default: 'draw text formula axes',
      visibility: 'public',
    },
    /**
     * With it, a formula the student types for the axes (`y = 2x + 1`) draws its graph, or points the student gives do,
     * up to four graphs on the same axes. Leave it out where drawing the graph is the task: the student then draws it on
     * the axes by hand. It needs the tool `axes`.
     */
    { name: 'graphs', type: 'boolean', default: false, visibility: 'public' },
    /** A picture under the drawing (a map, a diagram, a figure to draw on): its address, under the URL policy. */
    { name: 'src', type: 'url', visibility: 'public' },
    /** What the picture shows, for students who cannot see it. Required with `src` (DRAWING_ALT_MISSING). */
    { name: 'alt', type: 'string', visibility: 'public' },
    /**
     * How large the picture is drawn, in pixels, both or neither: its place is then known while it loads, and to a
     * server that draws the answer over it. Without them, at the size it comes in.
     */
    { name: 'width', type: 'integer', min: 1, visibility: 'public' },
    { name: 'height', type: 'integer', min: 1, visibility: 'public' },
  ],
  children: [
    /** The question: it names the board. Required (DRAWING_PROMPT_MISSING); the spec is the shared prompt's. */
    { tag: 'astl-prompt', visibility: 'public', content: 'inline', min: 0, max: 1, attributes: [] },
  ],
  scoring: null,
  variants: null,
  slotKinds: ['drawing'],
  issues: ['DRAWING_PROMPT_MISSING', 'DRAWING_ALT_MISSING'],
  messages: 'astl.drawing',
  a11y: {
    pattern:
      'a sheet (application) named by the question, under a toolbar of buttons: on the sheet a letter picks a tool, the arrow keys move a cursor over the squares or what is selected, Space or Enter sets a point, a text, a formula or axes, Space takes the next corner of what is selected, Delete removes it; axes and the labels of a figure are set in a group of fields and buttons under the sheet, which Escape closes; the whole window is a modal dialog',
    keys: ['Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Enter', 'Delete', 'Escape'],
  },
  cssParts: ['prompt', 'board', 'sheet'],
};
