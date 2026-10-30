// Loads workspace packages from their TypeScript sources ("@astrolabe/source" condition) through Vite's module runner,
// for the scripts that write docs from the manifests (generate-reference.mjs, summaries.mjs): no build needed.
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defaultServerConditions, runnerImport } from 'vite';

export const docsRoot = fileURLToPath(new URL('..', import.meta.url));
export const repoRoot = join(docsRoot, '../..');

// runnerImport loads into its own "inline" environment, which externalises every bare import by default (Node would
// then load the packages' dist/). The workspace packages are transformed from their sources instead.
const runnerConfig = {
  configFile: false,
  logLevel: 'error',
  root: docsRoot,
  environments: {
    inline: {
      resolve: {
        noExternal: [/^@astrolabe\//],
        conditions: ['@astrolabe/source', ...defaultServerConditions],
      },
    },
  },
};

/** A workspace module from its TypeScript sources. */
export async function load(specifier) {
  return (await runnerImport(specifier, runnerConfig)).module;
}
