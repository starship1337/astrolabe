import type { ComponentManifest } from '@astl/core';

/**
 * An answer that is heard: a song, a rhythm, a text read aloud. The student records it, listens to it, records it again
 * as often as they like and then keeps one; a recording made elsewhere can be chosen too. The page that shows the
 * exercise keeps the file (`AstlPlayer.fileStore`) and the answer is the address it gives it, one `file` slot, stored
 * with the attempt and never graded. Recordings are off until the page takes them (`FileStore.kinds` names `audio`): the
 * question then says so, and that the student does it for the teacher in person.
 */
export const recordingManifest: ComponentManifest = {
  tag: 'astl-recording',
  version: 1,
  display: 'block',
  graded: false,
  attributes: [
    /**
     * The longest recording, in seconds: recording stops by itself there, and a chosen file may not be longer. A page
     * that takes small files only may allow less; the student reads which limit holds.
     */
    { name: 'max', type: 'integer', min: 5, max: 600, default: 60, visibility: 'public' },
  ],
  children: [
    /** What to sing, play or say. Required (RECORDING_PROMPT_MISSING); the spec is the shared prompt's. */
    { tag: 'astl-prompt', visibility: 'public', content: 'inline', min: 0, max: 1, attributes: [] },
  ],
  scoring: null,
  variants: null,
  slotKinds: ['file'],
  issues: ['RECORDING_PROMPT_MISSING'],
  messages: 'astl.recording',
  a11y: {
    pattern:
      "group named by the prompt, with a button that records with the microphone and one that opens the browser's file picker, described by how long a recording may be; while it records the time, how loud it is, and a button that stops; then a button that plays and pauses, and buttons that keep the recording, record again or remove it; each step is announced",
    keys: ['Tab', 'Enter', 'Space'],
  },
  cssParts: ['recording', 'prompt', 'zone', 'play', 'wave', 'problem', 'model'],
};
