// The Astrolabe documentation site. English is the root locale; more locales (Polish first) go under `locales`.
import { satteri } from '@astrojs/markdown-satteri';
import starlight from '@astrojs/starlight';
import { defineConfig, passthroughImageService } from 'astro/config';
import starlightLinksValidator from 'starlight-links-validator';
import starlightLlmsTxt from 'starlight-llms-txt';
import starlightTypeDoc, { typeDocSidebarGroup } from 'starlight-typedoc';
import { defaultClientConditions, defaultServerConditions } from 'vite';

// Workspace packages resolve to their TypeScript sources ("@astrolabe/source" export condition), like the examples:
// live examples and the playground run the real code, never a stale dist/.
const source = '@astrolabe/source';

// Where the site is published (canonical URLs, sitemap, llms.txt). Not decided yet: set ASTL_DOCS_SITE to deploy.
const site = process.env.ASTL_DOCS_SITE ?? 'http://localhost:4321';

const elements = (node, tag) =>
  (node.children ?? []).filter((child) => child.type === 'element' && child.tagName === tag);

/**
 * Phones: below 40rem every table stacks its rows (src/styles/docs.css), and each cell after the first shows its
 * column's name, which this step copies from the header row into `data-label` at build time. The explicit roles keep
 * the table a table for screen readers in every browser once its rows and cells are displayed as blocks.
 */
const tableLabels = {
  name: 'table-labels',
  element: {
    filter: ['table'],
    visit(table, ctx) {
      ctx.setProperty(table, 'role', 'table');
      const [thead] = elements(table, 'thead');
      const labels = [];
      for (const row of thead === undefined ? [] : elements(thead, 'tr')) {
        for (const th of elements(row, 'th')) {
          ctx.setProperty(th, 'role', 'columnheader');
          labels.push(ctx.textContent(th).trim());
        }
      }
      for (const group of [...elements(table, 'thead'), ...elements(table, 'tbody')]) {
        ctx.setProperty(group, 'role', 'rowgroup');
        for (const row of elements(group, 'tr')) {
          ctx.setProperty(row, 'role', 'row');
          for (const [column, td] of elements(row, 'td').entries()) {
            ctx.setProperty(td, 'role', 'cell');
            if (labels[column]) ctx.setProperty(td, 'dataLabel', labels[column]);
          }
        }
      }
    },
  },
};

