// Dependency rules from AGENTS.md that TypeScript cannot express. Exits 1 on any violation.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { basename, dirname, join, relative, sep } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const WYSIWYG = /^(@tiptap\/|prosemirror-|@ckeditor\/|ckeditor|lexical|@lexical\/|quill|slate|@editorjs\/)/;
/**
 * The packages that ship a WYSIWYG engine, and what they may use of it: TipTap under the authors' editor, and
 * ProseMirror alone, through TipTap's package of it, under the editor of a student's formatted answer (ADR 0012).
 */
const ENGINES = { 'editor-tiptap': /^@tiptap\//, components: /^@tiptap\/pm(\/|$)/ };
const allowedWysiwyg = (pkg, spec) => ENGINES[pkg]?.test(spec) === true;
const IMPORT =
  /(?:^|[\s;])(?:import|export)\s[^'"`]*?from\s*['"]([^'"]+)['"]|import\(\s*['"]([^'"]+)['"]\s*\)|^\s*import\s*['"]([^'"]+)['"]/gm;

function files(dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (name === 'node_modules' || name === 'dist' || name === 'fixtures' || name === 'testing') continue;
    if (statSync(p).isDirectory()) out.push(...files(p));
    else if (/\.ts$/.test(name) && !/\.test\.ts$/.test(name)) out.push(p);
  }
  return out;
}

const problems = [];
const report = (file, msg) => problems.push(`${relative(root, file)}: ${msg}`);

for (const pkg of readdirSync(join(root, 'packages'))) {
  const pj = JSON.parse(readFileSync(join(root, 'packages', pkg, 'package.json'), 'utf8'));
  for (const dep of Object.keys({ ...pj.dependencies, ...pj.peerDependencies })) {
    if (WYSIWYG.test(dep) && !allowedWysiwyg(pkg, dep))
      report(join(root, 'packages', pkg, 'package.json'), `ships a WYSIWYG engine (${dep})`);
  }
  for (const file of files(join(root, 'packages', pkg, 'src'))) {
    const src = readFileSync(file, 'utf8');
    const rel = relative(join(root, 'packages', pkg, 'src'), file)
      .split(sep)
      .join('/');
    for (const m of src.matchAll(IMPORT)) {
      const spec = m[1] ?? m[2] ?? m[3];
      const bare = !spec.startsWith('.');
      if (WYSIWYG.test(spec) && !allowedWysiwyg(pkg, spec))
        report(file, `imports a WYSIWYG engine (${spec})`);
      if (pkg === 'core' && bare) report(file, `core must not import anything (${spec})`);
      if (spec.startsWith('node:') && pkg !== 'devkit')
        report(file, `Node built-in outside devkit (${spec})`);
      if (pkg === 'player' && (spec.startsWith('@astl/engine') || /definition(\.js)?$/.test(spec))) {
        report(file, `player must not import answer logic (${spec})`);
      }
      // `@astl/player/interaction` and what is made with it, `@astl/player/board` and `@astl/player/controls`, are
      // subpaths of their own: they load with the element chunks that use them, never with the player, so nothing else
      // in the player may import them, with three exceptions. The scratchpads' module loads their board the first time
      // one opens, and the small pictures of what is on them with the first of those. The figures an author drew are
      // such pictures, and their module comes with the first view that has one. So does the module of music, whose
      // pictures are put together the same way.
      const opensBoard =
        (rel === 'player/scratchpad.ts' &&
          /^\.\.\/board\/(scratchpad|picture)\.js$/.test(spec) &&
          (m[2] !== undefined || /^\s*import type\s/.test(m[0]))) ||
        (rel === 'player/figure.ts' && spec === '../board/picture.js') ||
        (rel === 'player/music.ts' && spec === '../board/nodes.js');
      if (
        pkg === 'player' &&
        !opensBoard &&
        !/^(interaction|board)\//.test(rel) &&
        /(^|\/)(interaction|board)(\/|\.js$|$)/.test(spec)
      ) {
        report(file, `the player must not import its interaction controllers or its board (${spec})`);
      }
      if (pkg === 'astrolabe') {
        if (spec.startsWith('@astl/devkit'))
          report(file, `the umbrella must not import the devkit (${spec})`);
        // The student path: what astrolabe-player.js is built from.
        if (
          (rel === 'player.ts' || rel === 'bundles/astrolabe-player.ts') &&
          (/^@astl\/(engine|server|editor)/.test(spec) ||
            /(^|\/)(engine|server|definitions?|editors?)(\.js)?$/.test(spec))
        ) {
          report(
            file,
            `the player entry must not import the engine, server, definitions or editor (${spec})`,
          );
        }
        // Servers import these: no DOM code.
        if (
          (rel === 'engine.ts' || rel === 'server.ts') &&
          (/^(@astl\/(player|editor)|lit(\/|$)|@lit\/)/.test(spec) ||
            /(^|\/)(player|elements?)(\.js)?$/.test(spec))
        ) {
          report(file, `the engine and server entries must not import DOM code (${spec})`);
        }
      }
      // The student path loads elements lazily: an element module is imported with import() only.
      const studentPath =
        (pkg === 'components' && rel === 'elements.ts') ||
        (pkg === 'astrolabe' && (rel === 'player.ts' || rel.startsWith('bundles/')));
      if (studentPath && m[2] === undefined && /(^|\/)element(\.js)?$/.test(spec)) {
        report(file, `the student path must not import an element statically (${spec})`);
      }
      if (pkg === 'components') {
        const base = rel.split('/').pop();
        // The list files (`elements.ts`, `definitions.ts`) follow the rules of what they list.
        if (
          (base === 'element.ts' || base === 'elements.ts') &&
          (/^@astl\/(engine|server|editor)/.test(spec) || /definitions?(\.js)?$/.test(spec))
        ) {
          report(file, `element must not import answer logic, the server or the editor (${spec})`);
        }
        if (
          (base === 'definition.ts' || base === 'definitions.ts') &&
          (/^@astl\/(player|editor)/.test(spec) || /(element|editor)s?(\.js)?$/.test(spec))
        ) {
          report(file, `definition must not import player or editor (${spec})`);
        }
        if (base === 'editor.ts' && bare && spec !== '@astl/core') {
          report(file, `editor descriptor may import only @astl/core (${spec})`);
        }
      }
    }
  }
}

