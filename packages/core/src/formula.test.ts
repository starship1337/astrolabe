import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  type FormulaNode,
  type FormulaOptions,
  formulaText,
  type MathNode,
  mathNodes,
  readFormula,
} from './formula.js';

const pl: FormulaOptions = { notation: 'maths', decimalComma: true };
const en: FormulaOptions = { notation: 'maths', decimalComma: false };
const chem: FormulaOptions = { notation: 'chemistry', decimalComma: true };

const latex = (source: string, options = pl) => readFormula(source, options).latex;
const key = (source: string, options = pl) => readFormula(source, options).key;
const problems = (source: string, options = pl) => readFormula(source, options).problems;

/** A MathML tree as markup, for short assertions. */
function markup(node: MathNode): string {
  if (typeof node === 'string') return node;
  const attrs = Object.entries(node.attrs)
    .map(([name, value]) => ` ${name}="${value}"`)
    .join('');
  return `<${node.tag}${attrs}>${node.children.map(markup).join('')}</${node.tag}>`;
}
const drawn = (source: string, options = pl) => markup(mathNodes(readFormula(source, options).tree));

describe('maths: what students type', () => {
  it('writes the scenarios of the issues as LaTeX', () => {
    expect(latex('3/4')).toBe('\\frac{3}{4}');
    expect(latex('x^{2} + 1')).toBe('x^{2}+1');
    expect(latex('x^2+1')).toBe('x^{2}+1');
    expect(latex('3,5')).toBe('3{,}5');
    // In English a comma between digits is punctuation: a space keeps it apart from the number after it.
    expect(latex('3,5', en)).toBe('3, 5');
  });

  it('takes the run before and after a slash, up to a space, an operator or brackets', () => {
    expect(latex('2x/3')).toBe('\\frac{2x}{3}');
    expect(latex('1/2x')).toBe('\\frac{1}{2x}');
    expect(latex('1/2 x')).toBe('\\frac{1}{2}x');
    expect(latex('(x+1)/2')).toBe('\\frac{x+1}{2}');
    expect(latex('(x+1)/(x-1)')).toBe('\\frac{x+1}{x-1}');
    expect(latex('a+b/2')).toBe('a+\\frac{b}{2}');
    expect(latex('2·3/4')).toBe('2\\cdot \\frac{3}{4}');
    expect(latex('x^2/4')).toBe('\\frac{x^{2}}{4}');
    expect(latex('1/x^2')).toBe('\\frac{1}{x^{2}}');
    expect(latex('√2/2')).toBe('\\frac{\\sqrt{2}}{2}');
    expect(latex('a/b/c')).toBe('\\frac{\\frac{a}{b}}{c}');
    expect(latex('5!/2')).toBe('\\frac{5!}{2}');
  });

  it('reads function names typed as words where a word starts, and writes them as LaTeX does', () => {
    expect(latex('sin x')).toBe('\\sin x');
    expect(latex('sinx')).toBe('\\sin x');
    expect(latex('2sin(x)')).toBe('2\\sin(x)');
    expect(latex('sin^2 x + cos^2 x = 1')).toBe('\\sin^{2}x+\\cos^{2}x=1');
    expect(latex('log_2 8')).toBe('\\log_{2}8');
    expect(latex('ln x')).toBe('\\ln x');
    // The Polish tangent and cotangent have no LaTeX command of their own.
    expect(latex('tg α')).toBe('\\operatorname{tg}\\alpha');
    expect(latex('ctg x')).toBe('\\operatorname{ctg}x');
    expect(latex('\\operatorname{tg}\\alpha')).toBe('\\operatorname{tg}\\alpha');
    expect(latex('\\tg x')).toBe('\\operatorname{tg}x');
    // Inside a word they are letters (x·s·i·n·y), and a name that is no function is not taken.
    expect(latex('xsin y')).toBe('xsiny');
    expect(problems('\\operatorname{foo} x')).toContainEqual({
      code: 'unsupported',
      command: '\\operatorname',
    });
  });

  it('takes two spellings of one function as one, but not its argument in brackets for one without', () => {
    expect(key('tan x')).toBe(key('tg x'));
    expect(key('cot x')).toBe(key('ctg x'));
    expect(key('\\sin x')).toBe(key('sin x'));
    expect(key('sin x')).not.toBe(key('sin(x)'));
    expect(key('sin x')).not.toBe(key('s·i·n·x'));
  });

  it('shows a function apart from its neighbours, and letters that would read as one apart from each other', () => {
    const shown = (source: string) => readFormula(source, pl).shown;
    expect(shown('sinx')).toBe('sin x');
    expect(shown('2sin(x)')).toBe('2 sin(x)');
    expect(shown('\\log_{2}8')).toBe('log_2 8');
    expect(shown('\\exp x')).toBe('exp x');
    expect(shown('s i n')).toBe('si n');
    expect(shown('xsin y')).toBe('xsiny');
    for (const source of ['s i n', 'c t g x', 'l n', 'sin s i n', 'x s i n', '\\exp^2 x'])
      expect(key(shown(source)), source).toBe(key(source));
  });

  it('reads scripts: a number, a signed number, a letter, brackets or a group', () => {
    expect(latex('x^10')).toBe('x^{10}');
    expect(latex('x^-1')).toBe('x^{-1}');
    expect(latex('x^n')).toBe('x^{n}');
    expect(latex('x^(n+1)')).toBe('x^{n+1}');
    expect(latex('a_1')).toBe('a_{1}');
    expect(latex('a_1^2')).toBe(latex('a^2_1'));
    expect(latex('x²+y³')).toBe('x^{2}+y^{3}');
    expect(latex('a₁₂')).toBe('a_{12}');
    expect(latex('(a+b)^2')).toBe('(a+b)^{2}');
    expect(latex('{2x}^2')).toBe('{2x}^{2}');
  });

  it('reads roots', () => {
    expect(latex('√2')).toBe('\\sqrt{2}');
    expect(latex('√(x+1)')).toBe('\\sqrt{x+1}');
    expect(latex('√x^2')).toBe('\\sqrt{x^{2}}');
    expect(latex('√(x+1)^2')).toBe('\\sqrt{(x+1)^{2}}');
    expect(latex('∛8')).toBe('\\sqrt[3]{8}');
    expect(latex('\\sqrt[3]{x}')).toBe('\\sqrt[3]{x}');
    expect(latex('\\sqrt{2}')).toBe('\\sqrt{2}');
  });

  it('turns typing shortcuts and signs into one operator each', () => {
    expect(latex('2*3')).toBe('2\\cdot 3');
    expect(latex('2·3')).toBe('2\\cdot 3');
    expect(latex('a<=b')).toBe('a\\le b');
    expect(latex('a>=b')).toBe('a\\ge b');
    expect(latex('a!=b')).toBe('a\\ne b');
    expect(latex('x=+-2')).toBe('x=\\pm 2');
    expect(latex('6:2')).toBe('6:2');
    expect(latex('2πr')).toBe('2\\pi r');
    expect(latex('90°')).toBe('90^{\\circ}');
    expect(latex('50%')).toBe('50\\%');
  });

  it('takes the LaTeX of the subset', () => {
    expect(latex('\\frac{3}{4}')).toBe('\\frac{3}{4}');
    expect(latex('\\dfrac34')).toBe('\\frac{3}{4}');
    expect(latex('\\frac12')).toBe('\\frac{1}{2}');
    expect(latex('\\left( x \\right)')).toBe('(x)');
    expect(latex('2 \\times 3 \\div 4')).toBe('2\\times 3\\div 4');
    expect(latex('\\pi r^{2}')).toBe('\\pi r^{2}');
    expect(latex('|x|')).toBe('|x|');
  });

  it('reads absolute values inside one another, though a bar looks the same on both sides', () => {
    const said = (node: FormulaNode): string => {
      if (node.type === 'row') return node.items.map(said).join(' ');
      if (node.type === 'number') return node.digits;
      if (node.type !== 'fence') return 'text' in node ? node.text : '';
      const [open, close] = node.open === '|' ? ['abs(', ')'] : [node.open, node.close];
      return `${open}${said(node.body)}${node.close && close}`;
    };
    for (const [text, is] of Object.entries({
      // One opens where a part is to come, and closes where none follows.
      '||x|-1|': 'abs(abs(x) − 1)',
      '|1-|x||': 'abs(1 − abs(x))',
      '|||x|-2|-1|': 'abs(abs(abs(x) − 2) − 1)',
      '||x|-|x-2||': 'abs(abs(x) − abs(x − 2))',
      '|sin|x||': 'abs(sin abs(x))',
      // Between two parts it closes what is open, unless one further on then closes nothing.
      '|x||y|': 'abs(x) abs(y)',
      '|x|y|z|': 'abs(x) y abs(z)',
      '|2|x|-3|': 'abs(2 abs(x) − 3)',
      '|3|2|x|-1|-4|': 'abs(3 abs(2 abs(x) − 1) − 4)',
      '2|-3|': '2 abs(− 3)',
      // LaTeX may say which side it is.
      '\\left|x\\left|y\\right|z\\right|': 'abs(x abs(y) z)',
      '\\left|2\\left|-x\\right|-3\\right|': 'abs(2 abs(− x) − 3)',
      // Brackets keep theirs to themselves.
      '|(|x|-1)(x+2)|': 'abs((abs(x) − 1) (x + 2))',
      // A pair with nothing in it yet, as a button puts it: the next one goes inside.
      '||': 'abs()',
      '||||': 'abs(abs())',
      '|x+|||': 'abs(x + abs())',
      // Not finished yet: what is there already is read as it will be.
      '||x': 'abs(abs(x',
      '|2|x|-3': 'abs(2 abs(x) − 3',
      '||x|-1': 'abs(abs(x) − 1',
    }))
      expect(said(readFormula(text, pl).tree), text).toBe(is);
  });

  it("closes an absolute value after a script or a root that is a function's name, as it does with braces round it", () => {
    for (const [text, is] of Object.entries({
      '|x^ln|2': '|x^{\\ln}|2',
      '|x^-ln|2': '|x^{-\\ln}|2',
      '|x_log|2': '|x_{\\log}|2',
      '|√ln|2': '|\\sqrt{\\ln}|2',
      // Of a function on its own it is the part to come.
      '|x + ln|2||': '|x+\\ln|2||',
    })) {
      const typed = readFormula(text, pl);
      expect([typed.latex, typed.problems], text).toEqual([is, []]);
      expect(key(is), text).toBe(typed.key);
    }
  });

  it('keeps the space before a unit, written in its text or set before it, and grades without it', () => {
    expect(latex('26\\text{ m}')).toBe('26\\text{ m}');
    expect(latex('5\\,\\text{cm}')).toBe('5\\text{ cm}');
    expect(latex('5\\; \\mathrm{kg}')).toBe('5\\text{ kg}');
    expect(latex('\\text{gdy }x=1')).toBe('\\text{gdy }x=1');
    expect(drawn('26\\text{ m}')).toContain('<mn>26</mn><mtext>\u00a0m</mtext>');
    expect(drawn('5\\,\\text{cm}')).toBe(drawn('5\\text{ cm}'));
    expect(formulaText(readFormula('26\\text{ m}', pl))).toBe('26 m');
    // As in LaTeX, a typed space sets none, nor does one inside \mathrm or a negative one.
    expect(drawn('5 \\text{cm}')).toContain('<mtext>cm</mtext>');
    expect(drawn('5\\mathrm{ cm }')).toContain('<mtext>cm</mtext>');
    expect(drawn('5\\!\\text{cm}')).toContain('<mtext>cm</mtext>');
    expect(key('26\\text{ m}')).toBe(key('26\\text{m}'));
    expect(key('5\\,\\text{cm}')).toBe(key('5\\text{cm}'));
    expect(key('\\text{ a b }')).not.toBe(key('\\text{ab}'));
  });

  it('says what is not complete or not known, never throwing', () => {
    expect(problems('3/')).toEqual([{ code: 'empty' }]);
    expect(problems('x^')).toEqual([{ code: 'empty' }]);
    expect(problems('(x+1')).toEqual([{ code: 'unclosed', bracket: '(' }]);
    expect(problems('x+1)')).toEqual([{ code: 'unopened', bracket: ')' }]);
    expect(problems('\\int x')).toEqual([{ code: 'unsupported', command: '\\int' }]);
    expect(problems('x@y')).toEqual([{ code: 'character', character: '@' }]);
    expect(problems('x^2+1')).toEqual([]);
    expect(latex('3/')).toBe('\\frac{3}{}');
    expect(problems('('.repeat(40))).toContainEqual({ code: 'too-deep' });
  });
});

