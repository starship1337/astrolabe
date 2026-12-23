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
import { mathText } from './math-text.js';

const mathSheet = css`
  ${unsafeCSS(mathCss(''))}
`.styleSheet;

/** Adopts the formulas' stylesheet in a player's root, once. */
export function adoptMathSheet(root: Node): void {
  if (mathSheet !== undefined && root instanceof ShadowRoot && !root.adoptedStyleSheets.includes(mathSheet)) {
    root.adoptedStyleSheets = [...root.adoptedStyleSheets, mathSheet];
  }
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
