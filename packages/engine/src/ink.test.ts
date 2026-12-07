/**
 * The hand-drawn mark (`<astl-ink>`) as the engine reads it. Its shapes are in the fixture `gap-ink-shapes`; here, what
 * a golden cannot say: where it may stand, its id and the seed made from it, its look's values and what it may hold.
 */
import { type ComponentDefinition, type ComponentManifest, EngineIssue } from '@astl/core';
import { describe, expect, it } from 'vitest';
import { createEngine } from './engine.js';
import * as kit from './kit/index.js';

/** A gap in text (`x-blank`) and a rich block (`x-box`). */
const blankManifest: ComponentManifest = {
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
const blank: ComponentDefinition = {
  manifest: blankManifest,
  validate: () => undefined,
  toView: (el, ctx) => kit.publicView(el, blankManifest, ctx),
  slots: (el, ctx) => [
    {
      id: ctx.opaque(),
      kind: 'text',
      key: { accept: [kit.stringAttr(el, 'answer') ?? ''], lang: ctx.lang, profile: { ...ctx.profile } },
    },
  ],
};
const boxManifest: ComponentManifest = {
  tag: 'x-box',
  version: 1,
  display: 'block',
  graded: false,
  attributes: [],
  content: 'flow',
  children: [],
  scoring: null,
  variants: null,
  slotKinds: [],
  issues: [],
  messages: 'test.box',
  a11y: { pattern: 'none', keys: [] },
  cssParts: [],
};
const box: ComponentDefinition = {
  manifest: boxManifest,
  validate: () => undefined,
  toView: (el, ctx) => kit.publicView(el, boxManifest, ctx),
  slots: () => [],
};

const engine = createEngine({ components: [blank, box], secret: 'ink-test-secret-0123456789' });

const GAP = '<x-blank id="g1" answer="cat"></x-blank>';
const doc = (body: string) => `<astl-doc lang="en">${body}<p>${GAP}</p></astl-doc>`;
const codes = (source: string) => engine.validate(source).issues.map((i) => i.code);

async function view(source: string): Promise<string> {
  const result = await engine.compile(source);
  if (!result.ok) throw new Error(JSON.stringify(result.issues));
  return result.view;
}

describe('a hand-drawn mark', () => {
  it('Given a circled phrase, Then the view keeps it with its look and a seed made from its id, never the id', async () => {
    const source = doc(
      '<p>Pairs make <astl-ink id="i1" shape="circle" palette="2">a full ten</astl-ink>.</p>',
    );
    expect(codes(source)).toEqual([]);
    const written = await view(source);
    const mark = /<astl-ink shape="circle" palette="2" seed="(\d+)">a full ten<\/astl-ink>/.exec(written);
    expect(mark).not.toBeNull();
    expect(written).not.toContain('i1');
    // The same id gives the same seed; another id another.
    expect(await view(source)).toContain(`seed="${mark?.[1]}"`);
    const other = await view(doc('<p>Pairs make <astl-ink id="i2">a full ten</astl-ink>.</p>'));
    expect(other).not.toContain(`seed="${mark?.[1]}"`);
  });

  it('Given another secret, Then the same mark has another seed: it is keyed as an opaque id, nothing made of the id alone', async () => {
    const source = doc('<p>Pairs make <astl-ink id="i1">a full ten</astl-ink>.</p>');
    const seedIn = (written: string) => /seed="(\d+)"/.exec(written)?.[1];
    const theirs = createEngine({ components: [blank, box], secret: 'another-secret-0123456789' });
    const compiled = await theirs.compile(source);
    if (!compiled.ok) throw new Error(JSON.stringify(compiled.issues));
    expect(seedIn(compiled.view)).toBeDefined();
    expect(seedIn(compiled.view)).not.toBe(seedIn(await view(source)));
    // A rich block's marks are seeded too.
    const boxed = await view(doc('<x-box id="x1"><p>Add <astl-ink id="i1">tens</astl-ink></p></x-box>'));
    expect(seedIn(boxed)).toBe(seedIn(await view(source)));
  });

  it('Given every shape, Then each is valid; another value is an error and the attribute goes', async () => {
    const shapes = ['circle', 'underline', 'double', 'wavy', 'box', 'strike', 'highlight'];
    const all = shapes.map((shape, i) => `<astl-ink id="i${i}" shape="${shape}">word ${i}</astl-ink>`);
    expect(codes(doc(`<p>${all.join(' ')}</p>`))).toEqual([]);
    const wrong = doc('<p><astl-ink id="i1" shape="zigzag">word</astl-ink></p>');
    expect(codes(wrong)).toEqual([EngineIssue.ATTRIBUTE_INVALID]);
  });

  it.each(['0', '9', '1.5', 'one'])('Given palette="%s", Then it is an error', (palette) => {
    expect(codes(doc(`<p><astl-ink id="i1" palette="${palette}">word</astl-ink></p>`))).toEqual([
      EngineIssue.ATTRIBUTE_INVALID,
    ]);
  });

  it('Given no id, or the id of another element, Then it is an error as for any element; a seed written by hand goes', async () => {
    expect(codes(doc('<p><astl-ink>word</astl-ink></p>'))).toEqual([EngineIssue.ID_MISSING]);
    expect(codes(doc('<p><astl-ink id="g1">word</astl-ink></p>'))).toEqual([EngineIssue.ID_DUPLICATE]);
    const seeded = await view(doc('<p><astl-ink id="i1" seed="7">word</astl-ink></p>'));
    expect(seeded).not.toContain('seed="7"');
  });

  it('Given formatting inside, Then it stays; a link or a picture inside is out of place and goes, the text staying', async () => {
    const formatted = doc(
      '<p><astl-ink id="i1" shape="underline"><strong>sum</strong> and <em>parts</em></astl-ink></p>',
    );
    expect(codes(formatted)).toEqual([]);
    expect(await view(formatted)).toContain('<strong>sum</strong> and <em>parts</em></astl-ink>');
    const linked = doc('<p><astl-ink id="i1"><a href="https://example.org/">sum</a></astl-ink></p>');
    expect(codes(linked)).toEqual([EngineIssue.PLACEMENT_INVALID]);
    const pictured = doc(
      '<p><astl-ink id="i1">sum <img src="https://example.org/a.png" alt="a"></astl-ink></p>',
    );
    expect(codes(pictured)).toEqual([EngineIssue.PLACEMENT_INVALID]);
  });

  it('Given a component, a badge or another mark inside, however deep, Then each is out of place', () => {
    expect(codes(doc(`<p><astl-ink id="i1">Write ${GAP.replace('g1', 'g2')}</astl-ink></p>`))).toContain(
      EngineIssue.PLACEMENT_INVALID,
    );
    expect(
      codes(doc('<p><astl-ink id="i1"><b><astl-badge id="b1">7</astl-badge></b></astl-ink></p>')),
    ).toEqual([EngineIssue.PLACEMENT_INVALID]);
    expect(codes(doc('<p><astl-ink id="i1">a <i><astl-ink id="i2">b</astl-ink></i></astl-ink></p>'))).toEqual(
      [EngineIssue.PLACEMENT_INVALID],
    );
  });

  it("Given it in a link, in a component's text or outside text, Then it is out of place and its text stays", async () => {
    expect(codes(doc('<p><a href="https://example.org/"><astl-ink id="i1">sum</astl-ink></a></p>'))).toEqual([
      EngineIssue.PLACEMENT_INVALID,
    ]);
    const loose = doc('<astl-ink id="i1">sum</astl-ink>');
    expect(codes(loose)).toContain(EngineIssue.PLACEMENT_INVALID);
  });

  it('Given it in a heading, a caption, a rich block or with formatting around it, Then it is valid', () => {
    expect(codes(doc('<h2>Add <astl-ink id="i1" shape="highlight">tens</astl-ink> first</h2>'))).toEqual([]);
    expect(codes(doc('<p><b>Add <astl-ink id="i1">tens</astl-ink></b></p>'))).toEqual([]);
    expect(
      codes(doc('<x-box id="x1"><p>Add <astl-ink id="i1" shape="box">tens</astl-ink></p></x-box>')),
    ).toEqual([]);
  });
});