/** What `entries` load at once must not hold an engine. Type-only imports are erased and do not count. */
function expectLazyEngine(what, entries) {
  const seen = new Set();
  for (const queue = [...entries]; queue.length > 0; ) {
    const file = queue.pop();
    if (seen.has(file)) continue;
    seen.add(file);
    for (const m of readFileSync(file, 'utf8').matchAll(IMPORT)) {
      const spec = m[1] ?? m[3];
      if (spec === undefined || /\b(?:import|export)\s+type\s/.test(m[0])) continue;
      if (WYSIWYG.test(spec)) report(file, `${what} a WYSIWYG engine without import() (${spec})`);
      if (spec.startsWith('.')) queue.push(join(dirname(file), spec.replace(/\.js$/, '.ts')));
    }
  }
}
// The surface alone brings TipTap, so `<astl-editor>` with another editor never loads it.
expectLazyEngine('the main entry imports', [join(root, 'packages', 'editor-tiptap', 'src', 'index.ts')]);
// And an answer that is formatted text brings its editor, so no other element, no list of the built-ins and no server
// loads it.
const components = join(root, 'packages', 'components', 'src');
expectLazyEngine(
  'an element, a definition or a list of them imports',
  files(components).filter((file) =>
    /^(element|definition|editor|manifest|menu-message)s?\.ts$/.test(basename(file)),
  ),
);

if (problems.length > 0) {
  console.error(`Boundary violations:\n${problems.map((p) => `  ${p}`).join('\n')}`);
  process.exit(1);
}
console.log('boundaries ok');
