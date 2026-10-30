import type { ComponentManifest } from '@astrolabe/core';

/**
 * Find it in the picture: the student picks the right place on a picture (`multiple`: every right place). The areas
 * are invisible until picked; a picked one gets a marker at its centre. One `flag` slot per area. Coordinates are
 * percent of the picture: x of its width from the left edge, y of its height from the top.
 */
export const hotspotManifest: ComponentManifest = {
  tag: 'astl-hotspot',
  version: 1,
  display: 'block',
  graded: true,
  attributes: [
    /** The picture's address, under the URL policy. */
    { name: 'src', type: 'url', visibility: 'public', required: true },
    /** What the picture shows, for students who cannot see it; it names the group of areas. Never the answer. */
    { name: 'alt', type: 'string', visibility: 'public', required: true },
    /** The picture's size in pixels, so its space is kept while it loads (optional, as on an `img`). */
    { name: 'width', type: 'integer', visibility: 'public', min: 1 },
    { name: 'height', type: 'integer', visibility: 'public', min: 1 },
    /** Several areas may be right: checkboxes instead of radio buttons. */
    { name: 'multiple', type: 'boolean', visibility: 'public', default: false },
    /** Outline each area while the pointer is over it. */
    { name: 'outline', type: 'boolean', visibility: 'public', default: false },
  ],
  children: [
    /** The task. */
    { tag: 'astl-prompt', visibility: 'public', content: 'inline', min: 0, max: 1, attributes: [] },
    /**
     * A place on the picture students can pick: a rectangle (`x`, `y` its top-left corner, `width`, `height`), a circle
     * (`x`, `y` its centre, `r` in percent of the picture's width) or a polygon (`points`, 3 to 64 `x,y` pairs).
     * `label` is its name for screen readers ("area n" without one), never the answer; `correct` (private) marks the
     * right ones. Areas are listed in reading order of their centres, whatever the source order.
     */
    {
      tag: 'astl-hotspot-region',
      visibility: 'public',
      content: 'text',
      min: 2,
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
        { name: 'correct', type: 'boolean', visibility: 'private', default: false },
      ],
    },
  ],
  scoring: { default: 'all', modes: { all: 'all-correct', 'per-region': 'proportional' } },
  variants: null,
  slotKinds: ['flag'],
  issues: [
    'HOTSPOT_ALT_EMPTY',
    'HOTSPOT_REGION_INCOMPLETE',
    'HOTSPOT_REGION_POINTS',
    'HOTSPOT_REGION_OUTSIDE',
    'HOTSPOT_REGION_EMPTY',
    'HOTSPOT_CORRECT_MISSING',
    'HOTSPOT_SINGLE_MANY_CORRECT',
    'HOTSPOT_ALL_CORRECT',
    'HOTSPOT_PROMPT_EMPTY',
  ],
  messages: 'astl.hotspot',
  a11y: {
    pattern:
      'a group of native radio buttons (one right place) or checkboxes (several), named by the alt text: Tab reaches the areas, Space picks one and picks it again to undo; in a radio group the arrow keys pick the next area',
    keys: ['Tab', 'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'],
  },
  cssParts: ['hotspot', 'prompt', 'picture', 'region', 'marker', 'verdict', 'solution'],
};
