/**
 * The built-in definitions (grading side), for `createEngine({ components: builtInDefinitions })`. Engine side only:
 * nothing here may import a player element or the editor. A new built-in adds one line to each list file
 * (`definitions.ts`, `elements.ts`, `editors.ts`, `manifests.ts`); hosts and tests take the lists from here.
 */
import type { ComponentDefinition } from '@astl/core';
import { arithmeticDefinition } from './arithmetic/definition.js';
import { audioDefinition } from './audio/definition.js';
import { calloutDefinition } from './callout/definition.js';
import { categoriseDefinition } from './categorise/definition.js';
import { choiceDefinition } from './choice/definition.js';
import { colorDefinition } from './color/definition.js';
import { crosswordDefinition } from './crossword/definition.js';
import { drawingDefinition } from './drawing/definition.js';
import { dropDefinition } from './drop/definition.js';
import { flashCardsDefinition } from './flash-cards/definition.js';
import { gapDefinition } from './gap/definition.js';
import { hotspotDefinition } from './hotspot/definition.js';
import { imageDropDefinition } from './image-drop/definition.js';
import { imageLabelDefinition } from './image-label/definition.js';
import { longAnswerDefinition } from './long-answer/definition.js';
import { markWordsDefinition } from './mark-words/definition.js';
import { matchDefinition } from './match/definition.js';
import { memoryDefinition } from './memory/definition.js';
import { orderDefinition } from './order/definition.js';
import { recordingDefinition } from './recording/definition.js';
import { selectDefinition } from './select/definition.js';
import { timelineDefinition } from './timeline/definition.js';
import { trueFalseDefinition } from './true-false/definition.js';
import { uploadDefinition } from './upload/definition.js';
import { videoDefinition } from './video/definition.js';
import { wordBankDefinition } from './word-bank/definition.js';
import { wordSearchDefinition } from './word-search/definition.js';

export const builtInDefinitions: readonly ComponentDefinition[] = [
  gapDefinition,
  choiceDefinition,
  selectDefinition,
  trueFalseDefinition,
  orderDefinition,
  categoriseDefinition,
  matchDefinition,
  wordBankDefinition,
  dropDefinition,
  wordSearchDefinition,
  memoryDefinition,
  crosswordDefinition,
  timelineDefinition,
  arithmeticDefinition,
  colorDefinition,
  flashCardsDefinition,
  longAnswerDefinition,
  drawingDefinition,
  uploadDefinition,
  recordingDefinition,
  markWordsDefinition,
  calloutDefinition,
  hotspotDefinition,
  imageDropDefinition,
  imageLabelDefinition,
  videoDefinition,
  audioDefinition,
];
