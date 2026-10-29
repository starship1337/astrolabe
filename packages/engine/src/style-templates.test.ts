/** Style templates (`style-template` on the document and on components) and variants, as the engine sees them. */
import {
  type ComponentDefinition,
  type ComponentManifest,
  EngineIssue,
  type Issue,
  type StyleTemplate,
} from '@astrolabe/core';
import { describe, expect, it } from 'vitest';
import { createEngine } from './engine.js';
import * as kit from './kit/index.js';

const SECRET = 'a-test-secret-of-32-characters!!';

/** A block component with two presentation variants and one flag slot per item. */
const listManifest: ComponentManifest = {
  tag: 'x-list',
  version: 1,
  display: 'block',
  graded: true,
  attributes: [],
  children: [
    {
      tag: 'x-item',
      visibility: 'public',
      content: 'inline',
      min: 1,
      max: 4,
      attributes: [
        { name: 'id', type: 'id', visibility: 'public', required: true },
        { name: 'right', type: 'boolean', visibility: 'private' },
      ],
    },
  ],
  scoring: { default: 'all', modes: { all: 'all-correct' } },
  variants: { default: 'list', values: ['list', 'cards'] },
  slotKinds: ['flag'],
  issues: [],
  messages: 'x.list',
  a11y: { pattern: 'group', keys: [] },
  cssParts: ['item'],
};
const list: ComponentDefinition = {
  manifest: listManifest,
  validate() {},
  slots: (el, ctx) =>
    kit.children(el, 'x-item').map((item) => ({
      id: ctx.opaque(kit.stringAttr(item, 'id') ?? ''),
      kind: 'flag',
      key: { correct: kit.boolAttr(item, 'right') },
    })),
  toView: (el, ctx) => kit.publicView(el, listManifest, ctx),
};
const other: ComponentDefinition = {
  ...list,
  manifest: { ...listManifest, tag: 'x-other', variants: null, messages: 'x.other' },
  toView: (el, ctx) => kit.publicView(el, { ...listManifest, tag: 'x-other', variants: null }, ctx),
};

const template = (name: string, extra: Partial<StyleTemplate> = {}): StyleTemplate => ({
  name,
  version: 1,
  scopes: ['document', 'component'],
  messages: `x.style.${name}`,
  ...extra,
});
const templates: readonly StyleTemplate[] = [
  template('paper'),
  template('page-only', { scopes: ['document'] }),
  template('piece-only', { scopes: ['component'] }),
  template('lists-only', { scopes: ['component'], components: ['x-list'] }),
];
const engine = createEngine({ components: [list, other], secret: SECRET, styleTemplates: templates });

const ITEMS = '<x-item id="a" right>A</x-item><x-item id="b">B</x-item>';
const doc = (attrs: string, components: string) => `<astl-doc lang="en"${attrs}>${components}</astl-doc>`;
const listOf = (attrs = '') => `<x-list id="q1"${attrs}>${ITEMS}</x-list>`;

const codes = (issues: readonly Issue[]) => issues.map((i) => [i.code, i.severity, i.params, i.at.path]);

describe('createEngine with style templates', () => {
  it('refuses a template registered twice and names that are not kebab-case', () => {
    expect(() =>
      createEngine({ components: [], secret: SECRET, styleTemplates: [template('a'), template('a')] }),
    ).toThrow(/registered twice/);
    expect(() =>
      createEngine({ components: [], secret: SECRET, styleTemplates: [template('Paper')] }),
    ).toThrow(/kebab-case/);
  });

  it('refuses a template without scopes at start-up, so validation never trips over it', () => {
    const untyped = { name: 'loose', version: 1, messages: 'x.style.loose' } as unknown as StyleTemplate;
    expect(() => createEngine({ components: [list], secret: SECRET, styleTemplates: [untyped] })).toThrow(
      /needs a version, scopes/,
    );
  });

  it('refuses manifests whose variants are empty, repeated, not kebab-case or miss their default', () => {
    const withVariants = (variants: ComponentManifest['variants']) => ({
      ...list,
      manifest: { ...listManifest, variants },
    });
    for (const variants of [
      { default: 'list', values: [] },
      { default: 'list', values: ['list', 'list'] },
      { default: 'list', values: ['list', 'Cards'] },
      { default: 'grid', values: ['list', 'cards'] },
    ]) {
      expect(() => createEngine({ components: [withVariants(variants)], secret: SECRET })).toThrow(/variant/);
    }
  });
});

