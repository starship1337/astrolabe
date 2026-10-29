/**
 * Live examples in the docs: HTML with answers, exactly as `astrolabe.js` does it. Each `<astl-player data-docs-live>`
 * with an `<astl-doc>` source inside is compiled in the browser and graded with `localChecker`; nothing leaves the
 * page. One call per page: it registers the player for every element the page plays.
 */
import type { ComponentDefinition } from '@astrolabe/core';
import { createEngine, localChecker } from '@astrolabe/engine';
import { type AstlPlayer, definePlayer, type ElementRegistration } from '@astrolabe/player';
import { builtInStyleTemplates } from '@astrolabe/tokens';
import { followSiteTheme } from './theme.js';

/** Public on purpose, like astrolabe.js: the answers are in the page, so the secret protects nothing here. */
export const IN_BROWSER_SECRET = 'astrolabe-in-browser-key';

export function startLivePlayers(
  definitions: readonly ComponentDefinition[],
  elements: readonly ElementRegistration[],
): void {
  const styleTemplates = builtInStyleTemplates;
  const engine = createEngine({ components: definitions, secret: IN_BROWSER_SECRET, styleTemplates });
  definePlayer({
    elements,
    styleTemplates,
    // The page path is the salt, as in astrolabe.js; an invalid source lists its errors for the author.
    async compileSource(source, context) {
      const result = await engine.compile(source, { salt: location.pathname });
      if (!result.ok) {
        const errors = result.issues.filter((issue) => issue.severity === 'error');
        throw new Error(errors.map((issue) => engine.describe(issue, context.locale)).join('\n'));
      }
      return { view: result.view, checker: localChecker(engine, result.key) };
    },
  });
  for (const player of document.querySelectorAll<AstlPlayer>('astl-player[data-docs-live]')) {
    followSiteTheme((theme) => {
      player.theme = theme;
    });
  }
}
