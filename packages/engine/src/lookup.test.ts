/**
 * Components that work together: `ValidateContext.find` (another component of the same page, sanitised, also when it
 * comes later) and `CompileContext.opaqueOf` (the opaque ids of that component's view), on two test types: a ref that
 * names a target and one of its entries.
 */
import {
  type ComponentDefinition,
  type ComponentManifest,
  type ElementNode,
  isElement,
  type Node,
} from '@astrolabe/core';
import { describe, expect, it } from 'vitest';
import { createEngine } from './engine.js';
import { parseHtml } from './html.js';
import * as kit from './kit/index.js';

const SECRET = 'a-test-secret-of-32-characters!!';

const targetManifest: ComponentManifest = {
  tag: 'x-target',
  version: 1,
  display: 'block',
  graded: false,
  attributes: [],
  children: [
    {
      tag: 'x-entry',
      visibility: 'public',
      content: 'inline',
      min: 1,
      max: null,
      attributes: [{ name: 'id', type: 'id', visibility: 'public', required: true }],
    },
  ],
  scoring: null,
  variants: null,
  slotKinds: [],
  issues: [],
  messages: 'x.target',
  a11y: { pattern: 'group', keys: [] },
  cssParts: [],
};

const target: ComponentDefinition = {
  manifest: targetManifest,
  validate() {},
  slots: () => [],
  toView: (el, ctx) => kit.publicView(el, targetManifest, ctx),
};

const refManifest: ComponentManifest = {
  tag: 'x-ref',
  version: 1,
  display: 'inline',
  graded: true,
  attributes: [
    { name: 'to', type: 'string', visibility: 'public', required: true },
    { name: 'want', type: 'string', visibility: 'private', required: true },
  ],
  children: [],
  scoring: { default: 'all', modes: { all: 'all-correct' } },
  variants: null,
  slotKinds: ['choice'],
  issues: ['REF_UNKNOWN', 'REF_WANT_UNKNOWN'],
  messages: 'x.ref',
  a11y: { pattern: 'button', keys: [] },
  cssParts: [],
};

/** What each ref's `validate` found, by the ref's id. */
const found = new Map<string, ElementNode | undefined>();

function ref(overrides: Partial<ComponentDefinition> = {}): ComponentDefinition {
  return {
    manifest: refManifest,
    validate(el, ctx) {
      const id = kit.stringAttr(el, 'id') ?? '';
      const other = ctx.find(kit.stringAttr(el, 'to') ?? '');
      found.set(id, other);
      if (other?.tag !== 'x-target') {
        ctx.report('REF_UNKNOWN', { id });
        return;
      }
      const ids = kit.children(other, 'x-entry').map((entry) => kit.stringAttr(entry, 'id'));
      if (!ids.includes(kit.stringAttr(el, 'want'))) ctx.report('REF_WANT_UNKNOWN', { id });
    },
    slots: (el, ctx) => [
      {
        id: ctx.opaque(),
        kind: 'choice',
        key: { correct: ctx.opaqueOf(kit.stringAttr(el, 'to') ?? '', kit.stringAttr(el, 'want') ?? '') },
      },
    ],
    toView(el, ctx) {
      const view = kit.publicView(el, refManifest, ctx);
      return { ...view, attrs: { ...view.attrs, to: ctx.opaqueOf(kit.stringAttr(el, 'to') ?? '') } };
    },
    ...overrides,
  };
}

const engineWith = (definition: ComponentDefinition = ref()) =>
  createEngine({ components: [target, definition], secret: SECRET });
const codes = (source: string) =>
  engineWith()
    .validate(source)
    .issues.map((i) => `${i.code} ${i.at.path}`);

/** Elements of a compiled view by tag, in document order. */
function viewElements(view: string, tag: string): ElementNode[] {
  const out: ElementNode[] = [];
  const walk = (nodes: readonly Node[]) => {
    for (const node of nodes) {
      if (!isElement(node)) continue;
      if (node.tag === tag) out.push(node);
      walk(node.children);
    }
  };
  walk(parseHtml(view));
  return out;
}

