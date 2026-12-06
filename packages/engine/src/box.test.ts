/**
 * The frame (`<astl-box>`) as the engine reads it. Its shapes are in the fixtures (`gap-box-*`, `choice-box-*`); here,
 * what a golden cannot say: where a frame may stand, its head, its look's values, what it holds, and that its questions
 * grade and are checked as they would be outside it.
 */
import { type ComponentDefinition, type ComponentManifest, EngineIssue } from '@astl/core';
import { describe, expect, it } from 'vitest';
import { createEngine } from './engine.js';
import * as kit from './kit/index.js';

function definition(tag: string, display: 'inline' | 'block'): ComponentDefinition {
  const manifest: ComponentManifest = {
    tag,
    version: 1,
    display,
    graded: true,
    attributes: [{ name: 'answer', type: 'string', visibility: 'private', required: true }],
    children: [
      { tag: 'x-prompt', visibility: 'public', content: 'inline', min: 0, max: null, attributes: [] },
    ],
    scoring: { default: 'all', modes: { all: 'all-correct' } },
    variants: null,
    slotKinds: ['text'],
    issues: [],
    messages: 'test.blank',
    a11y: { pattern: 'none', keys: [] },
    cssParts: [],
  };
  return {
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
}

const engine = createEngine({
  components: [definition('x-blank', 'inline'), definition('x-ask', 'block')],
  secret: 'box-test-secret-0123456789',
});

const GAP = (id = 'g1') => `<x-blank id="${id}" answer="cat"></x-blank>`;
const ASK = (id = 'q1') => `<x-ask id="${id}" answer="dog"><x-prompt>Which?</x-prompt></x-ask>`;
const doc = (body: string) => `<astl-doc lang="en">${body}</astl-doc>`;
const codes = (source: string) => engine.validate(source).issues.map((i) => i.code);
const columns = (a: string, b: string) =>
  `<astl-columns><astl-column>${a}</astl-column><astl-column>${b}</astl-column></astl-columns>`;

async function compiled(source: string) {
  const result = await engine.compile(source);
  if (!result.ok) throw new Error(JSON.stringify(result.issues));
  return result;
}

describe('a frame', () => {
  it('Given a frame with a title on its border, a gap and a question, Then the view keeps it and both grade as outside it', async () => {
    const source = doc(
      `<astl-box title-place="border" variant="card" icon="book" palette="3"><astl-box-title>Work with the text</astl-box-title>` +
        `<astl-box-tag>worksheet</astl-box-tag><p>A ${GAP()}.</p>${ASK()}</astl-box>`,
    );
    expect(codes(source)).toEqual([]);
    const result = await compiled(source);
    expect(result.view).toMatch(
      /<astl-box title-place="border" variant="card" icon="book" palette="3"><astl-box-title>Work with the text<\/astl-box-title><astl-box-tag>worksheet<\/astl-box-tag><p>A <x-blank id="k/,
    );
    expect(Object.keys(result.key.slots)).toHaveLength(2);
    expect(result.metadata.maxScore).toBe(2);
  });

  it('Given a frame in a column and one in the document, Then both stand; columns in a frame on a page too', () => {
    expect(
      codes(doc(`<p>${GAP()}</p>${columns(`<astl-box><p>${GAP('g2')}</p></astl-box>`, '<p>B</p>')}`)),
    ).toEqual([]);
    expect(codes(doc(`<astl-box>${columns(`<p>${GAP()}</p>`, '<p>B</p>')}</astl-box>`))).toEqual([]);
  });

  it('Given columns in a frame that stands in a column, Then it is three levels: the layout is invalid', () => {
    const inner = `<astl-box>${columns(`<p>${GAP('g2')}</p>`, '<p>C</p>')}</astl-box>`;
    expect(codes(doc(`<p>${GAP()}</p>${columns(inner, '<p>B</p>')}`))).toEqual([EngineIssue.COLUMNS_INVALID]);
  });

  it('Given a frame in a frame, Then it is BOX_NESTED and the inner content is still validated', () => {
    const source = doc(
      `<astl-box><astl-box><p>${GAP()} <x-blank id="bad"></x-blank></p></astl-box></astl-box>`,
    );
    expect(codes(source)).toEqual([EngineIssue.BOX_NESTED, EngineIssue.ATTRIBUTE_REQUIRED]);
  });

  it.each([
    ['in a paragraph', `<p>A <astl-box><p>${GAP()}</p></astl-box></p>`],
    ['in a question', `<x-ask id="q1" answer="dog"><astl-box><p>B</p></astl-box></x-ask><p>${GAP()}</p>`],
    ['in help', `<p>${GAP()}</p><astl-hint><astl-box><p>B</p></astl-box></astl-hint>`],
  ])('Given a frame %s, Then it is misplaced', (_where, body) => {
    expect(codes(doc(body))).toContain(EngineIssue.PLACEMENT_INVALID);
  });

  it('Given its look, Then values outside the lists are errors and go, the rest stays', async () => {
    const source = doc(
      `<astl-box title-place="side" variant="glass" icon="cat" palette="9"><p>${GAP()}</p></astl-box>`,
    );
    expect(codes(source)).toEqual(Array(4).fill(EngineIssue.ATTRIBUTE_INVALID));
    const fine = await compiled(doc(`<astl-box title-place="tab" variant="soft"><p>${GAP()}</p></astl-box>`));
    expect(fine.view).toContain('<astl-box title-place="tab" variant="soft">');
  });

  it('Given a title after the content, two titles or a tag before the title, Then each misplaced one is reported and its text stays', async () => {
    expect(codes(doc(`<astl-box><p>${GAP()}</p><astl-box-title>Late</astl-box-title></astl-box>`))).toEqual([
      EngineIssue.PLACEMENT_INVALID,
    ]);
    expect(
      codes(
        doc(
          `<astl-box><astl-box-title>A</astl-box-title><astl-box-title>B</astl-box-title><p>${GAP()}</p></astl-box>`,
        ),
      ),
    ).toEqual([EngineIssue.PLACEMENT_INVALID]);
    expect(
      codes(
        doc(
          `<astl-box><astl-box-tag>T</astl-box-tag><astl-box-title>A</astl-box-title><p>${GAP()}</p></astl-box>`,
        ),
      ),
    ).toEqual([EngineIssue.PLACEMENT_INVALID]);
    expect(codes(doc(`<p>${GAP()}</p><astl-box-title>Alone</astl-box-title>`))).toEqual([
      EngineIssue.PLACEMENT_INVALID,
    ]);
  });

  it('Given a title with a badge, a picture and formatting, Then it stays; a gap in it is misplaced, a block unwrapped', async () => {
    const title =
      '<astl-box-title><astl-badge id="n3" shape="circle">3</astl-badge> <img src="https://example.org/a.png" alt="A map"> <em>Maps</em></astl-box-title>';
    const result = await compiled(doc(`<astl-box>${title}<p>${GAP()}</p></astl-box>`));
    expect(result.view).toContain(
      '<astl-box-title><astl-badge shape="circle">3</astl-badge> <img src="https://example.org/a.png" alt="A map"> <em>Maps</em></astl-box-title>',
    );
    expect(codes(doc(`<astl-box><astl-box-title>Fill ${GAP()}</astl-box-title><p>B</p></astl-box>`))).toEqual(
      [EngineIssue.PLACEMENT_INVALID],
    );
    expect(
      codes(doc(`<astl-box><astl-box-title><p>Para</p></astl-box-title><p>${GAP()}</p></astl-box>`)),
    ).toEqual([EngineIssue.ELEMENT_REMOVED]);
  });

  it('Given a Check element in a frame, Then it checks the questions above it there; the page check takes the rest', async () => {
    const source = doc(
      `<p>Out ${GAP('g0')}</p><astl-box><p>In ${GAP('g1')} and ${GAP('g2')}</p><astl-check id="c1"></astl-check></astl-box>`,
    );
    expect(codes(source)).toEqual([]);
    const result = await compiled(source);
    // The view's Check element names its questions by their opaque ids: the two in the frame, not the one before it.
    const names = /<astl-check id="k[^"]+" for="([^"]+)"/.exec(result.view)?.[1]?.split(' ') ?? [];
    expect(names).toHaveLength(2);
  });

  it('Given a frame with nothing but its title, Then its page is not empty; with only empty lines, it is', () => {
    const page = (body: string) =>
      doc(`<astl-page id="p1">${body}</astl-page><astl-page id="p2"><p>${GAP()}</p></astl-page>`);
    expect(codes(page('<astl-box><astl-box-title>Notes</astl-box-title></astl-box>'))).toEqual([]);
    expect(codes(page('<astl-box><p> </p></astl-box>'))).toEqual([EngineIssue.PAGE_EMPTY]);
  });

  it('Given a rule for every frame and a named style, Then they are inlined as on any element', async () => {
    const result = await compiled(
      doc(
        '<astl-style for="astl-box" style="padding: 12px"></astl-style><astl-style for="astl-box-title" style="font-size: 20px"></astl-style>' +
          `<astl-box><astl-box-title>T</astl-box-title><p>${GAP()}</p></astl-box>`,
      ),
    );
    expect(result.view).toContain(
      '<astl-box style="padding: 12px"><astl-box-title style="font-size: 20px">T',
    );
  });

  it('Given the blocks a page holds in a frame (a figure, a list, a quote, a heading, a rule), Then it takes them', () => {
    const blocks =
      '<figure><img src="https://example.org/a.png" alt="A"><figcaption>A planet</figcaption></figure>' +
      `<h3>Planets</h3><ul><li>One ${GAP('g1')}</li></ul><blockquote><p>Look up.</p></blockquote><hr>`;
    expect(codes(doc(`<astl-box><astl-box-title>T</astl-box-title>${blocks}</astl-box>`))).toEqual([]);
  });

  it("Given a component with a frame's tag or a badge's, Then the engine refuses it: they are the format's own", () => {
    for (const tag of ['astl-box', 'astl-box-title', 'astl-box-tag', 'astl-badge'])
      expect(
        () => createEngine({ components: [definition(tag, 'block')], secret: 'box-test-secret-0123456789' }),
        tag,
      ).toThrow(/custom element name/);
  });
});
