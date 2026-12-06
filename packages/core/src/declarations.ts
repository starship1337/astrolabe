/**
 * The `style` allow-list of content format 1: which properties an author may set and what each may hold, value by
 * value. The output is rebuilt from validated tokens only, so whatever a style hides (comments, escapes, `!important`,
 * an unclosed parenthesis) never reaches a browser. Exercises play on public pages: nothing here can leave its box,
 * cover other content, load anything or hide text.
 *
 * `@astl/core/declarations`, not in the main entry: every bundle re-exports that one, so this table would load with every
 * player, and it is needed only by exercises that use styles.
 */

/** Longest `style` value read; a longer one is dropped whole. */
export const MAX_STYLE_LENGTH = 2000;
/** Most `<astl-style>` rules a document may have. */
export const MAX_STYLE_RULES = 100;
/** Most characters of `style` inlining may write in one view: rules are short, the elements they reach may be many. */
export const MAX_INLINED_STYLES = 1_000_000;

/** `name` of a named style, the only classes that exist: never one of the editing surface's own. */
const STYLE_NAME = /^[A-Za-z][A-Za-z0-9_-]{0,63}$/;
const RESERVED_NAME = /^(?:astl-|tiptap|prosemirror)/i;

/** Whether `name` can name a style: the grammar, and none of the reserved prefixes `astl-`, `tiptap`, `prosemirror`. */
export function isStyleName(name: string): boolean {
  return STYLE_NAME.test(name) && !RESERVED_NAME.test(name);
}

/** A `class` value as an editing surface keeps it: the tokens that can name a style, each once. */
export function cleanClass(value: string): string {
  return [...new Set(value.split(/\s+/).filter(isStyleName))].join(' ');
}

/** One kept declaration: lowercase property, normalised value. */
export type StyleDeclaration = readonly [name: string, value: string];

export interface CleanedStyle {
  /** The kept declarations as a `style` value: `name: value; name: value`, empty when none is left. */
  readonly style: string;
  readonly declarations: readonly StyleDeclaration[];
  /** The property names refused, in order; for what is not a declaration at all, its first characters. */
  readonly removed: readonly string[];
}

/** Red, green and blue (0 to 255) and alpha (0 to 1). */
export type StyleColor = readonly [red: number, green: number, blue: number, alpha: number];

/** Checks a lowercase value (font names keep their case) and returns its normal form, or null to refuse it. */
type Kind = (value: string) => string | null;

/** `text` split at `separator` (a space stands for any white space) outside parentheses and quotes. */
function splitTop(text: string, separator: ';' | ',' | ' '): string[] {
  const parts: string[] = [];
  let depth = 0;
  let quote = '';
  let start = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text.charAt(i);
    if (quote !== '') {
      if (c === quote) quote = '';
    } else if (c === '"' || c === "'") quote = c;
    else if (c === '(') depth++;
    else if (c === ')') depth--;
    else if (depth === 0 && (c === separator || (separator === ' ' && /\s/.test(c)))) {
      parts.push(text.slice(start, i));
      start = i + 1;
    }
  }
  parts.push(text.slice(start));
  return parts.map((part) => part.trim()).filter((part) => part !== '');
}

const words =
  (...allowed: readonly string[]): Kind =>
  (value) =>
    allowed.includes(value) ? value : null;

const either =
  (...kinds: readonly Kind[]): Kind =>
  (value) => {
    for (const kind of kinds) {
      const kept = kind(value);
      if (kept !== null) return kept;
    }
    return null;
  };

/** One to `max` space-separated values. */
const upTo =
  (max: number, kind: Kind): Kind =>
  (value) => {
    const parts = splitTop(value, ' ');
    if (parts.length === 0 || parts.length > max) return null;
    const kept = parts.map(kind);
    return kept.includes(null) ? null : kept.join(' ');
  };

