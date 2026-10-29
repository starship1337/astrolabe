/**
 * Property-based tests over the built-in components: grading bounds on every fixture key, compile determinism, and
 * random documents (ids, leaks, solutions). The seed is fixed; set FC_SEED to explore.
 */
import {
  type AnswerKey,
  type Answers,
  type ElementNode,
  FLAG_SELECTED,
  isOpaqueId,
  MAX_ANSWER_LENGTH,
  type Node,
} from '@astrolabe/core';
import { leakProbe, parseHtml } from '@astrolabe/engine';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { compileFixture, conformanceEngine, fixtures } from './testing/fixtures.js';

const SEED = Number(process.env.FC_SEED ?? 20261029);
const runs = (numRuns: number) => ({ seed: SEED, numRuns });
const engine = conformanceEngine();
const compiled = fixtures.filter((f) => f.valid && f.key !== null);
/** Fixtures with graded components (fixtures of `graded: false` types alone have no points to keep in bounds). */
const graded = compiled.filter((f) => (f.key?.groups.length ?? 0) > 0);

function elements(nodes: readonly Node[], out: ElementNode[] = []): ElementNode[] {
  for (const n of nodes) {
    if (n.type !== 'element') continue;
    out.push(n);
    elements(n.children, out);
  }
  return out;
}

/** Answer maps a hostile or buggy client could send: known and unknown ids, any JSON value, overlong strings. */
function answerMaps(key: AnswerKey): fc.Arbitrary<Answers> {
  const solution = Object.values(engine.solution(key));
  const options = Object.values(key.slots).flatMap((s) =>
    typeof s.key.correct === 'string' ? [s.key.correct] : [],
  );
  const id = fc.oneof(
    fc.constantFrom(...Object.keys(key.slots)),
    fc.constantFrom(...key.groups.map((g) => g.id), ...key.pages, '__proto__', 'constructor', 'toString'),
    fc.string({ maxLength: 18 }),
  );
  const value = fc.oneof(
    fc.constantFrom(FLAG_SELECTED, '', ...solution, ...options),
    fc.string({ maxLength: 12 }),
    fc.string({ minLength: MAX_ANSWER_LENGTH - 1, maxLength: MAX_ANSWER_LENGTH + 2 }),
    fc.integer(),
    fc.double(),
    fc.boolean(),
    fc.constant(null),
    fc.array(fc.string(), { maxLength: 2 }),
    fc.object({ maxDepth: 1 }),
  );
  return fc.array(fc.tuple(id, value), { maxLength: 24 }).map((pairs) => {
    const answers: Record<string, unknown> = {};
    for (const [k, v] of pairs)
      Object.defineProperty(answers, k, { value: v, enumerable: true, configurable: true });
    return answers as Answers;
  });
}

describe.each(graded)('grading $id', (fixture) => {
  const key = fixture.key as AnswerKey;

  it('never throws and keeps every score between 0 and its maximum', () => {
    const page = fc.option(fc.oneof(fc.constantFrom(...key.pages), fc.string({ maxLength: 17 })), {
      nil: undefined,
    });
    fc.assert(
      fc.property(answerMaps(key), page, (answers, p) => {
        const result = engine.grade(key, answers, p === undefined ? {} : { page: p });
        expect(result.score).toBeGreaterThanOrEqual(0);
        expect(result.score).toBeLessThanOrEqual(result.max);
        for (const g of result.groups) {
          expect(g.score).toBeGreaterThanOrEqual(0);
          expect(g.score).toBeLessThanOrEqual(g.max + 1e-9);
          if (g.verdict === 'correct') expect(g.score).toBe(g.max);
          if (g.verdict === 'empty' || g.verdict === 'incorrect') expect(g.score).toBe(0);
        }
        const { correct, partial, incorrect, empty, total } = result.counts;
        expect(correct + partial + incorrect + empty).toBe(total);
        expect(total).toBe(result.groups.length);
        expect(result.correct).toBe(total > 0 && correct === total);
        for (const s of Object.values(result.pages)) expect(s.score).toBeLessThanOrEqual(s.max);
        for (const slot of Object.keys(result.slots)) expect(Object.hasOwn(key.slots, slot)).toBe(true);
        expect(() => JSON.stringify(result)).not.toThrow();
      }),
      runs(200),
    );
  });

  it('gives full marks for its own solution', () => {
    const result = engine.grade(key, engine.solution(key));
    expect(result.correct).toBe(true);
    expect(result.score).toBe(result.max);
  });
});

describe('compile', () => {
  it('is deterministic for any salt, salt-sensitive, and writes unique opaque ids', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.constantFrom(...compiled),
        fc.string({ unit: 'binary', maxLength: 12 }),
        async (fixture, salt) => {
          const [a, b, other] = await Promise.all([
            compileFixture(fixture, salt),
            compileFixture(fixture, salt),
            compileFixture(fixture, `${salt}!`),
          ]);
          if (!a.ok || !b.ok || !other.ok) throw new Error(`${fixture.id} does not compile`);
          expect(b.view).toBe(a.view);
          expect(JSON.stringify(b.key)).toBe(JSON.stringify(a.key));
          expect(JSON.stringify(b.metadata)).toBe(JSON.stringify(a.metadata));
          expect(other.view).not.toBe(a.view);
          const ids = elements(parseHtml(a.view)).flatMap((el) =>
            el.attrs.id === undefined ? [] : [el.attrs.id],
          );
          expect(ids.every(isOpaqueId)).toBe(true);
          expect(new Set(ids).size).toBe(ids.length);
        },
      ),
      runs(150),
    );
  });
});

