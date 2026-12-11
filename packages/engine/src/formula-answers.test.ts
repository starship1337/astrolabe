/**
 * Students' formulas against the LaTeX converter: the value a formula field stores (`@astl/core/formula`) is LaTeX that
 * Temml (with mhchem) converts without a problem, and the formula the field draws has the parts, in the same order and
 * places, as the MathML Temml makes of that value. So what a student sees is what any LaTeX renderer shows, and what
 * an author's `<astl-latex>` shows.
 */
import type { ElementNode, Node } from '@astl/core';
import { type FormulaOptions, type MathNode, mathNodes, readFormula } from '@astl/core/formula';
import { describe, expect, it } from 'vitest';
import { latexConverter } from './latex.js';

/** Wrappers that only space or pad, and attributes: what stays is the parts and where they stand. */
const SKIP = new Set(['mspace', 'mphantom']);
const FLAT = new Set(['math', 'mrow', 'mpadded', 'mstyle']);
const TOKENS = new Set(['mi', 'mn', 'mo', 'mtext']);

/** A token by its text, or a structure with its places (a fraction's two, a script's base and scripts). */
type Part = { readonly tag: string; readonly text: string; readonly places: readonly (readonly Part[])[] };

/** One tree as parts, whichever tree it is: `children` and `text` say how to read a node. */
function partsOf<T>(
  node: T,
  children: (n: T) => readonly T[] | null,
  text: (n: T) => string,
  tag: (n: T) => string,
): Part[] {
  const kids = children(node);
  if (kids === null) return text(node).trim() === '' ? [] : [{ tag: '#', text: text(node), places: [] }];
  const name = tag(node);
  if (SKIP.has(name)) return [];
  const read = (n: T) => partsOf(n, children, text, tag);
  if (FLAT.has(name)) return kids.flatMap(read);
  if (TOKENS.has(name)) return [{ tag: name, text: kids.map(text).join(''), places: [] }];
  if (name === 'msqrt') return [{ tag: name, text: '', places: [kids.flatMap(read)] }];
  return [{ tag: name, text: '', places: kids.map(read) }];
}

const fromTemml = (node: Node): Part[] =>
  partsOf<Node>(
    node,
    (n) => (n.type === 'text' ? null : (n as ElementNode).children),
    (n) => (n.type === 'text' ? n.value : ''),
    (n) => (n as ElementNode).tag,
  );

const fromOurs = (node: MathNode): Part[] =>
  partsOf<MathNode>(
    node,
    (n) => (typeof n === 'string' ? null : n.children),
    (n) => (typeof n === 'string' ? n : ''),
    (n) => (typeof n === 'string' ? '#' : n.tag),
  );

/**
 * Parts as one line: tokens by their text, structures by name. mhchem hangs scripts on an empty base after the
 * element (`H` then `_2`); this hangs them on the element: both read `H_(2)` here.
 */
function line(parts: readonly Part[]): string {
  const out = parts.map((part) => {
    const [first = [], second = [], third = []] = part.places;
    switch (part.tag) {
      case '#':
      case 'mi':
      case 'mn':
      case 'mo':
      case 'mtext':
        return part.text;
      case 'mfrac':
        return `frac(${line(first)},${line(second)})`;
      case 'msqrt':
        return `sqrt(${line(first)})`;
      case 'mroot':
        return `root(${line(first)},${line(second)})`;
      case 'msub':
        return `${line(first)}_(${line(second)})`;
      case 'msup':
        return `${line(first)}^(${line(second)})`;
      case 'msubsup':
        return `${line(first)}_(${line(second)})^(${line(third)})`;
      case 'mover':
      case 'munder':
        // mhchem's reaction arrow: the arrow over nothing.
        return second.length === 0 ? line(first) : `${part.tag}(${line(first)},${line(second)})`;
      default:
        return `${part.tag}(${part.places.map(line).join(',')})`;
    }
  });
  return out
    .join(' ')
    .replace(/\s+/g, ' ')
    .replace(/ (?=[_^]\()/g, '')
    .trim();
}

/** Both drawings of a formula as lines, and Temml's problem if it had one. */
function compare(source: string, options: FormulaOptions): { ours: string; temml: string; ok: boolean } {
  const formula = readFormula(source, options);
  const converted = latexConverter.convert(formula.latex, false);
  if (converted === null || !converted.ok) return { ours: '', temml: '', ok: false };
  return {
    ours: line(fromOurs(mathNodes(formula.tree))),
    // LaTeX's degree is a ring as a superscript; the field draws the degree sign.
    temml: line(converted.nodes.flatMap(fromTemml)).replace(/\^\(∘\)/g, ' °'),
    ok: true,
  };
}

const maths: FormulaOptions = { notation: 'maths', decimalComma: true };
const chemistry: FormulaOptions = { notation: 'chemistry', decimalComma: true };

describe('a formula field draws what Temml draws of its value', () => {
  it.each([
    '3/4',
    'x^2 + 1',
    'x^{2} + 1',
    '(a+b)/2',
    'a + b/2',
    '2x/3',
    '1/2 x',
    '√2',
    '√(x+1)',
    '∛8',
    'x^-1',
    'a_1 + a_2',
    '2·3 : 6',
    '3,5 + 1,25',
    '2πr',
    'x ≤ 5',
    'x ≠ 0',
    '|x - 1|',
    '90°',
    '(x+1)^2 = x^2 + 2x + 1',
    '\\frac{1}{2} + \\frac{1}{3}',
    'sin x',
    'tg α',
    'ctg 2x',
    'log_2 8',
    'sin^2 x + cos^2 x = 1',
    '2sin(x)',
    'ln x + 1',
  ])('maths: %s', (source) => {
    const { ours, temml, ok } = compare(source, maths);
    expect(ok, `Temml refused ${readFormula(source, maths).latex}`).toBe(true);
    expect(temml).not.toBe('');
    expect(ours).toBe(temml);
  });

  it.each([
    '2H2 + O2 -> 2H2O',
    'H2O',
    'Fe^3+',
    'Fe^{3+}',
    'Fe3+',
    'SO4^2-',
    'Na+ + Cl- -> NaCl',
    'CuSO4*5H2O',
    'CuSO4·5H2O',
    'H2O(l)',
    'Ca(OH)2',
    'CO2 ^',
    'BaSO4 v',
    'CH3-CH3',
    'CH2=CH2',
    'N2 + 3H2 <=> 2NH3',
    'C6H12O6',
    '2H+ + 2e- -> H2',
    '(NH4)2SO4',
    '2Mg+O2->2MgO',
    'NaCl->Na++Cl-',
    'H++OH-->H2O',
    'Na+(aq) + Cl-(aq)',
    'BaCl2+(NH4)2SO4',
  ])('chemistry: %s', (source) => {
    const { ours, temml, ok } = compare(source, chemistry);
    expect(ok, `Temml refused ${readFormula(source, chemistry).latex}`).toBe(true);
    expect(temml).not.toBe('');
    expect(ours).toBe(temml);
  });
});
