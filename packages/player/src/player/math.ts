/**
 * Formulas (`<math>`) for the player: their cleaning, with the MathML subset of `@astl/core/mathml` the engine keeps,
 * and their look (tokens' `mathCss`). Browsers draw MathML themselves, so nothing here runs once a formula is shown.
 * A module of its own: it comes with the views that hold formulas, and with help, whose texts may hold them. Without
 * it, the cleaning removes every formula, as any markup it cannot check.
 */
import { CONTENT_ATTRIBUTES } from '@astl/core';
import {
  isMathTag,
  MATH_EMPTY_TAGS,
  MATH_TOKEN_TAGS,
  MATHML_NAMESPACE,
  mathAttribute,
} from '@astl/core/mathml';
import { mathCss } from '@astl/tokens';
import { css, unsafeCSS } from 'lit';

const mathSheet = css`
  ${unsafeCSS(mathCss(''))}
`.styleSheet;

/** Adopts the formulas' stylesheet in a player's root, once. */
export function adoptMathSheet(root: Node): void {
  if (mathSheet !== undefined && root instanceof ShadowRoot && !root.adoptedStyleSheets.includes(mathSheet)) {
    root.adoptedStyleSheets = [...root.adoptedStyleSheets, mathSheet];
  }
}

/** Super- and subscript forms of what a script often holds, so x², H₂O and SO₄²⁻ read as they look. */
const SUPERSCRIPTS: Readonly<Record<string, string>> = {
  ...Object.fromEntries([...'0123456789'].map((d, i) => [d, '⁰¹²³⁴⁵⁶⁷⁸⁹'[i] ?? d])),
  '+': '⁺',
  '-': '⁻',
  '−': '⁻',
  '=': '⁼',
  '(': '⁽',
  ')': '⁾',
  n: 'ⁿ',
};
const SUBSCRIPTS: Readonly<Record<string, string>> = {
  ...Object.fromEntries([...'0123456789'].map((d, i) => [d, '₀₁₂₃₄₅₆₇₈₉'[i] ?? d])),
  '+': '₊',
  '-': '₋',
  '−': '₋',
  '=': '₌',
  '(': '₍',
  ')': '₎',
};
/** Operators read with room around them. */
const SPACED = new Set([...'=+−×÷·<>≤≥≠≈→←↔⇌']);
/** Characters that are there for layout only: function application, invisible times, separator and plus. */
const INVISIBLE = /[\u2061-\u2064]/g;

/** A script as its Unicode forms where all of it has one, else after `mark`, in brackets when longer than a sign. */
function script(text: string, forms: Readonly<Record<string, string>>, mark: string): string {
  const chars = [...text.replace(/\s+/g, '')];
  if (chars.length === 0) return '';
  if (chars.every((c) => Object.hasOwn(forms, c))) return chars.map((c) => forms[c]).join('');
  return chars.length === 1 ? `${mark}${chars[0]}` : `${mark}(${chars.join('')})`;
}

/** A part in brackets where it holds more than one term, so a slash or a root keeps what it takes. */
const grouped = (text: string): string => (/^[\p{L}\p{N}.,]*$/u.test(text) ? text : `(${text})`);

/** One part of a formula as a line of text (see `mathText`). */
function linear(node: Node): string {
  if (node.nodeType === Node.TEXT_NODE) return (node.textContent ?? '').replace(INVISIBLE, '');
  if (node.nodeType !== Node.ELEMENT_NODE) return '';
  const el = node as Element;
  // Rows keep the room around their operators; what a fraction, a root or a script takes is trimmed.
  const raw = Array.from(el.children, linear);
  const parts = raw.map((part) => part.trim());
  const [base = '', first = '', second = ''] = parts;
  switch (el.localName) {
    case 'mfrac':
      return `${grouped(base)}/${grouped(first)}`;
    case 'msqrt':
      return `√${grouped(parts.join(''))}`;
    case 'mroot':
      return `${script(first, SUPERSCRIPTS, '')}√${grouped(base)}`;
    case 'msup':
    case 'mover':
      // Nothing over it (a reaction's arrow drawn long): an operator keeps the room around it.
      return first === '' ? (raw[0] ?? '') : `${base}${script(first, SUPERSCRIPTS, '^')}`;
    case 'msub':
    case 'munder':
      return first === '' ? (raw[0] ?? '') : `${base}${script(first, SUBSCRIPTS, '_')}`;
    case 'msubsup':
    case 'munderover':
      return `${base}${script(first, SUBSCRIPTS, '_')}${script(second, SUPERSCRIPTS, '^')}`;
    case 'mphantom':
      return '';
    case 'mspace':
      // A space with a width parts words (a coefficient from its formula); an empty one only lines things up.
      return el.hasAttribute('width') ? ' ' : '';
    case 'mtable':
      return parts.join('; ');
    case 'mtr':
      return parts.join(', ');
    case 'mo': {
      const text = (el.textContent ?? '').replace(INVISIBLE, '').trim();
      return SPACED.has(text) ? ` ${text} ` : text;
    }
    default:
      return el.children.length === 0 ? (el.textContent ?? '').replace(INVISIBLE, '') : raw.join('');
  }
}

/**
 * A formula as one line of text, for what reads its words: its name in a button, a label or a chip (where a browser
 * reads no MathML), an element's announcements. Fractions with a slash, scripts as super- and subscripts where they
 * have such forms (x², H₂O, SO₄²⁻) or after `^` and `_`, roots with √: `1/2 + 1/4`, `2H₂ + O₂ → 2H₂O`.
 */
export function mathText(formula: Element): string {
  return linear(formula).replace(/\s+/g, ' ').trim();
}

/**
 * Cleans a formula in place: elements of the subset in the MathML namespace, a formula in none of them, their
 * attributes as the subset reads them (`lang` and `dir` as on any element; `style` was taken before the cleaning),
 * text only in token elements and nothing in empty ones. A `math` outside the MathML namespace goes. A whole formula
 * gets its line of text as its name (`aria-label`): browsers name a button or a label from text, never from MathML.
 */
export function cleanMath(el: Element): void {
  if (el.namespaceURI !== MATHML_NAMESPACE) {
    el.remove();
    return;
  }
  cleanParts(el);
  if (el.localName === 'math') el.setAttribute('aria-label', mathText(el));
}

function cleanParts(el: Element): void {
  for (const { name, value } of Array.from(el.attributes)) {
    if (name !== 'style' && CONTENT_ATTRIBUTES.has(name)) continue;
    const kept = name === 'style' ? null : mathAttribute(el.localName, name, value);
    if (kept === null) el.removeAttribute(name);
    else if (kept !== value) el.setAttribute(name, kept);
  }
  const leaf = MATH_TOKEN_TAGS.has(el.localName) || MATH_EMPTY_TAGS.has(el.localName);
  for (const node of Array.from(el.childNodes)) {
    if (node.nodeType === Node.TEXT_NODE) {
      if (MATH_EMPTY_TAGS.has(el.localName)) node.remove();
      continue;
    }
    const child = node as Element;
    const kept =
      node.nodeType === Node.ELEMENT_NODE &&
      !leaf &&
      child.namespaceURI === MATHML_NAMESPACE &&
      child.localName !== 'math' &&
      isMathTag(child.localName);
    if (kept) cleanParts(child);
    else node.remove();
  }
}
