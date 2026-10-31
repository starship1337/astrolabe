import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createSatteriMarkdownProcessor, satteri } from '@astrojs/markdown-satteri';
import { describe, expect, it } from 'vitest';
import { DiagramError, diagramErrors, drawDiagram, mermaidDiagrams } from './diagrams.js';

const processor = await createSatteriMarkdownProcessor({
  mdastPlugins: [mermaidDiagrams],
  syntaxHighlight: false,
});
const fileURL = pathToFileURL(join(process.cwd(), 'docs/page.md'));
const render = async (markdown: string): Promise<string> =>
  (await processor.render(markdown, { fileURL })).code;

const fence = (...lines: string[]): string => ['```mermaid', ...lines, '```'].join('\n');
const pieces = fence(
  'flowchart TD',
  '  accTitle: How the pieces talk',
  '  accDescr {',
  '    The view goes to #lt;astl-player#gt;,',
  '    which sends the answers on.',
  '  }',
  '  view["view (public)"] --> player["#lt;astl-player#gt;"]',
  '  player -->|"answers"| checker',
);
const draw = (...lines: string[]): string =>
  drawDiagram(
    ['flowchart TD', '  accTitle: T', '  accDescr: D', ...lines].join('\n'),
    { file: 'x.md', line: 10 },
    'd',
  ).svg;

