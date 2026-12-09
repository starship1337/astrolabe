/**
 * Formulas: the MathML Core subset a `math` element may hold, one allow-list for the engine, which keeps only it in
 * views, and the player, which cleans views with it again. Browsers draw MathML Core natively (Baseline since January
 * 2023), so a formula needs no script and passes a strict Content Security Policy.
 *
 * Kept: the layout elements of school maths and chemistry (rows, fractions, roots, scripts, limits, prescripts, spaces,
 * tables) and `menclose` with `top`, `bottom` and `box` (not in MathML Core: the player draws its lines). Removed with
 * their content: everything else, `semantics`, `annotation` and `maction` among it, as their content is not drawn or
 * may be HTML. Token elements (`mi`, `mn`, `mo`, `mtext`, `ms`) hold text only. No element keeps `class`, a link or an
 * event handler; `style` goes through the authors' allow-list as on any element.
 *
 * `@astl/core/mathml`, not in the main entry: every bundle re-exports that one, and this table is needed only by
 * exercises with formulas.
 */

/** The MathML namespace, where a browser's parser puts `math` and everything in it. */
export const MATHML_NAMESPACE = 'http://www.w3.org/1998/Math/MathML';

/** Elements that hold text only: identifiers, numbers, operators, text and string literals. */
export const MATH_TOKEN_TAGS: ReadonlySet<string> = new Set(['mi', 'mn', 'mo', 'mtext', 'ms']);

/** Elements that hold nothing. */
export const MATH_EMPTY_TAGS: ReadonlySet<string> = new Set(['mspace', 'mprescripts']);

/** Every element of the subset, `math` included. */
export const MATH_TAGS: ReadonlySet<string> = new Set([
  'math',
  'mrow',
  ...MATH_TOKEN_TAGS,
  ...MATH_EMPTY_TAGS,
  'mfrac',
  'msqrt',
  'mroot',
  'msub',
  'msup',
  'msubsup',
  'munder',
  'mover',
  'munderover',
  'mmultiscripts',
  'mpadded',
  'mphantom',
  'mstyle',
  'mtable',
  'mtr',
  'mtd',
  'menclose',
]);

/** The lines `menclose` may draw: over its content, under it, a box around it. */
export const MENCLOSE_NOTATIONS = ['top', 'bottom', 'box'] as const;
export type MencloseNotation = (typeof MENCLOSE_NOTATIONS)[number];

/** How a table cell lines up its content (not in MathML Core: the player aligns it). */
export const MATH_COLUMN_ALIGNS = ['left', 'center', 'right'] as const;

type Grammar = 'boolean' | 'length' | 'level' | 'span' | readonly string[];

/** Attributes every element of the subset may carry, besides `lang`, `dir` and `style`. */
const GLOBAL: Readonly<Record<string, Grammar>> = { displaystyle: 'boolean', scriptlevel: 'level' };

/** The attributes of each element, with what each may hold. */
const OWN: Readonly<Record<string, Readonly<Record<string, Grammar>>>> = {
  math: { display: ['block', 'inline'] },
  mi: { mathvariant: ['normal'] },
  mo: {
    form: ['prefix', 'infix', 'postfix'],
    fence: 'boolean',
    separator: 'boolean',
    stretchy: 'boolean',
    symmetric: 'boolean',
    largeop: 'boolean',
    movablelimits: 'boolean',
    lspace: 'length',
    rspace: 'length',
    minsize: 'length',
    maxsize: 'length',
  },
  mfrac: { linethickness: 'length' },
  munder: { accentunder: 'boolean' },
  mover: { accent: 'boolean' },
  munderover: { accent: 'boolean', accentunder: 'boolean' },
  mspace: { width: 'length', height: 'length', depth: 'length' },
  mpadded: { width: 'length', height: 'length', depth: 'length', lspace: 'length', voffset: 'length' },
  mtd: { columnspan: 'span', rowspan: 'span', columnalign: MATH_COLUMN_ALIGNS },
  menclose: { notation: MENCLOSE_NOTATIONS },
};

/** A CSS length or percentage, as MathML Core reads one: a unit on every number but zero. */
const LENGTH = /^[+-]?(?:(?:\d+(?:\.\d*)?|\.\d+)(?:em|ex|px|in|cm|mm|q|pt|pc|rem|ch|%)|0+(?:\.0*)?|\.0+)$/i;

/** Whether `tag` names an element of the subset. */
export function isMathTag(tag: string): boolean {
  return MATH_TAGS.has(tag);
}

/** The table's own entry only, never an inherited member (`constructor` names no attribute). */
const ownEntry = <T>(table: Readonly<Record<string, T>>, key: string): T | undefined =>
  Object.hasOwn(table, key) ? table[key] : undefined;

/** The attribute names `tag` may carry in the subset besides `lang`, `dir` and `style`. */
export function mathAttributeNames(tag: string): readonly string[] {
  return [...Object.keys(GLOBAL), ...Object.keys(ownEntry(OWN, tag) ?? {})];
}

/**
 * An attribute of the subset as it is kept, or null when it may not stay on `tag` or its value is not one the subset
 * reads: booleans and keywords in lowercase, `notation` as the known lines only (space-separated). `lang`, `dir` and
 * `style` are the caller's, as on any element.
 */
export function mathAttribute(tag: string, name: string, value: string): string | null {
  const own = ownEntry(OWN, tag);
  const grammar = (own === undefined ? undefined : ownEntry(own, name)) ?? ownEntry(GLOBAL, name);
  if (grammar === undefined) return null;
  const trimmed = value.trim();
  const lower = trimmed.toLowerCase();
  if (grammar === 'boolean') return lower === 'true' || lower === 'false' ? lower : null;
  if (grammar === 'length') return LENGTH.test(trimmed) ? lower : null;
  if (grammar === 'level') return /^[+-]?\d{1,2}$/.test(trimmed) ? trimmed : null;
  if (grammar === 'span') return /^[1-9]\d{0,2}$/.test(trimmed) ? trimmed : null;
  if (name === 'notation') {
    const kept = [...new Set(lower.split(/\s+/))].filter((token) => grammar.includes(token));
    return kept.length === 0 ? null : kept.join(' ');
  }
  return grammar.includes(lower) ? lower : null;
}