/** Values of the kinds given, in any order, each kind at most once: the shape of `border` and its like. */
const anyOrder =
  (...kinds: readonly Kind[]): Kind =>
  (value) => {
    const free = [...kinds];
    const parts = splitTop(value, ' ');
    if (parts.length === 0) return null;
    const kept: string[] = [];
    for (const part of parts) {
      const index = free.findIndex((kind) => kind(part) !== null);
      if (index < 0) return null;
      kept.push((free[index] as Kind)(part) as string);
      free.splice(index, 1);
    }
    return kept.join(' ');
  };

const NUMBER = /^\d{1,6}(?:\.\d{1,6})?$|^\.\d{1,6}$/;
const DIMENSION = /^(\d{1,6}(?:\.\d{1,6})?|\.\d{1,6})(px|pt|em|rem|%)?$/;
/** What a length comes to, for its bound: 1em and 1rem count as 16 px, whatever they turn out to be in a page. */
const PX: Readonly<Record<string, number>> = { px: 1, pt: 4 / 3, em: 16, rem: 16 };

interface Bounds {
  /** Lengths, in px. Without it, no lengths. */
  readonly px?: readonly [min: number, max: number];
  /** Percentages. Without it, none. */
  readonly percent?: readonly [min: number, max: number];
  /** Bare numbers. Without it, only a bare zero, where lengths may be zero. */
  readonly number?: readonly [min: number, max: number];
}

const within = (n: number, range: readonly [number, number]): boolean => n >= range[0] && n <= range[1];

/** A number with its unit, within bounds. Signs never parse: no negative length exists. */
const size =
  (bounds: Bounds): Kind =>
  (value) => {
    const match = DIMENSION.exec(value);
    if (match === null) return null;
    const n = Number(match[1]);
    const unit = match[2];
    if (unit === undefined) {
      if (bounds.number !== undefined) return within(n, bounds.number) ? value : null;
      return n === 0 && bounds.px !== undefined && bounds.px[0] === 0 ? '0' : null;
    }
    if (unit === '%') return bounds.percent !== undefined && within(n, bounds.percent) ? value : null;
    return bounds.px !== undefined && within(n * (PX[unit] as number), bounds.px) ? value : null;
  };

const PALETTE_COLOR = /^var\(--astl-palette-[1-8](?:-soft)?\)$/;
const HEX_COLOR = /^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/;
const FUNCTION_COLOR = /^rgba?\(([^()]*)\)$/;

/** A hex colour or `rgb()`, or null: what has a value of its own, as opposed to a palette token or a keyword. */
export function parseStyleColor(value: string): StyleColor | null {
  const text = value.trim().toLowerCase();
  if (HEX_COLOR.test(text)) {
    const digits = text.slice(1);
    const short = digits.length < 6;
    const pair = (i: number) =>
      Number.parseInt(short ? `${digits.charAt(i)}${digits.charAt(i)}` : digits.slice(i * 2, i * 2 + 2), 16);
    return [pair(0), pair(1), pair(2), digits.length % 4 === 0 ? pair(3) / 255 : 1];
  }
  const inner = FUNCTION_COLOR.exec(text)?.[1];
  if (inner === undefined) return null;
  const parts = inner.split(/[\s,/]+/).filter((part) => part !== '');
  if (parts.length < 3 || parts.length > 4) return null;
  const [red, green, blue] = parts.slice(0, 3).map((part) => (NUMBER.test(part) ? Number(part) : Number.NaN));
  const written = parts[3] ?? '1';
  const percent = written.endsWith('%');
  const number = percent ? written.slice(0, -1) : written;
  const alpha = NUMBER.test(number) ? Number(number) / (percent ? 100 : 1) : Number.NaN;
  if (!(red !== undefined && green !== undefined && blue !== undefined)) return null;
  if (!(red <= 255 && green <= 255 && blue <= 255 && alpha <= 1)) return null;
  return [Math.round(red), Math.round(green), Math.round(blue), Math.round(alpha * 1000) / 1000];
}

