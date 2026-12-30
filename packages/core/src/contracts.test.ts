import { describe, expect, it } from 'vitest';
import {
  countWords,
  drawnLines,
  fitsAnswer,
  isAnswers,
  MAX_ANSWER_COUNT,
  MAX_ANSWER_LENGTH,
  MAX_DRAWING_LENGTH,
  MAX_OPEN_ANSWER_LENGTH,
  MAX_WRITING_LENGTH,
  maxAnswerLength,
} from './answers.js';
import { directionOf, isOpaqueId, isSourceId, LANGUAGE_TAG_PATTERN } from './format.js';
import {
  type AttributeSpec,
  allAttributes,
  type ChildSpec,
  type ComponentManifest,
  childTagConflict,
  sameChildSpec,
  tokensOf,
} from './manifest.js';
import { type AttemptPolicy, helpPolicy, isAttemptPolicy, PRACTICE_POLICY, TEST_POLICY } from './policy.js';
import { groupMax, itemCount } from './scoring.js';
import { isSnapshot } from './snapshot.js';
import { isStyleTemplate, STYLE_TEMPLATE_NAME } from './style.js';

describe('id grammar', () => {
  it('accepts author ids and rejects the rest', () => {
    for (const id of ['g1', 'Q-2', 'page_1', 'a'.repeat(64)]) expect(isSourceId(id)).toBe(true);
    for (const id of ['', '1g', 'g/1', 'g#1', 'ż', 'a'.repeat(65)]) expect(isSourceId(id)).toBe(false);
  });

  it('recognises opaque ids', () => {
    expect(isOpaqueId('kabcdefghijklmnop')).toBe(true);
    expect(isOpaqueId('kABCDEFGHIJKLMNOP')).toBe(false);
    expect(isOpaqueId('g1')).toBe(false);
  });
});

describe('answer lengths', () => {
  it('are per slot kind: 2000 for open slots and files, 100,000 for drawings, 20,000 more for writing, 500 for the others', () => {
    expect(['open', 'file', 'writing', 'drawing', 'text', undefined].map(maxAnswerLength)).toEqual([
      MAX_OPEN_ANSWER_LENGTH,
      MAX_OPEN_ANSWER_LENGTH,
      MAX_WRITING_LENGTH + MAX_DRAWING_LENGTH,
      MAX_DRAWING_LENGTH,
      MAX_ANSWER_LENGTH,
      MAX_ANSWER_LENGTH,
    ]);
    expect([MAX_OPEN_ANSWER_LENGTH, MAX_WRITING_LENGTH, MAX_DRAWING_LENGTH, MAX_ANSWER_LENGTH]).toEqual([
      2000, 20_000, 100_000, 500,
    ]);
  });

  it('count Unicode code points, so Polish letters and emoji count one each', () => {
    expect(fitsAnswer('ż'.repeat(500))).toBe(true);
    expect(fitsAnswer('ż'.repeat(501))).toBe(false);
    // 500 code points in 1000 UTF-16 units.
    expect(fitsAnswer('🌳'.repeat(500), 'text')).toBe(true);
    expect(fitsAnswer(`${'🌳'.repeat(500)}a`, 'text')).toBe(false);
    expect(fitsAnswer('ą'.repeat(2000), 'open')).toBe(true);
    expect(fitsAnswer('🌳'.repeat(2000), 'open')).toBe(true);
    expect(fitsAnswer('🌳'.repeat(2001), 'open')).toBe(false);
    expect(fitsAnswer('x'.repeat(4001), 'open')).toBe(false);
    expect(fitsAnswer('')).toBe(true);
  });

  it('count the drawings of a formatted answer apart from its text, all of them together', () => {
    /** A drawing as long as this, on a line of its own. */
    const drawing = (length: number): string => {
      const bare = '{"format":"drawing/1","items":[{"type":"text","at":[0,0],"text":""}]}';
      return bare.replace('""', `"${'ż'.repeat(length - bare.length)}"`);
    };
    const text = '🌳'.repeat(MAX_WRITING_LENGTH - 2);
    const full = `${text}\n${drawing(MAX_DRAWING_LENGTH - 100)}\r${drawing(100)}`;
    expect(fitsAnswer(full, 'writing')).toBe(true);
    expect(drawnLines(full)).toEqual([drawing(MAX_DRAWING_LENGTH - 100), drawing(100)]);
    expect(fitsAnswer(full.replace('🌳', '🌳🌳'), 'writing')).toBe(false);
    expect(fitsAnswer(full.replace('ż', 'żż'), 'writing')).toBe(false);
    // What only looks like a drawing is text: in a line with something before it, or after a backslash.
    for (const before of ['a', ' ', '\\', '* ']) {
      expect(fitsAnswer(`${before}${drawing(MAX_WRITING_LENGTH - before.length)}`, 'writing')).toBe(true);
      expect(fitsAnswer(`${before}${drawing(MAX_WRITING_LENGTH)}`, 'writing')).toBe(false);
    }
    // In any other slot it is what it is: text as long as the slot takes.
    expect(fitsAnswer(drawing(501))).toBe(false);
  });
});