describe('maths: the normal form grading compares', () => {
  it('ignores spaces, braces, the size of brackets and the spelling of signs', () => {
    expect(key('x^{2} + 1')).toBe(key('x^2+1'));
    expect(key('\\frac{3}{4}')).toBe(key('3/4'));
    expect(key('\\dfrac{3}{4}')).toBe(key('\\frac34'));
    expect(key('\\left(x+1\\right)^{2}')).toBe(key('(x+1)^2'));
    expect(key('2\\times 3')).toBe(key('2·3'));
    expect(key('2*3')).toBe(key('2\\cdot3'));
    expect(key('6÷2')).toBe(key('6:2'));
    expect(key('a \\leq b')).toBe(key('a<=b'));
    expect(key('x²')).toBe(key('x^2'));
    expect(key('90^\\circ')).toBe(key('90°'));
    expect(key('{^\\circ}^3')).toBe(key('{°}^3'));
    expect(key('5−2')).toBe(key('5-2'));
  });

  it('takes a decimal comma and a decimal point as the same number where the language writes a comma', () => {
    expect(key('3,5')).toBe(key('3.5'));
    expect(key('3{,}5')).toBe(key('3,5'));
    expect(key('3,5', en)).not.toBe(key('3.5', en));
  });

  it('keeps what changes the formula: order, form, brackets', () => {
    expect(key('x^2+1')).not.toBe(key('1+x^2'));
    expect(key('2x')).not.toBe(key('2·x'));
    expect(key('1/2')).not.toBe(key('0,5'));
    expect(key('(x+1)')).not.toBe(key('x+1'));
    expect(key('2x/3')).not.toBe(key('2(x/3)'));
  });
});

