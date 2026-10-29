import { defaultClientConditions, defineConfig } from 'vite';

// Workspace packages resolve to their TypeScript sources ("@astrolabe/source" export condition), so the example
// runs without building the packages first. TipTap lands in its own chunk: <astl-editor> imports it when it creates
// its surface.
export default defineConfig({
  resolve: { conditions: ['@astrolabe/source', ...defaultClientConditions] },
  // The entry carries the engine for the preview and every built-in: fine for an example.
  build: { chunkSizeWarningLimit: 1000 },
});
