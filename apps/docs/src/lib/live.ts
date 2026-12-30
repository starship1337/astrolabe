/**
 * Live examples in the docs: HTML with answers, exactly as `astrolabe.js` does it. Each `<astl-player data-docs-live>`
 * with an `<astl-doc>` source inside is compiled in the browser and graded with `localChecker`; nothing leaves the
 * page. One call per page: it registers the player for every element the page plays.
 */
import { FIXTURE_ASSETS } from '@astl/components/testing/assets';
import type { ComponentDefinition } from '@astl/core';
import { createEngine, lazyLatexConverter, localChecker } from '@astl/engine';
import { type AstlPlayer, definePlayer, type ElementRegistration } from '@astl/player';
import { builtInStyleTemplates } from '@astl/tokens';
import { files as filesInBrowser } from '../examples/files/browser-store.js';
import { filesInMemory } from '../examples/files/memory-store.js';
import { followSiteTheme } from './theme.js';

/** Public on purpose, like astrolabe.js: the answers are in the page, so the secret protects nothing here. */
export const IN_BROWSER_SECRET = 'astrolabe-in-browser-key';

/**
 * Fixtures name their pictures and media on `${FIXTURE_ASSETS}<type>/fixtures/<case>/<file>`, an address that never
 * resolves: the files sit in the fixture folders. The component pages play fixtures, so those addresses become this
 * site's copies, which Vite bundles (never inlined: the URL policy refuses `data:` addresses).
 */
const fixtureFiles = import.meta.glob<string>(
  '../../../../packages/components/src/*/fixtures/*/*.{svg,png,jpg,jpeg,gif,webp,avif,mp3,ogg,wav,mp4,webm,vtt}',
  { eager: true, query: '?url&no-inline', import: 'default' },
);
const fixtureAssets = new Map(
  Object.entries(fixtureFiles).map(([path, url]) => [
    path.slice(path.indexOf('/src/') + '/src/'.length),
    url,
  ]),
);

/** The source with every fixture asset address on this site; other addresses stay as written. */
function withSiteAssets(source: string): string {
  return source.replace(/https:\/\/[^"'\s<>]+/g, (address) => {
    const url = address.startsWith(FIXTURE_ASSETS)
      ? fixtureAssets.get(address.slice(FIXTURE_ASSETS.length))
      : undefined;
    return url === undefined ? address : new URL(url, location.href).href;
  });
}

export function startLivePlayers(
  definitions: readonly ComponentDefinition[],
  elements: readonly ElementRegistration[],
): void {
  const styleTemplates = builtInStyleTemplates;
  const engine = createEngine({
    components: definitions,
    secret: IN_BROWSER_SECRET,
    styleTemplates,
    latex: lazyLatexConverter(),
  });
  definePlayer({
    elements,
    styleTemplates,
    // The page path is the salt, as in astrolabe.js; an invalid source lists its errors for the author.
    async compileSource(source, context) {
      const result = await engine.compile(withSiteAssets(source), { salt: location.pathname });
      if (!result.ok) {
        const errors = result.issues.filter((issue) => issue.severity === 'error');
        throw new Error(errors.map((issue) => engine.describe(issue, context.locale)).join('\n'));
      }
      return { view: result.view, checker: localChecker(engine, result.key) };
    },
  });
  for (const player of document.querySelectorAll<AstlPlayer>('astl-player[data-docs-live]')) {
    // What a visitor attaches is kept as long as what they write.
    player.fileStore = player.persist ? filesInBrowser : filesInMemory();
    followSiteTheme((theme) => {
      player.theme = theme;
    });
  }
}