describe('maths: the text a field shows', () => {
  it('reads back to the same formula', () => {
    for (const source of [
      '3/4',
      'x^2 + 1',
      '(a+b)/2',
      'a + b/2',
      '2x/3',
      '1/2 x',
      '√(x+1)',
      '√2/2',
      '\\frac{1}{2}^{2}',
      'a/(b/c)',
      '((a+b))/2',
      '2·3 ≤ 7',
      'x = -1',
      '\\sin x',
      '\\sqrt{2}1',
      'x^{2}3',
      '3,5x',
      '{2x}^2',
      '|x - 1|',
    ]) {
      const first = readFormula(source, pl);
      const again = readFormula(first.shown, pl);
      expect(again.key, `${source} -> ${first.shown}`).toBe(first.key);
    }
  });

  it('shows the signs a student types', () => {
    expect(readFormula('\\frac{x+1}{2}', pl).shown).toBe('(x + 1)/2');
    expect(readFormula('x^{2}+1', pl).shown).toBe('x^2 + 1');
    expect(readFormula('2\\cdot3', pl).shown).toBe('2·3');
    expect(readFormula('3{,}5', pl).shown).toBe('3,5');
    expect(readFormula('a\\le b', pl).shown).toBe('a ≤ b');
  });

  it('reads any text without throwing; a complete value reads back the same, one with problems never complete', () => {
    fc.assert(
      fc.property(fc.string({ maxLength: 40 }), (text) => {
        const first = readFormula(text, pl);
        const again = readFormula(first.latex, pl);
        if (first.problems.length === 0) expect(again.key).toBe(first.key);
        else expect(again.problems.length).toBeGreaterThan(0);
      }),
      { numRuns: 1000 },
    );
  });

  it('reads back typed formulas from the shown text', () => {
    const part = fc.constantFrom(
      'x',
      'y',
      '2',
      '3,5',
      '(x+1)',
      '√2',
      'x^2',
      'a_1',
      'π',
      '1/2',
      '\\frac{1}{3}',
      'sin x',
      'tg α',
      'log_2 8',
      'cos^2 x',
      '2sin(x)',
      's',
      'n',
    );
    const operator = fc.constantFrom('+', '-', '·', ':', '=', ' ', '/', '≤');
    const formula = fc
      .tuple(part, fc.array(fc.tuple(operator, part), { maxLength: 4 }))
      .map(([first, rest]) => first + rest.map(([o, p]) => o + p).join(''));
    fc.assert(
      fc.property(formula, (text) => {
        const first = readFormula(text, pl);
        expect(readFormula(first.shown, pl).key, `${text} -> ${first.shown}`).toBe(first.key);
      }),
      { numRuns: 400 },
    );
  });
});

