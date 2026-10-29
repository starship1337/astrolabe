/**
 * The built-in player elements, for `definePlayer({ elements: builtInElements })`. Player side only: nothing here may
 * import the engine or a definition (the student bundle carries no answer logic).
 */
import type { ElementRegistration } from '@astrolabe/player';
import { categoriseElement } from './categorise/element.js';
import { choiceElement } from './choice/element.js';
import { gapElement } from './gap/element.js';
import { orderElement } from './order/element.js';
import { selectElement } from './select/element.js';
import { trueFalseElement } from './true-false/element.js';

export const builtInElements: readonly ElementRegistration[] = [
  gapElement,
  choiceElement,
  selectElement,
  trueFalseElement,
  orderElement,
  categoriseElement,
];
