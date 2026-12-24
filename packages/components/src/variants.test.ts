/**
 * Variants change presentation only. Every valid fixture, with every component of a type that has variants set to
 * each variant in turn, compiles to the same answer key and metadata, grades every grading case the same, and gives
 * the same view except for the `variant` attribute itself and what a variant derives for its look (a box gap's
 * `boxes`, the ids of the places a Venn diagram has besides its sets). A variant may refuse content it cannot show (an
 * answer that does not fit in boxes, several answers in a row where a line joins two things, a card of two sets where
 * there are only groups), never grade it otherwise.
 */
import type { Compilation, Node } from '@astl/core';
import { parseHtml, serializeHtml } from '@astl/engine';
import { describe, expect, it } from 'vitest';
import { builtInManifests } from './manifests.js';
import { CONFORMANCE_SALT, conformanceEngine, fixtures, resolveCase } from './testing/fixtures.js';

const engine = conformanceEngine();
const varied = builtInManifests.filter((m) => m.variants !== null);
const uses = (source: string, tag: string) => source.includes(`<${tag}`);
/** Valid fixtures with at least one component of a type that has variants. */
const variedFixtures = fixtures.filter((f) => f.valid && varied.some((m) => uses(f.source, m.tag)));

/** The source with `variant` on every `<tag>` set to `variant`, or removed for null. */
function withVariant(source: string, tag: string, variant: string | null): string {
  const visit = (nodes: readonly Node[]): Node[] =>
    nodes.map((node) => {
      if (node.type !== 'element') return node;
      const children = visit(node.children);
      if (node.tag !== tag) return { ...node, children };
      const { variant: _, ...attrs } = node.attrs;
      return { ...node, attrs: variant === null ? attrs : { ...attrs, variant }, children };
    });
  return serializeHtml(visit(parseHtml(source)));
}

/** `source` compiled, or null where it has the refusals of a variant that cannot show it, and nothing else wrong. */
async function compiled(source: string, at: string): Promise<Compilation | null> {
  const result = await engine.compile(source, { salt: CONFORMANCE_SALT });
  if (result.ok) return result;
  const errors = result.issues.filter((i) => i.severity === 'error').map((i) => i.code);
  expect(
    errors.filter((code) => !REFUSALS.has(code)),
    at,
  ).toEqual([]);
  return null;
}

const withoutHash = ({ viewHash: _, ...rest }: { readonly viewHash: string }) => rest;

/** The view without its variant and what variants derive: of the type's own (a frame, `astl-box`, has one of its own). */
const withoutVariant = (view: string, tag: string) =>
  withVariant(view, tag, null).replace(/ (?:boxes="[\d ]+"|(?:both|neither)="\w+")/g, '');

/** Issues by which a variant refuses content it cannot show. */
const REFUSALS: ReadonlySet<string> = new Set([
  'GAP_BOXES_MISFIT',
  'MATCH_MULTIPLE_LINES',
  // Two sets of three groups; groups with a card of two sets or of none.
  'CATEGORISE_VENN_CATEGORIES',
  'CATEGORISE_CARD_MANY_CATEGORIES',
  'CATEGORISE_CARD_CATEGORY_UNKNOWN',
]);

it('covers every built-in with variants: each has fixtures to vary', () => {
  expect(varied.length, 'built-ins with variants').toBeGreaterThan(0);
  for (const manifest of varied) {
    expect(
      variedFixtures.some((f) => uses(f.source, manifest.tag)),
      `${manifest.tag} has fixtures`,
    ).toBe(true);
  }
});

describe.each(variedFixtures)('$id', (fixture) => {
  for (const manifest of varied.filter((m) => uses(fixture.source, m.tag))) {
    it(`grades the same under every ${manifest.tag} variant`, async () => {
      // Content the default variant cannot show is compared with the source as it is written.
      const base =
        (await compiled(withVariant(fixture.source, manifest.tag, null), 'default')) ??
        (await compiled(fixture.source, 'as written'));
      if (base === null) throw new Error('the fixture does not compile');
      const cases = await Promise.all(fixture.grading.map(resolveCase));
      for (const variant of manifest.variants?.values ?? []) {
        const result = await compiled(withVariant(fixture.source, manifest.tag, variant), variant);
        if (result === null) continue;
        expect(withoutVariant(result.view, manifest.tag), variant).toBe(
          withoutVariant(base.view, manifest.tag),
        );
        expect(result.view).toContain(`variant="${variant}"`);
        expect(withoutHash(result.key), variant).toEqual(withoutHash(base.key));
        expect(withoutHash(result.metadata), variant).toEqual(withoutHash(base.metadata));
        for (const c of cases) {
          expect(engine.grade(result.key, c.answers, c.options), `${variant}: ${c.name}`).toEqual(
            engine.grade(base.key, c.answers, c.options),
          );
        }
      }
    });
  }
});
