import type { ComponentManifest } from '@astl/core';

/**
 * Colouring: the student picks a colour, then what to paint in it; the same colour again clears it. They paint the
 * areas of a picture, each with its right colour (one `mark` slot per area), or a circle or a rectangle drawn here in
 * equal parts, where any parts are right as long as there are as many of them as the author gave each colour (one
 * `count` slot per colour). Every colour also has a pattern of its own, so it is never told by colour alone.
 */
export const colorManifest: ComponentManifest = {
  tag: 'astl-color',
  version: 1,
  display: 'block',
  graded: true,
  attributes: [
    /**
     * What the student paints: `picture`, the areas of the picture `src` (`<astl-color-region>`); `circle` or `rect`, a
     * circle or a rectangle in equal `parts`, any of them, as many as the `count` of each colour.
     */
    {
      name: 'shape',
      type: 'enum',
      visibility: 'public',
      values: ['picture', 'circle', 'rect'],
      default: 'picture',
    },
    /** The picture's address, under the URL policy (`shape="picture"`). */
    { name: 'src', type: 'url', visibility: 'public' },
    /** What the picture shows, for students who cannot see it; it names the group of areas. Never the answer. */
    { name: 'alt', type: 'string', visibility: 'public' },
    /** The picture's width in pixels, so its space is kept while it loads (optional, as on an `img`). */
    { name: 'width', type: 'integer', visibility: 'public', min: 1 },
    /** The picture's height in pixels, with `width`. */
    { name: 'height', type: 'integer', visibility: 'public', min: 1 },
    /** How many equal parts there are: at most 24 in a circle, 100 in a rectangle. */
    { name: 'parts', type: 'integer', visibility: 'public', min: 2, max: 100 },
    /**
     * How many parts of a rectangle stand in a row. The rows are whole, so it divides `parts`; without it the
     * rectangle is as near a square as its parts allow (8 parts: 2 rows of 4).
     */
    { name: 'columns', type: 'integer', visibility: 'public', min: 1, max: 12 },
  ],
  children: [
    /** The task: what to paint, and in which colour. */
    { tag: 'astl-prompt', visibility: 'public', content: 'inline', min: 0, max: 1, attributes: [] },
    /**
     * A colour to paint with. `color` is a crayon, by what its name means (the palette of groups has no red and no
     * green). `label` is what students read beside it in place of the colour's name, such as "triangles". `count`
     * (private) says how many parts of a circle or a rectangle to paint in it: any parts. A colour without it belongs
     * to none, and is there to mislead.
     */
    {
      tag: 'astl-color-swatch',
      visibility: 'public',
      content: 'text',
      min: 1,
      max: 6,
      attributes: [
        { name: 'id', type: 'id', visibility: 'public', required: true },
        {
          name: 'color',
          type: 'enum',
          visibility: 'public',
          values: ['red', 'orange', 'yellow', 'green', 'blue', 'purple', 'pink', 'brown', 'gray'],
          required: true,
        },
        { name: 'label', type: 'string', visibility: 'public' },
        { name: 'count', type: 'integer', visibility: 'private', min: 0, max: 100 },
      ],
    },
    /**
     * An area of the picture students can paint: a rectangle (`x`, `y` its top-left corner, `width`, `height`), a
     * circle (`x`, `y` its centre, `r` in percent of the picture's width) or a polygon (`points`, 3 to 64 `x,y` pairs),
     * in percent of the picture: x of its width from the left edge, y of its height from the top. `label` names it for
     * screen readers ("area n" without one), never the answer; `answer` (private) is the id of its right colour. An
     * area without it is to be left alone.
     */
    {
      tag: 'astl-color-region',
      visibility: 'public',
      content: 'text',
      min: 0,
      max: 30,
      attributes: [
        { name: 'id', type: 'id', visibility: 'public', required: true },
        {
          name: 'shape',
          type: 'enum',
          visibility: 'public',
          values: ['rect', 'circle', 'polygon'],
          default: 'rect',
        },
        { name: 'x', type: 'number', visibility: 'public', min: 0, max: 100 },
        { name: 'y', type: 'number', visibility: 'public', min: 0, max: 100 },
        { name: 'width', type: 'number', visibility: 'public', min: 0, max: 100 },
        { name: 'height', type: 'number', visibility: 'public', min: 0, max: 100 },
        { name: 'r', type: 'number', visibility: 'public', min: 0, max: 50 },
        { name: 'points', type: 'string', visibility: 'public' },
        { name: 'label', type: 'string', visibility: 'public' },
        { name: 'answer', type: 'string', visibility: 'private' },
      ],
    },
  ],
  /** `per-region`: points for each area with its right colour, or in a shape for each colour with its count of parts. */
  scoring: { default: 'all', modes: { all: 'all-correct', 'per-region': 'proportional' } },
  variants: null,
  slotKinds: ['mark', 'count'],
  issues: [
    'COLOR_PICTURE_MISSING',
    'COLOR_ALT_EMPTY',
    'COLOR_REGIONS_MISSING',
    'COLOR_REGION_INCOMPLETE',
    'COLOR_REGION_POINTS',
    'COLOR_REGION_OUTSIDE',
    'COLOR_REGION_EMPTY',
    'COLOR_ANSWER_MISSING',
    'COLOR_ANSWER_UNKNOWN',
    'COLOR_PARTS_MISSING',
    'COLOR_PARTS_TOO_MANY',
    'COLOR_PARTS_UNEVEN',
    'COLOR_COUNT_MISSING',
    'COLOR_COUNT_TOO_MANY',
    'COLOR_SWATCH_DUPLICATE',
  ],
  messages: 'astl.color',
  a11y: {
    pattern:
      'a radio group of the colours (one colour is only named, as there is nothing to choose), then a group of toggle buttons, the areas or the parts, named by the alt text or by the shape, with one tab stop (roving): the arrow keys move along the areas or round a circle in reading order, Home and End to the first and the last, and in a rectangle along its rows and columns, Home and End to the ends of the row (with Ctrl, of the rectangle), PageUp and PageDown over a few rows; Space or Enter paints in the colour chosen, whose name describes the part from then on, and the same colour again clears it',
    keys: [
      'Tab',
      'ArrowLeft',
      'ArrowRight',
      'ArrowUp',
      'ArrowDown',
      'Home',
      'End',
      'PageUp',
      'PageDown',
      'Space',
      'Enter',
    ],
  },
  cssParts: [
    'color',
    'prompt',
    'hint',
    'swatches',
    'swatch',
    'drawing',
    'picture',
    'area',
    'mark',
    'verdict',
    'solution',
  ],
};
