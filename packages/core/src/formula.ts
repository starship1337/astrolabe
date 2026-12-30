/**
 * Formulas that students type as answers (a `math` or `chemistry` gap): the notation they type, read into a tree, and
 * three ways out of it. The player draws the tree as MathML (`mathNodes`); the answer's value is LaTeX (`latex`), which
 * any LaTeX renderer shows the same; grading compares one normal form (`key`). The same reader checks an author's
 * answer, so whatever an answer holds, a student can type.
 *
 * Maths: a line of text as on a calculator, with LaTeX of a small subset where a student knows it. `3/4` is a stacked
 * fraction (the slash takes what stands right before and after it, without a space; brackets around a whole part are
 * dropped: `(x+1)/2`), `x^2` and `a_1` are scripts (a number, a letter or a bracket: `x^(n+1)`), `√2` and `√(x+1)` are
 * roots, `*` is the multiplication dot, `<=`, `>=`, `!=` and `+-` are ≤, ≥, ≠ and ±. A decimal comma is part of a
 * number where the content language writes one (`3,5`).
 *
 * Chemistry: mhchem's notation, as `\ce{...}` takes it (`2H2 + O2 -> 2H2O`, `Fe^3+`, `SO4^2-`, `CuSO4*5H2O`, `H2O(l)`,
 * `CO2 ^`), read the way mhchem reads it: digits after an element are its index, a `+` with spaces around it joins two
 * substances and at the end of one is its charge. Students leave the spaces out: a `+` with another substance right
 * after it joins the two as well (`2Mg+O2`, `Na++Cl-`). The value is `\ce{...}`, a joining `+` with its spaces.
 *
 * `@astl/core/formula`, not in the main entry: only formula answers need it (the engine's grading, and the player's
 * formula field, which loads on first use).
 */

/** How a formula is written: maths, or chemistry in mhchem's notation. */
export type FormulaNotation = 'maths' | 'chemistry';

export interface FormulaOptions {
  readonly notation: FormulaNotation;
  /** The content language writes a decimal comma: a comma between digits belongs to the number (`3,5`). */
  readonly decimalComma: boolean;
}

/** One part of a formula. Operators and letters are kept as the characters they show (`·`, `−`, `π`). */
export type FormulaNode =
  /**
   * Parts side by side; `group`: written in braces (`{x+1}`), one part for a script or the fraction slash, `unclosed`
   * while its closing brace is still to come.
   */
  | {
      readonly type: 'row';
      readonly items: readonly FormulaNode[];
      readonly group?: boolean;
      readonly unclosed?: boolean;
    }
  /** Digits, with `.` between the whole part and the decimals; `comma`: typed with a decimal comma. */
  | { readonly type: 'number'; readonly digits: string; readonly comma: boolean }
  /** A letter (italic), or upright: a function name, an element symbol, a state of matter. */
  | { readonly type: 'name'; readonly text: string; readonly upright: boolean }
  | { readonly type: 'op'; readonly text: string }
  /** Brackets around a part; `close` is empty when the student has not closed them yet. */
  | { readonly type: 'fence'; readonly open: string; readonly close: string; readonly body: FormulaNode }
  | { readonly type: 'frac'; readonly num: FormulaNode; readonly den: FormulaNode }
  | { readonly type: 'root'; readonly index: FormulaNode | null; readonly body: FormulaNode }
  | {
      readonly type: 'scripts';
      readonly base: FormulaNode;
      readonly sub: FormulaNode | null;
      readonly sup: FormulaNode | null;
    }
  | { readonly type: 'text'; readonly text: string }
  /** A part still to be typed (`3/`, `x^`). */
  | { readonly type: 'empty' }
  /** What the notation does not know, as typed. */
  | { readonly type: 'error'; readonly text: string };

/** What keeps a formula from being complete, for the field to say and the editor to report. */
export type FormulaProblem =
  | { readonly code: 'unsupported'; readonly command: string }
  | { readonly code: 'character'; readonly character: string }
  | { readonly code: 'unclosed'; readonly bracket: string }
  | { readonly code: 'unopened'; readonly bracket: string }
  | { readonly code: 'empty' }
  /** Brackets one in another past any formula's need, or a source too long to read. */
  | { readonly code: 'too-deep' };

export interface Formula {
  readonly tree: FormulaNode;
  /** The value: LaTeX of the subset (`\frac{3}{4}`, `x^{2}+1`, `\ce{2H2 + O2 -> 2H2O}`). */
  readonly latex: string;
  /** The normal form grading compares: equal for spellings of the same formula (spaces, braces, `·` and `×`). */
  readonly key: string;
  /** The text a field shows for this formula, in the notation students type (`3/4`, `x^2 + 1`, `2H2 + O2 → 2H2O`). */
  readonly shown: string;
  readonly problems: readonly FormulaProblem[];
}

/** Abstract MathML: an element with attributes and children, or a text. Built into DOM by the player. */
export type MathNode =
  | {
      readonly tag: string;
      readonly attrs: Readonly<Record<string, string>>;
      readonly children: readonly MathNode[];
    }
  | string;

/** Brackets nested deeper than this are an error: a formula a student types never needs more. */
const MAX_DEPTH = 32;

/** A source longer than this is an error too, not read at all: the time a formula takes grows faster than its length. */
const MAX_LENGTH = 2000;

const EMPTY: FormulaNode = { type: 'empty' };

const row = (items: readonly FormulaNode[]): FormulaNode =>
  items.length === 1 ? (items[0] ?? EMPTY) : items.length === 0 ? EMPTY : { type: 'row', items };

const op = (text: string): FormulaNode => ({ type: 'op', text });

// ----------------------------------------------------------------------------------------------- maths: the notation

/** Pairs of words in one string (`'a α b β'`), as a map from the first word to the second. */
function pairs(text: string): Map<string, string> {
  const words = text.split(' ');
  const map = new Map<string, string>();
  for (let k = 0; k + 1 < words.length; k += 2) map.set(words[k] ?? '', words[k + 1] ?? '');
  return map;
}

/** Letters and signs by their LaTeX names; LaTeX writes each with the first name it has here. */
const LETTERS = pairs(
  'alpha α beta β gamma γ delta δ epsilon ε varepsilon ε zeta ζ eta η theta θ vartheta ϑ iota ι kappa κ lambda λ ' +
    'mu μ nu ν xi ξ pi π rho ρ sigma σ tau τ upsilon υ phi φ varphi φ chi χ psi ψ omega ω Gamma Γ Delta Δ Theta Θ ' +
    'Lambda Λ Xi Ξ Pi Π Sigma Σ Phi Φ Psi Ψ Omega Ω infty ∞ emptyset ∅ varnothing ∅',
);
const OPERATORS = pairs(
  'cdot · times × div ÷ pm ± mp ∓ le ≤ leq ≤ leqslant ≤ ge ≥ geq ≥ geqslant ≥ ne ≠ neq ≠ approx ≈ lt < gt > ' +
    'degree ° circ ∘ prime ′ ldots … dots … angle ∠ triangle △ perp ⊥ parallel ∥ in ∈ notin ∉ subset ⊂ cup ∪ ' +
    'cap ∩ to → rightarrow → Rightarrow ⇒ Leftrightarrow ⇔',
);
/** Function names, drawn upright. */
const FUNCTIONS = new Set('sin cos tan tg ctg cot log ln exp min max'.split(' '));
/** Functions LaTeX has no command for (the tangent and cotangent as Polish writes them): `\operatorname{tg}`. */
const NAMED_FUNCTIONS = new Set(['tg', 'ctg']);
/** Two spellings of one function, which grading takes as one: the first as the second. */
const SAME_FUNCTION = new Map([
  ['tan', 'tg'],
  ['cot', 'ctg'],
]);
/**
 * Function names students type as words (`sin x`, `tg α`, `log_2 8`), longest first: read as functions where a word
 * starts or right after another function (`sincos`), never inside a word (`xsin` is four letters).
 */
const TYPED_FUNCTIONS = ['ctg', 'cot', 'sin', 'cos', 'tan', 'log', 'exp', 'min', 'max', 'tg', 'ln'];
/** Signs that are operators as they are typed. */
const SIGNS = '+=<>≤≥≠≈±∓!%°,;′…∠△⊥∥∈∉⊂∪∩→⇒⇔×:÷·−';
/** What students type for a sign: shortcuts of two or three characters, and characters that look alike. */
const TYPED = pairs("<= ≤ >= ≥ != ≠ +- ± ... … - − – − * · ⋅ · ⩽ ≤ ⩾ ≥ ' ′");

/** Operators that stand after what they belong to: the fraction slash takes them with it (`5!/2`, `90°`). */
const POSTFIX = new Set(['!', '%', '°', '′']);

/** Super- and subscript characters, as what they hold. */
const SUPERSCRIPT_CHARS: Readonly<Record<string, string>> = {
  ...Object.fromEntries([...'⁰¹²³⁴⁵⁶⁷⁸⁹'].map((c, i) => [c, String(i)])),
  '⁺': '+',
  '⁻': '-',
  '⁼': '=',
  '⁽': '(',
  '⁾': ')',
  ⁿ: 'n',
  ⁱ: 'i',
};
const SUBSCRIPT_CHARS: Readonly<Record<string, string>> = {
  ...Object.fromEntries([...'₀₁₂₃₄₅₆₇₈₉'].map((c, i) => [c, String(i)])),
  '₊': '+',
  '₋': '-',
  '₌': '=',
  '₍': '(',
  '₎': ')',
  ₐ: 'a',
  ₑ: 'e',
  ₒ: 'o',
  ₓ: 'x',
  ₙ: 'n',
};

