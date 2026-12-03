/**
 * Check elements (`astl-check`): what analyse keeps and warns of, what compile writes into the view (opaque ids, the
 * questions resolved), and a check of a Check element's questions (`elements`) in grading, its help and the local
 * checker: one check for several questions.
 */
import {
  type AnswerKey,
  CHECK_TAG,
  CheckerError,
  type CompileResult,
  type ComponentDefinition,
  type ComponentManifest,
  type ElementNode,
  isElement,
  type Node,
  PRACTICE_POLICY,
} from '@astl/core';
import { describe, expect, it } from 'vitest';
import { localChecker } from './checker.js';
import { createEngine } from './engine.js';
import { parseHtml } from './html.js';
import * as kit from './kit/index.js';

const SECRET = 'a-test-secret-of-32-characters!!';

const manifest = (tag: string, display: 'inline' | 'block', graded: boolean): ComponentManifest => ({
  tag,
  version: 1,
  display,
  graded,
  attributes: graded ? [{ name: 'answer', type: 'string', visibility: 'private', required: true }] : [],
  children: [],
  scoring: graded ? { default: 'all', modes: { all: 'all-correct' } } : null,
  variants: null,
  slotKinds: graded ? ['text'] : [],
  issues: [],
  messages: `x.${tag}`,
  a11y: { pattern: graded ? 'textbox' : 'none', keys: [] },
  cssParts: [],
});
const definition = (m: ComponentManifest): ComponentDefinition => ({
  manifest: m,
  validate() {},
  slots: (el, ctx) =>
    m.graded
      ? [
          {
            id: ctx.opaque(),
            kind: 'text',
            key: {
              accept: [kit.stringAttr(el, 'answer') ?? ''],
              profile: { ...ctx.profile },
              lang: ctx.lang,
            },
          },
        ]
      : [],
  toView: (el, ctx) => kit.publicView(el, m, ctx),
});
const engine = createEngine({
  components: [
    definition(manifest('x-word', 'inline', true)),
    definition(manifest('x-pick', 'block', true)),
    definition(manifest('x-note', 'block', false)),
  ],
  secret: SECRET,
});

const word = (id: string, answer = 'a') => `<x-word id="${id}" answer="${answer}"></x-word>`;
const doc = (pages: string) => `<astl-doc lang="en">${pages}</astl-doc>`;
const SENTENCES = `<p>She ${word('w1', 'plays')} tennis.</p><p>My parents ${word('w2', 'live')} in London.</p><h3>Then</h3><p>The bus ${word('w3', 'leaves')} at eight.</p>`;

const compile = async (source: string): Promise<Extract<CompileResult, { ok: true }>> => {
  const result = await engine.compile(source, { salt: 'x' });
  if (!result.ok) throw new Error(JSON.stringify(result.issues));
  return result;
};
const codes = (source: string) =>
  engine
    .validate(source)
    .issues.map((i) => [i.code, i.severity, i.params.id ?? i.params.check ?? i.params.tag]);
/** The view's elements of `tag`, in order. */
const all = (view: string, tag: string): ElementNode[] => {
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
};
const viewIds = (view: string, tag: string) => all(view, tag).map((el) => el.attrs.id);

