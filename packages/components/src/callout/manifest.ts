import type { ComponentManifest } from '@astrolabe/core';

/**
 * A note beside the exercise: a tip, information or a warning, with an icon and the kind as a label above its rich
 * content. Ungraded: no slots, nothing added to the maximum score.
 */
export const calloutManifest: ComponentManifest = {
  tag: 'astl-callout',
  version: 1,
  display: 'block',
  graded: false,
  attributes: [
    /** What the note is: its icon, its colour and the label a screen reader names it by. */
    { name: 'kind', type: 'enum', values: ['tip', 'info', 'warning'], default: 'info', visibility: 'public' },
  ],
  content: 'flow',
  children: [],
  scoring: null,
  variants: null,
  slotKinds: [],
  issues: ['CALLOUT_EMPTY'],
  messages: 'astl.callout',
  a11y: {
    pattern:
      'a note (role="note") named by its kind, which it shows as a label next to its icon; nothing to operate',
    keys: [],
  },
  cssParts: ['callout', 'icon', 'label', 'body'],
};