/** Brackets that show, by their opening character, and how LaTeX writes them. */
const CLOSE_OF: Readonly<Record<string, string>> = { '(': ')', '[': ']', '{': '}' };

/** A `|`, and whether it closes an absolute value or opens one. */
interface Bar {
  readonly t: 'bar';
  closes?: boolean;
}
type Token =
  | { readonly t: 'num'; readonly digits: string; readonly comma: boolean }
  | { readonly t: 'name'; readonly text: string; readonly upright: boolean }
  | { readonly t: 'op'; readonly text: string }
  | { readonly t: 'open'; readonly ch: string }
  | { readonly t: 'close'; readonly ch: string }
  | Bar
  | { readonly t: 'lbrace' }
  | { readonly t: 'rbrace' }
  | { readonly t: '^' }
  | { readonly t: '_' }
  | { readonly t: '/' }
  | { readonly t: 'root'; readonly index: string | null }
  | { readonly t: 'sup'; readonly text: string }
  | { readonly t: 'sub'; readonly text: string }
  | { readonly t: 'frac' }
  | { readonly t: 'sqrt' }
  | { readonly t: 'text'; readonly text: string }
  | { readonly t: 'space'; readonly set?: boolean }
  | { readonly t: 'error'; readonly text: string };

/** Characters that are a token by themselves. */
const SINGLE: Readonly<Record<string, Token>> = {
  '^': { t: '^' },
  _: { t: '_' },
  '/': { t: '/' },
  '{': { t: 'lbrace' },
  '}': { t: 'rbrace' },
  '(': { t: 'open', ch: '(' },
  '[': { t: 'open', ch: '[' },
  ')': { t: 'close', ch: ')' },
  ']': { t: 'close', ch: ']' },
  '|': { t: 'bar' },
  '√': { t: 'root', index: null },
  '∛': { t: 'root', index: '3' },
  '∜': { t: 'root', index: '4' },
  '∞': { t: 'name', text: '∞', upright: true },
  '∅': { t: 'name', text: '∅', upright: true },
};

const isDigit = (c: string | undefined): boolean => c !== undefined && c >= '0' && c <= '9';
const isLatin = (c: string | undefined): boolean => c !== undefined && /^[A-Za-z]$/.test(c);
const isGreek = (c: string): boolean => /^[Α-Ωα-ωϑϕ]$/u.test(c);

/** Whether LaTeX sets a space where the next token goes (`\,`); one typed between two parts of a formula sets none. */
function spaceSet(tokens: readonly Token[]): boolean {
  for (let i = tokens.length - 1; i >= 0; i--) {
    const token = tokens[i];
    if (token?.t !== 'space') return false;
    if (token.set === true) return true;
  }
  return false;
}

/** Reads a math formula's characters into tokens. Problems go to `problems`. */
function tokenize(source: string, decimalComma: boolean, problems: FormulaProblem[]): Token[] {
  const chars = [...source];
  const tokens: Token[] = [];
  let i = 0;
  const at = (k: number) => chars[k];
  const starts = (text: string) => chars.slice(i, i + [...text].length).join('') === text;
  while (i < chars.length) {
    const c = chars[i] ?? '';
    if (/\s/u.test(c)) {
      while (i < chars.length && /\s/u.test(chars[i] ?? '')) i++;
      tokens.push({ t: 'space' });
      continue;
    }
    if (isDigit(c) || (c === '.' && isDigit(at(i + 1)))) {
      let whole = '';
      while (isDigit(at(i))) whole += chars[i++];
      let comma = false;
      let decimals: string | null = null;
      if (at(i) === '.' && isDigit(at(i + 1))) {
        i++;
        decimals = '';
      } else if (decimalComma && at(i) === ',' && isDigit(at(i + 1))) {
        i++;
        decimals = '';
        comma = true;
      } else if (decimalComma && starts('{,}') && isDigit(at(i + 3))) {
        i += 3;
        decimals = '';
        comma = true;
      }
      if (decimals !== null) while (isDigit(at(i))) decimals += chars[i++];
      tokens.push({ t: 'num', digits: decimals === null ? whole : `${whole || '0'}.${decimals}`, comma });
      continue;
    }
    if (isLatin(c) || isGreek(c)) {
      const last = tokens.at(-1);
      const afterFunction = last?.t === 'name' && last.upright && FUNCTIONS.has(last.text);
      const name = isLatin(at(i - 1)) && !afterFunction ? undefined : TYPED_FUNCTIONS.find(starts);
      tokens.push(
        name === undefined
          ? { t: 'name', text: c, upright: false }
          : { t: 'name', text: name, upright: true },
      );
      i += name === undefined ? 1 : name.length;
      continue;
    }
    if (c === '\\') {
      const name = /^[A-Za-z]+/.exec(chars.slice(i + 1).join(''))?.[0];
      if (name === undefined) {
        const next = at(i + 1) ?? '';
        i += 2;
        if (',;:! '.includes(next) && next !== '') tokens.push({ t: 'space', set: next !== '!' });
        else if (next === '{') tokens.push({ t: 'open', ch: '{' });
        else if (next === '}') tokens.push({ t: 'close', ch: '}' });
        else if (next === '%') tokens.push({ t: 'op', text: '%' });
        else if (next === '|') tokens.push({ t: 'bar' });
        else {
          tokens.push({ t: 'error', text: `\\${next}` });
          problems.push({ code: 'unsupported', command: `\\${next}` });
        }
        continue;
      }
      i += 1 + name.length;
      if (name === 'frac' || name === 'dfrac' || name === 'tfrac' || name === 'cfrac')
        tokens.push({ t: 'frac' });
      else if (name === 'sqrt') tokens.push({ t: 'sqrt' });
      else if (name === 'left' || name === 'right' || name === 'big' || name === 'Big') {
        // Sizes of brackets: the bracket after them is what counts, browsers stretch brackets themselves. Of a bar they
        // say which side it is.
        const bar = name === 'left' || name === 'right' ? /^\s*\|/.exec(chars.slice(i).join('')) : null;
        if (bar !== null) tokens.push({ t: 'bar', closes: name === 'right' });
        i += bar?.[0].length ?? 0;
      } else if (name === 'text' || name === 'mathrm' || name === 'textrm' || name === 'mbox') {
        let k = i;
        while (/\s/u.test(chars[k] ?? '')) k++;
        if (chars[k] !== '{') {
          tokens.push({ t: 'error', text: `\\${name}` });
          problems.push({ code: 'empty' });
          continue;
        }
        let depth = 0;
        let text = '';
        let j = k;
        for (; j < chars.length; j++) {
          const ch = chars[j] ?? '';
          if (ch === '{') depth++;
          else if (ch === '}') depth--;
          if (depth === 0) break;
          if (j > k) text += ch;
        }
        if (depth !== 0) problems.push({ code: 'unclosed', bracket: '{' });
        i = Math.min(j + 1, chars.length);
        const words = text.replace(/\s+/gu, ' ');
        // A unit keeps the space before it, in its text (`26\text{ m}`) or set by LaTeX (`26\,\text{m}`).
        if (spaceSet(tokens)) tokens.push({ t: 'text', text: ` ${words.trimStart()}` });
        else tokens.push({ t: 'text', text: name === 'mathrm' ? words.trim() : words });
      } else if (name === 'operatorname') {
        // A function by its name (`\operatorname{tg}`), as the value of a typed tg is written.
        const group = /^\s*\{([A-Za-z]+)\}/.exec(chars.slice(i).join(''));
        const fn = group?.[1] ?? '';
        if (group !== null && FUNCTIONS.has(fn)) {
          tokens.push({ t: 'name', text: fn, upright: true });
          i += group[0].length;
        } else {
          tokens.push({ t: 'error', text: '\\operatorname' });
          problems.push({ code: 'unsupported', command: '\\operatorname' });
        }
      } else if (LETTERS.has(name)) {
        const letter = LETTERS.get(name) ?? name;
        tokens.push({ t: 'name', text: letter, upright: letter === '∞' || letter === '∅' });
      } else if (FUNCTIONS.has(name)) tokens.push({ t: 'name', text: name, upright: true });
      else if (OPERATORS.has(name)) tokens.push({ t: 'op', text: OPERATORS.get(name) ?? name });
      else {
        tokens.push({ t: 'error', text: `\\${name}` });
        problems.push({ code: 'unsupported', command: `\\${name}` });
      }
      continue;
    }
    if (Object.hasOwn(SUPERSCRIPT_CHARS, c) || Object.hasOwn(SUBSCRIPT_CHARS, c)) {
      const sup = Object.hasOwn(SUPERSCRIPT_CHARS, c);
      const table = sup ? SUPERSCRIPT_CHARS : SUBSCRIPT_CHARS;
      let text = '';
      while (i < chars.length && Object.hasOwn(table, chars[i] ?? '')) text += table[chars[i++] ?? ''];
      tokens.push(sup ? { t: 'sup', text } : { t: 'sub', text });
      continue;
    }
    const shortcut = [...TYPED.keys()].find(starts);
    if (shortcut !== undefined || SIGNS.includes(c)) {
      tokens.push({ t: 'op', text: shortcut === undefined ? c : (TYPED.get(shortcut) ?? c) });
      i += shortcut === undefined ? 1 : [...shortcut].length;
      continue;
    }
    const token = SINGLE[c];
    if (token !== undefined) {
      tokens.push({ ...token });
      i++;
      continue;
    }
    tokens.push({ t: 'error', text: c });
    problems.push({ code: 'character', character: c });
    i++;
  }
  pairBars(tokens);
  return tokens;
}

