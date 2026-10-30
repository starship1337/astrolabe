/** The built-in editor descriptors, for the authoring kit (`createAuthoring`, `defineAuthoringElements`). */
import type { EditorDescriptor } from '@astrolabe/core';
import { audioEditor } from './audio/editor.js';
import { calloutEditor } from './callout/editor.js';
import { categoriseEditor } from './categorise/editor.js';
import { choiceEditor } from './choice/editor.js';
import { dropEditor } from './drop/editor.js';
import { flashCardsEditor } from './flash-cards/editor.js';
import { gapEditor } from './gap/editor.js';
import { longAnswerEditor } from './long-answer/editor.js';
import { markWordsEditor } from './mark-words/editor.js';
import { matchEditor } from './match/editor.js';
import { memoryEditor } from './memory/editor.js';
import { orderEditor } from './order/editor.js';
import { selectEditor } from './select/editor.js';
import { trueFalseEditor } from './true-false/editor.js';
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
  flashCardsEditor,
  longAnswerEditor,
  markWordsEditor,
  calloutEditor,
  videoEditor,
  audioEditor,
];
