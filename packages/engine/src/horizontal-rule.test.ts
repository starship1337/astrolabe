/**
 * The horizontal rule (`<hr>`) as the engine reads it. Its shapes are in the fixtures (`gap-rule`,
 * `gap-rule-styled-polish`, `gap-rule-in-columns`, `callout-rule`); here, what a golden cannot say: where it may not
 * stand, its attributes, and the rules and named styles that reach it.
 */
import { type ComponentDefinition, type ComponentManifest, EngineIssue } from '@astl/core';
import { describe, expect, it } from 'vitest';
import { createEngine } from './engine.js';
import * as kit from './kit/index.js';

/** A gap in text (`x-blank`) and a block question with a prompt of inline content (`x-ask`). */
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
  secret: 'rule-test-secret-0123456789',
});

const GAP = '<x-blank id="b1" answer="cat"></x-blank>';
const doc = (body: string) => `<astl-doc lang="en">${body}</astl-doc>`;
const issuesOf = (source: string) =>
  engine.validate(source).issues.map((i) => ({ code: i.code, severity: i.severity }));

async function view(source: string): Promise<string> {
  const result = await engine.compile(source);
  if (!result.ok) throw new Error(JSON.stringify(result.issues));
  return result.view;
}

describe('a horizontal rule', () => {
  it('Given a rule between two paragraphs, Then it stays in the view and nothing is reported', async () => {
    const source = doc(`<p>A ${GAP}.</p><hr><p>B</p>`);
    expect(issuesOf(source)).toEqual([]);
    expect(await view(source)).toContain('</p><hr><p>B</p>');
  });

  it('Given a rule in a column and on a page, Then both stay', async () => {
    const source =
      '<astl-doc lang="en"><astl-page id="one"><hr>' +
      `<astl-columns><astl-column><p>${GAP}</p><hr></astl-column><astl-column><p>B</p></astl-column></astl-columns>` +
      '</astl-page></astl-doc>';
    expect(issuesOf(source)).toEqual([]);
    const result = await view(source);
    expect(result).toContain('<astl-page id="');
    expect(result.match(/<hr>/g)).toHaveLength(2);
    expect(result).toMatch(/<\/p><hr><\/astl-column>/);
  });

  it('Given a rule in inline content (a prompt), Then it goes with a warning, the text around it stays', async () => {
    // In a paragraph the HTML parser itself ends the paragraph before a rule: inline content holds one only in a
    // component's child.
    const source = doc('<x-ask id="q1" answer="cat"><x-prompt>one<hr>two</x-prompt></x-ask>');
    expect(issuesOf(source)).toEqual([{ code: EngineIssue.ELEMENT_REMOVED, severity: 'warning' }]);
    const result = await view(source);
    expect(result).not.toContain('<hr');
    expect(result).toContain('<x-prompt>onetwo</x-prompt>');
  });

  it('Given attributes on a rule, Then lang, dir and style stay, the rest goes with a warning each', async () => {
    const source = doc(`<p>${GAP}</p><hr id="cut" title="Cut" lang="pl" style="width: 50%" size="3">`);
    expect(issuesOf(source)).toEqual([
      { code: EngineIssue.ATTRIBUTE_REMOVED, severity: 'warning' },
      { code: EngineIssue.ATTRIBUTE_REMOVED, severity: 'warning' },
      { code: EngineIssue.ATTRIBUTE_REMOVED, severity: 'warning' },
    ]);
    expect(await view(source)).toContain('<hr lang="pl" style="width: 50%">');
  });

  it('Given a style a rule may not have, Then that declaration goes with a warning and its border stays', async () => {
    const source = doc(`<p>${GAP}</p><hr style="border-top: 3px dashed #2f6bd8; position: fixed">`);
    expect(issuesOf(source)).toEqual([{ code: EngineIssue.STYLE_REMOVED, severity: 'warning' }]);
    expect(await view(source)).toContain('<hr style="border-top: 3px dashed #2f6bd8">');
  });

  it('Given a rule for every rule and a named style, Then they are inlined on each rule, the own style last', async () => {
    const source = doc(
      '<astl-style for="hr" style="border-top-color: #2f6bd8; width: 80%"></astl-style>' +
        '<astl-style name="dotted" label="Dotted" style="border-top-style: dotted; width: 60%"></astl-style>' +
        `<p>${GAP}</p><hr><hr class="dotted"><hr class="dotted" style="width: 40%">`,
    );
    expect(issuesOf(source)).toEqual([]);
    const result = await view(source);
    expect(result).toContain('<hr style="border-top-color: #2f6bd8; width: 80%">');
    expect(result).toContain('<hr style="border-top-color: #2f6bd8; border-top-style: dotted; width: 60%">');
    expect(result).toContain('<hr style="border-top-color: #2f6bd8; border-top-style: dotted; width: 40%">');
    expect(result).not.toContain('class=');
  });
});
