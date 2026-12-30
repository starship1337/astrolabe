import { describe, expect, it } from 'vitest';
import { type ElementNode, element, type Node, text } from './ast.js';
import { CHECK_TAG, type CheckTree, checkFor, checkNodes, checkParts, planChecks } from './checks.js';
import {
  BUBBLE_TAG,
  COLUMN_TAG,
  COLUMNS_TAG,
  MATERIALS_TAG,
  NOTE_TAG,
  STEP_TAG,
  STEP_TITLE_TAG,
  STEPS_TAG,
} from './content.js';

/** A tree of core AST nodes: `astl-gap` and `astl-select` are inline questions, `astl-choice` a block one, `astl-video` a block that is no question. */
const INLINE = new Set(['astl-gap', 'astl-select']);
const tree: CheckTree<Node> = {
  tag: (node) => (node.type === 'element' ? node.tag : null),
  children: (node) => (node.type === 'element' ? node.children : []),
  component: (node) => {
    if (
      node.type !== 'element' ||
      !(INLINE.has(node.tag) || node.tag === 'astl-choice' || node.tag === 'astl-video')
    )
      return null;
    return { id: node.attrs.id ?? null, graded: node.tag !== 'astl-video', block: !INLINE.has(node.tag) };
  },
  checkFor: (node) =>
    node.type === 'element' && Object.hasOwn(node.attrs, 'for') ? checkFor(node.attrs.for) : null,
};
const gap = (id: string): ElementNode => element('astl-gap', { id }, []);
const p = (...children: Node[]): ElementNode => element('p', {}, children);
const check = (attrs: Record<string, string> = {}): ElementNode => element(CHECK_TAG, attrs, []);

describe('checkFor', () => {
  it('reads the ids a for names, in order, each once', () => {
    expect(checkFor('  g1 g2\tg1  g3 ')).toEqual(['g1', 'g2', 'g3']);
    expect(checkFor('')).toEqual([]);
    expect(checkFor(null)).toEqual([]);
  });
});

