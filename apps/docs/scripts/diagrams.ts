/**
 * Diagrams from ```mermaid fences, drawn at build time (astro.config.mjs): each fence becomes a figure with an inline
 * SVG from very-nice-mermaid (vnm), so pages get no script and the build no browser. The fence stays plain Mermaid,
 * which GitHub draws as well:
 *   - `accTitle: ...` names the diagram, `accDescr: ...` (or `accDescr { ... }`) says it in words, as its caption;
 *   - labels with code go in quotes, and `#lt;` / `#gt;` write `<` and `>` (Mermaid's entity codes);
 *   - colours are the site's (src/styles/docs.css), so `style`, `classDef` and `class` are refused.
 * vnm draws flowcharts on its own; the other types would need mermaid.js and are refused. Any warning fails the build,
 * with the file and line.
 */
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { type DiagramModel, defineTheme, ParseError, parse, renderSvg } from 'very-nice-mermaid';

/**
 * Every colour is a custom property of the figure (docs.css): one SVG follows the theme toggle and forced colours.
 * The SVG takes the page's font; vnm sizes the boxes from the font size.
 */
const paint = (name: string): string => `var(--docs-diagram-${name})`;
const THEME = defineTheme(
  {
    colors: {
      background: paint('canvas'),
      surface: paint('box'),
      surfaceStroke: paint('border'),
      text: paint('ink'),
      textMuted: paint('label'),
      edge: paint('line'),
      edgeLabelBg: paint('canvas'),
      edgeLabelText: paint('label'),
      subgraphFill: paint('canvas'),
      subgraphStroke: paint('border'),
      subgraphText: paint('label'),
      accent: paint('line'),
    },
    font: { family: 'inherit', size: 15, lineHeight: 20 },
    effects: { gradient: false, semanticEdges: false },
  },
  { base: 'light', name: 'docs' },
);

/** Mermaid's entity codes: `#lt;` or `#60;` is `<`. Mermaid turns them into characters; vnm keeps them as text. */
const ENTITIES: Readonly<Record<string, string>> = { amp: '&', gt: '>', lt: '<', quot: '"' };

/** A fence that cannot be drawn. The message starts with `file:line:column`. */
export class DiagramError extends Error {
  override name = 'DiagramError';
}

/** Where a fence's source starts: its first line comes right after the ```mermaid line. */
export interface FenceLocation {
  readonly file: string;
  /** The line of the opening ```mermaid. */
  readonly line: number;
}

export interface Diagram {
  /** From `accTitle`: the accessible name. */
  readonly title: string;
  /** From `accDescr`: the text alternative, shown as the caption. */
  readonly description: string;
  readonly svg: string;
}