describe('style-template', () => {
  it('accepts a registered template on the document and on a component, and keeps both in the view', async () => {
    const source = doc(' style-template="paper"', listOf(' style-template="lists-only"'));
    expect(engine.validate(source)).toEqual({ ok: true, issues: [] });
    const result = await engine.compile(source);
    if (!result.ok) throw new Error('compile failed');
    expect(result.view).toMatch(/^<astl-doc format="1" lang="en" dir="ltr" style-template="paper">/);
    expect(result.view).toMatch(/<x-list id="k[a-z2-7]{16}" v="1" style-template="lists-only">/);
  });

  it('warns about a name that is not registered, and keeps it in the view', async () => {
    const source = doc(' style-template="sparkly"', listOf(' style-template="glitter"'));
    const report = engine.validate(source);
    expect(report.ok).toBe(true);
    expect(codes(report.issues)).toEqual([
      ['STYLE_TEMPLATE_UNKNOWN', 'warning', { name: 'sparkly', tag: 'astl-doc' }, 'astl-doc'],
      ['STYLE_TEMPLATE_UNKNOWN', 'warning', { name: 'glitter', tag: 'x-list' }, 'astl-doc > x-list#q1'],
    ]);
    const result = await engine.compile(source);
    if (!result.ok) throw new Error('compile failed');
    expect(result.view).toContain('style-template="sparkly"');
    expect(result.view).toContain('style-template="glitter"');
  });

  it('warns about a template used at a scope or on a tag it is not made for', () => {
    const at = (source: string) =>
      engine
        .validate(source)
        .issues.filter((i) => i.code === EngineIssue.STYLE_TEMPLATE_UNKNOWN)
        .map((i) => i.params);
    expect(at(doc(' style-template="piece-only"', listOf()))).toEqual([
      { name: 'piece-only', tag: 'astl-doc' },
    ]);
    expect(at(doc('', listOf(' style-template="page-only"')))).toEqual([
      { name: 'page-only', tag: 'x-list' },
    ]);
    const onOther = `<x-other id="q2" style-template="lists-only">${ITEMS}</x-other>`;
    expect(at(doc('', `${listOf(' style-template="lists-only"')}${onOther}`))).toEqual([
      { name: 'lists-only', tag: 'x-other' },
    ]);
    expect(at(doc(' style-template="page-only"', listOf(' style-template="piece-only"')))).toEqual([]);
  });

  it('warns about every name without templates registered, and describes it in English and Polish', () => {
    const plain = createEngine({ components: [list], secret: SECRET });
    const [issue] = plain.validate(doc(' style-template="paper"', listOf())).issues;
    if (issue === undefined) throw new Error('no issue');
    expect(issue).toMatchObject({ code: 'STYLE_TEMPLATE_UNKNOWN', namespace: 'astl.engine' });
    expect(plain.describe(issue, 'en')).toBe(
      'Style template “paper” cannot be used on element astl-doc: it is not registered, or not made for this element, so it is ignored.',
    );
    expect(plain.describe(issue, 'pl')).toBe(
      'Szablonu stylu „paper” nie można użyć w elemencie astl-doc: nie jest zarejestrowany albo nie jest przeznaczony dla tego elementu, więc zostanie pominięty.',
    );
  });
});

describe('variant', () => {
  it('rejects a value outside the manifest with ATTRIBUTE_INVALID that lists the allowed values', () => {
    const report = engine.validate(doc('', listOf(' variant="fancy"')));
    expect(report.ok).toBe(false);
    expect(codes(report.issues)).toEqual([
      [
        'ATTRIBUTE_INVALID',
        'error',
        { tag: 'x-list', attribute: 'variant', value: 'fancy', type: 'enum', values: 'list, cards' },
        'astl-doc > x-list#q1',
      ],
    ]);
    const [issue] = report.issues;
    if (issue === undefined) throw new Error('no issue');
    expect(engine.describe(issue, 'en')).toBe(
      'Attribute variant on element x-list has an invalid value: “fancy”. Use one of: list, cards.',
    );
    expect(engine.describe(issue, 'pl')).toBe(
      'Atrybut variant w elemencie x-list ma niepoprawną wartość: „fancy”. Użyj jednej z wartości: list, cards.',
    );
  });

  it('lists the allowed directions too, and nothing for attributes without a list', () => {
    const [dir] = engine.validate(doc(' dir="up"', listOf())).issues;
    expect(dir?.params).toMatchObject({ type: 'enum', values: 'ltr, rtl' });
    if (dir === undefined) throw new Error('no issue');
    expect(engine.describe(dir, 'en')).toBe(
      'Attribute dir on element astl-doc has an invalid value: “up”. Use one of: ltr, rtl.',
    );
    const [version] = engine.validate(doc('', listOf(' v="zero"'))).issues;
    if (version === undefined) throw new Error('no issue');
    expect(version.params).toMatchObject({ type: 'integer', values: '' });
    expect(engine.describe(version, 'en')).toBe(
      'Attribute v on element x-list has an invalid value: “zero”.',
    );
  });

  it('keeps a valid variant in the view and grades every variant the same', async () => {
    const base = await engine.compile(doc('', listOf()));
    if (!base.ok) throw new Error('compile failed');
    expect(base.view).not.toContain('variant=');
    for (const value of listManifest.variants?.values ?? []) {
      const result = await engine.compile(doc('', listOf(` variant="${value}"`)));
      if (!result.ok) throw new Error(`compile failed for ${value}`);
      expect(result.view).toContain(`variant="${value}"`);
      expect(result.view.replace(` variant="${value}"`, '')).toBe(base.view);
      expect(result.key.slots).toEqual(base.key.slots);
      expect(result.key.groups).toEqual(base.key.groups);
      const [a, b] = Object.keys(result.key.slots);
      for (const answers of [{}, { [a ?? '']: 'true' }, { [b ?? '']: 'true' }]) {
        expect(engine.grade(result.key, answers)).toEqual(engine.grade(base.key, answers));
      }
    }
  });
});
