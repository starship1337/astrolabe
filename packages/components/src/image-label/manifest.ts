import type { ComponentManifest } from '@astl/core';

/**
 * Label the picture: the student writes a name for each numbered pin on a picture, in text fields beside the picture
 * (below it when the space is narrow). With `place="outside"` the fields stand on both sides of the picture, as labels
 * round a map or a drawing do, each joined to its place by a line. One `text` slot per pin, compared as a gap compares
 * its answer. The view gets only the pin positions, in percent of the picture: x of its width from the left edge, y of
 * its height from the top.
 */
export const imageLabelManifest: ComponentManifest = {
  tag: 'astl-image-label',
  version: 1,
  display: 'block',
  graded: true,
  attributes: [
    /** The picture's address, under the URL policy. */
    { name: 'src', type: 'url', visibility: 'public', required: true },
    /** What the picture shows, for students who cannot see it. Never the answers. */
    { name: 'alt', type: 'string', visibility: 'public', required: true },
    /** The picture's width in pixels, so its space is kept while it loads (optional, as on an `img`). */
    { name: 'width', type: 'integer', visibility: 'public', min: 1 },
    /** The picture's height in pixels (optional, with `width`). */
    { name: 'height', type: 'integer', visibility: 'public', min: 1 },
    /**
     * Where the fields stand. `list`: one under another beside the picture, numbered as their pins are. `outside`: on
     * the left and the right of the picture, each at the height of its pin, which is a dot at the end of a line, so
     * nothing covers the picture; down the left side first, then down the right. Without room for that (a phone), a
     * numbered list under the picture. It never changes grading.
     */
    { name: 'place', type: 'enum', visibility: 'public', values: ['list', 'outside'], default: 'list' },
    /** Whether capital letters matter in the answers, as on a gap. */
    {
      name: 'case',
      type: 'enum',
      visibility: 'private',
      values: ['insensitive', 'sensitive'],
      default: 'insensitive',
    },
  ],
  children: [
    /** The task. */
    { tag: 'astl-prompt', visibility: 'public', content: 'inline', min: 0, max: 1, attributes: [] },
    /**
     * A numbered pin at `x`, `y`. `label` (private) is the answer students write, shown as the solution;
     * `alternatives` (private) are other accepted answers, separated by `|`. At most 500 characters each. `side`: the
     * side of the picture its field stands on with `place="outside"`; without it, the side the pin is nearer to.
     */
    {
      tag: 'astl-image-label-pin',
      visibility: 'public',
      content: 'text',
      min: 1,
      max: 20,
      attributes: [
        { name: 'id', type: 'id', visibility: 'public', required: true },
        { name: 'x', type: 'number', visibility: 'public', required: true, min: 0, max: 100 },
        { name: 'y', type: 'number', visibility: 'public', required: true, min: 0, max: 100 },
        { name: 'side', type: 'enum', visibility: 'public', values: ['left', 'right'] },
        { name: 'label', type: 'string', visibility: 'private', required: true },
        { name: 'alternatives', type: 'string', visibility: 'private' },
      ],
    },
  ],
  scoring: { default: 'per-pin', modes: { 'per-pin': 'proportional', all: 'all-correct' } },
  variants: null,
  slotKinds: ['text'],
  issues: [
    'IMAGE_LABEL_ALT_EMPTY',
    'IMAGE_LABEL_ANSWER_EMPTY',
    'IMAGE_LABEL_ANSWER_TOO_LONG',
    'IMAGE_LABEL_ANSWER_DUPLICATE',
    'IMAGE_LABEL_PROMPT_EMPTY',
  ],
  messages: 'astl.image-label',
  a11y: {
    pattern:
      'native text fields named by their number; focusing one highlights its pin on the picture (and its line), and pressing a pin focuses its field (pins are for the pointer only, hidden from assistive technology, as are the lines)',
    keys: ['Tab'],
  },
  cssParts: ['image-label', 'prompt', 'picture', 'pin', 'line', 'answers', 'input', 'verdict', 'solution'],
};