/** Tokens no part begins with, tokens that need a part after them, and those that take one name as it is. */
const AFTER_PART: ReadonlySet<Token['t']> = new Set(['op', 'close', 'rbrace', '/', '^', '_', 'sup', 'sub']);
const BEFORE_PART: ReadonlySet<Token['t']> = new Set(['open', 'lbrace', '/', 'root', 'sqrt', 'frac']);
const TAKES_ONE: ReadonlySet<Token['t']> = new Set(['^', '_', 'root', 'sqrt']);

/** Whether a part is to come after a token, or at the start. */
const awaitsPart = (token: Token | undefined): boolean =>
  token === undefined ||
  BEFORE_PART.has(token.t) ||
  (token.t === 'op' && !POSTFIX.has(token.text)) ||
  (token.t === 'name' && token.upright && FUNCTIONS.has(token.text));

/** One way to read the bars up to one: its side, how many are open after it, and what tells against the way. */
interface Way {
  readonly bar?: Bar;
  readonly closes: boolean;
  readonly open: number;
  readonly against: number;
  readonly before?: Way;
}
const NO_BARS: readonly Way[] = [{ closes: false, open: 0, against: 0 }];

/**
 * Tells the bars that close from those that open, as `|` is the same on both sides of an absolute value. One opens where
 * a part is to come (`||x|-1|`) and closes after a part, but there it may also open, as a product does (`x|x|`). Of all
 * ways to read the bars between two brackets the one with the least against it is taken: `|x|y|z|` is |x|·y·|z|, while
 * `|2|x|-3|` has |x| inside, as a bar right before a minus closes.
 */
function pairBars(tokens: readonly Token[]): void {
  const settle = (ways: readonly Way[]) => {
    // A bar left open tells against a way too.
    let [way] = ways.toSorted((a, b) => a.against - b.against + 10 * (a.open - b.open));
    for (; way?.bar !== undefined; way = way.before) way.bar.closes = way.closes;
  };
  const solid = tokens.filter(({ t }) => t !== 'space');
  const outer: (readonly Way[])[] = [];
  let ways = NO_BARS;
  solid.forEach((token, k) => {
    if (token.t === 'open' || token.t === 'lbrace') {
      outer.push(ways);
      ways = NO_BARS;
    } else if (token.t === 'close' || token.t === 'rbrace') {
      settle(ways);
      ways = outer.pop() ?? NO_BARS;
    }
    if (token.t !== 'bar') return;
    // What comes after all the bars in a row: those of `||` open before it together, or close.
    let end = k;
    while (solid[end]?.t === 'bar') end++;
    const [last, next] = [solid[k - 1], solid[end]];
    const part = next !== undefined && !AFTER_PART.has(next.t);
    // All that a script or a root takes, a function's name too, its sign before it: nothing is to come (`|x^ln|`).
    const taker = solid[solid[k - 2]?.t === 'op' ? k - 3 : k - 2];
    const taken = last?.t === 'name' && taker !== undefined && TAKES_ONE.has(taker.t);
    const least = new Map<number, Way>();
    for (const before of ways)
      for (const closes of token.closes === undefined ? [true, false] : [token.closes]) {
        const open = before.open + (closes ? -1 : 1);
        if (open < 0 || open > MAX_DEPTH) continue;
        const awaits = last?.t === 'bar' ? !before.closes : !taken && awaitsPart(last);
        let { against } = before;
        // A pair with nothing in it, more so with a part right after it: `||x` is not finished yet.
        if (closes && awaits) against += part ? 22 : 8;
        // A product, sooner with no bar open; before a sign or the end only where nothing else fits.
        if (!closes && !awaits) against += (part ? 4 : 99) + Math.min(before.open, 1);
        const key = closes ? -open : open;
        if (against < (least.get(key)?.against ?? Infinity))
          least.set(key, { bar: token, closes, open, against, before });
      }
    ways = [...least.values()];
  });
  for (const left of [...outer, ways]) settle(left);
}

/** An item of a sequence before the fraction slash is read: a part, a space, or the slash. */
type Item = FormulaNode | 'space' | '/';

/** Reads tokens into a tree: groups and brackets, then scripts, roots and `\frac`, then the fraction slash. */
class MathParser {
  #tokens: Token[];
  #i = 0;
  readonly #problems: FormulaProblem[];
  readonly #decimalComma: boolean;
  #depth = 0;

  constructor(tokens: Token[], problems: FormulaProblem[], decimalComma: boolean) {
    this.#tokens = tokens;
    this.#problems = problems;
    this.#decimalComma = decimalComma;
  }

  parse(): FormulaNode {
    const items = this.#sequence(false);
    while (this.#i < this.#tokens.length) {
      // A closing that nothing opened: kept as typed, and what follows read on.
      const token = this.#tokens[this.#i++];
      const bracket = token?.t === 'rbrace' ? '}' : token?.t === 'close' ? token.ch : '';
      this.#problems.push({ code: 'unopened', bracket });
      // A closing brace that is a token of its own was written `\}`.
      const text = token?.t === 'close' && bracket === '}' ? '\\}' : bracket;
      items.push({ type: 'error', text }, ...this.#sequence(false));
    }
    return slashes(items);
  }

  get #next(): Token | undefined {
    return this.#tokens[this.#i];
  }

  /** Items up to the end or a closing (left for the caller); with `bars`, up to a `|` that closes too. */
  #sequence(bars: boolean): Item[] {
    const items: Item[] = [];
    for (;;) {
      const token = this.#next;
      if (token === undefined || token.t === 'rbrace' || token.t === 'close') return items;
      if (bars && token.t === 'bar' && token.closes === true) return items;
      if (token.t === 'space' || token.t === '/') {
        this.#i++;
        items.push(token.t === 'space' ? 'space' : '/');
        continue;
      }
      if (token.t === 'op') {
        this.#i++;
        const last = items[items.length - 1];
        if (
          POSTFIX.has(token.text) &&
          last !== undefined &&
          last !== 'space' &&
          last !== '/' &&
          last.type !== 'op'
        ) {
          items[items.length - 1] = postfix(last, token.text);
        } else items.push(op(token.text));
        continue;
      }
      items.push(this.#scripts(this.#atom()));
    }
  }