describe('countWords', () => {
  it.each([
    ['', 0],
    ['  \n ', 0],
    ['Ala ma kota.', 3],
    ['  Ala\tma\n\nkota  ', 3],
    // A dash, a sum's sign or a bullet is no word; a number is one, and so are words with a hyphen or an apostrophe.
    ['- Tak - powiedział. 2 + 3 = 5', 5],
    ["biało-czerwony don't 3,14", 3],
    ['żółć Łódź', 2],
  ])('of %j is %i', (text, words) => {
    expect(countWords(text)).toBe(words);
  });
});

describe('directionOf', () => {
  it('derives direction from language and script', () => {
    expect(directionOf('he-IL')).toBe('rtl');
    expect(directionOf('pl')).toBe('ltr');
    expect(directionOf('uk')).toBe('ltr');
    expect(directionOf('ku-Latn')).toBe('ltr');
    expect(LANGUAGE_TAG_PATTERN.test('pl-PL')).toBe(true);
    expect(LANGUAGE_TAG_PATTERN.test('polish!')).toBe(false);
  });
});

describe('guards', () => {
  it('accepts only string answers', () => {
    expect(isAnswers({ k1: 'ssak', k2: '' })).toBe(true);
    expect(isAnswers({ k1: 1 })).toBe(false);
    expect(isAnswers(['x'])).toBe(false);
    expect(isAnswers(null)).toBe(false);
    const many = Object.fromEntries(Array.from({ length: MAX_ANSWER_COUNT + 1 }, (_, i) => [`k${i}`, 'x']));
    expect(isAnswers(many)).toBe(false);
  });

  it('validates policies', () => {
    expect(isAttemptPolicy(PRACTICE_POLICY)).toBe(true);
    expect(isAttemptPolicy(TEST_POLICY)).toBe(true);
    expect(isAttemptPolicy({ ...TEST_POLICY, passMark: 2 })).toBe(false);
    expect(isAttemptPolicy({ ...TEST_POLICY, deadline: 'soon' })).toBe(false);
    expect(isAttemptPolicy({ ...PRACTICE_POLICY, hints: 'yes' })).toBe(false);
    expect(isAttemptPolicy({ ...PRACTICE_POLICY, checkScope: 'page' })).toBe(false);
    expect(isAttemptPolicy({ ...PRACTICE_POLICY, feedback: 'always' })).toBe(false);
    expect(isAttemptPolicy({ ...PRACTICE_POLICY, explanations: null })).toBe(false);
    expect(isAttemptPolicy({ ...TEST_POLICY, rubrics: 'submit' })).toBe(true);
    expect(isAttemptPolicy({ ...TEST_POLICY, rubrics: true })).toBe(false);
  });

  it('accepts policies written before the help fields, with the defaults of their mode', () => {
    const { hints, checkScope, feedback, explanations, rubrics, ...old } = PRACTICE_POLICY;
    expect(isAttemptPolicy(old)).toBe(true);
    expect(helpPolicy(old as AttemptPolicy)).toEqual({ hints, checkScope, feedback, explanations, rubrics });
    const test: AttemptPolicy = { ...old, mode: 'test', maxChecks: 0 };
    expect(helpPolicy(test)).toEqual({
      hints: false,
      checkScope: 'exercise',
      feedback: 'submit',
      explanations: 'submit',
      rubrics: 'submit',
    });
  });

  it('brings rubrics with the answers of a test, or when its policy says so by itself', () => {
    expect(helpPolicy(TEST_POLICY).rubrics).toBe('never');
    expect(helpPolicy({ ...TEST_POLICY, reveal: 'answers' }).rubrics).toBe('submit');
    expect(helpPolicy({ ...TEST_POLICY, rubrics: 'submit' }).rubrics).toBe('submit');
    expect(helpPolicy({ ...PRACTICE_POLICY, rubrics: 'never' }).rubrics).toBe('never');
  });

  it('offers hints and checks of one interaction in practice only, and switches turn help off', () => {
    expect(helpPolicy({ ...TEST_POLICY, hints: true, checkScope: 'interaction' })).toMatchObject({
      hints: false,
      checkScope: 'exercise',
    });
    const off: AttemptPolicy = {
      ...PRACTICE_POLICY,
      hints: false,
      feedback: 'never',
      explanations: 'submit',
    };
    expect(helpPolicy(off)).toEqual({
      hints: false,
      checkScope: 'interaction',
      feedback: 'never',
      explanations: 'submit',
      rubrics: 'check',
    });
  });

  it('validates snapshots', () => {
    const snap = {
      format: 1,
      viewHash: null,
      answers: {},
      page: 0,
      checks: 0,
      submitted: false,
      ui: {},
      savedAt: '2026-10-29T08:00:00Z',
    };
    expect(isSnapshot(snap)).toBe(true);
    expect(isSnapshot({ ...snap, page: -1 })).toBe(false);
    expect(isSnapshot({ ...snap, format: 2 })).toBe(false);
    expect(isSnapshot({ ...snap, scratchpad: 'a drawing' })).toBe(true);
    expect(isSnapshot({ ...snap, scratchpad: 7 })).toBe(false);
    expect(isSnapshot({ ...snap, scratchpad: null })).toBe(false);
    expect(isSnapshot({ ...snap, scratchpads: { 0: 'a drawing', 12: 'another' } })).toBe(true);
    for (const scratchpads of [null, 'a drawing', ['a drawing'], { 0: 7 }]) {
      expect(isSnapshot({ ...snap, scratchpads })).toBe(false);
    }
    expect([isSnapshot({ ...snap, seed: 'one' }), isSnapshot({ ...snap, seed: null })]).toEqual([true, true]);
    expect(isSnapshot({ ...snap, seed: 7 })).toBe(false);
  });
});

