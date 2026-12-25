// The components table of README.md (between its `components:start` and `components:end` markers) and llms.txt at
// the repository root, written from the built-in manifests, catalogs and editor descriptors:
//   node apps/docs/scripts/summaries.mjs           writes both (`pnpm fix`)
//   node apps/docs/scripts/summaries.mjs --check   fails when either is stale (`pnpm lint`)
//   --root <dir>                                   another folder with README.md and llms.txt (tests)
// The rest of README.md is never touched. astro.config.mjs takes the description and key facts from here for the
// site's own /llms.txt.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { load, repoRoot } from './workspace.mjs';

/** What Astrolabe is, in one sentence: the site's description and the llms.txt summary. */
export const DESCRIPTION =
  'Open-source TypeScript building blocks for interactive exercises: gaps, closed questions and more, ' +
  'with pages, practice and test modes, accessible web components and a grading protocol.';

/** Key facts for agents that write and grade exercises: llms.txt here and the site's /llms.txt. */
export const KEY_FACTS = [
  'Key facts for writing and grading exercises:',
  '',
  '- Content format 1: one `<astl-doc lang="..">` root, optional `<astl-page id label>` pages, rich text (p, ' +
    'h2-h4, lists, blockquote, inline formatting, links, pictures as `<img src alt>` and `<figure>`) and component ' +
    'elements.',
  '- `<astl-reference id label>` beside the pages is a sheet students can open on any page (formulas, a table, a ' +
    'rule): the same content without anything to answer. It is public from the start, in a test too: never put an ' +
    'answer in it.',
  '- Ids match `[A-Za-z][A-Za-z0-9_-]{0,63}` and are unique; `engine.compile(source, { salt })` turns a source into ' +
    'a public view (opaque ids, no answers), a private answer key and metadata.',
  '- `<astl-check id for label>` on a page gives the questions `for` names one Check in practice (without `for`, the ' +
    'gaps of the text right above it); two or more gaps in a run of text with none share an automatic one.',
  '- Grading protocol 1: `POST {endpoint}/check` (practice only) and `POST {endpoint}/submit` (once) with ' +
    '`{ "answers": { slotId: string } }` (a check may name `page`, `element` or `elements`), and ' +
    '`POST {endpoint}/hint` with `{ "element": id }`; errors are `application/problem+json` with a `code`.',
  '- Every boundary is a TypeScript interface in `@astl/core` (ComponentManifest, ComponentDefinition, Engine, ' +
    'Checker, AttemptPolicy, PlayerElementApi, EditorAdapter).',
  '- Validate with `astl validate file.html --locale en`: issues are codes with params, listed on the Issue codes ' +
    'page.',
].join('\n');

const START = '<!-- components:start';
const END = '<!-- components:end -->';
const MARKER = `${START}: generated from the manifests by apps/docs/scripts/summaries.mjs; run \`pnpm fix\` after changing a component -->`;

/** Hand-written pages llms.txt points to, as repository paths (checked to exist). */
const DOCS = [
  [
    'Content format',
    'apps/docs/src/content/docs/reference/content-format.mdx',
    'document, pages, ids, rich text, pictures, every element and where it may sit, slot kinds, scoring, view, answer key',
  ],
  [
    'Grading protocol',
    'apps/docs/src/content/docs/reference/protocol.md',
    'the check, submit and hint endpoints, and help for students',
  ],
  [
    'Drawings',
    'apps/docs/src/content/docs/reference/drawings.md',
    'the board, the format of an answer drawn on it, its limits, and how to show one without the player',
  ],
  [
    'Grade open answers with a model',
    'apps/docs/src/content/docs/guides/grading-with-a-model.md',
    'an open answer as JSON with its question, model answer and criteria, and the reply to ask for',
  ],
  [
    'Contracts',
    'apps/docs/src/content/docs/reference/contracts.md',
    'every boundary as a TypeScript interface',
  ],
  [
    'Write a component',
    'apps/docs/src/content/docs/guides/custom-component.mdx',
    'manifest, definition, element and editor descriptor of a type of your own',
  ],
  ['AGENTS.md', 'AGENTS.md', 'rules for anyone, human or agent, changing this repository'],
];