/** A colour's normal form: `rgb(r, g, b)` for a function, as the browser writes it; hex stays hex, lowercase. */
const color: Kind = (value) => {
  if (value === 'transparent' || value === 'currentcolor' || PALETTE_COLOR.test(value)) return value;
  if (HEX_COLOR.test(value)) return value;
  const parsed = parseStyleColor(value);
  if (parsed === null) return null;
  const [red, green, blue, alpha] = parsed;
  return alpha === 1 ? `rgb(${red}, ${green}, ${blue})` : `rgba(${red}, ${green}, ${blue}, ${alpha})`;
};

/** A text colour: also legible by itself, so never transparent or nearly so. */
const inkColor: Kind = (value) => {
  if (value === 'transparent') return null;
  const parsed = parseStyleColor(value);
  return parsed !== null && parsed[3] < 0.4 ? null : color(value);
};

const NAMED_FONT = /^[\p{L}\p{N} _-]{1,64}$/u;
const PLAIN_FONT = /^[\p{L}_][\p{L}\p{N} _-]{0,63}$/u;
/** The handwriting face a host sets (`--astl-font-hand`): the one custom property a font list may name. */
const HAND_FONT = 'var(--astl-font-hand)';

/**
 * A list of at most 8 font names: letters, digits, spaces, `_` and `-`, so never a function or an escape. Only the
 * first may be the handwriting token instead, written exactly so: the names after it are what a page without it shows.
 */
const fontFamily: Kind = (value) => {
  const names = splitTop(value, ',');
  if (names.length === 0 || names.length > 8) return null;
  const kept = names.map((name, at) => {
    if (name === HAND_FONT) return at === 0 ? name : null;
    const quote = name.charAt(0);
    if (quote !== '"' && quote !== "'") return PLAIN_FONT.test(name) ? name : null;
    const inner = name.slice(1, -1);
    return name.length > 2 && name.endsWith(quote) && NAMED_FONT.test(inner) ? `"${inner}"` : null;
  });
  return kept.includes(null) ? null : kept.join(', ');
};

/** The size words a browser may write back; `larger` and `smaller` are left out: nested, they have no bound. */
const fontSize = either(
  words('xx-small', 'x-small', 'small', 'medium', 'large', 'x-large', 'xx-large'),
  size({ px: [10, 96], percent: [62.5, 600] }),
);

const margin = either(words('auto'), size({ px: [0, 128], percent: [0, 50] }));
const padding = size({ px: [0, 64], percent: [0, 25] });
const measure = size({ px: [8, 1200], percent: [1, 100] });
const lineWidth = either(words('thin', 'medium', 'thick'), size({ px: [0, 16] }));
const lineStyle = words(
  'none',
  'hidden',
  'solid',
  'dashed',
  'dotted',
  'double',
  'groove',
  'ridge',
  'inset',
  'outset',
);
const corner = size({ px: [0, 128], percent: [0, 50] });
const gap = either(words('normal'), size({ px: [0, 64], percent: [0, 10] }));
const line = words('none', 'underline', 'overline', 'line-through');
const decorationStyle = words('solid', 'double', 'dotted', 'dashed', 'wavy');
const listType = words(
  'none',
  'disc',
  'circle',
  'square',
  'decimal',
  'decimal-leading-zero',
  'lower-alpha',
  'upper-alpha',
  'lower-latin',
  'upper-latin',
  'lower-roman',
  'upper-roman',
  'lower-greek',
);
const listPosition = words('inside', 'outside');

/** Up to three shadows, down and to the end only: offsets to 32 px, blur to 64 px, spread to 16 px. */
const boxShadow: Kind = (value) => {
  if (value === 'none') return value;
  const shadows = splitTop(value, ',');
  if (shadows.length === 0 || shadows.length > 3) return null;
  const limits = [size({ px: [0, 32] }), size({ px: [0, 32] }), size({ px: [0, 64] }), size({ px: [0, 16] })];
  const kept = shadows.map((shadow) => {
    let lengths = 0;
    const parts = splitTop(shadow, ' ').map((part) => {
      if (part === 'inset') return part;
      const length = limits[lengths]?.(part) ?? null;
      if (length !== null) lengths++;
      return length ?? color(part);
    });
    return lengths < 2 || parts.includes(null) ? null : parts.join(' ');
  });
  return kept.includes(null) ? null : kept.join(', ');
};

