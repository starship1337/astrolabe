import fc from 'fast-check';
import { parseFragment } from 'parse5';
import { describe, expect, it } from 'vitest';
import { MATH_TAGS } from '../../core/src/mathml.js';
import { DRAWINGS } from '../../core/src/testing/drawings.js';
import { DRAWN_WRITINGS, LOOSE_WRITINGS, WRITINGS } from '../../core/src/testing/writings.js';
import { drawingSvg } from './drawing.js';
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
    expect(['', ' \n '].map((value) => writingHtml(value))).toEqual(['', '']);
  });

  it('has a drawing in its place as a picture, in a paragraph of its own', () => {
    const picture = (value: string, lang: string) =>
      `<p>${drawingSvg(value, { paper: 'squares', cropped: true, lang })}</p>`;
    expect(writingHtml(`a\n${DRAWINGS.garden}\n* b`)).toBe(
      `<p>a</p>${picture(DRAWINGS.garden, 'en')}<ul><li>b</li></ul>`,
    );
    // Decimals on axes are the language's.
    const x = { from: 0, to: 1, square: 0.1 };
    const axes = JSON.stringify({ format: 'drawing/2', items: [{ type: 'axes', at: [60, 260], x, y: x }] });
    expect(writingHtml(axes, { lang: 'pl' })).toBe(picture(axes, 'pl'));
    expect(writingHtml(axes, { lang: 'pl' })).toContain('>0,2</text>');
    // One of a version nobody knows here says nothing.
    expect(writingHtml('a\n{"format":"drawing/9","items":[{"type":"cube"}]}')).toBe('<p>a</p>');
  });

  it('writes nothing of a value as markup', () => {
    const picture = ['svg', 'g', 'rect', 'ellipse', 'path', 'text', 'tspan', 'switch', 'foreignObject'];
    const allowed = new Set(['p', 'ul', 'ol', 'li', 'strong', 'em', 'u', ...MATH_TAGS, ...picture]);
    const drawn = (item: object) => JSON.stringify({ format: 'drawing/1', items: [item] });
    const hostile = [
      '</p><script>alert(1)</script>',
      '<u onclick="alert(1)">a</u>',
      '**<img src=x onerror=alert(1)>**',
      '$\\text{</math><script>alert(1)</script>}$',
      '$\\href{javascript:alert(1)}{x}$ $<b onclick="a">$',
      '* <style>p{}</style>\n1. <!-- a -->',
      drawn({ type: 'text', at: [0, 0], text: '</text></svg><script>alert(1)</script>' }),
      drawn({ type: 'formula', at: [0, 0], latex: '\\text{</math></svg><img src=x onerror=alert(1)>}' }),
    ];
    const check = (value: string): void => {
      for (const { nodeName, attrs = [] } of elementsOf(writingHtml(value))) {
        expect(allowed, value).toContain(nodeName);
        for (const { name } of attrs) expect(name, value).not.toMatch(/^on|^(href|src|style|class|id)$/i);
      }
    };
    const written = [...Object.values(WRITINGS), ...Object.values(DRAWN_WRITINGS)];
    for (const value of [...hostile, ...written, ...LOOSE_WRITINGS.map(([, given]) => given)]) check(value);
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
