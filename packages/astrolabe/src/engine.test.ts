/**
 * `@astl/astrolabe/engine` and `@astl/astrolabe/server`: with no options the engine knows every built-in
 * component and look; an option replaces its default and is never merged with it; there is no default secret.
 */
import { describe, expect, it } from 'vitest';
import { builtInDefinitions } from '../../components/src/definitions.js';
import { gapDefinition } from '../../components/src/gap/definition.js';
import { builtInManifests } from '../../components/src/manifests.js';
import { builtInStyleTemplates } from '../../tokens/src/index.js';
import { createEngine, IN_BROWSER_SECRET } from './engine.js';
import * as server from './server.js';

const SECRET = 'an-umbrella-test-secret-0123456789';

/** A gap and a choice, in a document with the given look. */
const source = (look: string) => `<astl-doc lang="pl" style-template="${look}">
  <p>Lis to <astl-gap id="g1" answer="ssak"></astl-gap>.</p>
  <astl-choice id="q1">
    <astl-prompt>Kto pływa?</astl-prompt>
    <astl-option id="a" correct>Pstrąg</astl-option>
    <astl-option id="b">Kret</astl-option>
  </astl-choice>
</astl-doc>`;

const codes = (engine: ReturnType<typeof createEngine>, text: string) =>
  engine.validate(text).issues.map((issue) => issue.code);

describe('createEngine', () => {
  it('with no options knows every built-in component and look, and compiles only with a secret', async () => {
    const engine = createEngine();
    expect(engine.manifests).toEqual(builtInManifests);
    expect(codes(engine, source('notebook'))).toEqual([]);
    expect(codes(engine, source('calm'))).toEqual(['STYLE_TEMPLATE_UNKNOWN']);
    await expect(engine.compile(source('playful'))).rejects.toThrow(/^Engine secret is missing: /);
    const result = await createEngine({ secret: SECRET }).compile(source('playful'));
    expect(result.ok).toBe(true);
  });

  it('replaces a default with the option, never merging the two', () => {
    const gapOnly = createEngine({ components: [gapDefinition] });
    expect(gapOnly.manifests.map((m) => m.tag)).toEqual(['astl-gap']);
    expect(codes(gapOnly, source('notebook'))).toEqual(['ELEMENT_UNKNOWN']);
    expect(codes(createEngine({ styleTemplates: [] }), source('notebook'))).toEqual([
      'STYLE_TEMPLATE_UNKNOWN',
    ]);
    const extended = createEngine({
      components: [...builtInDefinitions],
      styleTemplates: [...builtInStyleTemplates],
    });
    expect(extended.manifests).toEqual(builtInManifests);
  });

  it('keeps the public in-browser secret long enough for the engine', () => {
    expect(() => createEngine({ secret: IN_BROWSER_SECRET })).not.toThrow();
  });
});

describe('@astl/astrolabe/server', () => {
  it('offers the grading endpoint with the same default engine', () => {
    expect(typeof server.createGradingHandler).toBe('function');
    expect(typeof server.createMemoryAttemptStore).toBe('function');
    expect(server.createEngine().manifests).toEqual(builtInManifests);
    expect(server.builtInDefinitions).toBe(builtInDefinitions);
  });

  it("checks LaTeX formulas at once, where the default engine's converter loads with the first one", () => {
    const wrong = '<astl-doc lang="en"><p><astl-latex>\\frac{1}{</astl-latex></p></astl-doc>';
    const codes = (engine: { validate(s: string): { issues: readonly { code: string }[] } }) =>
      engine.validate(wrong).issues.map((issue) => issue.code);
    expect(codes(server.createEngine())).toContain('LATEX_INVALID');
    expect(codes(createEngine())).not.toContain('LATEX_INVALID');
  });
});
