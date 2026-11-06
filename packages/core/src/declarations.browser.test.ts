/**
 * What a visual edit does to a style: ProseMirror writes it through `el.style.cssText`, also in an inert document, and
 * the source is what the browser reads back. `cleanStyle` must keep all of that, or a save would lose declarations.
 */
import { describe, expect, it } from 'vitest';
import { cleanStyle, STYLE_PROPERTIES } from './declarations.js';
import { ALLOWED_SAMPLES, COMBINATIONS } from './testing/styles.js';

const inert = document.implementation.createHTMLDocument('');

/** What the browser makes of a style. */
function canonical(style: string): string {
  const el = inert.createElement('div');
  el.style.cssText = style;
  return el.style.cssText;
}

/** Each declaration of a style as computed longhands, to compare what two forms of a style mean. */
function meaning(style: string): Record<string, string> {
  const el = inert.createElement('div');
  el.style.cssText = style;
  const longhands: Record<string, string> = {};
  for (const name of Array.from(el.style)) longhands[name] = el.style.getPropertyValue(name);
  return longhands;
}

describe('cleanStyle on what browsers write back', () => {
  it('Given every allowed property and value, Then the browser understands it, and its form comes through whole', () => {
    expect(Object.keys(ALLOWED_SAMPLES).sort()).toEqual([...STYLE_PROPERTIES].sort());
    for (const [name, values] of Object.entries(ALLOWED_SAMPLES)) {
      for (const value of values) {
        const style = `${name}: ${value}`;
        const written = canonical(style);
        expect(written, `the browser refuses ${style}`).not.toBe('');
        const clean = cleanStyle(written);
        expect(clean.removed, `${style} -> ${written}`).toEqual([]);
        // The fixed point: browser -> clean -> browser is the same style, however many times it goes round.
        expect(canonical(clean.style), `${style} -> ${written}`).toBe(written);
        expect(cleanStyle(canonical(clean.style)).style).toBe(clean.style);
      }
    }
  });

  it.each(COMBINATIONS)('Given %s, Then what the browser folds or expands comes through whole', (style) => {
    const clean = cleanStyle(style);
    expect(clean.removed).toEqual([]);
    const written = canonical(clean.style);
    const again = cleanStyle(written);
    expect(again.removed, written).toEqual([]);
    expect(meaning(again.style)).toEqual(meaning(style));
    expect(canonical(again.style)).toBe(written);
  });
});