  /** One atom: a number, a name, brackets, a group, a root, `\frac`, a text; at a script, an empty base. */
  #atom(): FormulaNode {
    const token = this.#next;
    if (token === undefined || token.t === '^' || token.t === '_' || token.t === 'sup' || token.t === 'sub')
      return EMPTY;
    this.#i++;
    switch (token.t) {
      case 'num':
        return { type: 'number', digits: token.digits, comma: token.comma };
      case 'name':
        return { type: 'name', text: token.text, upright: token.upright };
      case 'text':
        return { type: 'text', text: token.text };
      case 'error':
        return { type: 'error', text: token.text };
      case 'lbrace':
        return this.#nested(() => {
          const body = slashes(this.#sequence(false));
          const items = body.type === 'row' ? body.items : [body];
          if (this.#next?.t === 'rbrace') {
            this.#i++;
            return { type: 'row', items, group: true };
          }
          this.#problems.push({ code: 'unclosed', bracket: '{' });
          return { type: 'row', items, group: true, unclosed: true };
        });
      case 'open':
        return this.#nested(() => {
          const close = CLOSE_OF[token.ch] ?? ')';
          const body = slashes(this.#sequence(false));
          const next = this.#next;
          if (next?.t === 'close' && next.ch === close) {
            this.#i++;
            return { type: 'fence', open: token.ch, close, body };
          }
          this.#problems.push({ code: 'unclosed', bracket: token.ch });
          return { type: 'fence', open: token.ch, close: '', body };
        });
      case 'bar':
        return this.#nested(() => {
          const body = slashes(this.#sequence(true));
          if (this.#next?.t === 'bar') {
            this.#i++;
            return { type: 'fence', open: '|', close: '|', body };
          }
          this.#problems.push({ code: 'unclosed', bracket: '|' });
          return { type: 'fence', open: '|', close: '', body };
        });
      case 'root':
        return {
          type: 'root',
          index: token.index === null ? null : { type: 'number', digits: token.index, comma: false },
          body: this.#operand(true),
        };
      case 'sqrt': {
        let index: FormulaNode | null = null;
        const next = this.#next;
        if (next?.t === 'open' && next.ch === '[') {
          this.#i++;
          index = this.#nested(() => slashes(this.#sequence(false)));
          const close = this.#next;
          if (close?.t === 'close' && close.ch === ']') this.#i++;
          else this.#problems.push({ code: 'unclosed', bracket: '[' });
          if (index.type === 'empty') index = null;
        }
        return { type: 'root', index, body: this.#argument() };
      }
      case 'frac':
        return { type: 'frac', num: this.#argument(), den: this.#argument() };
      default:
        // A space, an operator or a slash never starts an atom: the sequence takes them first.
        return EMPTY;
    }
  }

  /** A part one level deeper, or an error past MAX_DEPTH (the rest is not read). */
  #nested(read: () => FormulaNode): FormulaNode {
    if (this.#depth >= MAX_DEPTH) {
      this.#problems.push({ code: 'too-deep' });
      this.#i = this.#tokens.length;
      return { type: 'error', text: '…' };
    }
    this.#depth++;
    try {
      return read();
    } finally {
      this.#depth--;
    }
  }

  /** `\frac`'s and `\sqrt`'s argument: a group, or the one token after them (`\frac12` is a half, as in LaTeX). */
  #argument(): FormulaNode {
    while (this.#next?.t === 'space') this.#i++;
    const token = this.#next;
    if (token === undefined || token.t === 'rbrace' || token.t === 'close') {
      this.#problems.push({ code: 'empty' });
      return EMPTY;
    }
    if (token.t === 'num' && !token.digits.includes('.') && token.digits.length > 1) {
      this.#tokens.splice(this.#i, 1, { t: 'num', digits: token.digits.slice(1), comma: false });
      return { type: 'number', digits: token.digits.slice(0, 1), comma: false };
    }
    return ungroup(this.#atom());
  }

  /** Scripts after an atom: `^` and `_` with an operand each, or super- and subscript characters. */
  #scripts(base: FormulaNode): FormulaNode {
    let sub: FormulaNode | null = null;
    let sup: FormulaNode | null = null;
    for (;;) {
      const token = this.#next;
      if (token?.t === '^' && sup === null) {
        this.#i++;
        sup = this.#operand(false);
      } else if (token?.t === '_' && sub === null) {
        this.#i++;
        sub = this.#operand(false);
      } else if (token?.t === 'sup' && sup === null) {
        this.#i++;
        sup = readMath(token.text, this.#problems, this.#decimalComma);
      } else if (token?.t === 'sub' && sub === null) {
        this.#i++;
        sub = readMath(token.text, this.#problems, this.#decimalComma);
      } else break;
    }
    if (sub === null && sup === null) return base;
    // `^\circ` is a degree sign, as `°` is, after a part or on its own.
    if (sub === null && sup?.type === 'op' && sup.text === '∘')
      return base.type === 'empty' ? op('°') : postfix(base, '°');
    return { type: 'scripts', base, sub, sup };
  }

  /** Whether scripts come next. */
  get #scriptNext(): boolean {
    const t = this.#next?.t;
    return t === '^' || t === '_' || t === 'sup' || t === 'sub';
  }

  /**
   * What a script or a root takes: a signed number or letter, brackets (dropped: `x^(n+1)`), a group, a root or a
   * `\frac`. A root takes its operand's scripts too (`√x^2` is the root of x²; `√(x+1)^2` keeps the brackets).
   */
  #operand(root: boolean): FormulaNode {
    const token = this.#next;
    const sign = token?.t === 'op' && (token.text === '−' || token.text === '+') ? token.text : null;
    const after = this.#tokens[this.#i + 1];
    if (sign !== null && (after?.t === 'num' || after?.t === 'name')) {
      this.#i++;
      const atom = this.#atom();
      return { type: 'row', items: [op(sign), root ? this.#scripts(atom) : atom] };
    }
    if (token?.t === 'op' && (token.text === '∘' || token.text === '′')) {
      // `^\circ` (a degree) and `f^\prime`: a sign as a script of its own.
      this.#i++;
      return op(token.text);
    }
    const blocked =
      token === undefined ||
      token.t === 'space' ||
      token.t === 'rbrace' ||
      token.t === 'close' ||
      token.t === 'op' ||
      token.t === '/' ||
      token.t === '^' ||
      token.t === '_' ||
      token.t === 'sup' ||
      token.t === 'sub' ||
      (token.t === 'bar' && !root);
    if (blocked) {
      this.#problems.push({ code: 'empty' });
      return EMPTY;
    }
    const atom = this.#atom();
    if (root && this.#scriptNext) return this.#scripts(atom);
    const inner =
      atom.type === 'fence' && atom.open === '(' && atom.close === ')' ? atom.body : ungroup(atom);
    return root ? this.#scripts(inner) : inner;
  }
}

/** A small formula on its own: what super- and subscript characters (`²`, `₁₂`) hold. */
function readMath(text: string, problems: FormulaProblem[], decimalComma: boolean): FormulaNode {
  return new MathParser(tokenize(text, decimalComma, problems), problems, decimalComma).parse();
}

/** A group's contents (`{x+1}` is drawn as x+1), as a plain row; a group still open stays one, with its problem. */
function ungroup(node: FormulaNode): FormulaNode {
  if (node.type === 'row' && node.group === true && node.unclosed !== true) return row(node.items);
  return node;
}

/** Whether a part is written in braces. */
const isGroup = (node: FormulaNode): boolean => node.type === 'row' && node.group === true;

/** An operator that stands after a part, joined to it (the fraction slash takes both). */
function postfix(node: FormulaNode, text: string): FormulaNode {
  return { type: 'row', items: [...(node.type === 'row' && isTight(node) ? node.items : [node]), op(text)] };
}

/** A row the slash takes whole: parts with no operator between them (`2x`, `5!`). */
function isTight(node: FormulaNode): boolean {
  return (
    node.type === 'row' &&
    node.group !== true &&
    node.items.every((item, k) => item.type !== 'op' || (k > 0 && POSTFIX.has(item.text)))
  );
}

/**
 * The fraction slash over a sequence: it takes the run of parts right before it and right after it, up to a space,
 * an operator, something not understood or the end (`2x/3`, `1/2x`; `1/2 x` is a half times x); brackets around a
 * whole part are dropped. Then the spaces go.
 */
function slashes(items: readonly Item[]): FormulaNode {
  const out: Item[] = [];
  let k = 0;
  /** Whether an item belongs to a run the slash takes. */
  const part = (item: Item | undefined): item is FormulaNode =>
    item !== undefined && item !== 'space' && item !== '/' && item.type !== 'op' && item.type !== 'error';
  while (k < items.length) {
    const item = items[k];
    if (item !== '/') {
      out.push(item as Item);
      k++;
      continue;
    }
    const before: FormulaNode[] = [];
    while (part(out[out.length - 1])) before.unshift(out.pop() as FormulaNode);
    k++;
    const after: FormulaNode[] = [];
    while (part(items[k])) after.push(items[k++] as FormulaNode);
    out.push({ type: 'frac', num: fractionPart(before), den: fractionPart(after) });
  }
  const parts = out.filter((item): item is FormulaNode => item !== 'space' && item !== '/');
  return row(parts.flatMap((item) => (item.type === 'row' && isTight(item) ? item.items : [item])));
}

/** A fraction's numerator or denominator from its run: brackets around all of it are dropped. */
function fractionPart(run: readonly FormulaNode[]): FormulaNode {
  if (run.length === 1) {
    const only = run[0] as FormulaNode;
    if (only.type === 'fence' && only.open === '(' && only.close === ')') return only.body;
    return ungroup(only);
  }
  return row(run.flatMap((item) => (item.type === 'row' && isTight(item) ? item.items : [item])));
}

// -------------------------------------------------------------------------------------------- chemistry: mhchem's

/** Arrows as typed, and how mhchem writes them. */
const ARROWS: readonly (readonly [string, string, string])[] = [
  // [typed, mhchem, shown]
  ['<=>', '<=>', '⇌'],
  ['<->', '<->', '↔'],
  ['->', '->', '→'],
  ['<-', '<-', '←'],
  ['⇌', '<=>', '⇌'],
  ['↔', '<->', '↔'],
  ['→', '->', '→'],
  ['←', '<-', '←'],
];

const STATES = new Set(['s', 'l', 'g', 'aq']);

/** One part of an equation: a substance (with its coefficient) or what stands between substances. */
interface ChemPart {
  readonly kind: 'species' | 'op';
  /** As mhchem reads it. */
  readonly mhchem: string;
  /** As a field shows it. */
  readonly shown: string;
  readonly key: string;
  readonly node: FormulaNode;
}

/** A substance's characters read the way mhchem reads them; null where it is not one (the caller reports it). */
function readSpecies(text: string, problems: FormulaProblem[]): ChemPart {
  const chars = [...text];
  let i = 0;
  const nodes: FormulaNode[] = [];
  const keyParts: string[] = [];
  // A coefficient: digits (or a fraction like 1/2) before the formula.
  const coefficient = /^(\d+\/\d+|\d+(?:[.,]\d+)?)/.exec(text)?.[1];
  if (coefficient !== undefined && i === 0) {
    i = [...coefficient].length;
    if (coefficient.includes('/')) {
      const [top = '', bottom = ''] = coefficient.split('/');
      nodes.push({
        type: 'frac',
        num: { type: 'number', digits: top, comma: false },
        den: { type: 'number', digits: bottom, comma: false },
      });
    } else
      nodes.push({ type: 'number', digits: coefficient.replace(',', '.'), comma: coefficient.includes(',') });
    // A thin space between the coefficient and the formula, as mhchem sets it (2 H₂O): drawn only, never graded.
    if (i < chars.length) nodes.push({ type: 'text', text: '\u2009' });
    keyParts.push(coefficient.replace(',', '.'));
  }
  const stack: { open: string; nodes: FormulaNode[]; key: string[] }[] = [];
  let current = nodes;
  let currentKey = keyParts;
  /** Whether something stands before, for scripts to go on (an element, a bracket). */
  const hasBase = () => {
    const last = current[current.length - 1];
    return last !== undefined && (last.type === 'name' || last.type === 'fence' || last.type === 'scripts');
  };
  const charge = (spec: string): FormulaNode => {
    const match = /^(\d*)([+-])$/.exec(spec);
    if (match === null) return { type: 'error', text: spec };
    const [, n = '', sign = '+'] = match;
    const items: FormulaNode[] = [];
    if (n !== '') items.push({ type: 'number', digits: n, comma: false });
    items.push(op(sign === '+' ? '+' : '−'));
    return row(items);
  };
  while (i < chars.length) {
    const c = chars[i] ?? '';
    if (/[A-Za-z]/.test(c)) {
      let run = '';
      while (/[A-Za-z]/.test(chars[i] ?? '')) run += chars[i++];
      current.push({ type: 'name', text: run, upright: true });
      currentKey.push(run);
      continue;
    }
    if (isDigit(c)) {
      let digits = '';
      while (isDigit(chars[i])) digits += chars[i++];
      const index: FormulaNode = { type: 'number', digits, comma: false };
      if (hasBase()) {
        const base = current.pop() ?? EMPTY;
        current.push(
          base.type === 'scripts' && base.sub === null
            ? { ...base, sub: index }
            : { type: 'scripts', base, sub: index, sup: null },
        );
      } else current.push(index);
      currentKey.push(`_${digits}`);
      continue;
    }
    if (
      c === '^' ||
      ((c === '+' || c === '-') &&
        hasBase() &&
        (i === chars.length - 1 ||
          /[)\]^]/.test(chars[i + 1] ?? '') ||
          /^\((?:s|l|g|aq)\)/.test(chars.slice(i + 1).join(''))))
    ) {
      // A charge: `^3+`, `^{3+}`, `^+`, or a sign at the end (`Na+`, `Cl-`), before a state too (`Na+(aq)`).
      let spec: string;
      if (c === '^') {
        if (chars[i + 1] === '{') {
          const end = chars.indexOf('}', i + 2);
          if (end < 0) {
            problems.push({ code: 'unclosed', bracket: '{' });
            spec = chars.slice(i + 2).join('');
            i = chars.length;
          } else {
            spec = chars.slice(i + 2, end).join('');
            i = end + 1;
          }
        } else {
          let j = i + 1;
          while (isDigit(chars[j])) j++;
          if (chars[j] === '+' || chars[j] === '-') j++;
          spec = chars.slice(i + 1, j).join('');
          i = j;
        }
      } else {
        spec = c;
        i++;
      }
      if (!hasBase()) {
        problems.push({ code: 'unsupported', command: '^' });
        current.push({ type: 'error', text: `^${spec}` });
        continue;
      }
      const sup = charge(spec);
      if (sup.type === 'error') problems.push({ code: 'character', character: spec || '^' });
      const base = current.pop() ?? EMPTY;
      current.push(
        base.type === 'scripts' && base.sup === null
          ? { ...base, sup }
          : { type: 'scripts', base, sub: null, sup },
      );
      currentKey.push(`^{${spec}}`);
      continue;
    }
    if (c === '-' || c === '=' || c === '#') {
      // A bond between atoms of a structural formula.
      const shown = c === '-' ? '−' : c === '=' ? '=' : '≡';
      current.push(op(shown));
      currentKey.push(c);
      i++;
      continue;
    }
    if (c === '(' || c === '[') {
      const close = c === '(' ? ')' : ']';
      const end = chars.indexOf(close, i + 1);
      const inner = end < 0 ? '' : chars.slice(i + 1, end).join('');
      if (c === '(' && STATES.has(inner)) {
        current.push({
          type: 'fence',
          open: '(',
          close: ')',
          body: { type: 'name', text: inner, upright: true },
        });
        currentKey.push(`(${inner})`);
        i = end + 1;
        continue;
      }
      stack.push({ open: c, nodes: current, key: currentKey });
      current = [];
      currentKey = [];
      i++;
      continue;
    }
    if (c === ')' || c === ']') {
      const frame = stack.pop();
      if (frame === undefined) {
        problems.push({ code: 'unopened', bracket: c });
        current.push({ type: 'error', text: c });
        i++;
        continue;
      }
      // A round bracket closed by a square one (or the other way round) is closed, but not as written.
      if ((frame.open === '(') !== (c === ')')) problems.push({ code: 'unclosed', bracket: frame.open });
      const body = row(current);
      const key = currentKey.join('');
      current = frame.nodes;
      currentKey = frame.key;
      current.push({ type: 'fence', open: frame.open, close: c, body });
      currentKey.push(`${frame.open}${key}${c}`);
      i++;
      continue;
    }
    if (c === '*' || c === '·' || c === '⋅' || c === '.') {
      // The dot of a hydrate (CuSO4*5H2O): what follows is a substance with its own coefficient.
      const rest = readSpecies(chars.slice(i + 1).join(''), problems);
      current.push(op('·'), ...(rest.node.type === 'row' ? rest.node.items : [rest.node]));
      currentKey.push(`*${rest.key}`);
      i = chars.length;
      continue;
    }
    problems.push({ code: 'character', character: c });
    current.push({ type: 'error', text: c });
    currentKey.push(c);
    i++;
  }
  while (stack.length > 0) {
    const frame = stack.pop();
    if (frame === undefined) break;
    problems.push({ code: 'unclosed', bracket: frame.open });
    const body = row(current);
    const key = currentKey.join('');
    current = frame.nodes;
    currentKey = frame.key;
    current.push({ type: 'fence', open: frame.open, close: '', body });
    currentKey.push(`${frame.open}${key}`);
  }
  return {
    kind: 'species',
    mhchem: text.replace(/[·⋅]/g, '*'),
    shown: text.replace(/\*/g, '·'),
    key: keyParts.join(''),
    node: row(nodes),
  };
}

