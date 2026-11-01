/**
 * `@astl/astrolabe/player`: `<astl-player>` with the built-in elements and looks. Player side only: nothing
 * here may import the engine, the server, a definition or the editor (the student bundle carries no answer logic).
 *
 * For HTML with answers through a bundler: `definePlayer({ compileSource: createSourceCompiler() })`, with
 * `createSourceCompiler` from `@astl/astrolabe/engine`.
 */
import { builtInElements } from '@astl/components/elements';
import { type DefinePlayerOptions, definePlayer as defineBasePlayer } from '@astl/player';
import { builtInStyleTemplates, tokensCss } from '@astl/tokens';

export * from '@astl/core';
export * from '@astl/player';
// `tokensCss`: the --astl-* tokens for the page around the player, with the same themes.
export { builtInElements, builtInStyleTemplates, tokensCss };

/**
 * Defines `<astl-player>` with `elements: builtInElements` and `styleTemplates: builtInStyleTemplates`. An option
 * replaces its default (extend with `[...builtInElements, mine]`); a second call adds.
 */
export function definePlayer(options: Partial<DefinePlayerOptions> = {}): void {
  defineBasePlayer({ elements: builtInElements, styleTemplates: builtInStyleTemplates, ...options });
}