const code = (text) => `\`${text}\``;
const list = (items) => items.map(code).join(', ');
const oneLine = (text) => String(text).replace(/\s+/g, ' ').trim();

/** The English description of the type (its insert menu line), or ''. */
function descriptionOf(manifest, editors) {
  const editor = editors.find((e) => e.manifest.tag === manifest.tag);
  const en = Object.assign(
    {},
    ...(editor?.messages ?? []).filter((c) => c.locale === 'en').map((c) => c.messages),
  );
  return oneLine(editor === undefined ? '' : (en[editor.description] ?? ''));
}

/** The README rows: tag, description, graded, variants. */
export function readmeTable(manifests, editors) {
  const rows = manifests.map((m) => {
    const graded = m.graded ? 'yes' : m.slotKinds.length > 0 ? 'no: answers for the teacher' : 'no';
    const variants =
      m.variants === null
        ? 'none'
        : m.variants.values.map((v) => code(v) + (v === m.variants.default ? ' (default)' : '')).join(', ');
    const description = descriptionOf(m, editors).replace(/\|/g, '\\|');
    return `| ${code(m.tag)}${m.display === 'inline' ? ' (inline)' : ''} | ${description} | ${graded} | ${variants} |`;
  });
  return ['| Tag | Description | Graded | Variants |', '|---|---|---|---|', ...rows].join('\n');
}

/** README.md with its generated section replaced; throws when the markers are missing. */
export function withReadmeTable(readme, tableText) {
  const start = readme.indexOf(START);
  const end = readme.indexOf(END);
  if (start === -1 || end === -1 || end < start)
    throw new Error(
      `README.md needs the markers "${START} ... -->" and "${END}" around the components table`,
    );
  return `${readme.slice(0, start)}${MARKER}\n\n${tableText}\n\n${readme.slice(end)}`;
}

/** One attribute for llms.txt: name, visibility when private, required, and its values. */
function attributeText(spec) {
  const notes = [];
  if (spec.visibility === 'private') notes.push('private');
  if (spec.required) notes.push('required');
  if (spec.values)
    notes.push(`${spec.type === 'tokens' ? 'one or more of ' : ''}${spec.values.map(code).join(' | ')}`);
  else if (spec.type === 'boolean') notes.push('boolean');
  else if (spec.type === 'integer' || spec.type === 'number') {
    const range =
      spec.min !== undefined && spec.max !== undefined
        ? ` ${spec.min} to ${spec.max}`
        : spec.min !== undefined
          ? ` >= ${spec.min}`
          : '';
    notes.push(`${spec.type}${range}`);
  } else if (spec.type === 'url') notes.push('URL');
  // A boolean is false when absent: only other defaults say something.
  if (spec.default !== undefined && spec.type !== 'boolean') notes.push(`default ${code(spec.default)}`);
  return `${code(spec.name)}${notes.length === 0 ? '' : ` (${notes.join(', ')})`}`;
}

/** Names with the default marked: `a` (default), `b`. */
const withDefault = (names, fallback) =>
  names.map((name) => code(name) + (name === fallback ? ' (default)' : '')).join(', ');