export default defineConfig({
  site,
  // The theming and style template guides became one page.
  redirects: {
    '/guides/theming/': '/guides/looks/',
    '/guides/style-templates/': '/guides/looks/',
  },
  // No image transformations are needed, so the build never loads a native image library.
  image: { service: passthroughImageService() },
  // Text stays as written: no curly quotes inside messages and attribute values such as format="1", and no dashes
  // turned into en or em dashes.
  markdown: {
    processor: satteri({ features: { smartPunctuation: false }, hastPlugins: [tableLabels] }),
  },
  vite: {
    resolve: { conditions: [source, ...defaultClientConditions] },
    ssr: { resolve: { conditions: [source, ...defaultServerConditions] } },
  },
  integrations: [
    starlight({
      title: 'Astrolabe',
      description:
        'Open-source TypeScript building blocks for interactive exercises: gaps, closed questions and more, ' +
        'with pages, practice and test modes, accessible web components and a grading protocol.',
      defaultLocale: 'root',
      locales: { root: { label: 'English', lang: 'en' } },
      favicon: '/favicon.svg',
      customCss: ['./src/styles/docs.css'],
      components: { MarkdownContent: './src/components/MarkdownContent.astro' },
      // Narrow columns and phones: long lines wrap (with their indentation) instead of scrolling sideways.
      expressiveCode: { defaultProps: { wrap: true } },
      credits: false,
      sidebar: [
        {
          label: 'Start here',
          items: [{ label: 'Introduction', link: '/' }, 'start/quick-start', 'start/concepts'],
        },
        {
          label: 'Guides',
          items: [
            'guides/html-with-answers',
            'guides/html-with-backend',
            'guides/any-editor',
            'guides/custom-component',
            'guides/looks',
            'guides/variants-and-versions',
            'guides/accessibility',
            'guides/i18n',
            'guides/security',
          ],
        },
        {
          label: 'Reference',
          items: [
            'reference/content-format',
            'reference/protocol',
            'reference/contracts',
            'reference/player',
            'reference/editor',
            'reference/authoring-kit',
            'reference/server',
            'reference/cli',
            {
              label: 'Components',
              items: [{ autogenerate: { directory: 'reference/generated/components' } }],
            },
            'reference/issue-codes',
            'reference/tokens',
            'reference/style-templates',
            typeDocSidebarGroup,
          ],
        },
        {
          label: 'Examples',
          items: ['examples/player', 'examples/authoring-kit', 'examples/tiptap'],
        },
        'playground',
        { label: 'Decisions', items: [{ autogenerate: { directory: 'decisions' } }] },
      ],
      plugins: [
        starlightLinksValidator(),
        starlightTypeDoc({
          entryPoints: [
            './api/core.ts',
            './api/engine.ts',
            './api/server.ts',
            './api/player.ts',
            './api/player-interaction.ts',
            './api/editor.ts',
            './api/editor-tiptap.ts',
            './api/editor-tiptap-tiptap.ts',
            './api/tokens.ts',
          ],
          tsconfig: './api/tsconfig.json',
          output: 'reference/api',
          sidebar: { label: 'API', collapsed: true },
          typeDoc: {
            name: 'API',
            plugin: ['./api/hide-lit-internals.mjs', './api/narrow-tables.mjs'],
            // Module pages are `<package>/index.md` (a README.md would be dropped by starlight-typedoc).
            entryFileName: 'index.md',
            excludeExternals: true,
            skipErrorChecking: true,
            disableGit: true,
            disableSources: true,
            outputFileStrategy: 'modules',
            parametersFormat: 'table',
            interfacePropertiesFormat: 'table',
            classPropertiesFormat: 'table',
            typeDeclarationFormat: 'table',
            enumMembersFormat: 'table',
            // The "Extends" list above a table names the base; a column per row would only repeat it.
            tableColumnSettings: { hideInherited: true },
            useCodeBlocks: true,
            sort: ['kind', 'alphabetical'],
          },
        }),
        starlightLlmsTxt({
          projectName: 'Astrolabe',
          details: [
            'Key facts for writing and grading exercises:',
            '',
            '- Content format 1: one `<astl-doc lang="..">` root, optional `<astl-page id label>` pages, rich text ' +
              '(p, h2-h4, lists, blockquote, inline formatting, links) and component elements. Built-ins: ' +
              '`<astl-gap id answer>` with `<astl-alt>` alternatives (a typed word or number) and ' +
              '`<astl-choice id [multiple]>` with `<astl-prompt>` and 2-12 `<astl-option id [correct]>`.',
            '- Ids match `[A-Za-z][A-Za-z0-9_-]{0,63}` and are unique; `engine.compile(source, { salt })` turns a ' +
              'source into a public view (opaque ids, no answers), a private answer key and metadata.',
            '- Grading protocol 1: `POST {endpoint}/check` (practice only) and `POST {endpoint}/submit` (once) with ' +
              '`{ "answers": { slotId: string } }`; errors are `application/problem+json` with a `code`.',
            '- Every boundary is a TypeScript interface in `@astrolabe/core` (ComponentManifest, ' +
              'ComponentDefinition, Engine, Checker, AttemptPolicy, PlayerElementApi, EditorAdapter).',
            '- Validate with `astl validate file.html --locale en`: issues are codes with params, listed on the ' +
              'Issue codes page.',
          ].join('\n'),
          promote: [
            'index*',
            'start/**',
            'reference/content-format',
            'reference/protocol',
            'reference/contracts',
          ],
          demote: ['reference/api/**', 'decisions/**'],
          exclude: ['reference/api/**', 'decisions/**', 'examples/**', 'playground'],
          customSelectors: { all: ['.docs-live'] },
        }),
      ],
    }),
  ],
});
