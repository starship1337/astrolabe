/**
 * A view's formulas as LaTeX: what authors' LaTeX (Temml's MathML), their own MathML and students' formulas come to,
 * and that what is written is LaTeX a converter reads as the same formula.
 */
import { type ElementNode, element, isElement } from '@astl/core';
import { mathNodes, readFormula } from '@astl/core/formula';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { parseHtml } from './html.js';
import { latexConverter } from './latex.js';
import { markupOf } from './markup.js';
import { mathLatex } from './math-latex.js';

/** What `<astl-latex>` puts in a view, as LaTeX again. */
function again(tex: string): string {
  const converted = latexConverter.convert(tex, false);
  if (converted === null || !converted.ok) throw new Error(`Temml refused ${tex}`);
  return mathLatex(element('math', {}, converted.nodes));
}

const ofMarkup = (markup: string): string =>
  mathLatex(parseHtml(markup).find((node) => isElement(node)) as ElementNode);

describe('mathLatex', () => {
  it.each([
    ['2 \\cdot 30 + 2 \\times 20 = 100', '2\\cdot 30+2\\times 20=100'],
    ['\\frac{3}{4} + 3{,}5', '\\frac{3}{4}+3{,}5'],
    ['x_1^2 + (a+b)^2 + (2x)_n', 'x_{1}^{2}+(a+b)^{2}+(2x)_{n}'],
    ['\\sqrt{2} + \\sqrt[3]{x+1}', '\\sqrt{2}+\\sqrt[3]{x+1}'],
    ['{x^2}^3 + 12^{-1}', '{x^{2}}^{3}+12^{-1}'],
    ["f'(x)", "f'(x)"],
    ['a \\neq b \\le c \\ge d', 'a\\ne b\\le c\\ge d'],
    ['\\sin^2 \\alpha + \\cos 30^\\circ', '\\sin^{2}\\alpha+\\cos 30^{∘}'],
    ['\\operatorname{tg} \\alpha', '\\operatorname{tg}\\alpha'],
    ['\\lim_{x \\to 0} f(x)', '\\mathrm{lim}_{x\\to 0}f(x)'],
    ['\\sum_{i=1}^{n} i', '∑_{i=1}^{n}i'],
    ['\\int_0^1 x\\,dx', '∫_{0}^{1}x\\,dx'],
    ['\\binom{n}{k}', '({n \\atop k})'],
    ['\\overline{AB} \\parallel \\vec{u}', '\\overline{AB}\\parallel\\vec{u}'],
    ['\\overset{IV}{C}', '\\overset{IV}{C}'],
    ['\\{1, 2, 3\\} + 1{,}5', '\\{1, 2, 3\\}+1{,}5'],
    ['50\\% \\text{ of } \\$8', '50\\%\\text{ of }\\$8'],
    ['\\text{pole} = a \\cdot h', '\\text{pole}=a\\cdot h'],
    ['5\\,\\mathrm{km/h}', '5\\,\\mathrm{km}/\\mathrm{h}'],
    ['\\begin{cases} x+y=3 \\\\ x-y=1 \\end{cases}', '\\{\\begin{matrix}x+y=3 \\\\ x-y=1\\end{matrix}'],
    ['\\begin{pmatrix} 1 & 2 \\\\ 3 & 4 \\end{pmatrix}', '(\\begin{matrix}1 & 2 \\\\ 3 & 4\\end{matrix})'],
    ['\\ce{2H2 + O2 -> 2H2O}', '2\\,\\mathrm{H}_{2}+\\mathrm{O}_{2}\\to 2\\,\\mathrm{H}_{2}\\mathrm{O}'],
    ['\\ce{SO4^2-}', '\\mathrm{SO}_{4}^{2-}'],
    ['\\ce{Ca(OH)2}', '\\mathrm{Ca}(\\mathrm{OH})_{2}'],
    ['\\ce{^{14}_{6}C}', '{}_{6}^{14}\\mathrm{C}'],
    ['\\pu{5 m s-1}', '5\\ \\mathrm{m}\\,\\mathrm{s}^{-1}'],
  ])('%s', (tex, latex) => {
    expect(again(tex)).toBe(latex);
    // LaTeX for any reader: converted once more, it is the same formula.
    expect(again(latex)).toBe(latex);
  });

  it.each([
    ['<math><mfrac><mn>1</mn><mn>2</mn></mfrac><mo>&#x2062;</mo><mi>x</mi></math>', '\\frac{1}{2}x'],
    ['<math><mi>sin</mi><mo>&#x2061;</mo><mi>x</mi></math>', '\\sin x'],
    ['<math><mn>12.5</mn><mi mathvariant="normal">g</mi></math>', '12.5\\mathrm{g}'],
    ['<math><menclose notation="top bottom"><mi>x</mi></menclose></math>', '\\underline{\\overline{x}}'],
    ['<math><mi>x</mi><mphantom><mn>2</mn></mphantom></math>', 'x'],
    [
      '<math><mmultiscripts><mi>C</mi><mn>2</mn><mo>+</mo><mprescripts></mprescripts><mn>6</mn><mn>14</mn></mmultiscripts></math>',
      '{}_{6}^{14}C_{2}^{+}',
    ],
    ['<math><mn>2</mn><mn>3</mn></math>', '2\\,3'],
    ['<math></math>', ''],
  ])("an author's own MathML: %s", (markup, latex) => {
    expect(ofMarkup(markup)).toBe(latex);
  });

  it("keeps a student's formula the one it is", () => {
    const options = { notation: 'maths', decimalComma: true } as const;
    const part = fc.constantFrom(
      '2',
      'x',
      '3,5',
      'α',
      '(x+1)',
      'x^2',
      'a_1',
      '√2',
      '√(x+1)',
      '∛8',
      '1/2',
      '|x|',
      'sin x',
      'π',
      '90°',
      '50%',
      'x^(1/2)',
    );
    const sign = fc.constantFrom('+', '-', '·', ':', '=', '≤', '≠', '/', ' ');
    const formula = fc
      .tuple(part, fc.array(fc.tuple(sign, part), { maxLength: 4 }))
      .map(([first, rest]) => first + rest.map((pair) => pair.join('')).join(''));
    fc.assert(
      fc.property(formula, (written) => {
        const read = readFormula(written, options);
        const latex = ofMarkup(`<math>${markupOf(mathNodes(read.tree))}</math>`);
        expect(readFormula(latex, options).key, latex).toBe(read.key);
      }),
      { numRuns: 1000 },
    );
  });
});