describe('manifest helpers', () => {
  it('puts common attributes first and adds scoring only for graded types', () => {
    const base = {
      tag: 'x-demo',
      version: 1,
      display: 'block',
      children: [],
      slotKinds: [],
      issues: [],
      messages: 'x.demo',
      a11y: { pattern: 'group', keys: [] },
      cssParts: [],
      variants: null,
      attributes: [{ name: 'size', type: 'integer', visibility: 'public' }],
    } as const;
    const graded: ComponentManifest = {
      ...base,
      graded: true,
      scoring: { default: 'all', modes: { all: 'all-correct' } },
    };
    const ungraded: ComponentManifest = { ...base, graded: false, scoring: null };
    expect(allAttributes(graded).map((a) => a.name)).toEqual([
      'id',
      'v',
      'style-template',
      'scoring',
      'points',
      'size',
    ]);
    expect(allAttributes(ungraded).map((a) => a.name)).toEqual(['id', 'v', 'style-template', 'size']);

    const varied: ComponentManifest = {
      ...ungraded,
      variants: { default: 'list', values: ['list', 'cards'] },
    };
    expect(allAttributes(varied).map((a) => a.name)).toEqual([
      'id',
      'v',
      'style-template',
      'variant',
      'size',
    ]);
    expect(allAttributes(varied).find((a) => a.name === 'variant')).toEqual({
      name: 'variant',
      type: 'enum',
      visibility: 'public',
      values: ['list', 'cards'],
      default: 'list',
    });
  });

  it('reads a list of values as HTML does: words between spaces, each once', () => {
    expect(tokensOf(' draw\n text  draw ')).toEqual(['draw', 'text']);
    expect([tokensOf(''), tokensOf('  '), tokensOf(null), tokensOf(undefined)]).toEqual([[], [], [], []]);
  });

  it('lets types share a child tag only with the same attributes and visibility', () => {
    const id: AttributeSpec = { name: 'id', type: 'id', visibility: 'public', required: true };
    const child: ChildSpec = {
      tag: 'x-item',
      visibility: 'public',
      content: 'inline',
      min: 1,
      max: null,
      attributes: [id, { name: 'correct', type: 'boolean', visibility: 'private' }],
    };
    const owner = (tag: string, spec: ChildSpec): ComponentManifest => ({
      tag,
      version: 1,
      display: 'block',
      graded: false,
      attributes: [],
      children: [spec],
      scoring: null,
      variants: null,
      slotKinds: [],
      issues: [],
      messages: tag,
      a11y: { pattern: 'group', keys: [] },
      cssParts: [],
    });
    // Counts and content may differ (a select's options are plain text); attribute and key order do not matter.
    const same: ChildSpec = {
      ...child,
      content: 'text',
      min: 0,
      max: 3,
      attributes: [
        { visibility: 'private', type: 'boolean', name: 'correct' },
        { required: true, visibility: 'public', type: 'id', name: 'id' },
      ],
    };
    expect(sameChildSpec(child, same)).toBe(true);
    expect(childTagConflict([owner('x-a', child), owner('x-b', same)])).toBeNull();

    for (const other of [
      { ...child, visibility: 'private' },
      { ...child, attributes: [id] },
      { ...child, attributes: [id, { name: 'correct', type: 'string', visibility: 'private' }] },
    ] satisfies ChildSpec[]) {
      expect(sameChildSpec(child, other), JSON.stringify(other)).toBe(false);
      expect(childTagConflict([owner('x-a', child), owner('x-b', other)])).toEqual({
        tag: 'x-item',
        components: ['x-a', 'x-b'],
      });
    }
    expect(
      childTagConflict([owner('x-a', child), owner('x-b', { ...child, tag: 'x-other', attributes: [] })]),
    ).toBeNull();
  });

  it('accepts kebab-case style template names of 1 to 40 characters', () => {
    for (const name of ['a', 'notebook', 'night-sky', 'x2', 'a'.repeat(40)]) {
      expect(STYLE_TEMPLATE_NAME.test(name), name).toBe(true);
    }
    for (const name of ['', 'Notebook', '2x', '-a', 'a-', 'a--b', 'a_b', 'a b', 'a'.repeat(41)]) {
      expect(STYLE_TEMPLATE_NAME.test(name), name).toBe(false);
    }
  });

  it('recognises the shape of a style template, for hosts without type checking', () => {
    const template = {
      name: 'paper',
      version: 1,
      scopes: ['document', 'component'],
      components: ['x-pick'],
      messages: 'x.style.paper',
      tokens: { 'radius-m': '3px' },
      light: { accent: '#123456' },
      parts: { 'x-pick': { item: { 'box-shadow': 'none' } } },
    };
    expect(isStyleTemplate(template)).toBe(true);
    expect(isStyleTemplate({ ...template, components: undefined, parts: undefined })).toBe(true);
    for (const broken of [
      null,
      { ...template, name: 'Paper' },
      { ...template, version: 0 },
      { ...template, scopes: undefined },
      { ...template, scopes: [] },
      { ...template, scopes: ['page'] },
      { ...template, scopes: ['document', 'document'] },
      { ...template, components: 'x-pick' },
      { ...template, messages: undefined },
      { ...template, tokens: { accent: 7 } },
      { ...template, dark: ['#000000'] },
      { ...template, parts: { 'x-pick': { item: { gap: 1 } } } },
    ]) {
      expect(isStyleTemplate(broken), JSON.stringify(broken)).toBe(false);
    }
  });

  it('computes group maxima per rule', () => {
    expect(groupMax('all-correct', 2, 5)).toBe(2);
    expect(groupMax('per-slot', 2, 5)).toBe(10);
    expect(groupMax('proportional', 2, 5)).toBe(2);
  });

  it('counts the items of a group: its slots, unless it says otherwise', () => {
    const slots = ['a1', 'a2', 'b1'];
    expect(itemCount({ slots })).toBe(3);
    const items = [
      { id: 'a', slots: ['a1', 'a2'] },
      { id: 'b', slots: ['b1'] },
    ];
    expect(itemCount({ slots, items })).toBe(2);
  });
});
