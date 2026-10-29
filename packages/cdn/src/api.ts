/**
 * What both bundles export to module users (`import { httpChecker } from '.../astrolabe-player.js'`) and the
 * built-in elements they register. Player side only: nothing here may import the engine or a definition.
 */
import { choiceElement } from '@astrolabe/components/choice/element';
import { gapElement } from '@astrolabe/components/gap/element';
import type { ElementRegistration } from '@astrolabe/player';

export type {
  Answers,
  AttemptPolicy,
  Checker,
  CheckRequest,
  CheckResponse,
  GradeResult,
  ReadyDetail,
  Snapshot,
  SubmitRequest,
  SubmitResponse,
} from '@astrolabe/core';
export { CheckerError, PlayerEvent, PRACTICE_POLICY, ProblemCode, TEST_POLICY } from '@astrolabe/core';
export * from '@astrolabe/player';
export { choiceElement, gapElement };

/** The built-in component elements. */
export const builtInElements: readonly ElementRegistration[] = [gapElement, choiceElement];
