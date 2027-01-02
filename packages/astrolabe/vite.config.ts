// The script-tag bundles, in one build into dist/cdn/: astrolabe.js, astrolabe-player.js and astrolabe-editor.js (its
// TipTap surface in chunks/surface-[hash].js), their shared code in chunks/runtime-[hash].js, each lazy element in its
// own chunk named after its folder (chunks/gap-[hash].js), and astrolabe.css. No chunk imports an entry: a page
// loading astrolabe.js?v=2 would otherwise get a second copy of it. scripts/check-bundles.mjs checks the result through
// .vite/manifest.json.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { defaultClientConditions, defineConfig, type Plugin } from 'vite';

const require = createRequire(import.meta.url);

/** dist/cdn/astrolabe.css: the --astl-* token stylesheet, for pages styled around the player with the same tokens. */
function tokensStylesheet(): Plugin {
  return {
    name: 'astrolabe:tokens-css',
    generateBundle() {
      const source = readFileSync(require.resolve('@astl/tokens/tokens.css'), 'utf8');
      this.emitFile({ type: 'asset', fileName: 'astrolabe.css', source });
    },
  };
}

/**
 * Lit styles ship as written: the indentation of a `css` literal is about a fifth of its size. This drops it from the
 * workspace's own `css` literals that have no `${}`. The lines stay, so source maps stay aligned.
 */
export function trimCss(): Plugin {
  return {
    name: 'astrolabe:trim-css',
    transform(code, id) {
      if (!/[\\/]packages[\\/][^\\/]+[\\/]src[\\/]/.test(id) || !code.includes('css`')) return null;
      const out = code.replace(/\bcss`([^`]*)`/g, (whole, body: string) =>
        body.includes('${') ? whole : `css\`${body.replace(/[ \t]*\n[ \t]*/g, '\n')}\``,
      );
      return out === code ? null : { code: out, map: null };
    },
  };
}

/**
 * What both bundles share: the player with its contracts and tokens, the lazy element list and the umbrella's player
 * entry, plus what they import (Lit). Lit directives only elements use stay with the elements, and so do the
 * player's interaction controllers (`@astl/player/interaction`). Nor is what only styled views need in it: the style
 * allow-list, and the module that reads it; nor what only views with help need: the help for students and its messages;
 * nor what only open answers with a rubric need: their module (`player/rubric.ts`) and its messages, nor the rows it
 * shares with the help (`player/rows.ts`, with their place in `player/place.ts`); nor what only results with points of
 * a teacher's need: their module (`player/teacher-points.ts`) and its messages;
 * nor what only books need: their module; nor what only players with a table of contents need: its module and its
 * messages (a lazy module kept in the group would be resolved in place, with a helper that lands in another chunk: the
 * contents' module did so and drew the engine into the player's first load); nor what only views with reference sheets
 * need: their module (`player/reference.ts`) and its messages; nor what only players with a scratchpad need: its module
 * (`player/scratchpad.ts`, with what stands at the foot of a task in `player/task-pad.ts`) and its messages; nor what
 * only tests with a deadline need: the clock's module (`player/clock.ts`) and its messages; nor the panel and the bar
 * these four share (`player/bar.ts`); nor what only players that keep their snapshots in the browser need: the module
 * that does (`player/saved.ts`) and its messages; nor a native select's chevron (tokens'
 * `select.ts`), which only the kit and the elements with a native select take; nor the look of badges, frames,
 * tasks and tables (tokens' `badge.ts`, `box.ts` with its icons, `task.ts` and `table.ts`), which only the module of
 * styles, a passage's copy and the editor's surface take; nor paper (tokens' `paper.ts`), which only the module of
 * styles and the long answer draw; nor hand-drawn marks: their look (tokens' `ink.ts`), which only their module and the
 * editor's surface take, and the player's module that draws them (`player/ink.ts`), with the views that have marks;
 * nor diagrams: their look (tokens' `diagram.ts`), their strings and the player's module that lays them out and draws
 * them (`player/diagram.ts`), with the views that have diagrams; nor charts: their look (tokens' `chart.ts`), their
 * strings, the numbers and the axis they share with the engine (core's `numbers.ts` and `chart-scale.ts`) and the
 * player's module that draws them (`player/chart.ts`), with the views that have charts; nor the pen the drawings share
 * (`player/pen.ts`); nor steps: their look (tokens' `steps.ts`), their strings and the player's module that fits them to
 * their room (`player/steps.ts`), with the views that have steps; nor speech bubbles: their look (tokens' `bubble.ts`),
 * their strings and the player's module that shows who speaks (`player/bubbles.ts`), with the views that have bubbles;
 * nor margin notes: their look (tokens' `note.ts`), their strings and the player's module that finds their place
 * (`player/notes.ts`), with the views that have notes; nor the module that keeps fields in running text with the text
 * glued to them (`player/words.ts`), with views of components; nor the module that lets a no-break space give way
 * before a word breaks (`player/ties.ts`), with the views that have one; nor formulas: the MathML subset (core's
 * `mathml.ts`), their look (tokens' `math.ts`) and the player's module that cleans and draws them (`player/math.ts`,
 * with their line of text in `player/math-text.ts`, which the shared controls read a pasted formula with), with the
 * views that hold formulas and with help; nor
 * the notation students type formulas in (core's `formula.ts`), with the formula field (`player/formula-field.ts`) that
 * formula gaps and the editor share, and the field on its own with the author's tab (`player/formula-input.ts`); nor
 * the format of formatted answers (core's `writing.ts`), with the elements that take them; nor
 * drawings: their format (core's `drawing.ts`), which the engine reads and writes out too, and the board they are drawn
 * on (`player/src/board/`) with its strings, which come with the drawing element, with the first drawing in a formatted
 * answer and with an opened scratchpad; nor graphs: how their formulas are worked out and drawn (core's `graph.ts`,
 * which the engine draws answers with too) and their panel's strings, which come with the first axes on a board; nor
 * figures: how they and their labels are drawn (core's `figure.ts`, with the `geometry.ts` it shares with graphs) and
 * the strings of their palette and panel, which come with the first figure; nor the element that shows a figure its
 * author drew (`player/figure.ts`), which comes with the views that hold one, nor what tells a function from its formula
 * (core's `function.ts`), which the engine describes graphs with; nor music: the notation it is written in (core's
 * `music.ts`), which the engine reads too, how it is drawn (`player/src/music/`) and the element that shows it
 * (`player/music.ts`), with the views that hold some.
 */