describe('ValidateContext.find', () => {
  it('finds a component that comes later in the source, sanitised as its own definition sees it', () => {
    found.clear();
    const source =
      '<astl-doc lang="en"><p>Pick <x-ref id="r1" to="t1" want="b"></x-ref>.</p>' +
      '<x-target id="t1" class="loud"><x-entry id="a">one</x-entry><b>stray</b><x-entry id="b">two</x-entry></x-target>' +
      '</astl-doc>';
    expect(codes(source)).toEqual([
      'ATTRIBUTE_REMOVED astl-doc > x-target#t1',
      'CHILD_UNEXPECTED astl-doc > x-target#t1 > b[1]',
    ]);
    const other = found.get('r1');
    expect(other?.tag).toBe('x-target');
    expect(other?.attrs).toEqual({ id: 't1' });
    expect(other?.children.map((c) => (isElement(c) ? `${c.tag}#${c.attrs.id}` : c.value))).toEqual([
      'x-entry#a',
      'x-entry#b',
    ]);
  });

  it('sees only components of the same page: not one on another page, not a page, not an unknown id', () => {
    found.clear();
    const source =
      '<astl-doc lang="en">' +
      '<astl-page id="p1"><x-target id="t1"><x-entry id="a">one</x-entry></x-target>' +
      '<p><x-ref id="same" to="t1" want="a"></x-ref></p></astl-page>' +
      '<astl-page id="p2"><p><x-ref id="other" to="t1" want="a"></x-ref>' +
      '<x-ref id="page" to="p1" want="a"></x-ref><x-ref id="none" to="t9" want="a"></x-ref></p></astl-page>' +
      '</astl-doc>';
    expect(codes(source)).toEqual([
      'REF_UNKNOWN astl-doc > astl-page#p2 > p[1] > x-ref#other',
      'REF_UNKNOWN astl-doc > astl-page#p2 > p[1] > x-ref#page',
      'REF_UNKNOWN astl-doc > astl-page#p2 > p[1] > x-ref#none',
    ]);
    expect(found.get('same')?.tag).toBe('x-target');
    expect(['other', 'page', 'none'].filter((id) => found.get(id) !== undefined)).toEqual([]);
  });

  it('keeps issues in document order, though definitions run once the whole document is read', () => {
    const source =
      '<astl-doc lang="en"><p><x-ref id="r1" to="t1" want="z"></x-ref> and <x-ref id="r2" to="t1"></x-ref></p>' +
      '<x-target id="t1"><x-entry id="a">one</x-entry></x-target></astl-doc>';
    expect(codes(source)).toEqual([
      'REF_WANT_UNKNOWN astl-doc > p[1] > x-ref#r1',
      // An element with engine errors gets no definition checks, as before.
      'ATTRIBUTE_REQUIRED astl-doc > p[1] > x-ref#r2',
    ]);
  });
});

describe('CompileContext.opaqueOf', () => {
  it("gives the ids the other component's view carries, for the view and the key", async () => {
    const source =
      '<astl-doc lang="en"><x-target id="t1"><x-entry id="a">one</x-entry><x-entry id="b">two</x-entry></x-target>' +
      '<p>Pick <x-ref id="r1" to="t1" want="b"></x-ref>.</p></astl-doc>';
    const result = await engineWith().compile(source, { salt: 's' });
    if (!result.ok) throw new Error(JSON.stringify(result.issues));
    const [view] = viewElements(result.view, 'x-target');
    const [drop] = viewElements(result.view, 'x-ref');
    const entries = viewElements(result.view, 'x-entry').map((e) => e.attrs.id);
    expect(drop?.attrs.to).toBe(view?.attrs.id);
    expect(Object.values(result.key.slots).map((s) => s.key)).toEqual([{ correct: entries[1] }]);
  });

  it('throws for what validate did not check: a definition bug, not an issue', async () => {
    const source =
      '<astl-doc lang="en"><x-target id="t1"><x-entry id="a">one</x-entry></x-target>' +
      '<p><x-ref id="r1" to="t1" want="a"></x-ref></p></astl-doc>';
    const unknown = ref({ toView: (el, ctx) => ({ ...el, attrs: { id: ctx.opaqueOf('t9') } }) });
    await expect(engineWith(unknown).compile(source)).rejects.toThrow(
      'Component definition x-ref: there is no component "t9"',
    );
    const local = ref({
      slots: (_, ctx) => [{ id: ctx.opaque(), kind: 'choice', key: { correct: ctx.opaqueOf('t1', 'z') } }],
    });
    await expect(engineWith(local).compile(source)).rejects.toThrow(
      'Component definition x-ref: there is no local id "z" of "t1"',
    );
  });
});
