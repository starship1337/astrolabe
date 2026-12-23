// Dependency rules from AGENTS.md that TypeScript cannot express. Exits 1 on any violation.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const WYSIWYG = /^(@tiptap\/|prosemirror-|@ckeditor\/|ckeditor|lexical|@lexical\/|quill|slate|@editorjs\/)/;
/** The one package that ships a WYSIWYG engine, and the one it may use. */
const TIPTAP_PACKAGE = 'editor-tiptap';
const TIPTAP = /^@tiptap\//;
const allowedWysiwyg = (pkg, spec) => pkg === TIPTAP_PACKAGE && TIPTAP.test(spec);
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
      // in the player may import them, except the scratchpad's module, which loads its board the first time it opens.
      const opensBoard =
        rel === 'player/scratchpad.ts' &&
        spec === '../board/scratchpad.js' &&
        (m[2] !== undefined || /^\s*import type\s/.test(m[0]));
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

// The main entry of editor-tiptap reaches TipTap only through a dynamic import (the surface), so `<astl-editor>`
// with another editor never loads it. Type-only imports are erased and do not count.
const entry = join(root, 'packages', TIPTAP_PACKAGE, 'src', 'index.ts');
const seen = new Set();
for (const queue = [entry]; queue.length > 0; ) {
  const file = queue.pop();
  if (seen.has(file)) continue;
  seen.add(file);
  for (const m of readFileSync(file, 'utf8').matchAll(IMPORT)) {
    const spec = m[1] ?? m[3];
    if (spec === undefined || /\b(?:import|export)\s+type\s/.test(m[0])) continue;
    if (WYSIWYG.test(spec))
      report(file, `the main entry imports a WYSIWYG engine without import() (${spec})`);
    if (spec.startsWith('.')) queue.push(join(dirname(file), spec.replace(/\.js$/, '.ts')));
  }
}

if (problems.length > 0) {
  console.error(`Boundary violations:\n${problems.map((p) => `  ${p}`).join('\n')}`);
  process.exit(1);
}
console.log('boundaries ok');