const RUNTIME =
  /[\\/]packages[\\/](?:tokens[\\/]src[\\/](?!(?:select|badge|box|box-icons|bubble|task|table|paper|ink|diagram|chart|steps|note|math)\.ts$)|core[\\/]src[\\/](?!(?:declarations|mathml|formula|numbers|chart-scale|writing|drawing|graph|function|figure|geometry|music)\.ts$)|player[\\/]src[\\/](?!(?:interaction|board|music)[\\/]|player[\\/](?:styled|help|rubric|rows|place|teacher-points|book|contents|reference|bar|clock|scratchpad|task-pad|saved|ink|pen|diagram|chart|steps|bubbles|notes|figure|music|words|ties|math|math-text|formula-field|formula-input)\.ts$|messages[\\/](?:help|rubric|teacher-points|contents|reference|clock|scratchpad|saved|diagram|chart|steps|bubbles|notes|board|controls|graphs|figures|formula-field|formula-input)[\\/])|astrolabe[\\/]src[\\/]player\.ts$|components[\\/]src[\\/]elements\.ts$)/;

const ELEMENT = /[\\/]components[\\/]src[\\/]([a-z][a-z0-9-]*)[\\/]element\.ts$/;
const COMPONENT = /[\\/]components[\\/]src[\\/]([a-z][a-z0-9-]*)[\\/]/;
const ANSWER_FORMAT = /[\\/]core[\\/]src[\\/]writing\.ts$/;

/**
 * `chunks/gap-[hash].js` for a component's element, `chunks/gap-manifest-[hash].js` for its manifest and catalogs
 * (shared with the engine in astrolabe.js), `chunks/[name]-[hash].js` for the rest: what a dynamic import brings goes by
 * its module, from a component's folder too (`chunks/written-[hash].js`). The format of formatted answers, which the long
 * answer shares with the author's kit, is `answer-format`, as `writing` is the editor of such an answer.
 */
function chunkFileName(chunk: {
  readonly facadeModuleId: string | null;
  readonly moduleIds: readonly string[];
}): string {
  const element = ELEMENT.exec(chunk.facadeModuleId ?? '')?.[1];
  if (element !== undefined) return `chunks/${element}-[hash].js`;
  if (chunk.facadeModuleId !== null) return 'chunks/[name]-[hash].js';
  if (chunk.moduleIds.some((id) => ANSWER_FORMAT.test(id))) return 'chunks/answer-format-[hash].js';
  const folders = new Set(chunk.moduleIds.map((id) => COMPONENT.exec(id)?.[1]));
  const [folder] = folders;
  return folders.size === 1 && folder !== undefined
    ? `chunks/${folder}-manifest-[hash].js`
    : 'chunks/[name]-[hash].js';
}

export default defineConfig({
  // Workspace packages are bundled from their TypeScript sources, never from a stale dist/.
  resolve: { conditions: ['@astl/source', ...defaultClientConditions] },
  plugins: [tokensStylesheet(), trimCss()],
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
        'astrolabe-editor': 'src/bundles/astrolabe-editor.ts',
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
