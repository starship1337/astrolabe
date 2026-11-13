import { describe, expect, it } from 'vitest';
import {
  fitsAnswer,
  isAnswers,
  MAX_ANSWER_COUNT,
  MAX_ANSWER_LENGTH,
  MAX_OPEN_ANSWER_LENGTH,
  maxAnswerLength,
} from './answers.js';
import { directionOf, isOpaqueId, isSourceId, LANGUAGE_TAG_PATTERN } from './format.js';
import { feedbackVariant, helpAttributes, readHelp } from './help.js';
import {
  type AttributeSpec,
  allAttributes,
  type ChildSpec,
  type ComponentManifest,
  childTagConflict,
  sameChildSpec,
} from './manifest.js';
import {
  type AttemptPolicy,
  helpPolicy,
  helpShown,
  isAttemptPolicy,
  PRACTICE_POLICY,
  TEST_POLICY,
} from './policy.js';
import { groupMax } from './scoring.js';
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
  it('are per slot kind: 2000 for open slots, 500 for the others', () => {
    expect([maxAnswerLength('open'), maxAnswerLength('text'), maxAnswerLength(undefined)]).toEqual([
      MAX_OPEN_ANSWER_LENGTH,
      MAX_ANSWER_LENGTH,
      MAX_ANSWER_LENGTH,
    ]);
    expect([MAX_OPEN_ANSWER_LENGTH, MAX_ANSWER_LENGTH]).toEqual([2000, 500]);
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
  });

  it('accepts policies written before the help fields, with the defaults of their mode', () => {
    const { hints, checkScope, feedback, explanations, ...old } = PRACTICE_POLICY;
    expect(isAttemptPolicy(old)).toBe(true);
    expect(helpPolicy(old as AttemptPolicy)).toEqual({ hints, checkScope, feedback, explanations });
    const test: AttemptPolicy = { ...old, mode: 'test', maxChecks: 0 };
    expect(helpPolicy(test)).toEqual({
      hints: false,
      checkScope: 'exercise',
      feedback: 'submit',
      explanations: 'submit',
    });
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
    });
  });

  it('shows feedback and explanations after a check as the policy says, at the hand-in only with the answers', () => {
    expect(helpShown(PRACTICE_POLICY, 'check')).toEqual({ feedback: true, explanations: true });
    expect(helpShown(PRACTICE_POLICY, 'submit')).toEqual({ feedback: true, explanations: true });
    expect(helpShown(TEST_POLICY, 'check')).toEqual({ feedback: false, explanations: false });
    expect(helpShown(TEST_POLICY, 'submit')).toEqual({ feedback: false, explanations: false });
    const revealing: AttemptPolicy = { ...TEST_POLICY, reveal: 'answers' };
    expect(helpShown(revealing, 'submit')).toEqual({ feedback: true, explanations: true });
    expect(helpShown({ ...revealing, explanations: 'never' }, 'submit')).toEqual({
      feedback: true,
      explanations: false,
    });
    expect(helpShown({ ...PRACTICE_POLICY, reveal: 'score' }, 'submit')).toEqual({
      feedback: false,
      explanations: false,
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
});

describe('help in views', () => {
  it('writes and reads what a view says about help, never more', () => {
    const help = { hints: [0, 0.25], explanation: true, feedback: ['correct', 'omitted'] as const };
    const attrs = helpAttributes(help);
    expect(attrs).toEqual({ hints: '0 0.25', explanation: '', feedback: 'correct omitted' });
    expect(readHelp((name) => attrs[name] ?? null)).toEqual(help);
    expect(helpAttributes({ hints: [], explanation: false, feedback: [] })).toEqual({});
    expect(readHelp(() => null)).toBeNull();
  });

  it('leaves out costs and variants a view cannot hold', () => {
    const attrs: Record<string, string> = { hints: '0.5 2 -1 x 1', feedback: 'wrong partial' };
    expect(readHelp((name) => attrs[name] ?? null)).toEqual({
      hints: [0.5, 1],
      explanation: false,
      feedback: ['partial'],
    });
  });

  it('maps each verdict to its feedback variant', () => {
    expect(['correct', 'partial', 'incorrect', 'empty'].map((v) => feedbackVariant(v as 'empty'))).toEqual([
      'correct',
      'partial',
      'incorrect',
      'omitted',
    ]);
  });
});
