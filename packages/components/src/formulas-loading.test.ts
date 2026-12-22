/**
 * Formulas while their converter is still loading (a browser fetches it with the first formula): they go unchecked, so
 * nothing in a document is wrong because of them yet. Every fixture, with a formula of its own as the only content of
 * each child that takes formatted text (an option, a card, a prompt, a mark), is checked by an engine that has the
 * converter and by one still loading it: the second may know less, never report an issue the first does not.
 */
import { type ComponentManifest, element, type Issue, type Node, text } from '@astl/core';
import { parseHtml, serializeHtml } from '@astl/engine';
import { describe, expect, it } from 'vitest';
import { conformanceEngine, createConformanceEngine, fixtures, manifestOf } from './testing/fixtures.js';

const loaded = conformanceEngine();
const loading = createConformanceEngine({ convert: () => null });

/** The source with nothing but a formula, another in each place, in every child that takes formatted text. */
function onlyFormulas(source: string): { readonly source: string; readonly count: number } {
  let count = 0;
  const visit = (nodes: readonly Node[], parent: ComponentManifest | undefined): Node[] =>
    nodes.map((node) => {
      if (node.type === 'text') return node;
      if (parent?.children.find((child) => child.tag === node.tag)?.content === 'inline') {
        count += 1;
        return { ...node, children: [element('astl-latex', {}, [text(`x_{${count}}`)])] };
      }
      return { ...node, children: visit(node.children, manifestOf(node.tag) ?? parent) };
    });
  return { source: serializeHtml(visit(parseHtml(source), undefined)), count };
}

const named = ({ severity, code, at }: Issue): string => `${severity} ${code} ${at.path}`;

/** What only the engine still loading its converter reports. */
function onlyLoading(source: string): string[] {
  const known = new Set(loaded.validate(source).issues.map(named));
  return loading
    .validate(source)
    .issues.map(named)
    .filter((issue) => !known.has(issue));
}

describe('formulas whose converter is still loading', () => {
  it('Given a card, an option or a prompt that is only a formula, Then no fixture gets an issue the converter would not give', () => {
    const wrong: Record<string, string[]> = {};
    let places = 0;
    for (const fixture of fixtures) {
      const { source, count } = onlyFormulas(fixture.source);
      places += count;
      const found = [...onlyLoading(fixture.source), ...onlyLoading(source)];
      if (found.length > 0) wrong[fixture.id] = found;
    }
    expect(places).toBeGreaterThan(300);
    expect(wrong).toEqual({});
  });

  it('Given a flash card whose front is only a formula, Then it is not empty, and one without anything is', () => {
    const cards = (front: string): string =>
      `<astl-doc lang="en"><astl-flash-cards id="oxides"><astl-front>${front}</astl-front><astl-back>Rust</astl-back></astl-flash-cards></astl-doc>`;
    const issues = (front: string) => loading.validate(cards(front)).issues.map((issue) => issue.code);
    expect(issues('<astl-latex>\\ce{Fe2O3}</astl-latex>')).toEqual([]);
    expect(issues('<astl-latex></astl-latex>')).toEqual(['FLASH_CARDS_FRONT_EMPTY']);
    expect(issues('')).toEqual(['FLASH_CARDS_FRONT_EMPTY']);
  });
});