describe('checkParts', () => {
  it('makes one run of paragraphs and lists, ended by block components, checks, edges and headings', () => {
    const content: Node[] = [
      element('h2', {}, [text('Present Simple')]),
      p(text('She '), gap('g1'), text(' tennis.')),
      text('\n'),
      element('ul', {}, [element('li', {}, [element('strong', {}, [gap('g2')])])]),
      element('astl-choice', { id: 'q1' }, [element('astl-option', {}, [gap('inside')])]),
      p(gap('g3')),
      check({ id: 'c1' }),
      element('astl-video', { id: 'v1' }, []),
      element(COLUMNS_TAG, {}, [
        element(COLUMN_TAG, {}, [p(gap('g4'))]),
        element(COLUMN_TAG, {}, [p(gap('g5')), check({ id: 'c2', for: 'g5 q1' })]),
      ]),
      p(gap('g6')),
      element('h3', {}, [text('Exercise 2')]),
      p(gap('g7')),
    ];
    expect(checkParts(content, tree)).toEqual([
      { kind: 'text', questions: ['g1', 'g2'] },
      { kind: 'block', question: 'q1' },
      { kind: 'text', questions: ['g3'] },
      { kind: 'check', for: null },
      { kind: 'block', question: null },
      { kind: 'edge' },
      { kind: 'text', questions: ['g4'] },
      { kind: 'edge' },
      { kind: 'text', questions: ['g5'] },
      { kind: 'check', for: ['g5', 'q1'] },
      { kind: 'edge' },
      { kind: 'text', questions: ['g6'] },
      { kind: 'text', questions: ['g7'] },
    ]);
  });

  it('reads steps one after another, each a run of its own, its title aside', () => {
    const last = check({ id: 'c1' });
    const content: Node[] = [
      p(gap('g1')),
      element(STEPS_TAG, {}, [
        element(MATERIALS_TAG, {}, [element('ul', {}, [element('li', {}, [text('salt')])])]),
        element(STEP_TAG, {}, [
          element(STEP_TITLE_TAG, {}, [text('Pour')]),
          p(gap('g2')),
          element('astl-choice', { id: 'q1' }, []),
        ]),
        element(STEP_TAG, {}, [p(gap('g3')), p(gap('g4')), last]),
      ]),
      p(gap('g5')),
    ];
    const parts = checkParts(content, tree);
    expect(parts).toEqual([
      { kind: 'text', questions: ['g1'] },
      { kind: 'edge' },
      { kind: 'text', questions: [] },
      { kind: 'edge' },
      { kind: 'text', questions: ['g2'] },
      { kind: 'block', question: 'q1' },
      { kind: 'edge' },
      { kind: 'text', questions: ['g3', 'g4'] },
      { kind: 'check', for: null },
      { kind: 'edge' },
      { kind: 'text', questions: ['g5'] },
    ]);
    expect(planChecks(parts)).toMatchObject({ targets: [['g3', 'g4']], uncovered: [['g1'], ['g2'], ['g5']] });
    expect(checkNodes(content, tree)).toEqual([last]);
  });

  it('reads past a margin note, whose own questions and checks come last, each note between edges', () => {
    const [mine, page] = [check({ id: 'c1' }), check({ id: 'c2' })];
    const content: Node[] = [
      p(gap('g1')),
      element(NOTE_TAG, {}, [p(gap('n1')), p(gap('n2')), mine]),
      p(gap('g2')),
      element(COLUMNS_TAG, {}, [
        element(COLUMN_TAG, {}, [
          p(gap('g3')),
          element(NOTE_TAG, {}, [element('astl-choice', { id: 'n3' }, [])]),
        ]),
      ]),
      p(gap('g4')),
      page,
    ];
    const parts = checkParts(content, tree);
    expect(parts).toEqual([
      { kind: 'text', questions: ['g1', 'g2'] },
      { kind: 'edge' },
      { kind: 'text', questions: ['g3'] },
      { kind: 'edge' },
      { kind: 'text', questions: ['g4'] },
      { kind: 'check', for: null },
      { kind: 'edge' },
      { kind: 'text', questions: ['n1', 'n2'] },
      { kind: 'check', for: null },
      { kind: 'edge' },
      { kind: 'edge' },
      { kind: 'block', question: 'n3' },
      { kind: 'edge' },
    ]);
    // The page's Check has the gap above it, the note's Check the note's two; the rest share their automatic ones.
    expect(planChecks(parts).targets).toEqual([['g4'], ['n1', 'n2']]);
    expect(planChecks(parts).uncovered).toEqual([['g1', 'g2'], ['g3']]);
    expect(checkNodes(content, tree)).toEqual([page, mine]);
  });

  it('reads a dialogue as the text around it: one automatic Check after its last bubble', () => {
    const said = (...children: Node[]): ElementNode => element(BUBBLE_TAG, { speaker: 'Ola' }, children);
    const face = element('img', { src: 'https://example.org/ola.png', alt: '' }, []);
    const parts = checkParts(
      [p(text('Who is right?')), said(face, gap('g1')), said(element('em', {}, [gap('g2')])), p(gap('g3'))],
      tree,
    );
    expect(parts).toEqual([{ kind: 'text', questions: ['g1', 'g2', 'g3'] }]);
  });

  it('makes one run of three paragraphs with a field each: one automatic Check after the third', () => {
    const parts = checkParts([p(text('One '), gap('g1')), p(gap('g2'), text(' two.')), p(gap('g3'))], tree);
    expect(parts).toEqual([{ kind: 'text', questions: ['g1', 'g2', 'g3'] }]);
    expect(planChecks(parts).uncovered).toEqual([['g1', 'g2', 'g3']]);
  });
});

describe('planChecks', () => {
  it('gives a check without for the inline questions of the text block right above it', () => {
    const plan = planChecks([
      { kind: 'text', questions: ['g1', 'g2', 'g3'] },
      { kind: 'check', for: null },
    ]);
    expect(plan).toEqual({ targets: [['g1', 'g2', 'g3']], twice: [[]], uncovered: [] });
  });

  it('gives one right after a block, a check or an edge nothing, and leaves the text above them uncovered', () => {
    const plan = planChecks([
      { kind: 'text', questions: ['g1'] },
      { kind: 'block', question: 'q1' },
      { kind: 'check', for: null },
      { kind: 'check', for: null },
      { kind: 'edge' },
      { kind: 'check', for: null },
    ]);
    expect(plan.targets).toEqual([[], [], []]);
    expect(plan.uncovered).toEqual([['g1']]);
  });

  it('takes the questions a for names, block ones too; a later check does not take one an earlier has', () => {
    const plan = planChecks([
      { kind: 'text', questions: ['g1', 'g2'] },
      { kind: 'check', for: ['g2', 'q1'] },
      { kind: 'block', question: 'q1' },
      { kind: 'text', questions: ['g3', 'g4'] },
      { kind: 'check', for: ['q1', 'g3', 'g3'] },
    ]);
    expect(plan.targets).toEqual([['g2', 'q1'], ['g3']]);
    expect(plan.twice).toEqual([[], ['q1']]);
    // What no check has, per text block: where an automatic Check goes.
    expect(plan.uncovered).toEqual([['g1'], ['g4']]);
  });

  it('leaves every text block with questions uncovered when there is no check', () => {
    expect(
      planChecks([
        { kind: 'text', questions: [] },
        { kind: 'text', questions: ['g1', 'g2'] },
        { kind: 'block', question: 'q1' },
        { kind: 'text', questions: ['g3'] },
      ]).uncovered,
    ).toEqual([['g1', 'g2'], ['g3']]);
  });
});
