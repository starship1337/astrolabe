/**
 * The built-in player elements, for `definePlayer({ elements: builtInElements })`. Lazy: a type's element (with its
 * manifest and catalogs) is imported the first time a view contains its tag, so a page loads only the types it plays.
 * Eager users load them all: `await Promise.all(builtInElements.map((e) => e.load()))`. Player side only: nothing
 * here may import the engine or a definition, and no element statically.
 */
import type { LazyElement } from '@astl/player';

export const builtInElements: readonly LazyElement[] = [
  { tag: 'astl-gap', load: async () => (await import('./gap/element.js')).gapElement },
  { tag: 'astl-choice', load: async () => (await import('./choice/element.js')).choiceElement },
  { tag: 'astl-select', load: async () => (await import('./select/element.js')).selectElement },
  { tag: 'astl-true-false', load: async () => (await import('./true-false/element.js')).trueFalseElement },
  { tag: 'astl-order', load: async () => (await import('./order/element.js')).orderElement },
  { tag: 'astl-categorise', load: async () => (await import('./categorise/element.js')).categoriseElement },
  { tag: 'astl-match', load: async () => (await import('./match/element.js')).matchElement },
  { tag: 'astl-word-bank', load: async () => (await import('./word-bank/element.js')).wordBankElement },
  { tag: 'astl-drop', load: async () => (await import('./drop/element.js')).dropElement },
  { tag: 'astl-word-search', load: async () => (await import('./word-search/element.js')).wordSearchElement },
  { tag: 'astl-memory', load: async () => (await import('./memory/element.js')).memoryElement },
  { tag: 'astl-crossword', load: async () => (await import('./crossword/element.js')).crosswordElement },
  { tag: 'astl-timeline', load: async () => (await import('./timeline/element.js')).timelineElement },
  { tag: 'astl-arithmetic', load: async () => (await import('./arithmetic/element.js')).arithmeticElement },
  { tag: 'astl-color', load: async () => (await import('./color/element.js')).colorElement },
  { tag: 'astl-flash-cards', load: async () => (await import('./flash-cards/element.js')).flashCardsElement },
  { tag: 'astl-long-answer', load: async () => (await import('./long-answer/element.js')).longAnswerElement },
  { tag: 'astl-drawing', load: async () => (await import('./drawing/element.js')).drawingElement },
  { tag: 'astl-upload', load: async () => (await import('./upload/element.js')).uploadElement },
  { tag: 'astl-recording', load: async () => (await import('./recording/element.js')).recordingElement },
  { tag: 'astl-mark-words', load: async () => (await import('./mark-words/element.js')).markWordsElement },
  { tag: 'astl-callout', load: async () => (await import('./callout/element.js')).calloutElement },
  { tag: 'astl-hotspot', load: async () => (await import('./hotspot/element.js')).hotspotElement },
  { tag: 'astl-image-drop', load: async () => (await import('./image-drop/element.js')).imageDropElement },
  { tag: 'astl-image-label', load: async () => (await import('./image-label/element.js')).imageLabelElement },
  { tag: 'astl-video', load: async () => (await import('./video/element.js')).videoElement },
  { tag: 'astl-audio', load: async () => (await import('./audio/element.js')).audioElement },
];