describe('maths: MathML', () => {
  it('draws fractions, scripts, roots and operators', () => {
    expect(drawn('3/4')).toBe('<math><mfrac><mn>3</mn><mn>4</mn></mfrac></math>');
    expect(drawn('x^2+1')).toBe(
      '<math><mrow><msup><mi>x</mi><mn>2</mn></msup><mo>+</mo><mn>1</mn></mrow></math>',
    );
    expect(drawn('3,5')).toBe('<math><mn>3,5</mn></math>');
    expect(drawn('2*3')).toBe('<math><mrow><mn>2</mn><mo>⋅</mo><mn>3</mn></mrow></math>');
    expect(drawn('√2')).toBe('<math><msqrt><mn>2</mn></msqrt></math>');
  });

  it('draws a function upright, applied to what follows after a thin space, as TeX does', () => {
    const fn = (name: string) => `<mrow><mi>${name}</mi><mo>\u2061</mo></mrow>`;
    const thin = '<mspace width="0.1667em"></mspace>';
    expect(drawn('sin x')).toBe(`<math><mrow>${fn('sin')}${thin}<mi>x</mi></mrow></math>`);
    expect(drawn('2sin(x)')).toBe(
      `<math><mrow><mn>2</mn>${thin}${fn('sin')}<mrow><mo fence="true" stretchy="false">(</mo><mi>x</mi><mo fence="true" stretchy="false">)</mo></mrow></mrow></math>`,
    );
    expect(drawn('log_2 8')).toBe(
      `<math><mrow><mrow><msub><mi>log</mi><mn>2</mn></msub><mo>\u2061</mo></mrow>${thin}<mn>8</mn></mrow></math>`,
    );
    expect(formulaText(readFormula('log_2 8', pl))).toBe('log₂ 8');
    expect(formulaText(readFormula('2tg α', pl))).toBe('2 tg α');
  });

  it('says a minus that begins a side of an equation with its number, not as a sign between two', () => {
    const said = (source: string) => formulaText(readFormula(source, pl));
    expect(said('y=-x+5')).toBe('y = −x + 5');
    expect(said('-2<x<=-1')).toBe('−2 < x ≤ −1');
    expect(said('x=\\pm 3')).toBe('x = ±3');
    expect(said('a-b')).toBe('a − b');
  });

  it('draws brackets the size of the line they hold, as LaTeX draws typed ones, and grows them around a fraction', () => {
    const line = (ch: string) => `<mo fence="true" stretchy="false">${ch}</mo>`;
    const grows = (ch: string) => `<mo fence="true">${ch}</mo>`;
    expect(drawn('2(x+1)')).toBe(
      `<math><mrow><mn>2</mn><mrow>${line('(')}<mrow><mi>x</mi><mo>+</mo><mn>1</mn></mrow>${line(')')}</mrow></mrow></math>`,
    );
    expect(drawn('|x|')).toBe(`<math><mrow>${line('|')}<mi>x</mi>${line('|')}</mrow></math>`);
    // Still to be closed: the open bracket is drawn the same way.
    expect(drawn('2(x+1')).toContain(`<mrow>${line('(')}<mrow><mi>x</mi>`);
    // A fraction is taller than a line: its brackets grow with it, as `\left( \right)` would draw them.
    expect(drawn('(1/2)^2')).toContain(`${grows('(')}<mfrac><mn>1</mn><mn>2</mn></mfrac>${grows(')')}`);
    expect(drawn('2((1/2)+1)')).toBe(
      `<math><mrow><mn>2</mn><mrow>${grows('(')}<mrow><mrow>${grows('(')}<mfrac><mn>1</mn><mn>2</mn></mfrac>${grows(')')}</mrow><mo>+</mo><mn>1</mn></mrow>${grows(')')}</mrow></mrow></math>`,
    );
  });

  it('draws a sign that starts a term close to it, as TeX does, wherever the term stands', () => {
    // First in its row a browser knows it by itself; after another sign it would leave room on both sides: x = − 5.
    const prefix = (sign: string) => `<mo form="prefix">${sign}</mo>`;
    expect(drawn('x = -5')).toBe(`<math><mrow><mi>x</mi><mo>=</mo>${prefix('−')}<mn>5</mn></mrow></math>`);
    expect(drawn('2*-3')).toContain(`<mo>⋅</mo>${prefix('−')}<mn>3</mn>`);
    expect(drawn('x = +-2')).toContain(`<mo>=</mo>${prefix('±')}<mn>2</mn>`);
    expect(drawn('-5')).toBe('<math><mrow><mo>−</mo><mn>5</mn></mrow></math>');
    // After a sign that belongs to what is before it, a minus takes away.
    expect(drawn('5!-3')).toContain('<mo>!</mo><mo>−</mo><mn>3</mn>');
    expect(drawn('a-b')).toContain('<mi>a</mi><mo>−</mo><mi>b</mi>');
    // In a script no sign has room around it.
    expect(drawn('a^(2*-3)')).toContain('<mo lspace="0" rspace="0">⋅</mo><mo lspace="0" rspace="0">−</mo>');
  });

  it('draws what is still to be typed as an empty box, and what is not known as an error', () => {
    expect(drawn('3/')).toBe(
      '<math><mfrac><mn>3</mn><mi mathvariant="normal" data-empty="">□</mi></mfrac></math>',
    );
    expect(drawn('x@')).toBe('<math><mrow><mi>x</mi><mtext data-error="">@</mtext></mrow></math>');
  });
});

