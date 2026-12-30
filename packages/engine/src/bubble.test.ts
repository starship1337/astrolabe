/**
 * Speech bubbles (`<astl-bubble>`) as the engine reads them. Their shapes are in the fixtures (`gap-bubbles-polish`,
 * `select-bubbles`, `gap-invalid-bubbles`); here, what a golden cannot say: where a bubble may stand, what it holds, who
 * speaks in it, its values, and that its questions grade as they would in a paragraph.
 */
import { type ComponentDefinition, type ComponentManifest, EngineIssue } from '@astl/core';
import { describe, expect, it } from 'vitest';
import { DRAWINGS } from '../../core/src/testing/drawings.js';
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
  secret: 'bubble-test-secret-0123456789',
});

const GAP = (id = 'g1') => `<x-blank id="${id}" answer="cat"></x-blank>`;
const FACE = (alt = 'A girl') => `<img src="https://example.org/ola.png" alt="${alt}">`;
const DRAWN = `<astl-figure id="f1" alt="A girl">${DRAWINGS.sketch}</astl-figure>`;
const SONG = '<astl-music id="s1" kind="inline" alt="Ola\'s song">B2</astl-music>';
const doc = (body: string) => `<astl-doc lang="en">${body}</astl-doc>`;
const bubble = (inner: string, attrs = ' speaker="Ola"') => `<astl-bubble${attrs}>${inner}</astl-bubble>`;
const issues = (source: string) => engine.validate(source).issues;
const codes = (source: string) => issues(source).map((i) => i.code);
/** With a question beside it, which a document needs. */
const asked = (body: string) => doc(`${body}<p>${GAP('g9')}</p>`);

async function compiled(source: string) {
  const result = await engine.compile(source);
  if (!result.ok) throw new Error(JSON.stringify(result.issues));
  return result;
}

