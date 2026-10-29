/**
 * astrolabe.js, for HTML with answers: the player, the built-in interactions and the engine. A source `<astl-doc>`
 * inside `<astl-player>` is compiled in the browser and graded with `localChecker`, so the page needs no backend.
 */
import type { Engine } from '@astrolabe/core';
import { createEngine, localChecker } from '@astrolabe/engine';
import { choiceDefinition } from '@astrolabe/interactions/choice/definition';
import { gapDefinition } from '@astrolabe/interactions/gap/definition';
import { definePlayer, type SourceCompiler } from '@astrolabe/player';
import { builtInElements } from './api.js';

/**
 * Public on purpose: in this mode the answers are in the page, so the secret protects nothing. Being fixed, it keeps
 * ids (and progress saved with `persist`) stable across reloads.
 */
export const IN_BROWSER_SECRET = 'astrolabe-in-browser-key';

/** The engine behind `compileSource`: the built-in interactions and the public secret. */
export const engine: Engine = createEngine({
  interactions: [gapDefinition, choiceDefinition],
  secret: IN_BROWSER_SECRET,
});

/**
 * UI locale for issue messages. The compiler is not told which player asked, so it takes the first player's
 * `locale` (or `lang`), else the browser's language.
 */
function issueLocale(): string {
  const player = document.querySelector('astl-player');
  return player?.getAttribute('locale') || player?.getAttribute('lang') || navigator.language || 'en';
}

/**
 * Compiles a light-DOM source with the page path as salt. An invalid source throws an Error whose message lists its
 * errors in the UI locale, one per line.
 */
export const compileSource: SourceCompiler = async (source) => {
  const result = await engine.compile(source, { salt: location.pathname });
  if (!result.ok) {
    const locale = issueLocale();
    const errors = result.issues.filter((issue) => issue.severity === 'error');
    const message = errors.map((issue) => engine.describe(issue, locale)).join('\n');
    // The player replaces the exercise with a short notice; the author needs the details, so they go to the console.
    console.error(message);
    throw new Error(message);
  }
  return { view: result.view, checker: localChecker(engine, result.key) };
};

definePlayer({ elements: builtInElements, compileSource });

export { createEngine, localChecker } from '@astrolabe/engine';
export * from './api.js';
export { choiceDefinition, gapDefinition };