describe('mermaid fences', () => {
  it('become a figure: an image named by accTitle, an inline SVG, and accDescr as the caption', async () => {
    const html = await render(`# Page\n\n${pieces}\n\nAfter.`);

    expect(html).not.toContain('<pre');
    expect(html).toContain('<p>After.</p>');
    const figure = /<figure class="docs-diagram">(.*?)<\/figure>/s.exec(html)?.[1] ?? '';
    expect(figure).toMatch(/^<div class="docs-diagram-frame" role="img" aria-label="How the pieces talk"/);
    expect(figure).toMatch(/<svg aria-hidden="true" style="--docs-diagram-width: [\d.]+px"/);
    expect(figure).toContain(
      '<figcaption>The view goes to &lt;astl-player&gt;, which sends the answers on.</figcaption>',
    );
  });

  it('show the labels as Mermaid does: entity codes decoded, edge labels without quotes', async () => {
    const svg = await render(pieces);

    expect(svg).toContain('>&lt;astl-player&gt;</text>');
    expect(svg).toContain('>answers</text>');
    expect(svg).not.toContain('#lt;');
    expect(svg).not.toContain('"answers"');
  });

  it('leave other code blocks alone', async () => {
    expect(await render('```ts\nconst a = 1;\n```')).toContain('<pre');
  });

  it('draw with the site colours and font only', async () => {
    const svg = await render(pieces);
    const paints = [...svg.matchAll(/\s(?:fill|stroke)="([^"]*)"/g)].map((match) => match[1]);

    expect(paints.length).toBeGreaterThan(0);
    for (const paint of paints)
      expect(paint).toMatch(/^(none|var\(--docs-diagram-(canvas|box|border|ink|label|line)\))$/);
    expect(svg).not.toMatch(/#[\da-f]{3,8}\b|rgba?\(/i);
    expect(svg).toContain('font-family="inherit"');
  });

  it('give every SVG id on a page its own name, and point every reference at its own SVG', async () => {
    const html = await render(`${pieces}\n\nBetween.\n\n${pieces}`);
    const svgs = [...html.matchAll(/<svg\b.*?<\/svg>/gs)].map((match) => match[0]);
    const ids = svgs.map((svg) => [...svg.matchAll(/\sid="([^"]+)"/g)].map((match) => match[1]));

    expect(svgs).toHaveLength(2);
    expect(ids.flat().length).toBeGreaterThan(0);
    expect(new Set(ids.flat()).size).toBe(ids.flat().length);
    svgs.forEach((svg, i) => {
      const references = [...svg.matchAll(/url\(#([^)]+)\)|href="#([^"]+)"/g)].map(
        (match) => match[1] ?? match[2],
      );
      expect(references.length).toBeGreaterThan(0);
      for (const reference of references) expect(ids[i]).toContain(reference);
    });
  });

  it('draw `---` as long as `-->`, as Mermaid does', () => {
    const height = (svg: string): string | undefined => /<svg\b[^>]*\sheight="([\d.]+)"/.exec(svg)?.[1];

    expect(height(draw('  a --- b'))).toBe(height(draw('  a --> b')));
    expect(height(draw('  a ---- b'))).toBe(height(draw('  a ---> b')));
    expect(height(draw('  a ---- b'))).not.toBe(height(draw('  a --- b')));
  });
});

/** The messages of a page's error boxes, as diagramErrors reads them. */
const errorsIn = (html: string): string[] =>
  [...html.matchAll(/<pre class="docs-diagram-error">([^<]*)<\/pre>/g)].map((box) => box[1] ?? '');

describe('a fence that cannot be drawn fails the build with its file and line', () => {
  it("counts the file's lines, while Astro passes a page's body without its frontmatter", async () => {
    const file = join(mkdtempSync(join(tmpdir(), 'diagrams-')), 'page.md');
    const body = `# Page\n\n${fence('flowchart TD', '  accTitle: T', '  accDescr: D', '  c[unclosed')}\n`;
    writeFileSync(file, `---\ntitle: Page\n---\n\n${body}`);

    // The fence opens on line 7 of the file (line 3 of the body), and its line 4 is the broken one.
    const html = (await processor.render(body.trim(), { fileURL: pathToFileURL(file) })).code;
    expect(errorsIn(html)).toEqual([expect.stringMatching(/page\.md:11:\d+: /)]);
  });

  it.each([
    ['a syntax error', ['flowchart TD', '  accTitle: T', '  accDescr: D', '  a --> b', '  c[unclosed'], 5],
    ['no accTitle', ['flowchart TD', '  accDescr: D', '  a --> b'], 1],
    ['no accDescr', ['flowchart TD', '  accTitle: T', '  a --> b'], 1],
    ['a raw <', ['flowchart TD', '  accTitle: T', '  accDescr: D', '  a["<astl-player>"]'], 4],
    ['an unknown entity code', ['flowchart TD', '  accTitle: T', '  accDescr: D', '  a["#nope;"]'], 4],
    [
      'own colours',
      ['flowchart TD', '  accTitle: T', '  accDescr: D', '  a --> b', '  style a fill:#f00'],
      5,
    ],
    ['another diagram type', ['sequenceDiagram', '  accTitle: T', '  accDescr: D', '  a->>b: hi'], 1],
    ['an unclosed accDescr block', ['flowchart TD', '  accTitle: T', '  accDescr {', '  a --> b'], 3],
  ])('%s', async (_, lines, line) => {
    const page = `# Page\n\nText.\n\n${fence(...lines)}\n`;

    // The fence opens on line 5 of the page, so its source line L is page line 5 + L.
    const html = await render(page);
    expect(html).not.toContain('docs-diagram-frame');
    expect(errorsIn(html)).toEqual([expect.stringMatching(new RegExp(`^docs/page\\.md:${5 + line}:\\d+: `))]);
    expect(() => drawDiagram(lines.join('\n'), { file: 'x.md', line: 5 }, 'd')).toThrow(DiagramError);
  });

  it('fails `astro build` with every error box of the built pages, and passes without one', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'diagrams-dist-'));
    const done = (): void => diagramErrors.hooks['astro:build:done']({ dir: pathToFileURL(`${dir}/`) });
    mkdirSync(join(dir, 'guides'));
    writeFileSync(join(dir, 'index.html'), `<main>${await render(pieces)}</main>`);
    expect(done).not.toThrow();

    writeFileSync(join(dir, 'guides', 'index.html'), await render(fence('flowchart TD', '  a --> b')));
    expect(done).toThrow(/^diagrams that cannot be drawn:\ndocs\/page\.md:2:1: the diagram has no name/);
  });
});

it("is part of Astro's config as JSON with a digest of its code, so Astro's content cache drops older diagrams", () => {
  expect(mermaidDiagrams.digest).toMatch(/^[\da-f]{16}$/);
  expect(JSON.stringify(satteri({ mdastPlugins: [mermaidDiagrams] }))).toContain(mermaidDiagrams.digest);
});