describe('speech bubbles', () => {
  it('Given two people talking, each line with a gap, Then the view keeps who says what and the gaps grade as in paragraphs', async () => {
    const lines = [`It is a <strong>${GAP('g1')}</strong>!`, `No, a ${GAP('g2')}.<br>Look.`] as const;
    const source = doc(
      bubble(FACE() + lines[0], ' speaker="Ola" palette="1"') +
        bubble(lines[1], ' speaker="Tom" side="end" palette="2"'),
    );
    expect(codes(source)).toEqual([]);
    const { view, key, metadata } = await compiled(source);
    expect(view).toContain(`<astl-bubble speaker="Ola" palette="1">${FACE()}It is a <strong><x-blank id="k`);
    expect(view).toContain('</astl-bubble><astl-bubble speaker="Tom" side="end" palette="2">No, a <x-blank');
    expect(view).toContain('.<br>Look.</astl-bubble>');
    const plain = await compiled(doc(lines.map((line) => `<p>${line}</p>`).join('')));
    expect(Object.values(key.slots)).toEqual(Object.values(plain.key.slots));
    expect(metadata.maxScore).toBe(2);
  });

  it.each([
    ['in the document', (s: string) => doc(s)],
    ['on a page', (s: string) => doc(`<astl-page id="p1">${s}</astl-page>`)],
    [
      'in a column',
      (s: string) =>
        doc(
          `<astl-columns><astl-column>${s}</astl-column><astl-column><p>B</p></astl-column></astl-columns>`,
        ),
    ],
    ['in a frame', (s: string) => doc(`<astl-box>${s}</astl-box>`)],
    ['in a task', (s: string) => doc(`<astl-task id="t1">${s}</astl-task>`)],
    ['in a sub-task', (s: string) => doc(`<astl-task id="t1"><astl-subtask>${s}</astl-subtask></astl-task>`)],
    ['in a step', (s: string) => doc(`<astl-steps><astl-step>${s}</astl-step></astl-steps>`)],
  ])('Given a bubble %s, Then it stands there', (_where, around) => {
    expect(codes(around(bubble(`A ${GAP()}.`)))).toEqual([]);
  });

  it('Given a bubble in a reference sheet, Then it stands there as long as nothing in it is to answer', () => {
    const sheet = (inner: string) =>
      doc(
        `<astl-page id="p1"><p>${GAP()}</p></astl-page><astl-reference id="r1" label="How">${bubble(inner)}</astl-reference>`,
      );
    expect(codes(sheet('Look it up here.'))).toEqual([]);
    expect(codes(sheet(`A ${GAP('g2')}.`))).toEqual([EngineIssue.REFERENCE_QUESTION]);
  });

  it.each([
    ['a paragraph', `<p>A ${bubble('B')}</p>`],
    ['a list', `<ul><li>${bubble('B')}</li></ul>`],
    ['another bubble', bubble(`A ${bubble('B', ' speaker="Tom"')}`)],
    ['a question', `<x-ask id="q1" answer="dog">${bubble('B')}</x-ask>`],
    [
      'what to get ready',
      `<astl-steps><astl-materials>${bubble('B')}</astl-materials><astl-step><p>A</p></astl-step></astl-steps>`,
    ],
    ['a table', `<table><tbody><tr><td>${bubble('B')}</td></tr></tbody></table>`],
    ['help', `<astl-hint>${bubble('B')}</astl-hint>`],
  ])('Given a bubble in %s, Then it is misplaced, and its words stay where it stood', (_where, body) => {
    const found = issues(asked(body)).filter((i) => i.severity === 'error');
    expect(found.map((i) => [i.code, i.params.tag])).toEqual([
      [EngineIssue.PLACEMENT_INVALID, 'astl-bubble'],
    ]);
  });

  it('Given a misplaced bubble, Then what it holds is still validated', () => {
    expect(codes(asked(`<p>${bubble('<x-blank id="bad"></x-blank>')}</p>`))).toEqual([
      EngineIssue.PLACEMENT_INVALID,
      EngineIssue.ATTRIBUTE_REQUIRED,
    ]);
  });

  it('Given what a paragraph may hold, Then a bubble holds it too', () => {
    const words =
      '<em>Look</em>, <a href="https://example.org">here</a> <astl-badge id="b1">1</astl-badge> ' +
      '<astl-ink id="i1" shape="circle">now</astl-ink> <math><mn>2</mn></math> ' +
      `${FACE('A cat')} ${GAP()}`;
    expect(codes(doc(bubble(words)))).toEqual([]);
  });

  it('Given blocks in a bubble, Then a paragraph goes and leaves its text, and a block question is misplaced', async () => {
    const paragraphs = doc(bubble(`<p>One ${GAP()}.</p><p>Two.</p>`));
    expect(codes(paragraphs)).toEqual([EngineIssue.ELEMENT_REMOVED, EngineIssue.ELEMENT_REMOVED]);
    expect((await compiled(paragraphs)).view).toContain('.Two.</astl-bubble>');
    const ask = '<x-ask id="q1" answer="dog"><x-prompt>Which?</x-prompt></x-ask>';
    expect(codes(asked(bubble(ask)))).toEqual([EngineIssue.PLACEMENT_INVALID]);
    expect(codes(asked(bubble('<astl-box>A</astl-box>')))).toEqual([EngineIssue.PLACEMENT_INVALID]);
  });

  it.each([
    ['a name', bubble('Hello.'), true],
    ['a picture that says who it shows, before the words', bubble(`${FACE()}Hello.`, ''), true],
    ['the same after a line break in the source', bubble(`\n  ${FACE()}\n  Hello.`, ''), true],
    ['a figure its author drew, in the place of a picture', bubble(`${DRAWN}Hello.`, ''), true],
    ['neither', bubble('Hello.', ''), false],
    ['a blank name', bubble('Hello.', ' speaker="  "'), false],
    ['a picture that is only decoration', bubble(`${FACE('')}Hello.`, ''), false],
    ['a picture after the words', bubble(`Hello. ${FACE()}`, ''), false],
    ['a figure after the words', bubble(`Hello. ${DRAWN}`, ''), false],
    ['a picture in formatting: one of the words', bubble(`<span>${FACE()}</span> Hello.`, ''), false],
    ['music before the words: what they sing', bubble(`${SONG}Hello.`, ''), false],
  ])('Given a bubble with %s, Then it says who speaks: or a warning asks', (_what, source, says) => {
    const found = issues(asked(source)).map((i) => [i.code, i.severity, i.at.path]);
    expect(found).toEqual(
      says ? [] : [[EngineIssue.BUBBLE_SPEAKER_MISSING, 'warning', 'astl-doc > astl-bubble[1]']],
    );
  });

  it('Given its look, Then values outside the lists are errors and go, the ones in them stay, and a blank name goes', async () => {
    const bad = issues(asked(bubble('A', ' speaker="Ola" side="left" palette="9"')));
    expect(bad.map((i) => [i.code, i.params.attribute])).toEqual([
      [EngineIssue.ATTRIBUTE_INVALID, 'side'],
      [EngineIssue.ATTRIBUTE_INVALID, 'palette'],
    ]);
    for (const palette of ['0', '1.5', 'blue', ''])
      expect(codes(asked(bubble('A', ` speaker="Ola" palette="${palette}"`))), palette).toEqual([
        EngineIssue.ATTRIBUTE_INVALID,
      ]);
    const good = asked(bubble('A', ' speaker=" " side="start" palette="8" lang="pl"'));
    expect(codes(good)).toEqual([EngineIssue.BUBBLE_SPEAKER_MISSING]);
    expect((await compiled(good)).view).toContain('<astl-bubble side="start" palette="8" lang="pl">A<');
  });

  it('Given an attribute of a frame on it, Then that goes with a warning', () => {
    expect(codes(asked(bubble('A', ' speaker="Ola" variant="soft"')))).toEqual([
      EngineIssue.ATTRIBUTE_REMOVED,
    ]);
  });

  it('Given a style for bubbles, Then a rule names them, and the text of one is compared with its own ground', () => {
    const rule = '<astl-style for="astl-bubble" style="margin-top: 1em"></astl-style>';
    expect(codes(doc(`${rule}${bubble(GAP())}`))).toEqual([]);
    const faint = ' speaker="Ola" style="color: #cccccc; background-color: #ffffff"';
    expect(codes(asked(bubble('A', faint)))).toEqual([EngineIssue.STYLE_LOW_CONTRAST]);
  });

  it('Given an empty bubble alone on a page, Then the page is empty', () => {
    const source = doc(
      `<astl-page id="p1">${bubble(' ')}</astl-page><astl-page id="p2"><p>${GAP()}</p></astl-page>`,
    );
    expect(codes(source)).toContain(EngineIssue.PAGE_EMPTY);
  });
});
