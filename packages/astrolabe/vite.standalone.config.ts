// astrolabe.standalone.js: astrolabe.js and astrolabe-editor.js in one classic script (IIFE, every chunk inlined) for a
// page that loads nothing else (src/bundles/astrolabe-standalone.ts). Built after vite.config.ts into the same
// dist/cdn/, which it leaves as it is; scripts/check-bundles.mjs checks it.
import { defaultClientConditions, defineConfig } from 'vite';
import { trimCss } from './vite.config.ts';

export default defineConfig({
  resolve: { conditions: ['@astl/source', ...defaultClientConditions] },
  plugins: [trimCss()],
  build: {
    outDir: 'dist/cdn',
    emptyOutDir: false,
    // One file: a source map would be a second one, and its sourceMappingURL would point at nothing.
    sourcemap: false,
    manifest: false,
    modulePreload: false,
    lib: {
      entry: 'src/bundles/astrolabe-standalone.ts',
      name: 'Astrolabe',
      formats: ['iife'],
      fileName: () => 'astrolabe.standalone.js',
    },
    rolldownOptions: {
      output: {
        minify: true,
        comments: { legal: true, annotation: false, jsdoc: false },
      },
    },
  },
});