const SIDES = [
  'top',
  'right',
  'bottom',
  'left',
  'inline',
  'block',
  'inline-start',
  'inline-end',
  'block-start',
  'block-end',
];
const CORNERS = [
  'top-left',
  'top-right',
  'bottom-left',
  'bottom-right',
  'start-start',
  'start-end',
  'end-start',
  'end-end',
];

const border = anyOrder(lineWidth, lineStyle, color);
/** How many values a side takes: `inline` and `block` have two ends, and browsers write different ends together. */
const ends = (side: string, kind: Kind): Kind => upTo(side === 'inline' || side === 'block' ? 2 : 1, kind);

/** The properties an author may set, each with what it may hold. Anything else is refused. */
const ALLOWED: ReadonlyMap<string, Kind> = new Map<string, Kind>([
  // Text.
  ['color', inkColor],
  ['background-color', color],
  ['font-family', fontFamily],
  ['font-size', fontSize],
  ['font-weight', either(words('normal', 'bold', 'bolder', 'lighter'), size({ number: [100, 900] }))],
  ['font-style', words('normal', 'italic', 'oblique')],
  ['text-decoration', anyOrder(line, line, line, decorationStyle, color)],
  ['text-decoration-line', upTo(3, line)],
  ['text-decoration-style', decorationStyle],
  ['text-decoration-color', color],
  ['text-align', words('left', 'right', 'center', 'justify', 'start', 'end')],
  ['text-indent', size({ px: [0, 64], percent: [0, 25] })],
  ['text-transform', words('none', 'uppercase', 'lowercase', 'capitalize')],
  ['line-height', either(words('normal'), size({ number: [0.8, 4], px: [8, 160], percent: [80, 400] }))],
  ['letter-spacing', either(words('normal'), size({ px: [0, 16] }))],
  // Box.
  ['margin', upTo(4, margin)],
  ...SIDES.map((side): [string, Kind] => [`margin-${side}`, ends(side, margin)]),
  ['padding', upTo(4, padding)],
  ...SIDES.map((side): [string, Kind] => [`padding-${side}`, ends(side, padding)]),
  ['border', border],
  ['border-width', upTo(4, lineWidth)],
  ['border-style', upTo(4, lineStyle)],
  ['border-color', upTo(4, color)],
  ...SIDES.flatMap((side): [string, Kind][] => [
    [`border-${side}`, border],
    [`border-${side}-width`, ends(side, lineWidth)],
    [`border-${side}-style`, ends(side, lineStyle)],
    [`border-${side}-color`, ends(side, color)],
  ]),
  // Nothing an author would write: Chromium expands `border` with it, and a style must survive that.
  ['border-image', words('none', 'initial')],
  ['border-radius', upTo(4, corner)],
  // A table's: rounded corners take `separate`.
  ['border-collapse', words('separate', 'collapse')],
  ['border-spacing', upTo(2, size({ px: [0, 16] }))],
  ...CORNERS.map((at): [string, Kind] => [`border-${at}-radius`, upTo(2, corner)]),
  ['box-shadow', boxShadow],
  // Size and flow.
  ['width', either(words('auto'), measure)],
  ['max-width', either(words('none'), measure)],
  ['inline-size', either(words('auto'), measure)],
  ['max-inline-size', either(words('none'), measure)],
  ['float', words('none', 'left', 'right', 'inline-start', 'inline-end')],
  ['clear', words('none', 'left', 'right', 'both', 'inline-start', 'inline-end')],
  ['display', words('block', 'inline', 'inline-block')],
  ['vertical-align', words('baseline', 'top', 'middle', 'bottom', 'sub', 'super', 'text-top', 'text-bottom')],
  // The third value is the image a browser may write back: `none` is the only one that exists here.
  ['list-style', anyOrder(listType, listPosition, words('none'))],
  ['list-style-type', listType],
  ['list-style-position', listPosition],
  // Columns.
  ['gap', upTo(2, gap)],
  ['column-gap', gap],
  ['row-gap', gap],
  ['align-items', words('normal', 'stretch', 'start', 'end', 'center', 'baseline', 'flex-start', 'flex-end')],
  ['flex-grow', size({ number: [0, 12] })],
]);