describe('chemistry: mhchem', () => {
  it('writes the scenario of the issue as \\ce', () => {
    expect(readFormula('2H2 + O2 -> 2H2O', chem).latex).toBe('\\ce{2H2 + O2 -> 2H2O}');
    expect(readFormula('\\ce{2H2 + O2 -> 2H2O}', chem).latex).toBe('\\ce{2H2 + O2 -> 2H2O}');
  });

  it('shows arrows, gases and hydrates as signs, and writes them as mhchem reads them', () => {
    const typed = readFormula('CuSO4·5H2O → CuSO4 + 5H2O↑', chem);
    expect(typed.latex).toBe('\\ce{CuSO4*5H2O -> CuSO4 + 5H2O ^}');
    expect(typed.shown).toBe('CuSO4·5H2O → CuSO4 + 5H2O ↑');
    expect(readFormula(typed.latex, chem).shown).toBe(typed.shown);
    expect(readFormula('A <=> B', chem).shown).toBe('A ⇌ B');
    expect(readFormula('BaSO4 v', chem).shown).toBe('BaSO4 ↓');
  });

  it('compares spellings of the same equation as equal', () => {
    const k = (s: string) => readFormula(s, chem).key;
    expect(k('2H2 + O2 -> 2H2O')).toBe(k('2H2  +  O2→2H2O'));
    expect(k('2 H2O')).toBe(k('2H2O'));
    expect(k('Fe^3+')).toBe(k('Fe^{3+}'));
    expect(k('Na+ + Cl-')).toBe(k('Na^+ + Cl^-'));
    expect(k('CuSO4*5H2O')).toBe(k('CuSO4·5H2O'));
    expect(k('CuSO4*5H2O')).toBe(k('CuSO4.5H2O'));
    expect(k('A <=> B')).toBe(k('A ⇌ B'));
    expect(k('CO2 ^')).toBe(k('CO2↑'));
    expect(k('H2O')).not.toBe(k('H2O2'));
    expect(k('2H2O')).not.toBe(k('H2O'));
    expect(k('Fe3+')).not.toBe(k('Fe^3+'));
  });

  it('reads digits after an element as its index and a sign right after a substance as its charge', () => {
    const d = (s: string) => drawn(s, chem);
    expect(d('H2O')).toBe(
      '<math><mrow><msub><mi mathvariant="normal">H</mi><mn>2</mn></msub><mi mathvariant="normal">O</mi></mrow></math>',
    );
    // A charge's sign takes no room around it, as in TeX: Fe³⁺, not Fe³ ⁺.
    const sign = (s: string) => `<mo lspace="0" rspace="0">${s}</mo>`;
    expect(d('Fe^3+')).toBe(`<math><msup><mi>Fe</mi><mrow><mn>3</mn>${sign('+')}</mrow></msup></math>`);
    expect(d('Fe3+')).toBe(`<math><msubsup><mi>Fe</mi><mn>3</mn>${sign('+')}</msubsup></math>`);
    expect(d('Cl-')).toBe(`<math><msup><mi>Cl</mi>${sign('−')}</msup></math>`);
    expect(d('CH3-CH3')).toContain('</msub><mo>−</mo><msub><mi>CH</mi>');
    // Brackets the size of the letters, as mhchem draws them: Ca(OH)₂, not a size larger and wider.
    const line = (ch: string) => `<mo fence="true" stretchy="false">${ch}</mo>`;
    expect(d('H2O(l)')).toContain(`${line('(')}<mi mathvariant="normal">l</mi>${line(')')}`);
    expect(d('Ca(OH)2')).toContain(`<msub><mrow>${line('(')}<mi>OH</mi>${line(')')}</mrow><mn>2</mn></msub>`);
    expect(d('(NH4)2SO4')).toContain(
      `<msub><mrow>${line('(')}<msub><mi>NH</mi><mn>4</mn></msub>${line(')')}`,
    );
    expect(d('2H2 + O2 -> 2H2O')).toContain('<mo>+</mo>');
    expect(d('2H2 + O2 -> 2H2O')).toContain('<mo>→</mo>');
  });

  it('reads a plus glued to an arrow as the plus written apart, as its \\ce writes it: between substances, else a problem', () => {
    // Found by the round trip of "both notations" (seed -686915477): `0 +->` had a problem its `\ce{0 + ->}` had not.
    for (const typed of ['0 +->', 'A +->', '2H2 + O2 ->2H2O']) {
      const first = readFormula(typed, chem);
      expect(first.problems, typed).toEqual([]);
      expect(readFormula(first.latex, chem).key, typed).toBe(first.key);
    }
    expect(readFormula('0 +->', chem).latex).toBe('\\ce{0 + ->}');
    expect(readFormula('+->', chem).problems).toEqual([{ code: 'character', character: '+' }]);
    expect(readFormula(readFormula('+->', chem).latex, chem).problems).toEqual([
      { code: 'character', character: '+' },
    ]);
  });

  it('reads a plus typed with no spaces between two substances as joining them, as its \\ce writes it', () => {
    const k = (s: string) => readFormula(s, chem).key;
    expect(readFormula('2Mg+O2->2MgO', chem)).toMatchObject({
      latex: '\\ce{2Mg + O2 -> 2MgO}',
      shown: '2Mg + O2 → 2MgO',
      problems: [],
    });
    expect(k('2Mg+O2->2MgO')).toBe(k('2Mg + O2 -> 2MgO'));
    expect(k('H2+O2')).toBe(k('H2 + O2'));
    expect(k('NaCl->Na++Cl-')).toBe(k('NaCl -> Na+ + Cl-'));
    expect(k('H++OH-->H2O')).toBe(k('H+ + OH- -> H2O'));
    expect(k('Fe3++e-->Fe2+')).toBe(k('Fe3+ + e- -> Fe2+'));
    expect(k('BaCl2+(NH4)2SO4')).toBe(k('BaCl2 + (NH4)2SO4'));
    expect(k('2Na+2H2O->2NaOH+H2')).toBe(k('2Na + 2H2O -> 2NaOH + H2'));
    // At the end of a substance, before another sign, a bracket or a state, a plus is its charge.
    expect(k('Na+')).toBe(k('Na^+'));
    expect(k('Na+(aq)')).toBe(k('Na^+(aq)'));
    expect(k('Na+(aq)+Cl-(aq)')).toBe(k('Na^+(aq) + Cl^-(aq)'));
    expect(readFormula('Na+(aq)', chem).problems).toEqual([]);
    expect(readFormula('Na+++Cl', chem).problems).toContainEqual({ code: 'character', character: '+' });
  });

  it('says what mhchem notation it does not read', () => {
    expect(readFormula('A ->[T] B', chem).problems).toContainEqual({ code: 'unsupported', command: '->[' });
    expect(readFormula('\\ce{^{14}C}', chem).problems.length).toBeGreaterThan(0);
    expect(readFormula('H2O & CO2', chem).problems).toContainEqual({ code: 'character', character: '&' });
    expect(readFormula('2H2 + O2 -> 2H2O', chem).problems).toEqual([]);
  });

  it('reads any text without throwing; a complete value reads back the same, one with problems never complete', () => {
    fc.assert(
      fc.property(fc.string({ maxLength: 40 }), (text) => {
        const first = readFormula(text, chem);
        const again = readFormula(first.latex, chem);
        if (first.problems.length === 0) expect(again.key).toBe(first.key);
        else expect(again.problems.length).toBeGreaterThan(0);
      }),
      { numRuns: 1000 },
    );
  });
});