/** Draws one fence's Mermaid source as an SVG; ids inside it start with `id`. */
export function drawDiagram(source: string, at: FenceLocation, id: string): Diagram {
  const original = source.split(/\r?\n/);
  const lines = [...original];
  const fail = (message: string, line: number, column = 1): never => {
    throw new DiagramError(`${at.file}:${at.line + line}:${column}: ${message}`);
  };
  /** The 1-based line of the source where `pattern` first matches, for messages about the parsed model. */
  const lineOf = (pattern: RegExp): number => original.findIndex((text) => pattern.test(text)) + 1 || 1;

  // vnm does not know the accessibility statements: take them out, keeping the line numbers.
  let title = '';
  let description = '';
  for (let i = 0; i < lines.length; i++) {
    const statement = /^\s*(accTitle|accDescr)\s*(:|\{)\s*(.*)$/.exec(lines[i] ?? '');
    if (statement === null) continue;
    const [, keyword, form, rest = ''] = statement;
    lines[i] = '';
    if (form === ':') {
      if (keyword === 'accTitle') title = rest.trim();
      else description = rest.trim();
      continue;
    }
    if (keyword === 'accTitle') fail('accTitle takes one line: `accTitle: ...`', i + 1);
    const start = i;
    const parts = [rest];
    while (!(parts.at(-1) ?? '').includes('}')) {
      i++;
      if (i >= lines.length) fail('accDescr { ... } has no closing }', start + 1);
      parts.push(lines[i] ?? '');
      lines[i] = '';
    }
    const text = parts.join(' ');
    description = text.slice(0, text.indexOf('}')).replace(/\s+/g, ' ').trim();
  }

  const header = lines.findIndex((text) => text.trim() !== '' && !text.trim().startsWith('%%'));
  if (header === -1) fail('the diagram is empty', 1);
  if (!/^\s*(flowchart|graph)\b/.test(lines[header] ?? ''))
    fail(
      'only flowcharts (`flowchart` or `graph`) are drawn: vnm draws the other types with mermaid.js',
      header + 1,
    );
  if (title === '') fail('the diagram has no name: add `accTitle: ...`', header + 1);
  if (description === '') fail('the diagram has no text alternative: add `accDescr: ...`', header + 1);

  let model: DiagramModel;
  try {
    model = parse(lines.join('\n'), { strict: true });
  } catch (error) {
    if (!(error instanceof ParseError)) throw error;
    const [first, ...more] = error.diagnostics;
    if (first === undefined) throw error;
    const others = more.map((d) => `\n  ${at.file}:${at.line + d.line}:${d.col}: ${d.message} (${d.code})`);
    return fail(`${first.message} (${first.code})${others.join('')}`, first.line, first.col);
  }
  if (model.nodes.length === 0) fail('the diagram has no nodes', header + 1);
  if (
    model.classDefs.size > 0 ||
    model.nodes.some((node) => node.style !== undefined || node.classes.length > 0)
  )
    fail(
      'diagrams take the site colours: remove `style`, `classDef`, `class` and `:::`',
      lineOf(/^\s*(style|classDef|class)\s|:::/),
    );

  /** Text as Mermaid shows it. A raw `<` is HTML to Mermaid (GitHub would drop `<astl-player>`), so it is refused. */
  const decode = (text: string): string => {
    if (text.includes('<')) fail('write `<` as `#lt;` and `>` as `#gt;`', lineOf(/<(?!br\s*\/?>|[-=.])/i));
    return text.replace(/#(\w+);/g, (code, name: string) => {
      const point = /^\d+$/.test(name) ? Number(name) : -1;
      const character = point >= 0 && point <= 0x10ffff ? String.fromCodePoint(point) : ENTITIES[name];
      return character ?? fail(`unknown entity code ${code}`, lineOf(new RegExp(code)));
    });
  };
  // Mermaid drops the quotes around an edge label; vnm keeps them.
  const unquote = (label: string): string => /^"(.*)"$/s.exec(label)?.[1] ?? label;
  for (const node of model.nodes) node.label = decode(node.label);
  for (const group of model.subgraphs) group.title = decode(unquote(group.title));
  for (const edge of model.edges) {
    if (edge.label !== undefined) edge.label = decode(unquote(edge.label));
    // Mermaid draws `---` as long as `-->`; vnm counts the third character as extra length (two ranks).
    if (!edge.arrows.start && !edge.arrows.end && edge.kind !== 'dotted') edge.length -= 1;
  }

  return {
    title: decode(title),
    description: decode(description),
    svg: ownIds(renderSvg(model, { theme: THEME, background: 'transparent' }), id),
  };
}