/** Every property a `style` may set, as a host lists them (`background` is read as `background-color`). */
export const STYLE_PROPERTIES: readonly string[] = [...ALLOWED.keys()];

/** Declarations in order, the later of one property in the place of the earlier: what the cascade would keep. */
export function mergeStyles(...lists: readonly (readonly StyleDeclaration[])[]): StyleDeclaration[] {
  const merged = new Map<string, string>();
  for (const list of lists) {
    for (const [name, value] of list) {
      // Deleted first, so it goes after a shorthand or longhand of the same box written earlier.
      merged.delete(name);
      merged.set(name, value);
    }
  }
  return [...merged];
}

/** Declarations as a `style` value. */
export function styleText(declarations: readonly StyleDeclaration[]): string {
  return declarations.map(([name, value]) => `${name}: ${value}`).join('; ');
}

const refusedName = (text: string): string => text.trim().slice(0, 40);

/**
 * A `style` value through the allow-list: the declarations it may keep, and the names of those it may not. Refused:
 * every property outside the table, and any declaration whose value is not exactly what the table allows (comments,
 * escapes, `!important`, `url()`, custom properties, `var()` other than `--astl-palette-<n>` and its `-soft` in a colour
 * and `--astl-font-hand` first in a font list, a size out of bounds). Idempotent, also on what browsers write back
 * (`rgb(47, 86, 217)`, quoted font names, `0px`).
 */
export function cleanStyle(value: string): CleanedStyle {
  if (value.length > MAX_STYLE_LENGTH) return { style: '', declarations: [], removed: ['style'] };
  const kept: StyleDeclaration[] = [];
  const removed: string[] = [];
  for (const part of splitTop(value, ';')) {
    const colon = part.indexOf(':');
    if (colon < 0) {
      removed.push(refusedName(part));
      continue;
    }
    const written = part.slice(0, colon).trim().toLowerCase();
    const text = part.slice(colon + 1).trim();
    // The browser's form of a background of one colour, and the one way to write it here.
    const name = written === 'background' ? 'background-color' : written;
    const kind = ALLOWED.get(name);
    const clean = kind?.(name === 'font-family' ? text : text.toLowerCase()) ?? null;
    if (clean === null) removed.push(refusedName(written));
    else kept.push([name, clean]);
  }
  const declarations = mergeStyles(kept);
  return { style: styleText(declarations), declarations, removed };
}

const channel = (value: number): number => {
  const c = value / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};

/** The WCAG relative luminance of a colour, its alpha left out. */
export function styleLuminance(value: StyleColor): number {
  return 0.2126 * channel(value[0]) + 0.7152 * channel(value[1]) + 0.0722 * channel(value[2]);
}

/** `top` over `below`: what the eye sees of a colour with alpha. */
export function overStyleColor(top: StyleColor, below: StyleColor): StyleColor {
  const a = top[3];
  const mix = (i: 0 | 1 | 2) => top[i] * a + below[i] * (1 - a);
  return [mix(0), mix(1), mix(2), 1];
}

/** The WCAG contrast ratio of an opaque text colour and background, from 1 to 21. */
export function styleContrast(ink: StyleColor, ground: StyleColor): number {
  const [hi, lo] = [styleLuminance(ink), styleLuminance(ground)].sort((a, b) => b - a) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}
