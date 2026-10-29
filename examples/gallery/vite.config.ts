import { defaultClientConditions, defineConfig } from 'vite';

// Workspace packages resolve to their TypeScript sources (as in the repository's tests), so the gallery always shows
// the current code and needs no build of the packages first.
export default defineConfig({
  resolve: { conditions: ['@astrolabe/source', ...defaultClientConditions] },
  server: { port: 5299 },
  preview: { port: 5298 },
  build: { target: 'es2023' },
});
