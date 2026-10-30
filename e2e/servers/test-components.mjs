// The test-only components (packages/player/src/testing/components/<type>/component.ts) for the e2e servers: their
// definitions for an engine in Node, and their sources for the browser with the types stripped. Each component.ts
// imports types only, so Node loads it as it is and the browser can run it once stripped.
import { existsSync, readdirSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { stripTypeScriptTypes } from 'node:module';
import { join, normalize, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { testComponentsDir } from '../support/fixtures.mjs';

const files = readdirSync(testComponentsDir)
  .map((type) => join(testComponentsDir, type, 'component.ts'))
  .filter((file) => existsSync(file));
const modules = await Promise.all(files.map((file) => import(pathToFileURL(file).href)));
const exported = modules.flatMap((module) => Object.values(module));

/** Every exported ComponentDefinition (a manifest, `slots` and `toView`). */
export const testDefinitions = exported.filter(
  (value) => typeof value === 'object' && value !== null && 'toView' in value && 'manifest' in value,
);

/** The module that registers the test components in a page: the bundle's lists plus theirs. */
export const registerScript = (bundle, { compile }) => `import * as astrolabe from '${bundle}';
import { testElements, testDefinitions } from '/testing/components/index.js';
const { builtInElements, definePlayer } = astrolabe;
definePlayer({
  elements: [...builtInElements, ...testElements],
  ${
    compile
      ? `compileSource: astrolabe.createSourceCompiler(astrolabe.createEngine({
    secret: astrolabe.IN_BROWSER_SECRET,
    components: [...astrolabe.builtInDefinitions, ...testDefinitions],
  })),`
      : ''
  }
});
`;

/**
 * A test component's source for `/testing/components/<path>.js` as browser JavaScript (its `.ts` file, types
 * stripped), or null for any other path or a file outside the folder.
 */
export async function testComponentSource(pathname) {
  const match = /^\/testing\/components\/([\w./-]+)\.js$/.exec(pathname);
  if (match === null) return null;
  const file = normalize(join(testComponentsDir, `${match[1]}.ts`));
  if (!file.startsWith(`${testComponentsDir}${sep}`) || !existsSync(file)) return null;
  return stripTypeScriptTypes(await readFile(file, 'utf8'));
}