describe('both notations: text made of their own signs', () => {
  const piece = fc.constantFrom(
    ...'0123456789xyzab+-*/^_()[]{}|\\,.;:=<>!%°√∛π·×÷ ²³₁₂→⇌↑↓HOCNaSFe'.split(''),
    '\\frac',
    '\\sqrt',
    '\\cdot',
    '\\text{a}',
    '\\text{ a}',
    '\\,\\text{a}',
    '\\left(',
    '\\right)',
    '->',
    '<=>',
    '^3+',
    '(aq)',
    '\\ce{',
    'sin',
    'cos',
    'tg',
    'ctg',
    'log',
    'ln',
    's',
    'i',
    'n',
    't',
    'g',
    'l',
    '\\sin',
    '\\exp',
    '\\operatorname{tg}',
  );
  const text = fc.array(piece, { maxLength: 24 }).map((pieces) => pieces.join(''));
  for (const options of [pl, en, chem, { notation: 'chemistry', decimalComma: false } as const])
    it(`reads back its value, and its shown text, the same (${options.notation}, decimal comma ${options.decimalComma})`, () => {
      fc.assert(
        fc.property(text, (typed) => {
          const first = readFormula(typed, options);
          const again = readFormula(first.latex, options);
          if (first.problems.length > 0)
            expect(again.problems.length, `${typed} -> ${first.latex}`).toBeGreaterThan(0);
          else {
            expect(again.key, `${typed} -> ${first.latex}`).toBe(first.key);
            if (options.notation === 'maths')
              expect(readFormula(first.shown, options).key, `${typed} -> ${first.shown}`).toBe(first.key);
          }
        }),
        { numRuns: 3000 },
      );
    });
});

describe('formulas nobody means, which an answer may hold all the same', () => {
  /** Reads a formula and draws it, the way a grader and a page do. */
  const read = (source: string, options: FormulaOptions = pl) => {
    const started = performance.now();
    const formula = readFormula(source, options);
    markup(mathNodes(formula.tree));
    formulaText(formula);
    return { codes: formula.problems.map((p) => p.code), took: performance.now() - started };
  };

  // 23 levels: where each takes twice the time of the one in it, that is seconds, and yet it ends.
  it.each(['\\frac{', '\\frac{1}{', '\\sqrt[5]{'])('reads %s one in another in no time', (part) => {
    const { codes, took } = read(part.repeat(23));
    expect(codes).toContain('unclosed');
    expect(took).toBeLessThan(500);
  });

  it.each([
    ['\u221a', pl],
    ['x^', pl],
    ['\u00b0', pl],
    ['*', chem],
  ] as const)('gives up on 20,000 characters of %s, without throwing', (part, options) => {
    const { codes, took } = read(part.repeat(20_000 / part.length), options);
    expect(codes).toEqual(['too-deep']);
    expect(took).toBeLessThan(500);
  });
});
