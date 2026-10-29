/**
 * Variants change presentation only. Every valid fixture, with every component of a type that has variants set to
 * each variant in turn, compiles to the same answer key and metadata, grades every grading case the same, and gives
 * the same view except for the `variant` attribute itself.
 */
import type { Compilation, Node } from '@astrolabe/core';
import { parseHtml, serializeHtml } from '@astrolabe/engine';
import { describe, expect, it } from 'vitest';
import { builtInManifests } from './manifests.js';
import { CONFORMANCE_SALT, conformanceEngine, fixtures, resolveCase } from './testing/fixtures.js';

const engine = conformanceEngine();
const varied = builtInManifests.filter((m) => m.variants !== null);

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

async function compiled(source: string): Promise<Compilation> {
  const result = await engine.compile(source, { salt: CONFORMANCE_SALT });
  if (!result.ok) throw new Error(`does not compile: ${result.issues.map((i) => i.code).join(', ')}`);
  return result;
}

const withoutHash = ({ viewHash: _, ...rest }: { readonly viewHash: string }) => rest;

it('covers both built-ins with variants', () => {
  expect(varied.map((m) => [m.tag, m.variants?.values])).toEqual([
    ['astl-gap', ['inline', 'resizable']],
    ['astl-choice', ['list', 'cards']],
  ]);
});

describe.each(fixtures.filter((f) => f.valid))('$id', (fixture) => {
  for (const manifest of varied.filter((m) => fixture.source.includes(`<${m.tag}`))) {
    it(`grades the same under every ${manifest.tag} variant`, async () => {
      const base = await compiled(withVariant(fixture.source, manifest.tag, null));
      const cases = await Promise.all(fixture.grading.map(resolveCase));
      for (const variant of manifest.variants?.values ?? []) {
        const result = await compiled(withVariant(fixture.source, manifest.tag, variant));
        expect(result.view.replace(/ variant="[a-z-]+"/g, ''), variant).toBe(base.view);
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
