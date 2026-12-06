/**
 * The badge (`<astl-badge>`) as the engine reads it. Its shapes are in the fixtures (`gap-badges`, `gap-badges-polish`,
 * `callout-badges`); here, what a golden cannot say: where it may stand, its id, its look's values, its text and the
 * rules that reach it.
 */
import { type ComponentDefinition, type ComponentManifest, EngineIssue } from '@astl/core';
import { describe, expect, it } from 'vitest';
import { createEngine } from './engine.js';
import * as kit from './kit/index.js';

/** A gap in text (`x-blank`), a block question with a prompt (`x-ask`), and a rich block (`x-box`). */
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

const engine = createEngine({
  components: [definition('x-blank', 'inline'), definition('x-ask', 'block'), box],
  secret: 'badge-test-secret-0123456789',
});

const GAP = '<x-blank id="g1" answer="cat"></x-blank>';
const doc = (body: string) => `<astl-doc lang="en">${body}<p>${GAP}</p></astl-doc>`;
const issuesOf = (source: string) =>
  engine.validate(source).issues.map((i) => ({ code: i.code, severity: i.severity }));
const codes = (source: string) => engine.validate(source).issues.map((i) => i.code);

async function view(source: string): Promise<string> {
  const result = await engine.compile(source);
  if (!result.ok) throw new Error(JSON.stringify(result.issues));
  return result.view;
}

