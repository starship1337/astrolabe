/**
 * `@astl/astrolabe/server`: the grading endpoint (`createGradingHandler({ engine, attempts })`), the engine with the
 * built-in components and looks, and `gradeSubmission`, which grades a kept submission once more. No DOM code.
 */
import type { Engine, EngineOptions } from '@astl/core';
import { latexConverter } from '@astl/engine/latex';
import { createEngine as createDefaultEngine } from './engine.js';

export * from '@astl/core';
export { gradeSubmission, type SubmissionOptions } from '@astl/engine';
export * from '@astl/server';
export { builtInDefinitions, builtInStyleTemplates } from './engine.js';

/**
 * `createEngine` of `@astl/astrolabe/engine`, with the LaTeX converter in the bundle (`latexConverter` of
 * `@astl/engine/latex`): a server's `validate` checks formulas at once, never only once a converter has loaded.
 */
export function createEngine(options: Partial<EngineOptions> = {}): Engine {
  return createDefaultEngine({ latex: latexConverter, ...options });
}
