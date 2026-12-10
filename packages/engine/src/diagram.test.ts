/**
 * The diagram (`<astl-diagram>`, `<astl-node>`) as the engine reads it: where it may stand, its shapes and what each
 * takes, the nodes' parents and the reading order a view keeps, and the seed made from its id. How each shape looks is
 * in its fixtures; here, what a golden cannot say.
 */
import { type ComponentDefinition, type ComponentManifest, EngineIssue, MAX_DIAGRAM_NODES } from '@astl/core';
import { describe, expect, it } from 'vitest';
import { createEngine } from './engine.js';
import * as kit from './kit/index.js';

/** A gap in text (`x-blank`) and a block component (`x-essay`, ungraded). */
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
const essayManifest: ComponentManifest = {
  tag: 'x-essay',
  version: 1,
  display: 'block',
  graded: false,
  attributes: [],
  children: [],
  scoring: null,
  variants: null,
  slotKinds: [],
  issues: [],
  messages: 'test.essay',
  a11y: { pattern: 'none', keys: [] },
  cssParts: [],
};
const essay: ComponentDefinition = {
  manifest: essayManifest,
  validate: () => undefined,
  toView: (el, ctx) => kit.publicView(el, essayManifest, ctx),
  slots: () => [],
};

const engine = createEngine({ components: [blank, essay], secret: 'diagram-test-secret-0123456789' });

const GAP = '<x-blank id="g1" answer="flooded"></x-blank>';
/** A document needs a question: one after the content under test. */
const doc = (body: string) =>
  `<astl-doc lang="en">${body}<p><x-blank id="g0" answer="river"></x-blank></p></astl-doc>`;
const issues = (source: string) => engine.validate(source).issues;
const codes = (source: string) => issues(source).map((i) => i.code);

async function view(source: string): Promise<string> {
  const result = await engine.compile(source);
  if (!result.ok) throw new Error(JSON.stringify(result.issues));
  return result.view;
}

/** The nodes of a view in order: each one's level (or null) and its text. */
function nodesOf(written: string): (readonly [string | null, string])[] {
  return [...written.matchAll(/<astl-node([^>]*)>(.*?)<\/astl-node>/g)].map(([, attrs = '', text = '']) => [
    /level="(\d+)"/.exec(attrs)?.[1] ?? null,
    text.replace(/<[^>]+>/g, ''),
  ]);
}

const tree = (shape: string, nodes: string) =>
  doc(`<astl-diagram id="d1" shape="${shape}">${nodes}</astl-diagram>`);

