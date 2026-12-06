/**
 * Paper (`paper`: plain, lines, squares, dots) as the engine reads it: on a frame, a page and the document. Its shapes are
 * in the fixtures (`gap-paper-*`); here, what a golden cannot say: which paper each page of a view gets, and what is
 * refused.
 */
import { type ComponentDefinition, type ComponentManifest, EngineIssue } from '@astl/core';
import { describe, expect, it } from 'vitest';
import { createEngine } from './engine.js';
import * as kit from './kit/index.js';

const manifest: ComponentManifest = {
  tag: 'x-blank',
  version: 1,
  display: 'inline',
  graded: true,
  attributes: [{ name: 'answer', type: 'string', visibility: 'private', required: true }],
  children: [],
  scoring: { default: 'all', modes: { all: 'all-correct' } },
  variants: null,
  slotKinds: ['text'],
  issues: [],
  messages: 'test.blank',
  a11y: { pattern: 'none', keys: [] },
  cssParts: [],
};

const definition: ComponentDefinition = {
  manifest,
  validate: () => undefined,
  toView: (el, ctx) => kit.publicView(el, manifest, ctx),
  slots: (el, ctx) => [
    {
      id: ctx.opaque(),
      kind: 'text',
      key: { accept: [kit.stringAttr(el, 'answer') ?? ''], lang: ctx.lang, profile: { ...ctx.profile } },
    },
  ],
};

const engine = createEngine({ components: [definition], secret: 'paper-test-secret-0123456789' });
const GAP = (id: string) => `<p><x-blank id="${id}" answer="cat"></x-blank></p>`;
const page = (id: string, attrs = '') => `<astl-page id="${id}"${attrs}>${GAP(`g-${id}`)}</astl-page>`;

async function view(source: string): Promise<string> {
  const result = await engine.compile(source);
  if (!result.ok) throw new Error(JSON.stringify(result.issues));
  return result.view;
}

/** Each page's `paper` in a view, in order; null for a page that has none. */
const papers = (html: string): (string | null)[] =>
  [...html.matchAll(/<astl-page\b[^>]*>/g)].map((m) => /\bpaper="([^"]*)"/.exec(m[0])?.[1] ?? null);

const invalid = (source: string) =>
  engine
    .validate(source)
    .issues.filter((i) => i.code === EngineIssue.ATTRIBUTE_INVALID)
    .map((i) => [i.params.tag, i.params.attribute]);

describe('paper of pages', () => {
  it("Given the document's paper, Then every page without its own has it, a page's own wins, and plain is none", async () => {
    const source = `<astl-doc lang="en" paper="squares">${page('a')}${page('b', ' paper="lines"')}${page('c', ' paper="plain"')}</astl-doc>`;
    const html = await view(source);
    expect(papers(html)).toEqual(['squares', 'lines', null]);
    expect(html).not.toMatch(/<astl-doc\b[^>]*paper=/);
    expect(engine.validate(source).issues).toEqual([]);
  });

  it("Given a document without pages, Then its one page has the document's paper", async () => {
    expect(papers(await view(`<astl-doc lang="en" paper="dots">${GAP('g1')}</astl-doc>`))).toEqual(['dots']);
  });

  it('Given no paper anywhere, Then no page of the view has one: views stay as they were', async () => {
    expect(papers(await view(`<astl-doc lang="en">${page('a')}${page('b')}</astl-doc>`))).toEqual([
      null,
      null,
    ]);
  });

  it('Given a value that is not a paper, on a page or on the document, Then ATTRIBUTE_INVALID (an error)', () => {
    expect(invalid(`<astl-doc lang="en" paper="squares">${page('a', ' paper="grid"')}</astl-doc>`)).toEqual([
      ['astl-page', 'paper'],
    ]);
    expect(invalid(`<astl-doc lang="en" paper="ruled">${page('a')}</astl-doc>`)).toEqual([
      ['astl-doc', 'paper'],
    ]);
  });
});

describe('paper of frames', () => {
  it('Given a frame with paper, Then the view keeps it; a value that is not one is ATTRIBUTE_INVALID', async () => {
    const framed = (paper: string) =>
      `<astl-doc lang="en"><astl-box paper="${paper}"><astl-box-title>Remember</astl-box-title>${GAP('g1')}</astl-box></astl-doc>`;
    for (const paper of ['plain', 'lines', 'squares', 'dots']) {
      expect(invalid(framed(paper))).toEqual([]);
      expect(await view(framed(paper))).toContain(`<astl-box paper="${paper}">`);
    }
    expect(invalid(framed('Lines'))).toEqual([['astl-box', 'paper']]);
  });
});