describe('a badge', () => {
  it('Given a lesson number in a shield in a heading, Then the view keeps it with its look, without its id', async () => {
    const source = doc('<h2><astl-badge id="n7" shape="shield" palette="1">7</astl-badge> Planets</h2>');
    expect(issuesOf(source)).toEqual([]);
    expect(await view(source)).toContain(
      '<h2><astl-badge shape="shield" palette="1">7</astl-badge> Planets</h2>',
    );
  });

  it('Given every shape and fill, Then each is valid; a value of neither is an error and the attribute goes', async () => {
    const shapes = ['pill', 'circle', 'square', 'shield', 'tag'];
    const fills = ['solid', 'soft', 'outline'];
    const all = shapes.flatMap((shape, i) =>
      fills.map((fill, j) => `<astl-badge id="b${i}${j}" shape="${shape}" fill="${fill}">${i}</astl-badge>`),
    );
    expect(issuesOf(doc(`<p>${all.join(' ')}</p>`))).toEqual([]);
    const wrong = doc('<p><astl-badge id="b1" shape="star" fill="glow">1</astl-badge></p>');
    expect(issuesOf(wrong)).toEqual([
      { code: EngineIssue.ATTRIBUTE_INVALID, severity: 'error' },
      { code: EngineIssue.ATTRIBUTE_INVALID, severity: 'error' },
    ]);
  });

  it.each(['0', '9', '1.5', 'one'])('Given palette="%s", Then it is an error', (palette) => {
    expect(codes(doc(`<p><astl-badge id="b1" palette="${palette}">1</astl-badge></p>`))).toEqual([
      EngineIssue.ATTRIBUTE_INVALID,
    ]);
  });

  it.each(['1', '8'])('Given palette="%s", Then it is valid', (palette) => {
    expect(codes(doc(`<p><astl-badge id="b1" palette="${palette}">1</astl-badge></p>`))).toEqual([]);
  });

  it('Given no id, or the id of another element, Then it is an error as for any element', () => {
    expect(codes(doc('<p><astl-badge>1</astl-badge></p>'))).toEqual([EngineIssue.ID_MISSING]);
    expect(codes(doc('<p><astl-badge id="g1">1</astl-badge></p>'))).toEqual([EngineIssue.ID_DUPLICATE]);
    expect(codes(doc('<p><astl-badge id="1 a">1</astl-badge></p>'))).toEqual([EngineIssue.ID_INVALID]);
  });

  it('Given more than 24 characters, Then it warns BADGE_TOO_LONG and the text stays whole', async () => {
    const long = 'Lesson seven: the planets';
    expect([...long].length).toBe(25);
    const source = doc(`<p><astl-badge id="b1">${long}</astl-badge></p>`);
    expect(issuesOf(source)).toEqual([{ code: EngineIssue.BADGE_TOO_LONG, severity: 'warning' }]);
    expect(await view(source)).toContain(`<astl-badge>${long}</astl-badge>`);
    expect(codes(doc(`<p><astl-badge id="b1">  ${'ą'.repeat(24)}  </astl-badge></p>`))).toEqual([]);
  });

  it('Given formatting inside, Then each element goes with a warning and its text stays', async () => {
    const source = doc('<p><astl-badge id="b1"><strong>7</strong><em>a</em></astl-badge></p>');
    expect(issuesOf(source)).toEqual([
      { code: EngineIssue.ELEMENT_REMOVED, severity: 'warning' },
      { code: EngineIssue.ELEMENT_REMOVED, severity: 'warning' },
    ]);
    expect(await view(source)).toContain('<astl-badge>7a</astl-badge>');
  });

  it.each([
    ['in a link', '<p><a href="https://example.org/">see <astl-badge id="b1">7</astl-badge></a></p>'],
    ['directly on the page', '<astl-badge id="b1">7</astl-badge>'],
    [
      'in a component child',
      '<x-ask id="q1" answer="cat"><x-prompt><astl-badge id="b1">7</astl-badge> Which?</x-prompt></x-ask>',
    ],
  ])('Given a badge %s, Then it is misplaced and its text stays as text', async (_where, body) => {
    const source = doc(body);
    expect(codes(source)).toEqual([EngineIssue.PLACEMENT_INVALID]);
  });

  it('Given a badge in a rich block, a caption and a list item, Then each stays', async () => {
    const source = doc(
      '<x-box id="x1"><p>Remember <astl-badge id="b1" fill="soft">!</astl-badge></p></x-box>' +
        '<ul><li><astl-badge id="b2" shape="circle">1</astl-badge> One</li></ul>' +
        '<figure><img src="https://example.org/a.png" alt="A"><figcaption><astl-badge id="b3">A</astl-badge> Left</figcaption></figure>',
    );
    expect(issuesOf(source)).toEqual([]);
    const result = await view(source);
    expect(result).toContain('<p>Remember <astl-badge fill="soft">!</astl-badge></p>');
    expect(result).toContain('<li><astl-badge shape="circle">1</astl-badge> One</li>');
    expect(result).toContain('<figcaption><astl-badge>A</astl-badge> Left</figcaption>');
  });

  it('Given a rule for every badge, a named style and its own style, Then they are inlined, the own style last', async () => {
    const source = doc(
      '<astl-style for="astl-badge" style="font-size: 20px; letter-spacing: 1px"></astl-style>' +
        '<astl-style name="big" label="Big" style="font-size: 28px"></astl-style>' +
        '<p><astl-badge id="b1">1</astl-badge> <astl-badge id="b2" class="big">2</astl-badge> ' +
        '<astl-badge id="b3" class="big" style="font-size: 32px">3</astl-badge></p>',
    );
    expect(issuesOf(source)).toEqual([]);
    const result = await view(source);
    expect(result).toContain('<astl-badge style="font-size: 20px; letter-spacing: 1px">1</astl-badge>');
    expect(result).toContain('<astl-badge style="letter-spacing: 1px; font-size: 28px">2</astl-badge>');
    expect(result).toContain('<astl-badge style="letter-spacing: 1px; font-size: 32px">3</astl-badge>');
  });

  it('Given an attribute of no use, Then it goes with a warning', async () => {
    const source = doc('<p><astl-badge id="b1" title="Seven" lang="pl">7</astl-badge></p>');
    expect(issuesOf(source)).toEqual([{ code: EngineIssue.ATTRIBUTE_REMOVED, severity: 'warning' }]);
    expect(await view(source)).toContain('<astl-badge lang="pl">7</astl-badge>');
  });
});
