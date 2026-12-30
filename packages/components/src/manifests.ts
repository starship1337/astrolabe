/** The built-in manifests (plain data), for tools that only need the schemas: docs, agent tools, scanners. */
import type { ComponentManifest } from '@astl/core';
import { arithmeticManifest } from './arithmetic/manifest.js';
import { audioManifest } from './audio/manifest.js';
import { calloutManifest } from './callout/manifest.js';
import { categoriseManifest } from './categorise/manifest.js';
import { choiceManifest } from './choice/manifest.js';
import { colorManifest } from './color/manifest.js';
import { crosswordManifest } from './crossword/manifest.js';
import { drawingManifest } from './drawing/manifest.js';
import { dropManifest } from './drop/manifest.js';
import { flashCardsManifest } from './flash-cards/manifest.js';
import { gapManifest } from './gap/manifest.js';
import { hotspotManifest } from './hotspot/manifest.js';
import { imageDropManifest } from './image-drop/manifest.js';
import { imageLabelManifest } from './image-label/manifest.js';
import { longAnswerManifest } from './long-answer/manifest.js';
import { markWordsManifest } from './mark-words/manifest.js';
import { matchManifest } from './match/manifest.js';
import { memoryManifest } from './memory/manifest.js';
import { orderManifest } from './order/manifest.js';
import { recordingManifest } from './recording/manifest.js';
import { selectManifest } from './select/manifest.js';
import { timelineManifest } from './timeline/manifest.js';
import { trueFalseManifest } from './true-false/manifest.js';
import { uploadManifest } from './upload/manifest.js';
import { videoManifest } from './video/manifest.js';
import { wordBankManifest } from './word-bank/manifest.js';
import { wordSearchManifest } from './word-search/manifest.js';

export const builtInManifests: readonly ComponentManifest[] = [
  gapManifest,
  choiceManifest,
  selectManifest,
  trueFalseManifest,
  orderManifest,
  categoriseManifest,
  matchManifest,
  wordBankManifest,
  dropManifest,
  wordSearchManifest,
  memoryManifest,
  crosswordManifest,
  timelineManifest,
  arithmeticManifest,
  colorManifest,
  flashCardsManifest,
  longAnswerManifest,
  drawingManifest,
  uploadManifest,
  recordingManifest,
  markWordsManifest,
  calloutManifest,
  hotspotManifest,
  imageDropManifest,
  imageLabelManifest,
  videoManifest,
  audioManifest,
];