describe('a diagram', () => {
  it('Given a chain whose last node holds a gap, Then the view keeps its shape, nodes and look, and the gap grades as on a page', async () => {
    const source = tree(
      'chain',
      '<astl-node id="cause" palette="1"><strong>Cause</strong> Rain for days</astl-node>' +
        '<astl-node palette="2"><strong>Event</strong> The river rises</astl-node>' +
        `<astl-node palette="5"><strong>Effect</strong> Fields ${GAP}</astl-node>`,
    );
    expect(codes(source)).toEqual([]);
    const written = await view(source);
    expect(written).toMatch(/<astl-diagram shape="chain" seed="\d+">/);
    expect(nodesOf(written).map(([, text]) => text)).toEqual([
      'Cause Rain for days',
      'Event The river rises',
      'Effect Fields ',
    ]);
    expect(written).toContain('<astl-node palette="1">');
    expect(written).not.toContain('cause');
    expect(written).not.toContain('flooded');
    const result = await engine.compile(source);
    if (!result.ok) throw new Error('not compiled');
    expect(Object.keys(result.key.slots)).toHaveLength(2);
  });

  it('Given its id, Then the view holds a seed made from it with the secret, the same at every compile, never the id', async () => {
    const source = tree('cycle', '<astl-node>A</astl-node><astl-node>B</astl-node><astl-node>C</astl-node>');
    const seed = (written: string) => /seed="(\d+)"/.exec(written)?.[1];
    const first = seed(await view(source));
    expect(first).toBeDefined();
    expect(seed(await view(source))).toBe(first);
    const other = createEngine({ components: [blank, essay], secret: 'another-secret-0123456789abcdef' });
    const result = await other.compile(source);
    if (!result.ok) throw new Error('not compiled');
    expect(seed(result.view)).not.toBe(first);
    expect(await view(source)).not.toContain('d1');
    // A seed in the source goes: the view's is the compile's.
    const written = await view(source.replace('id="d1"', 'id="d1" seed="7"'));
    expect(seed(written)).toBe(first);
  });

  it('Given a tree, Then the view holds its nodes from the root, depth first, siblings in source order, with levels and no ids or parents', async () => {
    const source = tree(
      'tree',
      '<astl-node id="rocks">Rocks</astl-node>' +
        '<astl-node id="igneous">igneous</astl-node>' +
        '<astl-node id="sedimentary">sedimentary</astl-node>' +
        '<astl-node parent="igneous">granite</astl-node>' +
        '<astl-node parent="sedimentary">limestone</astl-node>' +
        '<astl-node parent="igneous">basalt</astl-node>',
    );
    expect(codes(source)).toEqual([]);
    const written = await view(source);
    expect(nodesOf(written)).toEqual([
      ['0', 'Rocks'],
      ['1', 'igneous'],
      ['2', 'granite'],
      ['2', 'basalt'],
      ['1', 'sedimentary'],
      ['2', 'limestone'],
    ]);
    expect(written).not.toContain('parent=');
    expect(written).not.toContain('igneous"');
  });

  it('Given a mind map, Then its centre comes first and its branches after it, each with its sub-branches', async () => {
    const source = tree(
      'mindmap',
      '<astl-node>Water</astl-node>' +
        '<astl-node id="states">states</astl-node>' +
        '<astl-node id="uses">uses</astl-node>' +
        '<astl-node parent="uses">drinking</astl-node>' +
        '<astl-node parent="states">ice</astl-node>',
    );
    expect(codes(source)).toEqual([]);
    expect(nodesOf(await view(source))).toEqual([
      ['0', 'Water'],
      ['1', 'states'],
      ['2', 'ice'],
      ['1', 'uses'],
      ['2', 'drinking'],
    ]);
  });

  it('Given a mind map node with a sentence, Then a warning asks for words; a tree takes it', () => {
    const long = 'Water covers most of the surface of the Earth, in seas and oceans';
    const nodes = `<astl-node>Water</astl-node><astl-node>${long}</astl-node>`;
    const found = issues(tree('mindmap', nodes)).filter((i) => i.code === EngineIssue.DIAGRAM_NODE_LONG);
    expect(found).toHaveLength(1);
    expect(found[0]?.severity).toBe('warning');
    expect(found[0]?.params).toEqual({ max: 60 });
    expect(codes(tree('tree', nodes))).toEqual([]);
  });

  it('Given a T-chart, Then each head comes with the nodes that name it, column by column', async () => {
    const source = tree(
      'tchart',
      '<astl-node id="pro">Pros</astl-node>' +
        '<astl-node id="con">Cons</astl-node>' +
        '<astl-node parent="con">distracts</astl-node>' +
        '<astl-node parent="pro">quick to check</astl-node>' +
        '<astl-node parent="pro">a calculator</astl-node>',
    );
    expect(codes(source)).toEqual([]);
    expect(nodesOf(await view(source))).toEqual([
      ['0', 'Pros'],
      ['1', 'quick to check'],
      ['1', 'a calculator'],
      ['0', 'Cons'],
      ['1', 'distracts'],
    ]);
  });

  it('Given a T-chart of three heads, or a node hanging on an item, Then DIAGRAM_TCHART_INVALID', () => {
    expect(
      codes(tree('tchart', '<astl-node>A</astl-node><astl-node>B</astl-node><astl-node>C</astl-node>')),
    ).toEqual([EngineIssue.DIAGRAM_TCHART_INVALID]);
    expect(
      codes(
        tree(
          'tchart',
          '<astl-node id="a">A</astl-node><astl-node>B</astl-node>' +
            '<astl-node id="x" parent="a">x</astl-node><astl-node parent="x">y</astl-node>',
        ),
      ),
    ).toEqual([EngineIssue.DIAGRAM_TCHART_INVALID]);
  });

  it('Given a parent that names no node, or the node itself, Then DIAGRAM_PARENT_UNKNOWN at that node', () => {
    const found = issues(
      tree('tree', '<astl-node>Root</astl-node><astl-node id="n2" parent="nowhere">x</astl-node>'),
    );
    expect(found.map((i) => [i.code, i.params, i.at.element])).toEqual([
      [EngineIssue.DIAGRAM_PARENT_UNKNOWN, { parent: 'nowhere' }, 'n2'],
    ]);
    expect(
      codes(tree('mindmap', '<astl-node>Root</astl-node><astl-node id="me" parent="me">x</astl-node>')),
    ).toEqual([EngineIssue.DIAGRAM_PARENT_UNKNOWN]);
  });

  it('Given two nodes whose parents name each other, Then one DIAGRAM_PARENT_LOOP; the root with a parent is a loop too', () => {
    expect(
      codes(
        tree(
          'tree',
          '<astl-node>Root</astl-node><astl-node id="a" parent="b">a</astl-node><astl-node id="b" parent="a">b</astl-node>',
        ),
      ),
    ).toEqual([EngineIssue.DIAGRAM_PARENT_LOOP]);
    expect(
      codes(tree('mindmap', '<astl-node id="r" parent="k">Root</astl-node><astl-node id="k">k</astl-node>')),
    ).toEqual([EngineIssue.DIAGRAM_PARENT_LOOP]);
  });

  it('Given four levels below the root, Then DIAGRAM_TOO_DEEP; three are fine', () => {
    const levels = (n: number) =>
      '<astl-node id="l0">0</astl-node>' +
      Array.from(
        { length: n },
        (_, i) => `<astl-node id="l${i + 1}" parent="l${i}">${i + 1}</astl-node>`,
      ).join('');
    expect(codes(tree('tree', levels(3)))).toEqual([]);
    const found = issues(tree('mindmap', levels(4)));
    expect(found.map((i) => [i.code, i.params])).toEqual([
      [EngineIssue.DIAGRAM_TOO_DEEP, { shape: 'mindmap', max: 3 }],
    ]);
  });

  it('Given too few nodes for the shape, or too many, Then DIAGRAM_TOO_FEW_NODES or DIAGRAM_TOO_MANY_NODES', () => {
    const found = issues(tree('cycle', '<astl-node>A</astl-node><astl-node>B</astl-node>'));
    expect(found.map((i) => [i.code, i.params])).toEqual([
      [EngineIssue.DIAGRAM_TOO_FEW_NODES, { shape: 'cycle', min: 3, count: 2 }],
    ]);
    expect(codes(tree('chain', '<astl-node>A</astl-node>'))).toEqual([EngineIssue.DIAGRAM_TOO_FEW_NODES]);
    expect(codes(tree('radial', '<astl-node>A</astl-node><astl-node>B</astl-node>'))).toEqual([
      EngineIssue.DIAGRAM_TOO_FEW_NODES,
    ]);
    const many = Array.from({ length: MAX_DIAGRAM_NODES + 1 }, (_, i) => `<astl-node>${i}</astl-node>`).join(
      '',
    );
    expect(issues(tree('chain', many)).map((i) => [i.code, i.params])).toEqual([
      [EngineIssue.DIAGRAM_TOO_MANY_NODES, { max: 40, count: 41 }],
    ]);
  });

  it('Given a chain, a cycle or a radial diagram, Then parents are left aside: no issue, no level, no parent in the view', async () => {
    for (const shape of ['chain', 'cycle', 'radial']) {
      const source = tree(
        shape,
        '<astl-node id="a">A</astl-node><astl-node parent="a">B</astl-node><astl-node parent="nowhere">C</astl-node>',
      );
      expect(codes(source)).toEqual([]);
      const written = await view(source);
      expect(nodesOf(written)).toEqual([
        [null, 'A'],
        [null, 'B'],
        [null, 'C'],
      ]);
      expect(written).not.toContain('parent=');
    }
  });

  it('Given no shape, an unknown shape or variant, or no id, Then the issue names the attribute', () => {
    const nodes = '<astl-node>A</astl-node><astl-node>B</astl-node><astl-node>C</astl-node>';
    expect(
      issues(doc(`<astl-diagram id="d">${nodes}</astl-diagram>`)).map((i) => [i.code, i.params]),
    ).toEqual([[EngineIssue.ATTRIBUTE_REQUIRED, { tag: 'astl-diagram', attribute: 'shape' }]]);
    expect(codes(doc(`<astl-diagram id="d" shape="flow">${nodes}</astl-diagram>`))).toEqual([
      EngineIssue.ATTRIBUTE_INVALID,
    ]);
    expect(codes(doc(`<astl-diagram id="d" shape="cycle" variant="chalk">${nodes}</astl-diagram>`))).toEqual([
      EngineIssue.ATTRIBUTE_INVALID,
    ]);
    expect(codes(doc(`<astl-diagram shape="cycle">${nodes}</astl-diagram>`))).toEqual([
      EngineIssue.ID_MISSING,
    ]);
    expect(
      codes(
        doc(`<astl-diagram id="d" shape="cycle"><astl-node palette="9">A</astl-node>${nodes}</astl-diagram>`),
      ),
    ).toEqual([EngineIssue.ATTRIBUTE_INVALID]);
  });

  it('Given a diagram in a frame, a column or a task, Then it is in place; in a component, a node, a cell or a paragraph it is not', () => {
    const d = (id: string) =>
      `<astl-diagram id="${id}" shape="chain"><astl-node>A</astl-node><astl-node>B</astl-node></astl-diagram>`;
    expect(codes(doc(`<astl-box>${d('a')}</astl-box>`))).toEqual([]);
    expect(
      codes(
        doc(
          `<astl-columns><astl-column>${d('b')}</astl-column><astl-column><p>x</p></astl-column></astl-columns>`,
        ),
      ),
    ).toEqual([]);
    expect(codes(doc(`<astl-task id="t1">${d('c')}</astl-task>`))).toEqual([]);
    const misplaced = (body: string) => codes(doc(body)).filter((c) => c === EngineIssue.PLACEMENT_INVALID);
    expect(misplaced(`<p>${d('e')}</p>`)).toEqual([EngineIssue.PLACEMENT_INVALID]);
    expect(misplaced(`<table><tr><td>${d('f')}</td></tr></table>`)).toEqual([EngineIssue.PLACEMENT_INVALID]);
    expect(
      misplaced(
        `<astl-diagram id="g" shape="chain"><astl-node>${d('h')}</astl-node><astl-node>B</astl-node></astl-diagram>`,
      ),
    ).toEqual([EngineIssue.PLACEMENT_INVALID]);
  });

  it('Given text or a paragraph between nodes, or a node outside a diagram, Then DIAGRAM_INVALID', () => {
    expect(codes(tree('chain', '<astl-node>A</astl-node><p>loose</p><astl-node>B</astl-node>'))).toEqual([
      EngineIssue.DIAGRAM_INVALID,
    ]);
    expect(codes(tree('chain', '<astl-node>A</astl-node>loose<astl-node>B</astl-node>'))).toEqual([
      EngineIssue.DIAGRAM_INVALID,
    ]);
    expect(codes(doc('<astl-node>alone</astl-node>'))).toEqual([EngineIssue.DIAGRAM_INVALID]);
  });

  it('Given a node, Then it holds what a cell holds: inline components and one block component, never a table', async () => {
    const one = tree('tree', `<astl-node>Root</astl-node><astl-node><x-essay id="e1"></x-essay></astl-node>`);
    expect(codes(one)).toEqual([]);
    expect(await view(one)).toMatch(/<astl-node level="1"><x-essay id="[^"]+"[^>]*><\/x-essay><\/astl-node>/);
    expect(
      codes(
        tree(
          'tree',
          `<astl-node>Root</astl-node><astl-node><x-essay id="e1"></x-essay><x-essay id="e2"></x-essay></astl-node>`,
        ),
      ),
    ).toEqual([EngineIssue.PLACEMENT_INVALID]);
    expect(
      codes(
        tree('chain', `<astl-node><table><tr><td>x</td></tr></table></astl-node><astl-node>B</astl-node>`),
      ),
    ).toEqual([EngineIssue.PLACEMENT_INVALID]);
    expect(codes(tree('chain', `<astl-node><p>A ${GAP}</p></astl-node><astl-node>B</astl-node>`))).toEqual(
      [],
    );
  });

  it('Given a named style for every node, Then each node of the view holds it, as other tags take theirs', async () => {
    const source = doc(
      '<astl-style for="astl-node" style="font-family: var(--astl-font-hand), cursive"></astl-style>' +
        '<astl-diagram id="d" shape="chain"><astl-node>A</astl-node><astl-node>B</astl-node></astl-diagram>',
    );
    expect(codes(source)).toEqual([]);
    const written = await view(source);
    expect(written.match(/<astl-node style="font-family: var\(--astl-font-hand\), cursive">/g)).toHaveLength(
      2,
    );
  });
});
