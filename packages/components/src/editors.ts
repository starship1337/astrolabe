/** The built-in editor descriptors, for the authoring kit (`createAuthoring`, `defineAuthoringElements`). */
import type { EditorDescriptor } from '@astl/core';
import { arithmeticEditor } from './arithmetic/editor.js';
import { audioEditor } from './audio/editor.js';
import { calloutEditor } from './callout/editor.js';
import { categoriseEditor } from './categorise/editor.js';
import { choiceEditor } from './choice/editor.js';
import { colorEditor } from './color/editor.js';
import { crosswordEditor } from './crossword/editor.js';
import { drawingEditor } from './drawing/editor.js';
import { dropEditor } from './drop/editor.js';
import { flashCardsEditor } from './flash-cards/editor.js';
import { gapEditor } from './gap/editor.js';
import { hotspotEditor } from './hotspot/editor.js';
import { imageDropEditor } from './image-drop/editor.js';
import { imageLabelEditor } from './image-label/editor.js';
import { longAnswerEditor } from './long-answer/editor.js';
import { markWordsEditor } from './mark-words/editor.js';
import { matchEditor } from './match/editor.js';
import { memoryEditor } from './memory/editor.js';
import { orderEditor } from './order/editor.js';
import { recordingEditor } from './recording/editor.js';
import { selectEditor } from './select/editor.js';
import { timelineEditor } from './timeline/editor.js';
import { trueFalseEditor } from './true-false/editor.js';
import { uploadEditor } from './upload/editor.js';
import { videoEditor } from './video/editor.js';
import { wordBankEditor } from './word-bank/editor.js';
import { wordSearchEditor } from './word-search/editor.js';

export const builtInEditors: readonly EditorDescriptor[] = [
  gapEditor,
  choiceEditor,
  selectEditor,
  trueFalseEditor,
  orderEditor,
  categoriseEditor,
  matchEditor,
  wordBankEditor,
  dropEditor,
  wordSearchEditor,
  memoryEditor,
  crosswordEditor,
  timelineEditor,
  arithmeticEditor,
  colorEditor,
  flashCardsEditor,
  longAnswerEditor,
  drawingEditor,
  uploadEditor,
  recordingEditor,
  markWordsEditor,
  calloutEditor,
  hotspotEditor,
  imageDropEditor,
  imageLabelEditor,
  videoEditor,
  audioEditor,
];
