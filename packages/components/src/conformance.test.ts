/**
 * Conformance: every fixture compiles to its goldens and grades as its grading cases say. Regenerate goldens with
 * `UPDATE_GOLDENS=1`, then run `biome format --write packages/components/src` and review the diff by hand
 * (views must not contain answers, ids must be opaque).
 */
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { type GradeResult, isOpaqueId, type Node } from '@astl/core';
import { leakProbe, parseHtml } from '@astl/engine';
import { describe, expect, it } from 'vitest';
import {
  compileFixture,
  conformanceEngine,
  type Fixture,
  fixtures,
  fixtureUrl,
  resolveCase,
} from './testing/fixtures.js';

const UPDATE = process.env.UPDATE_GOLDENS === '1';
const engine = conformanceEngine();

const write = (fixture: Fixture, file: string, content: string): void =>
  writeFileSync(fileURLToPath(new URL(file, fixtureUrl(fixture))), content);
const json = (value: unknown): string => `${JSON.stringify(value, null, 2)}\n`;

function opaqueIdsOnly(nodes: readonly Node[]): boolean {
  return nodes.every(
    (n) =>
      n.type === 'text' ||
      ((n.attrs.id === undefined || isOpaqueId(n.attrs.id)) && opaqueIdsOnly(n.children)),
  );
}

async function compiled(fixture: Fixture) {
  const result = await compileFixture(fixture);
  if (!result.ok) throw new Error(`${fixture.id} does not compile: ${JSON.stringify(result.issues)}`);
  return result;
}

it('finds the fixtures, named <type>-<case>', () => {
  expect(fixtures.length).toBeGreaterThan(20);
  for (const f of fixtures) expect(f.name.startsWith(`${f.type}-`), f.id).toBe(true);
});

describe.each(fixtures)('$id', (fixture) => {
  it('reports the expected issues', async () => {
    const result = await compileFixture(fixture);
    const issues = result.issues.map((i) => ({ code: i.code, severity: i.severity, path: i.at.path }));
    if (UPDATE) write(fixture, 'issues.json', json(issues));
    else expect(issues).toEqual(fixture.issues);
    expect(result.ok).toBe(fixture.valid);
  });

  if (!fixture.valid) return;

  it('compiles to the golden view, key and metadata, deterministically', async () => {
    const result = await compiled(fixture);
    if (UPDATE) {
      write(fixture, 'view.html', result.view);
      write(fixture, 'key.json', json(result.key));
      write(fixture, 'meta.json', json(result.metadata));
      return;
    }
    expect(result.view).toBe(fixture.view);
    expect(result.key).toEqual(fixture.key);
    expect(result.metadata).toEqual(fixture.metadata);
    const again = await compiled(fixture);
    expect(again.view).toBe(result.view);
    expect(JSON.stringify(again.key)).toBe(JSON.stringify(result.key));
    expect(JSON.stringify(again.metadata)).toBe(JSON.stringify(result.metadata));
  });

  it('keeps answers and source ids out of the view', async () => {
    const result = await compiled(fixture);
    expect(leakProbe(fixture.source, result.view, engine.manifests)).toEqual([]);
    expect(opaqueIdsOnly(parseHtml(result.view))).toBe(true);
  });

  it('grades the cases in grading.json, which cover empty, right, wrong and malformed answers', async () => {
    const { key } = await compiled(fixture);
    const results: { result: GradeResult; wellFormed: boolean; answered: boolean }[] = [];
    for (const c of fixture.grading) {
      const resolved = await resolveCase(c);
      const result = engine.grade(key, resolved.answers, resolved.options);
      const { score, max, correct, waiting = 0 } = c.expect;
      const waits = result.openPoints?.waiting ?? 0;
      expect(
        { score: result.score, max: result.max, correct: result.correct, waiting: waits },
        c.name,
      ).toEqual({ score, max, correct, waiting });
      for (const [id, verdict] of Object.entries(resolved.verdicts)) {
        expect(result.groups.find((g) => g.id === id)?.verdict, `${c.name}: ${id}`).toBe(verdict);
      }
      results.push({ result, wellFormed: resolved.wellFormed, answered: Object.keys(c.answers).length > 0 });
    }
    // Only ungraded components (manifest `graded: false`): no points, so nothing to cover.
    if (key.groups.length === 0) return;
    const every = (r: GradeResult, verdict: 'empty' | 'incorrect') =>
      r.counts.total > 0 && r.counts[verdict] === r.counts.total;
    expect(
      results.some((r) => !r.answered && every(r.result, 'empty')),
      'an empty case',
    ).toBe(true);
    expect(
      results.some((r) => r.result.correct),
      'an all-correct case',
    ).toBe(true);
    expect(
      results.some((r) => every(r.result, 'incorrect')),
      'an all-wrong case',
    ).toBe(true);
    expect(
      results.some((r) => !r.wellFormed),
      'a malformed case',
    ).toBe(true);
  });
});
