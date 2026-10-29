// Script-tag bundles. `vite build` makes dist/astrolabe.js and dist/astrolabe.css; `vite build --mode player` makes
// dist/astrolabe-player.js. One entry per build keeps each file self-contained: a build with both entries would move
// the shared player code into a chunk that both files import.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { defaultClientConditions, defineConfig, type Plugin } from 'vite';

const require = createRequire(import.meta.url);

/** dist/astrolabe.css: the --astl-* token stylesheet, for pages styled around the player with the same tokens. */
function tokensStylesheet(): Plugin {
  return {
    name: 'astrolabe:tokens-css',
    generateBundle() {
      const source = readFileSync(require.resolve('@astrolabe/tokens/tokens.css'), 'utf8');
      this.emitFile({ type: 'asset', fileName: 'astrolabe.css', source });
    },
  };
}

export default defineConfig(({ mode }) => {
  const name = mode === 'player' ? 'astrolabe-player' : 'astrolabe';
  return {
    // Workspace packages are bundled from their TypeScript sources, never from a stale dist/.
    resolve: { conditions: ['@astrolabe/source', ...defaultClientConditions] },
    plugins: name === 'astrolabe' ? [tokensStylesheet()] : [],
    build: {
      outDir: 'dist',
      // tsc writes the declaration files into dist/ as well.
      emptyOutDir: false,
      sourcemap: true,
      lib: { entry: `src/${name}.ts`, formats: ['es'], fileName: () => `${name}.js` },
      rolldownOptions: {
        // Library mode keeps whitespace in ES output for re-bundling; these files are final, so minify fully and keep
        // only licence comments.
        output: { minify: true, comments: { legal: true, annotation: false, jsdoc: false } },
      },
    },
  };
});
