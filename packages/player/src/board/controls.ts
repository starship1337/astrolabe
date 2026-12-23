/**
 * `@astl/player/controls`: what a board is worked with, for other answers that are worked on in a frame (a text): bars
 * of buttons with their tooltips, the whole window with the question at hand, the dock a formula is typed in, the words
 * and the look of them all. A subpath of its own, not the main entry: it loads with the element chunks that use it.
 */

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
