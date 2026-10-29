import { defaultClientConditions, defineConfig } from 'vite';

// Workspace packages resolve to their TypeScript sources ("@astrolabe/source" export condition), so the example
// runs without building the packages first.
export default defineConfig({
  resolve: { conditions: ['@astrolabe/source', ...defaultClientConditions] },
  // One bundle with TipTap, ProseMirror and the engine (for the preview): fine for an example.
  build: { chunkSizeWarningLimit: 1000 },
});
