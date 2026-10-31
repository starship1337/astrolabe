/**
 * `@astrolabe/astrolabe/engine`: the engine with the built-in components and looks, and the in-browser source
 * compiler of HTML with answers. It imports no DOM code, so servers use it too; only the compiler it creates reads
 * the page (`location`), when it compiles.
 */
import { builtInDefinitions } from '@astrolabe/components/definitions';
import { builtInManifests } from '@astrolabe/components/manifests';
import type { Engine, EngineOptions, SourceCompiler } from '@astrolabe/core';
import { createEngine as createBaseEngine, localChecker } from '@astrolabe/engine';
import { builtInStyleTemplates } from '@astrolabe/tokens';

export * from '@astrolabe/core';
export * from '@astrolabe/engine';
export { builtInDefinitions, builtInManifests, builtInStyleTemplates };

/**
 * Public on purpose: in HTML with answers the answers are in the page, so the secret protects nothing. Being fixed,
 * it keeps ids (and progress saved with `persist`) stable across reloads. Never use it on a server.
 */
export const IN_BROWSER_SECRET = 'astrolabe-in-browser-key';

/**
 * An engine with `components: builtInDefinitions` and `styleTemplates: builtInStyleTemplates`. An option replaces
 * its default (extend with `[...builtInDefinitions, mine]`). There is no default secret: `compile` needs one.
 */
export function createEngine(options: Partial<EngineOptions> = {}): Engine {
  return createBaseEngine({
    components: builtInDefinitions,
    styleTemplates: builtInStyleTemplates,
    ...options,
  });
}

/**
 * Compiles light-DOM sources for `<astl-player>` (`definePlayer({ compileSource })`), with the page path as salt,
 * and grades them with `localChecker`. Default engine: `createEngine({ secret: IN_BROWSER_SECRET })`. An invalid
 * source throws an Error listing its errors in the asking player's UI locale, one per line; the player shows it to
 * the author under its notice.
 */
export function createSourceCompiler(
  engine: Engine = createEngine({ secret: IN_BROWSER_SECRET }),
): SourceCompiler {
  return async (source, context) => {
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
}