describe('a Check element in the engine', () => {
  it('takes the inline questions of the run of text above it, back to a heading, as opaque ids', async () => {
    const source = doc(`<astl-page id="p1">${SENTENCES}<astl-check id="c1"></astl-check></astl-page>`);
    expect(engine.validate(source).issues).toEqual([]);
    const { view } = await compile(source);
    const [check] = all(view, CHECK_TAG);
    // The heading "Then" starts a new run: the check takes w3 only.
    expect(check?.attrs.for).toBe(viewIds(view, 'x-word')[2]);
    expect(check?.attrs.id).toMatch(/^[a-z0-9]{12,}$/);
    // No source id reaches the view.
    for (const id of ['c1', 'w1', 'w2', 'w3', 'p1']) expect(view).not.toContain(`"${id}"`);
  });

  it('takes what its for names, block questions too, in the order written; keeps its label, lang and dir', async () => {
    const source = doc(
      `<astl-page id="p1"><p>${word('w1')} ${word('w2')}</p><x-pick id="q1" answer="b"></x-pick><astl-check id="c1" for="q1 w2" label="Sprawdź zdania" lang="pl" dir="ltr"></astl-check></astl-page>`,
    );
    expect(engine.validate(source).issues).toEqual([]);
    const { view } = await compile(source);
    const [w1, w2] = viewIds(view, 'x-word');
    const [q1] = viewIds(view, 'x-pick');
    expect(all(view, CHECK_TAG)[0]?.attrs).toMatchObject({
      for: `${q1} ${w2}`,
      label: 'Sprawdź zdania',
      lang: 'pl',
      dir: 'ltr',
    });
    expect(w1).toBeDefined();
  });

  it('in a layout takes the questions above it in its column only', async () => {
    const source = doc(
      `<astl-page id="p1"><p>${word('w1')}</p><astl-columns><astl-column><p>${word('w2')}</p></astl-column><astl-column><p>${word('w3')}</p><astl-check id="c1"></astl-check></astl-column></astl-columns></astl-page>`,
    );
    const { view } = await compile(source);
    expect(all(view, CHECK_TAG)[0]?.attrs.for).toBe(viewIds(view, 'x-word')[2]);
  });

  it('warns of what it cannot have and leaves it out; a check with nothing to check stays out of the view', async () => {
    const source = doc(
      `<astl-page id="p1"><p>${word('w1')} ${word('w2')}</p><x-note id="n1"></x-note><astl-check id="c1" for="w1 nope n1 p2 w9"></astl-check><astl-check id="c2" for="w1 w2"></astl-check><x-pick id="q1" answer="b"></x-pick><astl-check id="c3"></astl-check></astl-page><astl-page id="p2"><p>${word('w9')}</p></astl-page>`,
    );
    expect(codes(source)).toEqual([
      ['CHECK_TARGET_UNKNOWN', 'warning', 'nope'],
      ['CHECK_TARGET_NOT_GRADED', 'warning', 'n1'],
      ['CHECK_TARGET_NOT_GRADED', 'warning', 'p2'],
      ['CHECK_TARGET_OTHER_PAGE', 'warning', 'w9'],
      ['CHECK_TARGET_TWICE', 'warning', 'w1'],
      ['CHECK_EMPTY', 'warning', 'c3'],
    ]);
    const { view } = await compile(source);
    const [w1, w2] = viewIds(view, 'x-word');
    expect(all(view, CHECK_TAG).map((c) => c.attrs.for)).toEqual([w1, w2]);
  });

  it('needs an id and a place directly on a page or in a column; other attributes go', () => {
    expect(
      codes(
        doc(
          `<astl-page id="p1"><p>${word('w1')}<astl-check id="c1"></astl-check></p><astl-check for="w1"></astl-check><astl-check id="c2" style="color: red" data-x="1"></astl-check></astl-page>`,
        ),
      ),
    ).toEqual([
      ['PLACEMENT_INVALID', 'error', 'astl-check'],
      ['ID_MISSING', 'error', 'astl-check'],
      ['ATTRIBUTE_REMOVED', 'warning', 'astl-check'],
      ['ATTRIBUTE_REMOVED', 'warning', 'astl-check'],
      // Right after another check, c2 has no text block above it.
      ['CHECK_EMPTY', 'warning', 'c2'],
    ]);
  });

  it('works in a document without pages, over consecutive paragraphs', async () => {
    const { view } = await compile(
      doc(`${SENTENCES.replace('<h3>Then</h3>', '')}<astl-check id="c1"></astl-check>`),
    );
    expect(all(view, CHECK_TAG)[0]?.attrs.for).toBe(viewIds(view, 'x-word').join(' '));
  });
});

describe("a check of a Check element's questions", () => {
  const SOURCE = doc(
    `<astl-page id="p1"><p>${word('w1', 'plays')} ${word('w2', 'live')} ${word('w3', 'leaves')}</p><astl-check id="c1"></astl-check><x-pick id="q1" answer="b"></x-pick></astl-page>`,
  );
  const setup = async () => {
    const { view, key } = await compile(SOURCE);
    const [w1, w2, w3] = viewIds(view, 'x-word') as [string, string, string];
    const slotOf = (element: string) =>
      Object.entries(key.slots).find(([, slot]) => slot.group === element)?.[0] as string;
    const answers = { [slotOf(w1)]: 'plays', [slotOf(w2)]: 'lives', [slotOf(w3)]: 'leaves' };
    return { key, w1, w2, w3, answers, q1: viewIds(view, 'x-pick')[0] as string };
  };

  it("grades those elements only, with their page's score of them", async () => {
    const { key, w1, w2, w3, answers } = await setup();
    const result = engine.grade(key, answers, { elements: [w1, w2, w3] });
    expect(result.groups.map((g) => g.verdict)).toEqual(['correct', 'incorrect', 'correct']);
    expect([result.score, result.max]).toEqual([2, 3]);
    expect(Object.values(result.pages)).toEqual([{ score: 2, max: 3 }]);
  });

  it('counts as one check in the local checker, and is refused with a page or an element, or outside its scope', async () => {
    const { key, w1, w2, w3, q1, answers } = await setup();
    const checker = localChecker(engine, key as AnswerKey, { ...PRACTICE_POLICY, maxChecks: 3 });
    const response = await checker.check({ answers, elements: [w1, w2, w3] });
    expect(response.checksLeft).toBe(2);
    expect(response.result.groups).toHaveLength(3);
    const refused = async (request: Parameters<typeof checker.check>[0]) =>
      checker.check(request).then(
        () => null,
        (error: unknown) => (error instanceof CheckerError ? error.problem.code : 'thrown'),
      );
    expect(await refused({ answers, elements: [w1], element: w2 })).toBe('invalid_request');
    expect(await refused({ answers, elements: [w1], page: key.pages[0] as string })).toBe('invalid_request');
    expect(await refused({ answers, elements: [] })).toBe('not_found');
    expect(await refused({ answers, elements: [w1, 'nope'] })).toBe('not_found');
    expect(await refused({ answers, elements: [w1, q1] })).toBeNull();
    const whole = localChecker(engine, key as AnswerKey, { ...PRACTICE_POLICY, checkScope: 'exercise' });
    expect(
      await whole.check({ answers, elements: [w1] }).then(
        () => null,
        (error: unknown) => (error as CheckerError).problem.code,
      ),
    ).toBe('check_not_allowed');
  });
});
