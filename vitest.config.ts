import { playwright } from '@vitest/browser-playwright';
import { defaultClientConditions, defaultServerConditions } from 'vite';
import { defineConfig } from 'vitest/config';
import { BaseSequencer, type TestSpecification } from 'vitest/node';

// `--shard` (full.yml) deals the files out in path order, like cards, instead of Vitest's slices of a hash order:
// the parts of a split suite sit next to each other (components/src/matrix/width-*, editor/src/fixtures-*), so each
// part lands in another shard and the shards take about as long. With hash slices three of the four editor parts
// and a matrix width shared one shard.
class DealingSequencer extends BaseSequencer {
  override async shard(files: TestSpecification[]): Promise<TestSpecification[]> {
    const { index, count } = this.ctx.config.shard ?? { index: 1, count: 1 };
    return [...files]
      .sort((a, b) => (a.moduleId < b.moduleId ? -1 : a.moduleId > b.moduleId ? 1 : 0))
      .filter((_, i) => i % count === index - 1);
  }
}

// Workspace packages resolve to their TypeScript sources through the "@astl/source" export condition,
// so tests never run against a stale dist/.
const source = '@astl/source';

export default defineConfig({
  resolve: { conditions: [source, ...defaultClientConditions] },
  // Pre-bundle browser dependencies up front so the first browser run does not reload mid-test.
  optimizeDeps: {
    include: [
      'lit',
      'lit/directive.js',
      'lit/directives/guard.js',
      'lit/directives/if-defined.js',
      'lit/directives/keyed.js',
      'lit/directives/live.js',
      'lit/directives/repeat.js',
      'lit/directives/style-map.js',
      'axe-core',
      '@tiptap/core',
      '@tiptap/pm/commands',
      '@tiptap/pm/gapcursor',
      '@tiptap/pm/history',
      '@tiptap/pm/inputrules',
      '@tiptap/pm/keymap',
      '@tiptap/pm/model',
      '@tiptap/pm/state',
      '@tiptap/pm/transform',
      '@tiptap/pm/view',
      '@tiptap/starter-kit',
    ],
  },
  ssr: { resolve: { conditions: [source, ...defaultServerConditions] } },
  test: {
    sequence: { sequencer: DealingSequencer },
    projects: [
      {
        extends: true,
        test: {
          name: 'node',
          environment: 'node',
          include: ['packages/*/src/**/*.test.ts', 'apps/docs/scripts/**/*.test.ts'],
          exclude: ['**/*.browser.test.ts', '**/node_modules/**'],
        },
      },
      {
        extends: true,
        test: {
          name: 'browser',
          include: ['packages/*/src/**/*.browser.test.ts'],
          browser: {
            enabled: true,
            headless: true,
            provider: playwright(),
            instances: [{ browser: 'chromium' }],
          },
        },
      },
    ],
  },
});
