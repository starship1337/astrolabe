/**
 * A formula of a view as LaTeX, for whoever reads a question as text (brief.ts). A view keeps MathML alone
 * (`@astl/core/mathml`), whatever its author wrote. Signs, functions and numbers are written as in a formula answer
 * (`readFormula`), so a question and the answers to it read alike; a sign that notation has no name for (⇌, ∑) stays
 * as it is.
 */
import { childElements, type ElementNode, textContent } from '@astl/core';
import { readFormula } from '@astl/core/formula';

/** Characters that nothing draws: function application, invisible times, separator and plus. */
const INVISIBLE = /[\u2061-\u2064]/g;
/** Signs that carry their limits as scripts: sums, products, integrals, unions. */
const LARGE = /^[\u220F-\u2211\u222B-\u2233\u22C0-\u22C3]$/;
const UPRIGHT = '\\mathrm{';

const shown = (node: ElementNode): string => textContent(node).replace(INVISIBLE, '').trim();

/** Characters LaTeX reads as its own, kept as what they are. */
export const texEscaped = (text: string): string => text.replace(/[\\{}$%#&_]/g, '\\$&');

function sign(text: string): string {
  const { latex, problems } = readFormula(text, { notation: 'maths', decimalComma: true });
  return problems.length === 0 ? latex : texEscaped(text);
}

/** Letters: one in italics is itself; a word (a unit, an element, a function) and an upright letter say so. */
function letters(node: ElementNode): string {
  const text = shown(node);
  const latex = sign(text);
  const word = [...text].length > 1 || node.attrs.mathvariant === 'normal';
  return word && /^\p{L}+$/u.test(latex) ? `${UPRIGHT}${latex}}` : latex;
}

/** Parts side by side, with the spaces LaTeX needs. */
function joined(parts: readonly string[]): string {
  return parts.reduce((line, part) => {
    const command = /\\[A-Za-z]+$/.test(line);
    // A script with nothing under it, as chemistry has them, belongs to the letter, number or bracket before it.
    if (/^[_^]/.test(part) && (command || !/[\p{L}\p{N})\]}]$/u.test(line))) return `${line}{}${part}`;
    if (command && /^[A-Za-z0-9]/.test(part)) return `${line} ${part}`;
    // Two numbers stay two.
    if (/\d$/.test(line) && /^\d/.test(part)) return `${line}\\,${part}`;
    if (part.startsWith(UPRIGHT) && /\\mathrm\{\p{L}+\}$/u.test(line))
      return line.slice(0, -1) + part.slice(UPRIGHT.length);
    return line + part;
  }, '');
}

function row(nodes: readonly ElementNode[]): string {
  return joined(
    nodes.map((node, i) => {
      if (node.tag !== 'mspace') return mathLatex(node);
      // Room around a sign is the sign's own; between two letters or numbers it keeps them apart.
      const width = Number.parseFloat(node.attrs.width ?? '0');
      const beside = [nodes[i - 1], nodes[i + 1]];
      if (!(width > 0) || beside.some((other) => other === undefined || other.tag === 'mo')) return '';
      return width < 0.9 ? '\\,' : '\\quad ';
    }),
  );
}

/** What a script stands at, in braces unless it is one sign, one number or a pair of brackets. */
const base = (latex: string): string =>
  /^(?:.|\d+(?:(?:\.|\{,\})\d+)?|\\[A-Za-z]+(?:\{[^{}]*\})?|[([|][^()[\]|]*[)\]|])?$/u.test(latex)
    ? latex
    : `{${latex}}`;

const scripts = (sub: string, sup: string): string =>
  (sub === '' ? '' : `_{${sub}}`) + (sup === '' ? '' : /^'+$/.test(sup) ? sup : `^{${sup}}`);

/** The scripts of `mmultiscripts` come in pairs, a lower one and an upper one. */
const pairs = (latex: readonly string[]): string =>
  latex.map((sub, i) => (i % 2 === 0 ? scripts(sub, latex[i + 1] ?? '') : '')).join('');

/** An element of the MathML subset, `math` included, as LaTeX. */
export function mathLatex(node: ElementNode): string {
  const nodes = childElements(node);
  const [first] = nodes;
  const part = (index: number): string => {
    const child = nodes[index];
    return child === undefined ? '' : mathLatex(child);
  };
  switch (node.tag) {
    case 'mi':
      return letters(node);
    case 'mn':
    case 'mo':
      // A comma between two numbers that close up reads as a decimal one.
      return shown(node) === ',' ? ', ' : sign(shown(node));
    case 'mtext':
    case 'ms': {
      const text = textContent(node).replace(/\s+/gu, ' ');
      return text === ' ' ? '\\ ' : text === '' ? '' : `\\text{${texEscaped(text)}}`;
    }
    case 'mfrac':
      // Without its line it is one thing over another, as in a binomial coefficient.
      return Number.parseFloat(node.attrs.linethickness ?? '1') === 0
        ? `{${part(0)} \\atop ${part(1)}}`
        : `\\frac{${part(0)}}{${part(1)}}`;
    case 'msqrt':
      return `\\sqrt{${row(nodes)}}`;
    case 'mroot':
      return `\\sqrt[${part(1)}]{${part(0)}}`;
    case 'msub':
    case 'msup':
    case 'msubsup': {
      const [sub, sup] = node.tag === 'msup' ? ['', part(1)] : [part(1), part(2)];
      // Scripts before their letter hang on something that is there and does not show.
      const under = part(0) === '' && first !== undefined && first.children.length > 0 ? '{}' : base(part(0));
      const script = scripts(sub, sup);
      return script === '' && under === '{}' ? '' : under + script;
    }
    case 'munder':
    case 'mover':
    case 'munderover': {
      const [under, over] = node.tag === 'mover' ? ['', part(1)] : [part(1), part(2)];
      const text = first === undefined ? '' : shown(first);
      if (LARGE.test(text) || (first?.tag === 'mi' && text.length > 1)) return part(0) + scripts(under, over);
      const capped =
        over === '' ? part(0) : over === '\\to' ? `\\vec{${part(0)}}` : `\\overset{${over}}{${part(0)}}`;
      return under === '' ? capped : `\\underset{${under}}{${capped}}`;
    }
    case 'mmultiscripts': {
      const at = nodes.findIndex(({ tag }) => tag === 'mprescripts');
      const latex = nodes.map(mathLatex);
      const [before, after] = at < 0 ? [[], latex.slice(1)] : [latex.slice(at + 1), latex.slice(1, at)];
      return joined([before.length === 0 ? '' : `{}${pairs(before)}`, base(part(0)) + pairs(after)]);
    }
    case 'mtable':
      return `\\begin{matrix}${nodes.map((cells) => childElements(cells).map(mathLatex).join(' & ')).join(' \\\\ ')}\\end{matrix}`;
    case 'menclose':
      return (node.attrs.notation ?? '')
        .split(' ')
        .reduce(
          (inner, line) =>
            `\\${line === 'top' ? 'overline' : line === 'bottom' ? 'underline' : 'boxed'}{${inner}}`,
          row(nodes),
        );
    case 'mphantom':
      return '';
    default:
      return row(nodes);
  }
}
