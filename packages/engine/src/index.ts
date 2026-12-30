export type { LocalChecker } from './checker.js';
export { localChecker } from './checker.js';
export type { Leak, RefResolver } from './conformance.js';
export { leakProbe, refResolver } from './conformance.js';
export { drawingText, FIGURE_NAMESPACE } from './drawing-text.js';
export { createEngine } from './engine.js';
export type { HelpShown } from './help.js';
export { helpShown, hintCount, mayCheck, nextHint, resultHelp } from './help.js';
export { parseHtml, serializeHtml } from './html.js';
export * as kit from './kit/index.js';
export { lazyLatexConverter } from './latex-lazy.js';
export { engineMessages } from './messages.js';
export { MUSIC_NAMESPACE, musicText } from './music-text.js';
export type {
  ChoiceKey,
  CountKey,
  FlagKey,
  FractionKey,
  LetterKey,
  MarkKey,
  MathKey,
  NumberKey,
  ProfileData,
  TextKey,
} from './slot-kinds.js';
export {
  choiceSlot,
  countSlot,
  flagSlot,
  fractionSlot,
  letterSlot,
  markSlot,
  mathSlot,
  numberSlot,
  textSlot,
} from './slot-kinds.js';
export { isStorable } from './storable.js';
export type { SubmissionOptions } from './submission.js';
export { gradeSubmission } from './submission.js';
export type { FractionParts } from './text.js';
export {
  formatFraction,
  normalise,
  parseNumber,
  readFraction,
  sameFractionForm,
  sameFractionValue,
  usesDecimalComma,
} from './text.js';