/** One component for llms.txt: what it is, how it is graded, what authors write. */
function componentText(manifest, editors) {
  const m = manifest;
  const count = (c) =>
    c.max === null ? `${c.min} or more` : c.min === c.max ? `${c.min}` : `${c.min} to ${c.max}`;
  const kind = m.display === 'inline' ? 'inline' : m.content === 'flow' ? 'block with rich content' : 'block';
  const graded = m.graded
    ? 'graded'
    : m.slotKinds.length > 0
      ? `not graded: ${list(m.slotKinds)} answers for the teacher`
      : 'not graded';
  const sentences = [`- ${code(`<${m.tag}>`)} (${kind}; ${graded}): ${descriptionOf(m, editors)}`];
  if (m.scoring !== null)
    sentences.push(
      `Slots: ${list(m.slotKinds)}; scoring ${withDefault(Object.keys(m.scoring.modes), m.scoring.default)}.`,
    );
  if (m.variants !== null) sentences.push(`Variants: ${withDefault(m.variants.values, m.variants.default)}.`);
  const attributes = m.attributes.filter((a) => a.visibility !== 'derived').map(attributeText);
  if (attributes.length > 0) sentences.push(`Attributes: ${attributes.join(', ')}.`);
  const children = m.children.map((c) => {
    const own = c.attributes.filter((a) => a.visibility !== 'derived').map(attributeText);
    const where =
      m.content !== 'flow' ? '' : c.place === 'lead' ? ', before the text' : ', inline in the text';
    return `${code(`<${c.tag}>`)} (${c.visibility === 'private' ? 'private, ' : ''}${c.content === 'text' ? 'plain text' : 'inline content'}, ${count(c)}${where}${own.length === 0 ? '' : `; ${own.join(', ')}`})`;
  });
  if (children.length > 0) sentences.push(`Children: ${children.join(', ')}.`);
  return sentences.join(' ');
}

/** llms.txt for the repository: the summary, the key facts, every built-in component and the main docs. */
export function llmsText(manifests, editors) {
  for (const [, path] of DOCS) {
    if (!existsSync(join(repoRoot, path))) throw new Error(`llms.txt links ${path}, which does not exist`);
  }
  return [
    '# Astrolabe',
    '',
    `> ${DESCRIPTION}`,
    '',
    'Generated from the component manifests, catalogs and editor descriptors by `apps/docs/scripts/summaries.mjs` ' +
      '(`pnpm fix` writes it, `pnpm lint` fails when it is stale).',
    '',
    KEY_FACTS,
    '',
    '## Components',
    '',
    `${manifests.length} built-in components. Every component takes \`id\` (required, unique in the document) and ` +
      '`style-template`; graded ones also take `scoring` and `points` (private), and types with variants ' +
      '`variant`. Private attributes and children never reach the student: they stay in the answer key.',
    '',
    ...manifests.map((m) => componentText(m, editors)),
    '',
    '## Docs',
    '',
    ...DOCS.map(([label, path, what]) => `- [${label}](${path}): ${what}`),
    '- The docs site (`pnpm dev:docs`) has a generated page per component with a live example, under ' +
      '`/reference/components/`, and its own `/llms.txt` and `/llms-full.txt`.',
    '',
  ].join('\n');
}

async function main() {
  const { values } = parseArgs({ options: { check: { type: 'boolean' }, root: { type: 'string' } } });
  const root = values.root ?? repoRoot;
  const { builtInManifests } = await load('@astl/components/manifests');
  // The insert menus' descriptions are a catalog of their own, which the editors load with the menus.
  const { builtInMenuMessages } = await load('@astl/components/menu-messages');
  const builtInEditors = (await load('@astl/components/editors')).builtInEditors.map((e) => ({
    ...e,
    messages: [
      ...(e.messages ?? []),
      ...builtInMenuMessages.filter((c) => c.namespace === e.manifest.messages),
    ],
  }));
  const readmePath = join(root, 'README.md');
  const llmsPath = join(root, 'llms.txt');
  const files = [
    [
      readmePath,
      withReadmeTable(readFileSync(readmePath, 'utf8'), readmeTable(builtInManifests, builtInEditors)),
    ],
    [llmsPath, llmsText(builtInManifests, builtInEditors)],
  ];
  const stale = files.filter(([path, text]) => !existsSync(path) || readFileSync(path, 'utf8') !== text);
  const names = stale.map(([path]) => relative(root, path)).join(' and ');
  if (values.check) {
    if (stale.length === 0) return;
    console.error(
      `${names}: not what the component manifests give. Run \`pnpm fix\` (node apps/docs/scripts/summaries.mjs) ` +
        'and commit the result.',
    );
    process.exitCode = 1;
    return;
  }
  for (const [path, text] of stale) writeFileSync(path, text);
  console.log(
    `summaries: ${builtInManifests.length} components; ${stale.length === 0 ? 'README.md and llms.txt were up to date' : `wrote ${names}`}`,
  );
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