/** Reads mhchem's notation, with or without `\ce{...}` around it. */
function readChemistry(source: string, problems: FormulaProblem[]): ChemPart[] {
  let text = source.trim();
  const wrapped = /^\\ce\s*\{([\s\S]*)\}$/.exec(text);
  if (wrapped !== null) text = wrapped[1] ?? '';
  if (/[\\{}$]/.test(text.replace(/\^\{[^{}]*\}/g, ''))) {
    const bad = /\\[A-Za-z]+|[\\{}$]/.exec(text.replace(/\^\{[^{}]*\}/g, ''))?.[0] ?? '\\';
    problems.push(
      bad.startsWith('\\') ? { code: 'unsupported', command: bad } : { code: 'character', character: bad },
    );
  }
  const parts: ChemPart[] = [];
  /** A piece's substances, and the plus signs typed with no spaces that join them. */
  const substances = (piece: string) => {
    for (const substance of splitJoins(piece))
      parts.push(substance === '+' ? between(parts, '+', problems) : readSpecies(substance, problems));
  };
  const words = text.split(/\s+/u).filter((w) => w !== '');
  for (let w = 0; w < words.length; w++) {
    const word = words[w] ?? '';
    const arrow = ARROWS.find(([typed]) => typed === word);
    if (arrow !== undefined) {
      parts.push({ kind: 'op', mhchem: arrow[1], shown: arrow[2], key: arrow[1], node: op(arrow[2]) });
      continue;
    }
    if (word === '+' || word === '=') {
      parts.push(between(parts, word, problems));
      continue;
    }
    if (word === '^' || word === '↑' || (word === 'v' && w > 0) || word === '↓') {
      parts.push(after(parts, word === '^' || word === '↑', problems));
      continue;
    }
    if (word === '*' || word === '·' || word === '⋅') {
      parts.push({ kind: 'op', mhchem: '*', shown: '·', key: '*', node: op('·') });
      continue;
    }
    if (/(?:->|<-|<=>)\[/.test(word)) {
      // An arrow with a condition over it: not read, kept whole as written (its problem stays with it).
      problems.push({ code: 'unsupported', command: '->[' });
      parts.push({
        kind: 'species',
        mhchem: word,
        shown: word,
        key: `⟦${word}⟧`,
        node: { type: 'error', text: word },
      });
      continue;
    }
    // Arrows inside a word (`A->B`) split it, as mhchem reads them anywhere.
    const split = splitArrows(word);
    for (const piece of split) {
      const glued = ARROWS.find(([typed]) => typed === piece);
      if (glued !== undefined) {
        parts.push({ kind: 'op', mhchem: glued[1], shown: glued[2], key: glued[1], node: op(glued[2]) });
      } else if (piece === '+' || piece === '=') {
        // Glued to an arrow (`+->`), the same sign as written apart, which is how the formula writes it back.
        parts.push(between(parts, piece, problems));
      } else if (piece === '^' || piece === 'v') {
        parts.push(after(parts, piece === '^', problems));
      } else if (piece.endsWith('↑') || piece.endsWith('↓')) {
        if (piece.length > 1) substances(piece.slice(0, -1));
        parts.push(after(parts, piece.endsWith('↑'), problems));
      } else if (/^\d+(?:[.,]\d+)?$|^\d+\/\d+$/.test(piece) && /^[A-Z([]/.test(words[w + 1] ?? '')) {
        // A coefficient written apart (`2 H2O`) belongs to the next substance.
        words[w + 1] = `${piece}${words[w + 1] ?? ''}`;
      } else substances(piece);
    }
  }
  return parts;
}

/**
 * A word's substances around the `+` signs that join them with no spaces (`2Mg+O2`, `Na++Cl-`, `Ca2++2Cl-`): a `+` with
 * something before it and a substance starting right after it (a capital letter, a digit, a bracket that is not a state
 * of matter, an electron `e-`). A `+` at the end, before another `+`, a closing bracket or a state (`Na+(aq)`) is the
 * charge it is in mhchem.
 */
function splitJoins(word: string): string[] {
  const chars = [...word];
  const out: string[] = [];
  let start = 0;
  for (let i = 1; i < chars.length - 1; i++) {
    if (chars[i] !== '+') continue;
    const rest = chars.slice(i + 1).join('');
    const substance =
      /^[A-Z0-9[]/.test(rest) ||
      (rest.startsWith('(') && !/^\((?:s|l|g|aq)\)/.test(rest)) ||
      /^e(?:-|\^|$)/.test(rest);
    if (!substance) continue;
    out.push(chars.slice(start, i).join(''), '+');
    start = i + 1;
  }
  out.push(chars.slice(start).join(''));
  return out;
}

/** A plus or an equals sign between two substances: with none before it, it is a problem, as a gas given off is. */
function between(parts: readonly ChemPart[], sign: '+' | '=', problems: FormulaProblem[]): ChemPart {
  if (parts[parts.length - 1]?.kind !== 'species') problems.push({ code: 'character', character: sign });
  return { kind: 'op', mhchem: sign, shown: sign, key: sign, node: op(sign) };
}

/**
 * A gas given off or a precipitate, which follows a substance. With none before it, it is a problem, and mhchem's text
 * keeps the sign itself: its `^` or `v` alone would read as a substance or a charge.
 */
function after(parts: readonly ChemPart[], gas: boolean, problems: FormulaProblem[]): ChemPart {
  const sign = gas ? '↑' : '↓';
  const placed = parts[parts.length - 1]?.kind === 'species';
  if (!placed) problems.push({ code: 'character', character: sign });
  const mhchem = placed ? (gas ? '^' : 'v') : sign;
  return { kind: 'op', mhchem, shown: sign, key: gas ? '^' : 'v', node: op(sign) };
}

/** A word's pieces around the arrows inside it. */
function splitArrows(word: string): string[] {
  const out: string[] = [];
  let rest = word;
  for (;;) {
    let best: { at: number; typed: string } | null = null;
    for (const [typed] of ARROWS) {
      const at = rest.indexOf(typed);
      if (at >= 0 && (best === null || at < best.at || (at === best.at && typed.length > best.typed.length)))
        best = { at, typed };
    }
    if (best === null) break;
    if (best.at > 0) out.push(rest.slice(0, best.at));
    out.push(best.typed);
    rest = rest.slice(best.at + best.typed.length);
  }
  if (rest !== '') out.push(rest);
  return out;
}

// ---------------------------------------------------------------------------------------------- reading and output

/** Reads what a student typed (or an author's answer, or a stored value) as a formula. Never throws. */
export function readFormula(source: string, options: FormulaOptions): Formula {
  if (source.length > MAX_LENGTH) {
    const tree: FormulaNode = { type: 'error', text: source };
    return { tree, latex: source, key: source, shown: source, problems: [{ code: 'too-deep' }] };
  }
  const problems: FormulaProblem[] = [];
  if (options.notation === 'chemistry') {
    const parts = readChemistry(source, problems);
    const mhchem = joinChem(parts.map((p) => p.mhchem));
    return {
      tree: row(parts.map((p) => p.node)),
      latex: `\\ce{${mhchem}}`,
      key: parts.map((p) => p.key).join(' '),
      shown: joinChem(parts.map((p) => p.shown)),
      problems: unique(problems),
    };
  }
  const tree = new MathParser(
    tokenize(source, options.decimalComma, problems),
    problems,
    options.decimalComma,
  ).parse();
  collectEmpty(tree, problems);
  return {
    tree,
    latex: latexOf(tree).replace(/\s+/g, ' ').trim(),
    key: latexOf(same(tree)),
    shown: shownOf(tree),
    problems: unique(problems),
  };
}

/** Parts of an equation joined by single spaces, a gas or a precipitate sign after a space too. */
function joinChem(parts: readonly string[]): string {
  return parts.join(' ');
}

function unique(problems: readonly FormulaProblem[]): FormulaProblem[] {
  const seen = new Set<string>();
  return problems.filter((p) => {
    const id = JSON.stringify(p);
    if (seen.has(id)) return false;
    seen.add(id);
    return true;
  });
}

/** A part still to be typed anywhere in the tree is a problem (`empty`), once. */
function collectEmpty(node: FormulaNode, problems: FormulaProblem[]): void {
  if (problems.some((p) => p.code === 'empty')) return;
  const visit = (n: FormulaNode | null, needed: boolean): boolean => {
    if (n === null) return false;
    switch (n.type) {
      case 'empty':
        return needed;
      case 'row':
        return n.items.some((item) => visit(item, false));
      case 'fence':
        return visit(n.body, false);
      case 'frac':
        return visit(n.num, true) || visit(n.den, true);
      case 'root':
        return visit(n.body, true) || visit(n.index, false);
      case 'scripts':
        return visit(n.base, false) || visit(n.sub, true) || visit(n.sup, true);
      default:
        return false;
    }
  };
  if (visit(node, false)) problems.push({ code: 'empty' });
}

type NameNode = Extract<FormulaNode, { readonly type: 'name' }>;

/** A function's name (`sin`, `tg`), never an element's symbol: those start with a capital. */
const isFunction = (node: FormulaNode | undefined): boolean =>
  node?.type === 'name' && node.upright && FUNCTIONS.has(node.text);

/** A function, alone or with scripts (`sin^2`, `log_2`): what its argument follows, after a thin space. */
const isApplied = (node: FormulaNode | undefined): boolean =>
  node !== undefined && (isFunction(node) || (node.type === 'scripts' && isFunction(node.base)));

/**
 * Whether a function stands apart from the part before it (`2 sin x`) or from the part after it, its argument
 * (`sin x`, `log_2 8`), as TeX sets them: not next to a sign, nor before a bracket (`sin(x)`).
 */
const apartForFunction = (before: FormulaNode | undefined, item: FormulaNode): boolean =>
  before !== undefined &&
  ((isApplied(item) && before.type !== 'op') ||
    (isApplied(before) && item.type !== 'op' && item.type !== 'fence'));

/** A letter typed as it is (italic, Latin): a run of them can read as a function's name. */
const isLetter = (node: FormulaNode | undefined): node is NameNode =>
  node?.type === 'name' && !node.upright && isLatin(node.text);

/**
 * The index of the last letter of the run of letters starting at `start` when the run begins with a function's name
 * (s, i, n), whose letters must then be written apart to stay letters; -1 when it does not.
 */
function functionLikeRun(items: readonly FormulaNode[], start: number): number {
  if (!isLetter(items[start]) || isLetter(items[start - 1])) return -1;
  let end = start;
  while (isLetter(items[end + 1])) end++;
  // A letter with scripts right after the run continues its text (c, t and g₁ write ctg_{1}).
  const after = items[end + 1];
  if (after?.type === 'scripts' && isLetter(after.base)) end++;
  const run = items
    .slice(start, end + 1)
    .map((n) => (n.type === 'name' ? n.text : n.type === 'scripts' && isLetter(n.base) ? n.base.text : ''))
    .join('');
  return TYPED_FUNCTIONS.some((fn) => run.startsWith(fn)) ? end : -1;
}

/** The LaTeX of a letter or a sign that needs a command: the first name the tables give it. */
const LATEX = new Map<string, string>();
for (const [name, ch] of [...LETTERS, ...OPERATORS]) if (!LATEX.has(ch)) LATEX.set(ch, `\\${name}`);
for (const [ch, latex] of pairs("− - < < > > ′ ' ° ^{\\circ} % \\%")) LATEX.set(ch, latex);

/** Whether two texts side by side would read as a typing shortcut (`!` and `=` as `!=`, which is ≠). */
const shortcutAt = (before: string, after: string): boolean =>
  [...TYPED.keys()].some(
    (typed) => typed.length > 1 && before.slice(-1) + after.slice(0, 1) === typed.slice(0, 2),
  );

/**
 * Joins LaTeX pieces, with a space after a command's name where a letter, a digit or a command follows (`\cdot x`),
 * between two signs that would read as a shortcut, and between two numbers (which would read as one).
 */
function joinLatex(parts: readonly string[]): string {
  let out = '';
  for (const part of parts) {
    // Two numbers, or a comma and a number, would read as one number (a decimal comma).
    const digits = /[\d,]$/.test(out) && /^[\d.]/.test(part);
    if ((/\\[A-Za-z]+$/.test(out) && /^[A-Za-z0-9\\]/.test(part)) || shortcutAt(out, part) || digits)
      out += ' ';
    out += part;
  }
  return out;
}

function latexOf(node: FormulaNode): string {
  switch (node.type) {
    case 'row': {
      // Letters that would read as a function's name (s, i, n as sin) are written apart, by thin spaces.
      let apartTo = -1;
      const inner = joinLatex(
        node.items.map((item, k) => {
          const end = functionLikeRun(node.items, k);
          if (end >= 0) apartTo = end;
          return k <= apartTo && isLetter(node.items[k - 1]) ? `\\,${latexOf(item)}` : latexOf(item);
        }),
      );
      // A group still open is written as an open brace that shows: a bare `{` would take the next closing brace.
      if (node.unclosed === true) return `\\{${inner}`;
      return node.group === true ? `{${inner}}` : inner;
    }
    case 'number':
      return node.comma ? node.digits.replace('.', '{,}') : node.digits;
    case 'name':
      if (isFunction(node))
        return NAMED_FUNCTIONS.has(node.text) ? `\\operatorname{${node.text}}` : `\\${node.text}`;
      return LATEX.get(node.text) ?? node.text;
    case 'op':
      return LATEX.get(node.text) ?? node.text;
    case 'fence': {
      const open = node.open === '{' ? '\\{' : node.open;
      const close = node.close === '}' ? '\\}' : node.close;
      return `${open}${latexOf(node.body)}${close}`;
    }
    case 'frac':
      return `\\frac{${latexOf(node.num)}}{${latexOf(node.den)}}`;
    case 'root':
      return node.index === null
        ? `\\sqrt{${latexOf(node.body)}}`
        : `\\sqrt[${latexOf(node.index)}]{${latexOf(node.body)}}`;
    case 'scripts': {
      const base = node.base.type === 'empty' ? '{}' : latexOf(node.base);
      const grouped =
        ['scripts', 'frac', 'row'].includes(node.base.type) && !isGroup(node.base) ? `{${base}}` : base;
      const sub = node.sub === null ? '' : `_{${latexOf(node.sub)}}`;
      const sup = node.sup === null ? '' : `^{${latexOf(node.sup)}}`;
      return `${grouped}${sub}${sup}`;
    }
    case 'text':
      return `\\text{${node.text.replace(/[\\{}]/g, '')}}`;
    case 'empty':
      return '';
    case 'error':
      // What could join a neighbour into something that reads (a lone backslash, a closing brace that an open one
      // written before it would close) is written as an unknown command, which stays a problem.
      return node.text === '\\' ? ' \\backslash ' : node.text === '\\}' ? ' \\rbrace ' : ` ${node.text} `;
  }
}

/**
 * The tree grading compares: one sign for multiplication and one for division, numbers with a decimal point, no
 * braces of groups, no space around a text. Its LaTeX is the key.
 */
function same(node: FormulaNode): FormulaNode {
  switch (node.type) {
    case 'row':
      return node.unclosed === true
        ? { type: 'row', items: node.items.map(same), unclosed: true }
        : row(node.items.map(same));
    case 'number':
      return { ...node, comma: false };
    case 'op':
      return node.text === '×' ? op('·') : node.text === '÷' ? op(':') : node;
    case 'name':
      return isFunction(node) ? { ...node, text: SAME_FUNCTION.get(node.text) ?? node.text } : node;
    case 'text':
      return { type: 'text', text: node.text.trim() };
    case 'fence':
      return { ...node, body: same(node.body) };
    case 'frac':
      return { type: 'frac', num: same(node.num), den: same(node.den) };
    case 'root':
      return { type: 'root', index: node.index && same(node.index), body: same(node.body) };
    case 'scripts':
      return {
        type: 'scripts',
        base: same(node.base),
        sub: node.sub && same(node.sub),
        sup: node.sup && same(node.sup),
      };
    default:
      return node;
  }
}

/**
 * Whether letters at the end of `out` and at the start of `text`, side by side, would make a word that starts with a
 * function's name (s and in as sin, ∛s and in): where a word starts, the reader would take them as that function.
 */
function readsAsFunction(out: string, text: string): boolean {
  const end = /[A-Za-z]+$/.exec(out)?.[0];
  const start = /^[A-Za-z]+/.exec(text)?.[0];
  return (
    end !== undefined && start !== undefined && TYPED_FUNCTIONS.some((fn) => (end + start).startsWith(fn))
  );
}

/** Operators shown with a space on each side when they stand between two parts. */
const SPACED = new Set(['+', '−', '±', '∓', '=', '<', '>', '≤', '≥', '≠', '≈', '→', '⇒', '⇔', '∈', '∉', '⊂']);

const isSpaced = (node: FormulaNode): boolean => node.type === 'op' && SPACED.has(node.text);

/** A part the slash or a script takes as it is: one number, letter, bracket, root or a run without operators. */
function isSimple(node: FormulaNode): boolean {
  if (node.type === 'number' || node.type === 'name' || node.type === 'root' || node.type === 'text')
    return true;
  if (node.type === 'scripts') return true;
  if (node.type === 'fence') return node.open !== '(';
  return false;
}

/** The text of a fraction's part: brackets where the slash would not take all of it. */
function shownPart(node: FormulaNode, denominator: boolean): string {
  if (node.type === 'empty') return '';
  if (node.type === 'fence' && node.open === '(') return `(${shownOf(node)})`;
  if (isSimple(node)) return shownOf(node);
  if (node.type === 'frac' && !denominator) return shownOf(node);
  // Read once: twice at every level would take a time that doubles with each fraction in a fraction.
  const text = shownOf(node);
  // A run the slash takes whole (2x), unless a fraction in it would take part of it, or a space keeps two of its parts
  // apart (the slash would stop there). A sign that follows a part (`5!`) only past the run's first part: first, it
  // would follow what stands before.
  const whole =
    node.type === 'row' &&
    node.items.every((item, k) => item.type !== 'op' || (POSTFIX.has(item.text) && k > 0)) &&
    !node.items.some((item) => item.type === 'frac') &&
    !text.includes(' ');
  return whole ? text : `(${text})`;
}

/** The text of a script or a root's operand. */
function shownOperand(node: FormulaNode): string {
  if (node.type === 'empty') return '';
  if (node.type === 'number' || node.type === 'name') return shownOf(node);
  if (
    node.type === 'row' &&
    node.items.length === 2 &&
    node.items[0]?.type === 'op' &&
    (node.items[0].text === '−' || node.items[0].text === '+') &&
    (node.items[1]?.type === 'number' || node.items[1]?.type === 'name')
  )
    return shownOf(node).replace(/\s+/g, '');
  if (node.type === 'fence' && node.open === '(') return `(${shownOf(node)})`;
  if (node.type === 'root' || node.type === 'frac') return `{${shownOf(node)}}`;
  return `(${shownOf(node)})`;
}

function shownOf(node: FormulaNode): string {
  switch (node.type) {
    case 'row': {
      let out = '';
      node.items.forEach((item, k) => {
        const next = node.items[k + 1];
        // A fraction before a sign that follows a part (`(0/0)!`): braced, or the slash would take the sign with it.
        const text =
          item.type === 'frac' && next?.type === 'op' && POSTFIX.has(next.text)
            ? `{${shownOf(item)}}`
            : shownOf(item);
        const before = node.items[k - 1];
        const binary = item.type === 'op' && SPACED.has(item.text) && k > 0 && before?.type !== 'op';
        // Two parts side by side stay apart where their text would run together: a fraction's slash would take the
        // other part, and digits would join into one number (√2 and 1, x² and 3).
        const apart =
          before !== undefined &&
          ((before.type !== 'op' &&
            item.type !== 'op' &&
            (before.type === 'frac' || item.type === 'frac' || (/\d$/.test(out) && /^\d/.test(text)))) ||
            // A comma or a point after a script's digits would join them into a decimal (x_1,5).
            ((before.type === 'scripts' || before.type === 'root') && (text === ',' || text === '.')) ||
            // A fraction after a sign that follows a part (5! 1/2): the slash would take the sign's part.
            (before.type === 'op' && POSTFIX.has(before.text) && item.type === 'frac') ||
            // A comma and a number would read as a decimal comma.
            (before.type === 'op' && before.text === ',' && /^\d/.test(text)));
        const lead =
          apart || apartForFunction(before, item) || shortcutAt(out, text) || readsAsFunction(out, text)
            ? ' '
            : '';
        out += binary ? ` ${text} ` : `${lead}${text}`;
      });
      const shown = out.replace(/\s+/g, ' ').trim();
      return node.group === true ? `{${shown}${node.unclosed === true ? '' : '}'}` : shown;
    }
    case 'number':
      return node.comma ? node.digits.replace('.', ',') : node.digits;
    case 'name':
      return node.text;
    case 'op':
      return node.text === '−' ? '-' : node.text;
    case 'fence': {
      const open = node.open === '{' ? '\\{' : node.open;
      const close = node.close === '}' ? '\\}' : node.close;
      return `${open}${shownOf(node.body)}${close}`;
    }
    case 'frac':
      return `${shownPart(node.num, false)}/${shownPart(node.den, true)}`;
    case 'root': {
      if (node.index === null) return `√${shownOperand(node.body)}`;
      const index = node.index.type === 'number' ? node.index.digits : '';
      if (index === '3' || index === '4') return `${index === '3' ? '∛' : '∜'}${shownOperand(node.body)}`;
      return `\\sqrt[${shownOf(node.index)}]{${shownOf(node.body)}}`;
    }
    case 'scripts': {
      const base =
        ['frac', 'root', 'scripts', 'row'].includes(node.base.type) && !isGroup(node.base)
          ? `{${shownOf(node.base)}}`
          : node.base.type === 'empty'
            ? '{}'
            : shownOf(node.base);
      const sub = node.sub === null ? '' : `_${shownOperand(node.sub)}`;
      const sup = node.sup === null ? '' : `^${shownOperand(node.sup)}`;
      return `${base}${sub}${sup}`;
    }
    case 'text':
      return `\\text{${node.text}}`;
    case 'empty':
      return '';
    case 'error':
      return node.text;
  }
}

/** TeX's thin space, around a function's name. */
const THIN_SPACE: MathNode = { tag: 'mspace', attrs: { width: '0.1667em' }, children: [] };

/** The invisible operator of a function applied to its argument (U+2061), which tells readers it is one. */
const FUNCTION_APPLICATION: MathNode = { tag: 'mo', attrs: {}, children: ['\u2061'] };

/** How MathML draws an operator where it differs from how it is kept: the dot operator, as LaTeX's `\cdot`. */
const MATHML_OPERATORS: Readonly<Record<string, string>> = { '·': '⋅', '∘': '∘' };

const el = (
  tag: string,
  children: readonly MathNode[],
  attrs: Readonly<Record<string, string>> = {},
): MathNode => ({
  tag,
  attrs,
  children,
});

/** Whether a part holds a fraction outside its scripts, which makes it taller than a line. */
function holdsFraction(node: FormulaNode): boolean {
  switch (node.type) {
    case 'frac':
      return true;
    case 'row':
      return node.items.some(holdsFraction);
    case 'fence':
    case 'root':
      return holdsFraction(node.body);
    case 'scripts':
      return holdsFraction(node.base);
    default:
      return false;
  }
}

/**
 * Whether a sign starts a term after another sign (x = −5): it stands close to the term, as in TeX. MathML takes a
 * sign for the start of a term only where it is the first of its row, and leaves room on both its sides elsewhere.
 */
const startsTerm = (before: FormulaNode | undefined, item: FormulaNode): boolean =>
  item.type === 'op' && /^[−+±∓]$/.test(item.text) && before?.type === 'op' && !POSTFIX.has(before.text);

/**
 * One MathML element for a part: a row of several becomes `mrow`. In a script (`small`), operators take no room around
 * them, as in TeX (Fe³⁺).
 */
function mathOf(node: FormulaNode, small = false): MathNode {
  const inner = (n: FormulaNode) => mathOf(n, small);
  const script = (n: FormulaNode) => mathOf(n, true);
  switch (node.type) {
    case 'row':
      return el(
        'mrow',
        node.items.flatMap((item, k) => {
          const before = node.items[k - 1];
          if (!small && item.type === 'op' && startsTerm(before, item))
            return [el('mo', [item.text], { form: 'prefix' })];
          return apartForFunction(before, item) ? [THIN_SPACE, inner(item)] : [inner(item)];
        }),
      );
    case 'number':
      return el('mn', [node.comma ? node.digits.replace('.', ',') : node.digits]);
    case 'name':
      // A function's name, then the invisible sign of a function applied to what follows, as TeX writes it.
      if (isFunction(node)) return el('mrow', [el('mi', [node.text]), FUNCTION_APPLICATION]);
      return el(
        'mi',
        [node.text],
        node.upright && [...node.text].length === 1 ? { mathvariant: 'normal' } : {},
      );
    case 'op':
      return el('mo', [MATHML_OPERATORS[node.text] ?? node.text], small ? { lspace: '0', rspace: '0' } : {});
    case 'fence': {
      // Brackets the size of the line they hold, as LaTeX draws typed ones (and the same formula in an author's
      // `\ce{}` or LaTeX): a browser stretches a fence to cover its row, and in faces whose plain bracket is shorter
      // than a letter's box (Noto Sans Math) that takes the next, wider size, `Ca ( OH ) ₂`. Around a fraction they
      // grow with it, as `\left( \right)` would draw them.
      const attrs = holdsFraction(node.body) ? { fence: 'true' } : { fence: 'true', stretchy: 'false' };
      const parts: MathNode[] = [el('mo', [node.open], attrs), inner(node.body)];
      if (node.close !== '') parts.push(el('mo', [node.close], attrs));
      return el('mrow', parts);
    }
    case 'frac':
      return el('mfrac', [inner(node.num), inner(node.den)]);
    case 'root':
      return node.index === null
        ? el('msqrt', [inner(node.body)])
        : el('mroot', [inner(node.body), script(node.index)]);
    case 'scripts': {
      const fn = isFunction(node.base);
      const base = fn ? el('mi', [(node.base as NameNode).text]) : inner(node.base);
      const drawn =
        node.sub !== null && node.sup !== null
          ? el('msubsup', [base, script(node.sub), script(node.sup)])
          : node.sub !== null
            ? el('msub', [base, script(node.sub)])
            : el('msup', [base, script(node.sup ?? EMPTY)]);
      // A function with scripts (log₂, sin²) is applied as a whole.
      return fn ? el('mrow', [drawn, FUNCTION_APPLICATION]) : drawn;
    }
    case 'text':
      // MathML drops a space at an end of a text, unless it does not break.
      return el('mtext', [node.text.replace(/^ | $/g, '\u00a0')]);
    case 'empty':
      return el('mi', ['□'], { mathvariant: 'normal', 'data-empty': '' });
    case 'error':
      return el('mtext', [node.text], { 'data-error': '' });
  }
}

/** A formula's tree as one `math` element's content, for the player to build. */
export function mathNodes(tree: FormulaNode): MathNode {
  return el('math', [mathOf(tree)]);
}

/** Characters as their super- or subscript forms, where they have one (the reverse of the tables read above). */
const SUPERSCRIPT = new Map(Object.entries(SUPERSCRIPT_CHARS).map(([form, ch]) => [ch, form]));
const SUBSCRIPT = new Map(Object.entries(SUBSCRIPT_CHARS).map(([form, ch]) => [ch, form]));

/** A script as its Unicode forms where all of it has one (x², H₂O, SO₄²⁻), else after `^` or `_`, bracketed. */
function scriptText(node: FormulaNode, forms: ReadonlyMap<string, string>, mark: string): string {
  const text = spoken(node).replace(/\s+/g, '').replace(/−/g, '-');
  const chars = [...text];
  if (chars.length > 0 && chars.every((c) => forms.has(c))) return chars.map((c) => forms.get(c)).join('');
  return chars.length === 1 ? `${mark}${text}` : `${mark}(${text})`;
}

/** A part bracketed where it holds more than one term, so a slash or a root keeps what it takes. */
const spokenPart = (node: FormulaNode): string => {
  const text = spoken(node);
  return /^[\p{L}\p{N}.,²³¹⁰-⁹₀-₉]*$/u.test(text) ? text : `(${text})`;
};

function spoken(node: FormulaNode): string {
  switch (node.type) {
    case 'row':
      return node.items
        .map((item, k) => {
          const text = spoken(item);
          const before = node.items[k - 1];
          // A minus after another sign is the number's own: `y = −x`.
          if (isSpaced(item) && before !== undefined && !isSpaced(before)) return ` ${text} `;
          return apartForFunction(before, item) ? ` ${text}` : text;
        })
        .join('')
        .replace(/\s+/g, ' ')
        .trim();
    case 'number':
      return node.comma ? node.digits.replace('.', ',') : node.digits;
    case 'name':
    case 'op':
    case 'text':
    case 'error':
      return node.text;
    case 'fence':
      return `${node.open}${spoken(node.body)}${node.close}`;
    case 'frac':
      return `${spokenPart(node.num)}/${spokenPart(node.den)}`;
    case 'root':
      return `${node.index === null ? '' : scriptText(node.index, SUPERSCRIPT, '')}√${spokenPart(node.body)}`;
    case 'scripts':
      return `${spoken(node.base)}${node.sub === null ? '' : scriptText(node.sub, SUBSCRIPT, '_')}${
        node.sup === null ? '' : scriptText(node.sup, SUPERSCRIPT, '^')
      }`;
    case 'empty':
      return '…';
  }
}

/**
 * A formula as one line of text, for what reads words: a field's description, a solution's name, announcements.
 * Fractions with a slash, scripts as super- and subscripts where they have such forms: `x² + 1`, `2H₂ + O₂ → 2H₂O`.
 */
export function formulaText(formula: Formula): string {
  return spoken(formula.tree);
}