/** One line (raw HTML in Markdown ends at a blank line), every id and reference to it prefixed with `id`. */
function ownIds(svg: string, id: string): string {
  const ids = new Set([...svg.matchAll(/\sid="([^"]+)"/g)].map((match) => match[1]));
  return svg
    .replace(/\n/g, '')
    .replace(/(\sid="|url\(#|href="#)([^")]+)/g, (all, lead: string, name: string) =>
      ids.has(name) ? `${lead}${id}-${name}` : all,
    );
}

const escapeHtml = (text: string): string =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const unescapeHtml = (text: string): string =>
  text
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;|&#34;|&#x22;/gi, '"')
    .replace(/&#39;|&#x27;/gi, "'")
    .replace(/&amp;/g, '&');

/** A fence that cannot be drawn shows its error in the page, where diagramErrors finds it. */
const errorBox = (message: string): string => `<pre class="docs-diagram-error">${escapeHtml(message)}</pre>`;
const ERROR_BOX = /<pre class="docs-diagram-error"[^>]*>([^<]*)<\/pre>/g;

/**
 * The figure: the SVG in a frame that is the image for assistive technology (named by `accTitle`) and scrolls
 * sideways when the diagram cannot shrink enough (docs.css), and the caption from `accDescr`. The SVG text stays out
 * of the search index; the caption says the same in words.
 */
export function figure(diagram: Diagram): string {
  const width = /^<svg\b[^>]*?\swidth="([\d.]+)"/.exec(diagram.svg)?.[1];
  if (width === undefined) throw new Error('vnm drew an SVG without a width');
  const svg = diagram.svg.replace(
    /^<svg\b/,
    `<svg aria-hidden="true" style="--docs-diagram-width: ${width}px"`,
  );
  return (
    '<figure class="docs-diagram">' +
    `<div class="docs-diagram-frame" role="img" aria-label="${escapeHtml(diagram.title)}" data-pagefind-ignore>` +
    `${svg}</div><figcaption>${escapeHtml(diagram.description)}</figcaption></figure>`
  );
}

/** The parts of a satteri mdast `code` node and visitor context this step reads. */
interface Code {
  readonly lang?: string | null | undefined;
  readonly value: string;
  readonly position?: { readonly start: { readonly line: number } } | undefined;
}
interface Context {
  readonly fileURL: URL | undefined;
  /** What the processor got: for a Markdown page, Astro passes the body without the frontmatter. */
  readonly source: string;
}

/** The lines of the file before the source the processor got, so messages give the file's own line numbers. */
function linesBefore(ctx: Context): number {
  if (ctx.fileURL === undefined || !existsSync(ctx.fileURL)) return 0;
  const text = readFileSync(ctx.fileURL, 'utf8');
  const at = text.indexOf(ctx.source);
  return at > 0 ? text.slice(0, at).split('\n').length - 1 : 0;
}

/**
 * The satteri mdast plugin (markdown.processor in astro.config.mjs). It runs before Expressive Code, which never sees
 * a mermaid fence. The figure goes in as raw HTML; `mdxExpressions: false` keeps its braces literal in MDX. A fence
 * that cannot be drawn becomes an error box instead: Astro only logs a page's render error, builds the page without
 * its text and caches it so, while the box stays with the page and fails the build (diagramErrors).
 */
export const mermaidDiagrams = {
  name: 'mermaid-diagrams',
  // Astro keeps rendered pages until its config, compared as JSON, changes. This digest of the step and of vnm's
  // package.json is part of the config, so a change to either draws the diagrams again.
  digest: createHash('sha256')
    .update(readFileSync(new URL(import.meta.url)))
    .update(readFileSync(new URL('../node_modules/very-nice-mermaid/package.json', import.meta.url)))
    .digest('hex')
    .slice(0, 16),
  options: { position: true },
  code(node: Code, ctx: Context): { raw: string; mdxExpressions: false } | undefined {
    if (node.lang !== 'mermaid') return undefined;
    const file = ctx.fileURL === undefined ? 'markdown' : relative(process.cwd(), fileURLToPath(ctx.fileURL));
    const line = (node.position?.start.line ?? 0) + linesBefore(ctx);
    // Ids from the fence's place: unique on a page, even with diagrams from several files, and stable across builds.
    const id = `docs-diagram-${createHash('sha256').update(`${file}:${line}`).digest('hex').slice(0, 8)}`;
    let raw: string;
    try {
      raw = figure(drawDiagram(node.value, { file, line }, id));
    } catch (error) {
      raw = errorBox(error instanceof DiagramError ? error.message : `${file}:${line}:1: ${String(error)}`);
    }
    return { raw, mdxExpressions: false };
  },
};

/**
 * The Astro integration that fails `astro build` when a built page holds an error box, naming each fence by file and
 * line. It reads the pages rather than a list kept while drawing, because Astro's content cache can skip the drawing.
 */
export const diagramErrors = {
  name: 'mermaid-diagram-errors',
  hooks: {
    'astro:build:done': ({ dir }: { readonly dir: URL }): void => {
      const root = fileURLToPath(dir);
      const errors = readdirSync(root, { recursive: true, encoding: 'utf8' })
        .filter((path) => path.endsWith('.html'))
        .flatMap((path) =>
          [...readFileSync(join(root, path), 'utf8').matchAll(ERROR_BOX)].map((box) =>
            unescapeHtml(box[1] ?? ''),
          ),
        );
      if (errors.length > 0) throw new DiagramError(`diagrams that cannot be drawn:\n${errors.join('\n')}`);
    },
  },
};
