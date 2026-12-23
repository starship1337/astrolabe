import fc from 'fast-check';
import { parseFragment } from 'parse5';
import { describe, expect, it } from 'vitest';
import { MATH_TAGS } from '../../core/src/mathml.js';
import { LOOSE_WRITINGS, WRITINGS } from '../../core/src/testing/writings.js';
import { writingHtml } from './writing.js';

interface Parsed {
  readonly nodeName: string;
  readonly attrs?: readonly { readonly name: string; readonly value: string }[];
  readonly childNodes?: readonly Parsed[];
}

/** Every element and comment of a piece of HTML as a browser reads it. */
function elementsOf(html: string): readonly Parsed[] {
  const all = (node: Parsed): readonly Parsed[] => [node, ...(node.childNodes ?? []).flatMap(all)];
  return (
    (parseFragment(html) as Parsed).childNodes?.flatMap(all).filter((node) => node.nodeName !== '#text') ?? []
  );
}

describe('writingHtml', () => {
  it('writes paragraphs, lists, marks and formulas', () => {
    expect(writingHtml(WRITINGS.breath)).toBe(
      '<p>Podczas biegu <strong>mięśnie</strong> potrzebują więcej <em>energii</em>, a do tego potrzebny jest <u>tlen</u>.</p>' +
        '<p>\u00A0</p><p>Głębszy i częstszy oddech:</p>' +
        '<ul><li>dostarcza do krwi więcej tlenu,</li><li>szybciej usuwa <strong>dwutlenek węgla</strong>.</li></ul>' +
        '<p>Dlatego po biegu oddychamy szybciej.</p>',
    );
    expect(writingHtml('1. $x^2$\n2. $\\ce{H2O}$')).toBe(
      '<ol><li><math><msup><mi>x</mi><mn>2</mn></msup></math></li>' +
        '<li><math><mrow><msub><mi mathvariant="normal">H</mi><mn>2</mn></msub><mi mathvariant="normal">O</mi></mrow></math></li></ol>',
    );
  });

  it('is empty without an answer', () => {
    expect(['', ' \n '].map(writingHtml)).toEqual(['', '']);
  });

  it('writes nothing of a value as markup', () => {
    const allowed = new Set(['p', 'ul', 'ol', 'li', 'strong', 'em', 'u', ...MATH_TAGS]);
    const hostile = [
      '</p><script>alert(1)</script>',
      '<u onclick="alert(1)">a</u>',
      '**<img src=x onerror=alert(1)>**',
      '$\\text{</math><script>alert(1)</script>}$',
      '$\\href{javascript:alert(1)}{x}$ $<b onclick="a">$',
      '* <style>p{}</style>\n1. <!-- a -->',
    ];
    const check = (value: string): void => {
      for (const { nodeName, attrs = [] } of elementsOf(writingHtml(value))) {
        expect(allowed, value).toContain(nodeName);
        for (const { name } of attrs) expect(name, value).not.toMatch(/^on|^(href|src|style|class|id)$/i);
      }
    };
    for (const value of [...hostile, ...Object.values(WRITINGS), ...LOOSE_WRITINGS.map(([, given]) => given)])
      check(value);
    const signs = fc.constantFrom(
      ...[
        '<',
        '>',
        '"',
        '&',
        '$',
        '**',
        '<u>',
        '</u>',
        '<script>',
        '<!--',
        'a',
        ' ',
        '\n',
        '\\',
        '{',
        '}',
        '1. ',
      ],
    );
    fc.assert(fc.property(fc.string({ unit: signs, maxLength: 30 }), check));
  });
});
