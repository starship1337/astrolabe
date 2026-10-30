import type { ComponentManifest } from '@astrolabe/core';

/**
 * Drag labels onto the picture: the student moves labels from a tray onto the numbered zones of a picture. One
 * `choice` slot per zone, answered with the opaque id of the label put there. Labels are shown in a keyed order that is
 * never the source order; students move them with the keyboard, by dragging, or by tapping a label and then a zone.
 * Coordinates are percent of the picture: x of its width from the left edge, y of its height from the top.
 */
export const imageDropManifest: ComponentManifest = {
  tag: 'astl-image-drop',
  version: 1,
  display: 'block',
  graded: true,
  attributes: [
    /** The picture's address, under the URL policy. */
    { name: 'src', type: 'url', visibility: 'public', required: true },
    /** What the picture shows, for students who cannot see it; it names the group of zones. Never the answer. */
    { name: 'alt', type: 'string', visibility: 'public', required: true },
    /** The picture's width in pixels, so its space is kept while it loads (optional, as on an `img`). */
    { name: 'width', type: 'integer', visibility: 'public', min: 1 },
    /** The picture's height in pixels (optional, with `width`). */
    { name: 'height', type: 'integer', visibility: 'public', min: 1 },
  ],
  children: [
    /** The task. */
    { tag: 'astl-prompt', visibility: 'public', content: 'inline', min: 0, max: 1, attributes: [] },
    /**
     * A zone of the picture: a rectangle (`x`, `y` its top-left corner, `width`, `height`). `label` names it for
     * screen readers ("zone n" without one), never the answer; `answer` (private) is the id of its right label.
     * Zones take palette colours by position.
     */
    {
      tag: 'astl-image-drop-zone',
      visibility: 'public',
      content: 'text',
      min: 1,
      max: 20,
      attributes: [
        { name: 'id', type: 'id', visibility: 'public', required: true },
        { name: 'x', type: 'number', visibility: 'public', min: 0, max: 100 },
        { name: 'y', type: 'number', visibility: 'public', min: 0, max: 100 },
        { name: 'width', type: 'number', visibility: 'public', min: 0, max: 100 },
        { name: 'height', type: 'number', visibility: 'public', min: 0, max: 100 },
        { name: 'label', type: 'string', visibility: 'public' },
        { name: 'answer', type: 'string', visibility: 'private', required: true },
      ],
    },
    /**
     * A label to put on the picture: its text, which may show a picture. A label answers at most one zone; labels no
     * zone takes are distractors.
     */
    {
      tag: 'astl-image-drop-label',
      visibility: 'public',
      content: 'inline',
      min: 1,
      max: 30,
      attributes: [{ name: 'id', type: 'id', visibility: 'public', required: true }],
    },
  ],
  scoring: { default: 'per-zone', modes: { 'per-zone': 'proportional', all: 'all-correct' } },
  variants: null,
  slotKinds: ['choice'],
  issues: [
    'IMAGE_DROP_ALT_EMPTY',
    'IMAGE_DROP_ZONE_INCOMPLETE',
    'IMAGE_DROP_ZONE_OUTSIDE',
    'IMAGE_DROP_ZONE_EMPTY',
    'IMAGE_DROP_ANSWER_UNKNOWN',
    'IMAGE_DROP_LABEL_TWICE',
    'IMAGE_DROP_LABEL_EMPTY',
    'IMAGE_DROP_LABEL_ALT_EMPTY',
    'IMAGE_DROP_LABEL_DUPLICATE',
    'IMAGE_DROP_LABEL_LINK',
    'IMAGE_DROP_PROMPT_EMPTY',
  ],
  messages: 'astl.image-drop',
  a11y: {
    pattern:
      'toggle buttons with pick and place: Space or Enter picks a label, the arrow keys choose a zone (or Tab to a zone) and Enter puts it there; Enter on a filled zone sends its label back, on an empty one waits for a label the arrow keys choose; Escape cancels; or drag a label onto a zone (with touch after a long press), or tap a label and then a zone',
    keys: [
      'Tab',
      'Space',
      'Enter',
      'ArrowUp',
      'ArrowDown',
      'ArrowLeft',
      'ArrowRight',
      'Home',
      'End',
      'Escape',
    ],
  },
  cssParts: ['image-drop', 'prompt', 'tray', 'label', 'picture', 'zone', 'drop', 'verdict', 'solution'],
};
