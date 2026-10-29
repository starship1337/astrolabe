// The script-tag bundles, in one build into dist/cdn/: astrolabe.js and astrolabe-player.js, their shared code in
// chunks/runtime-[hash].js, each lazy element in its own chunk named after its folder (chunks/gap-[hash].js), and
// astrolabe.css. No chunk imports an entry: a page loading astrolabe.js?v=2 would otherwise get a second copy of it.
// scripts/check-bundles.mjs checks the result through .vite/manifest.json.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { defaultClientConditions, defineConfig, type Plugin } from 'vite';

const require = createRequire(import.meta.url);

/** dist/cdn/astrolabe.css: the --astl-* token stylesheet, for pages styled around the player with the same tokens. */
function tokensStylesheet(): Plugin {
  return {
    name: 'astrolabe:tokens-css',
    generateBundle() {
      const source = readFileSync(require.resolve('@astrolabe/tokens/tokens.css'), 'utf8');
      this.emitFile({ type: 'asset', fileName: 'astrolabe.css', source });
    },
  };
}

/** What both bundles share: the player, its contracts, tokens and Lit, and the umbrella's player entry. */
const RUNTIME =
  /[\\/](?:packages[\\/](?:core|player|tokens)[\\/]src|node_modules[\\/](?:lit|lit-html|lit-element|@lit[\\/]reactive-element))[\\/]|[\\/]packages[\\/](?:astrolabe[\\/]src[\\/]player|components[\\/]src[\\/]elements)\.ts$/;

/** `chunks/<folder>-[hash].js` for a component element, `chunks/[name]-[hash].js` for the rest. */
function chunkFileName(chunk: { readonly facadeModuleId: string | null }): string {
  const folder = /[\\/]components[\\/]src[\\/]([a-z][a-z0-9-]*)[\\/]element\.ts$/.exec(
    chunk.facadeModuleId ?? '',
  );
  return `chunks/${folder?.[1] ?? '[name]'}-[hash].js`;
}

export default defineConfig({
  // Workspace packages are bundled from their TypeScript sources, never from a stale dist/.
  resolve: { conditions: ['@astrolabe/source', ...defaultClientConditions] },
  plugins: [tokensStylesheet()],
  build: {
    outDir: 'dist/cdn',
    emptyOutDir: true,
    sourcemap: true,
    manifest: true,
    // Chunks are plain dynamic imports: no preload helper and no injected <link> tags.
    modulePreload: false,
    lib: {
      entry: {
        astrolabe: 'src/bundles/astrolabe.ts',
        'astrolabe-player': 'src/bundles/astrolabe-player.ts',
      },
      formats: ['es'],
      fileName: (_format, name) => `${name}.js`,
    },
    rolldownOptions: {
      output: {
        // Library mode keeps whitespace in ES output for re-bundling; these files are final, so minify fully and keep
        // only licence comments.
        minify: true,
        comments: { legal: true, annotation: false, jsdoc: false },
        chunkFileNames: chunkFileName,
        codeSplitting: { groups: [{ name: 'runtime', test: RUNTIME }] },
      },
    },
  },
});
