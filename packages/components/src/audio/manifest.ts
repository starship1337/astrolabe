import type { ComponentManifest } from '@astrolabe/core';

/**
 * A sound between paragraphs in the browser's own player, with an optional title and an optional transcript that
 * the student opens under it, its lines as written. Nothing is graded or stored. Under a Content Security Policy, the
 * file's host needs `media-src`.
 */
export const audioManifest: ComponentManifest = {
  tag: 'astl-audio',
  version: 1,
  display: 'block',
  graded: false,
  attributes: [
    /** The title, shown above the player: it also names the player. */
    { name: 'label', type: 'string', visibility: 'public' },
    /** The sound file, in a format browsers play (mp3 plays in all of them). Before Play only its metadata loads. */
    { name: 'src', type: 'url', visibility: 'public', required: true },
  ],
  children: [
    /** What is said, as plain text: each line stays a line (one per speaker, say). Closed until the student opens it. */
    { tag: 'astl-transcript', visibility: 'public', content: 'text', min: 0, max: 1, attributes: [] },
  ],
  scoring: null,
  variants: null,
  slotKinds: [],
  issues: ['AUDIO_TRANSCRIPT_EMPTY'],
  messages: 'astl.audio',
  a11y: {
    pattern:
      "the browser's audio player, labelled by the title; the transcript is a native disclosure (details and summary)",
    keys: ['Tab', 'Enter', 'Space'],
  },
  cssParts: ['audio', 'title', 'player', 'transcript'],
};
