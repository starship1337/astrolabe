import type { ComponentManifest } from '@astrolabe/core';

/**
 * A video between paragraphs, with its title: a file (mp4 or webm, with an optional poster and WebVTT captions) in the
 * browser's own player, or a YouTube or Vimeo video behind a Play button that loads nothing from the provider until
 * the student presses it. Nothing is graded or stored. Under a Content Security Policy, files need `media-src` (and
 * their posters `img-src`) for their host, and provider videos `frame-src https://www.youtube-nocookie.com
 * https://player.vimeo.com`.
 */
export const videoManifest: ComponentManifest = {
  tag: 'astl-video',
  version: 1,
  display: 'block',
  graded: false,
  attributes: [
    /** The title, shown above the video: it also names the player and the Play button. */
    { name: 'label', type: 'string', visibility: 'public', required: true },
    /** A video file, mp4 or webm, in the browser's player. Before Play only its metadata loads (its length). */
    { name: 'src', type: 'url', visibility: 'public' },
    /** A picture the file's player shows before it plays. */
    { name: 'poster', type: 'url', visibility: 'public' },
    /**
     * WebVTT captions of the file, shown by default. Their player then loads the file and the captions with CORS
     * (`crossorigin`): from another origin, both need `Access-Control-Allow-Origin`.
     */
    { name: 'captions', type: 'url', visibility: 'public' },
    /** The language of the captions, a BCP 47 tag. */
    { name: 'captions-lang', type: 'string', visibility: 'public', default: 'en' },
    /**
     * A YouTube video: its link (watch, share, shorts, embed or live) or its id. The view keeps only the id; it plays
     * from www.youtube-nocookie.com once the student presses Play.
     */
    { name: 'youtube', type: 'string', visibility: 'public' },
    /**
     * A Vimeo video: its link or its id. The view keeps only the id; it plays from player.vimeo.com with do-not-track
     * once the student presses Play.
     */
    { name: 'vimeo', type: 'string', visibility: 'public' },
  ],
  children: [],
  scoring: null,
  variants: null,
  slotKinds: [],
  issues: [
    'VIDEO_LABEL_MISSING',
    'VIDEO_SOURCE_MISSING',
    'VIDEO_SOURCE_BOTH',
    'VIDEO_FILE_TYPE',
    'VIDEO_LINK_INVALID',
    'VIDEO_CAPTIONS_LANG_INVALID',
    'VIDEO_CAPTIONS_MISSING',
  ],
  messages: 'astl.video',
  a11y: {
    pattern:
      "a file: the browser's video player, labelled by the title, captions on by default; YouTube or Vimeo: a button named by the title and described as loading the provider's player, which it replaces with a titled frame that takes the focus",
    keys: ['Tab', 'Enter', 'Space'],
  },
  cssParts: ['video', 'title', 'player', 'play'],
};