// Random documents built from the two built-in components.
const word = fc.stringMatching(/^[a-z]{2,8}$/);
const sourceId = fc.stringMatching(/^[A-Za-z][A-Za-z0-9_-]{0,7}$/);
const gap = fc.record({
  kind: fc.constant('gap' as const),
  answer: fc.oneof(word, fc.integer({ min: -999, max: 999 }).map(String)),
  alts: fc.uniqueArray(word, { maxLength: 2 }),
  before: word,
});
const choice = fc
  .record({
    kind: fc.constant('choice' as const),
    multiple: fc.boolean(),
    shuffle: fc.boolean(),
    perOption: fc.boolean(),
    points: fc.constantFrom(null, '0.5', '2', '10'),
    prompt: fc.option(word, { nil: null }),
    options: fc.uniqueArray(fc.tuple(sourceId, word), {
      minLength: 2,
      maxLength: 6,
      selector: ([id, text]) => `${id.toLowerCase()}|${text}`,
    }),
    correct: fc.array(fc.boolean(), { minLength: 6, maxLength: 6 }),
  })
  .filter(
    (c) =>
      new Set(c.options.map(([id]) => id)).size === c.options.length &&
      new Set(c.options.map(([, t]) => t)).size === c.options.length,
  );
const document = fc
  .tuple(fc.array(fc.oneof(gap, choice), { minLength: 1, maxLength: 6 }), fc.integer({ min: 0, max: 3 }))
  .chain(([items, pages]) =>
    fc.tuple(
      fc.constant(items),
      fc.uniqueArray(sourceId, { minLength: items.length + pages, maxLength: items.length + pages }),
      fc.constant(pages),
      fc.constantFrom('en', 'pl', 'tr', 'uk', 'de'),
      fc.string({ maxLength: 8 }),
    ),
  )
  .map(([items, ids, pages, lang, salt]) => {
    const html = items.map((item, i) => {
      const id = ids[i] ?? '';
      if (item.kind === 'gap') {
        const type = /^-?\d+$/.test(item.answer) ? ' type="number"' : '';
        const alts = type === '' ? item.alts.map((a) => `<astl-alt>${a}</astl-alt>`).join('') : '';
        return `<p>${item.before} <astl-gap id="${id}" answer="${item.answer}"${type}>${alts}</astl-gap>.</p>`;
      }
      // A single choice gets exactly one correct option, a multiple choice at least one.
      const first = Math.max(0, item.correct.slice(0, item.options.length).indexOf(true));
      const flags = item.options.map((_, j) => (item.multiple && item.correct[j] === true) || j === first);
      const attrs =
        (item.multiple ? ' multiple' : '') +
        (item.shuffle ? ' shuffle' : '') +
        (item.multiple && item.perOption ? ' scoring="per-option"' : '') +
        (item.points === null ? '' : ` points="${item.points}"`);
      const prompt = item.prompt === null ? '' : `<astl-prompt>${item.prompt}?</astl-prompt>`;
      const options = item.options
        .map(
          ([oid, text], j) => `<astl-option id="${oid}"${flags[j] ? ' correct' : ''}>${text}</astl-option>`,
        )
        .join('');
      return `<astl-choice id="${id}"${attrs}>${prompt}${options}</astl-choice>`;
    });
    if (pages === 0) return { source: `<astl-doc lang="${lang}">${html.join('\n')}</astl-doc>`, salt };
    const pageIds = ids.slice(items.length);
    const body = pageIds
      .map(
        (pid, p) =>
          `<astl-page id="${pid}">${html.filter((_, i) => i % pages === p).join('') || '<p>x</p>'}</astl-page>`,
      )
      .join('\n');
    return { source: `<astl-doc lang="${lang}">${body}</astl-doc>`, salt };
  });

describe('random documents', () => {
  it('compile with unique opaque ids, no leaks, and a solution worth full marks', async () => {
    await fc.assert(
      fc.asyncProperty(document, async ({ source, salt }) => {
        const result = await engine.compile(source, { salt });
        if (!result.ok) throw new Error(JSON.stringify(result.issues.filter((i) => i.severity === 'error')));
        const view = elements(parseHtml(result.view));
        const ids = view.flatMap((el) => (el.attrs.id === undefined ? [] : [el.attrs.id]));
        expect(ids.every(isOpaqueId)).toBe(true);
        expect(new Set(ids).size).toBe(ids.length);
        const { key } = result;
        const groupIds = key.groups.map((g) => g.id);
        expect(new Set(groupIds).size).toBe(groupIds.length);
        for (const id of [...Object.keys(key.slots), ...groupIds, ...key.pages]) expect(ids).toContain(id);
        for (const slot of Object.values(key.slots)) {
          if (typeof slot.key.correct === 'string') expect(ids).toContain(slot.key.correct);
        }
        expect(leakProbe(source, result.view, engine.manifests)).toEqual([]);
        const full = engine.grade(key, engine.solution(key));
        expect(full.correct).toBe(true);
        expect(full.score).toBe(full.max);
      }),
      runs(300),
    );
  });
});
