/**
 * The built-in types' insert menu descriptions (each type's `menu-messages.ts`), for the editors' `menuMessages`
 * option: `menuMessages: async () => (await import('@astl/components/menu-messages')).builtInMenuMessages` keeps them
 * out of an editor's first load until a menu opens.
 */
import type { MessageCatalog } from '@astl/core';
import { arithmeticMenuMessages } from './arithmetic/menu-messages.js';
import { audioMenuMessages } from './audio/menu-messages.js';
import { calloutMenuMessages } from './callout/menu-messages.js';
import { categoriseMenuMessages } from './categorise/menu-messages.js';
import { choiceMenuMessages } from './choice/menu-messages.js';
import { colorMenuMessages } from './color/menu-messages.js';
import { crosswordMenuMessages } from './crossword/menu-messages.js';
import { drawingMenuMessages } from './drawing/menu-messages.js';
import { dropMenuMessages } from './drop/menu-messages.js';
import { flashCardsMenuMessages } from './flash-cards/menu-messages.js';
import { gapMenuMessages } from './gap/menu-messages.js';
import { hotspotMenuMessages } from './hotspot/menu-messages.js';
import { imageDropMenuMessages } from './image-drop/menu-messages.js';
import { imageLabelMenuMessages } from './image-label/menu-messages.js';
import { longAnswerMenuMessages } from './long-answer/menu-messages.js';
import { markWordsMenuMessages } from './mark-words/menu-messages.js';
import { matchMenuMessages } from './match/menu-messages.js';
import { memoryMenuMessages } from './memory/menu-messages.js';
import { orderMenuMessages } from './order/menu-messages.js';
import { recordingMenuMessages } from './recording/menu-messages.js';
import { selectMenuMessages } from './select/menu-messages.js';
import { timelineMenuMessages } from './timeline/menu-messages.js';
import { trueFalseMenuMessages } from './true-false/menu-messages.js';
import { uploadMenuMessages } from './upload/menu-messages.js';
import { videoMenuMessages } from './video/menu-messages.js';
import { wordBankMenuMessages } from './word-bank/menu-messages.js';
import { wordSearchMenuMessages } from './word-search/menu-messages.js';

export const builtInMenuMessages: readonly MessageCatalog[] = [
  ...arithmeticMenuMessages,
  ...audioMenuMessages,
  ...calloutMenuMessages,
  ...categoriseMenuMessages,
  ...choiceMenuMessages,
  ...colorMenuMessages,
  ...crosswordMenuMessages,
  ...timelineMenuMessages,
  ...drawingMenuMessages,
  ...dropMenuMessages,
  ...flashCardsMenuMessages,
  ...gapMenuMessages,
  ...hotspotMenuMessages,
  ...imageDropMenuMessages,
  ...imageLabelMenuMessages,
  ...longAnswerMenuMessages,
  ...markWordsMenuMessages,
  ...matchMenuMessages,
  ...memoryMenuMessages,
  ...orderMenuMessages,
  ...selectMenuMessages,
  ...trueFalseMenuMessages,
  ...uploadMenuMessages,
  ...recordingMenuMessages,
  ...videoMenuMessages,
  ...wordBankMenuMessages,
  ...wordSearchMenuMessages,
];
