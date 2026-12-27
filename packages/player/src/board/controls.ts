/**
 * `@astl/player/controls`: what a board is worked with, for other answers that are worked on in a frame (a text): bars
 * of buttons with their tooltips, the whole window with the question at hand, the dock a formula is typed in, the words
 * and the look of them all; and a drawing as a picture. A subpath of its own, not the main entry: it loads with the
 * element chunks that use it.
 */

/** A drawing (`@astl/core/drawing`) as a picture for `root`: what draws it, and its look, load with the first one. */
export async function drawingPicture(value: string, lang: string, root: ShadowRoot): Promise<SVGSVGElement> {
  const { adoptPictureSheet, wholePicture } = await import('./picture.js');
  adoptPictureSheet(root);
  return wholePicture(value, lang);
}

export { mathText } from '../player/math-text.js';
export { type DockOptions, FormulaDock } from './dock.js';
export { drawIcon, type Icon, type OwnIcon } from './icons.js';
export { Leaving } from './leaving.js';
export { build, HTML_NAMESPACE } from './nodes.js';
export { controlStyles } from './styles.js';
export { Tip } from './tip.js';
export { type Button, CONTROL_WORDS, chord, type RowPart, Toolbars } from './toolbar.js';
export { nameOf, type Task, WholeWindow, type WindowOptions } from './window.js';
export { type Strings, type Words, type WordsHost, wordsOf } from './words.js';
