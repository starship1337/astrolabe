import { defaultClientConditions, defineConfig } from 'vite';

// Workspace packages resolve to their TypeScript sources ("@astl/source" export condition), so the example
// runs without building the packages first.
export default defineConfig({
  resolve: { conditions: ['@astl/source', ...defaultClientConditions] },
});
