import type { ComponentManifest } from '@astl/core';

/**
 * An answer that is a photo or a file of the student's work: a model, a poster, a page of the exercise book. The page
 * that shows the exercise keeps the file (`AstlPlayer.fileStore`) and the answer is the address it gives it, one `file`
 * slot, stored with the attempt and never graded. Files are off until the page has such a place: the question then says
 * so, and that the work is to be done on paper and shown to the teacher.
 */
export const uploadManifest: ComponentManifest = {
  tag: 'astl-upload',
  version: 1,
  display: 'block',
  graded: false,
  attributes: [
    /**
     * What can be attached: `image` (a photo or a picture: JPG, PNG, WebP, GIF, AVIF) and `pdf`. On a phone a question
     * that takes pictures has a button for the camera, besides the one for a file.
     */
    {
      name: 'accept',
      type: 'tokens',
      values: ['image', 'pdf'],
      default: 'image pdf',
      visibility: 'public',
    },
    /** The largest file, in megabytes. The page may take smaller ones only; the student reads which limit holds. */
    { name: 'max', type: 'integer', min: 1, max: 100, default: 10, visibility: 'public' },
  ],
  children: [
    /** What to do and to attach. Required (UPLOAD_PROMPT_MISSING); the spec is the shared prompt's. */
    { tag: 'astl-prompt', visibility: 'public', content: 'inline', min: 0, max: 1, attributes: [] },
  ],
  scoring: null,
  variants: null,
  slotKinds: ['file'],
  issues: ['UPLOAD_PROMPT_MISSING'],
  messages: 'astl.upload',
  a11y: {
    pattern:
      "group named by the prompt, with buttons that open the browser's file picker or the camera, described by what can be attached; while a file is sent a progress bar and a button that stops it, then buttons that replace the file or remove it; a file can also be dropped on the group, which only repeats the picker; each step is announced",
    keys: ['Tab', 'Enter', 'Space'],
  },
  cssParts: ['upload', 'prompt', 'zone', 'picture', 'problem', 'model'],
};
