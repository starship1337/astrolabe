/**
 * astrolabe.js, for HTML with answers: the player, the built-in components and style templates, and the engine. A
 * source `<astl-doc>` inside `<astl-player>` is compiled in the browser and graded with `localChecker`, so the page
 * needs no backend.
 */

import { builtInDefinitions } from '@astrolabe/components/definitions';
import type { Engine } from '@astrolabe/core';
import { createEngine, localChecker } from '@astrolabe/engine';
import { definePlayer, type SourceCompiler } from '@astrolabe/player';
import { builtInElements, builtInStyleTemplates } from './api.js';

/**
 * Public on purpose: in this mode the answers are in the page, so the secret protects nothing. Being fixed, it keeps
 * ids (and progress saved with `persist`) stable across reloads.
 */
export const IN_BROWSER_SECRET = 'astrolabe-in-browser-key';

/** The engine behind `compileSource`: the built-in components and style templates and the public secret. */
export const engine: Engine = createEngine({
  components: builtInDefinitions,
  secret: IN_BROWSER_SECRET,
  styleTemplates: builtInStyleTemplates,
});

/**
 * Compiles a light-DOM source with the page path as salt. An invalid source throws an Error whose message lists its
 * errors in the asking player's UI locale, one per line; the player shows it to the author under its notice.
 */
export const compileSource: SourceCompiler = async (source, context) => {
  const result = await engine.compile(source, { salt: location.pathname });
  if (!result.ok) {
    const errors = result.issues.filter((issue) => issue.severity === 'error');
    const message = errors.map((issue) => engine.describe(issue, context.locale)).join('\n');
    // Also in the console, where authors look first when a page misbehaves.
    console.error(message);
    throw new Error(message);
  }
  return { view: result.view, checker: localChecker(engine, result.key) };
};

definePlayer({ elements: builtInElements, compileSource, styleTemplates: builtInStyleTemplates });

export { createEngine, localChecker } from '@astrolabe/engine';
export * from './api.js';
export { builtInDefinitions };
