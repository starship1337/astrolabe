/**
 * `@astl/engine/latex`: LaTeX to MathML for `<astl-latex>`, with Temml (MIT), whose ES build carries mhchem's `\ce{}`
 * and `\pu{}` for chemistry. An entry of its own, as the converter is large: servers import `latexConverter` and check
 * formulas at once; browsers load it on first use through `lazyLatexConverter()` of `@astl/engine`.
 *
 * The engine cleans what this gives as it cleans an author's MathML; here only Temml's own markup goes beforehand, so
 * nothing an author never wrote turns into a warning: classes (made for Temml's stylesheet; a table cell's alignment
 * becomes `columnalign`, which the player reads) and what the style allow-list refuses (a position, say). Commands that
 * would link, load or style anything (`\href`, `\url`, `\includegraphics`, `\class`, `\style`) stay off.
 */
import { type ElementNode, EngineIssue, type LatexConverter, type LatexResult, type Node } from '@astl/core';
import { cleanStyle } from '@astl/core/declarations';
import temml from 'temml';
import { parseSource } from './html.js';

/** What Temml says when a command or an environment is unknown or not allowed, with its name. */
const UNSUPPORTED: readonly RegExp[] = [
  /Unsupported function name: (\\[A-Za-z@]+)/,
  /Function "(\\[A-Za-z@]+)" is not trusted/,
  /No such environment: ([A-Za-z*]+)/,
];

/**
 * Commands Temml draws otherwise than LaTeX does, as macros of commands it draws right: `\overset` over an ordinary base
 * comes out as a superscript (Temml 0.14.0 writes `\overset{IV}{C}` as an msup, C with IV beside it, where chemistry
 * writes a valence over the symbol), while `\stackrel` stacks it (an mover). A macro keeps the positions of Temml's
 * errors those of the source. A fresh copy for each formula: Temml writes `\gdef`s into it.
 */
const MACROS: Readonly<Record<string, string>> = { '\\overset': '\\stackrel' };

/** Temml's classes for a table cell's alignment, as the attribute the player reads. */
const ALIGNS: Readonly<Record<string, string>> = { 'tml-left': 'left', 'tml-right': 'right' };

/**
 * A reaction arrow with nothing over it (`\\ce{A -> B}`): mhchem draws it as a stretchy arrow over an empty space of a
 * set width, which Chromium does not stretch it to, leaving a short arrow in a wide gap. The arrow alone reads the same
 * everywhere; an arrow with a condition over it keeps its own.
 */
function bareArrow(node: ElementNode): ElementNode | null {
  if (node.tag !== 'mover') return null;
  const [arrow, over, ...rest] = node.children.filter((child) => child.type === 'element');
  const stretchy = arrow?.type === 'element' && arrow.tag === 'mo' && arrow.attrs.stretchy === 'true';
  return stretchy && rest.length === 0 && over?.type === 'element' && over.tag === 'mspace'
    ? (arrow as ElementNode)
    : null;
}

/** Temml's markup as the engine reads MathML: no class, a style only as far as the allow-list keeps it. */
function tidy(nodes: readonly Node[]): Node[] {
  return nodes.map((node) => {
    if (node.type === 'text') return node;
    const target = bareArrow(node) ?? node;
    const attrs: Record<string, string> = {};
    for (const [name, value] of Object.entries(target.attrs)) {
      if (name === 'class') {
        const align = value.split(/\s+/).find((token) => Object.hasOwn(ALIGNS, token));
        if (align !== undefined && target.tag === 'mtd') attrs.columnalign = ALIGNS[align] ?? 'left';
      } else if (name === 'style') {
        const { style } = cleanStyle(value);
        if (style !== '') attrs.style = style;
      } else attrs[name] = value;
    }
    return { ...target, attrs, children: tidy(target.children) } satisfies ElementNode;
  });
}

/** The issue for what Temml throws: an unknown command by name, else the character (from 1) where it stopped. */
function failure(error: unknown, tex: string): LatexResult {
  const message = error instanceof Error ? error.message : '';
  for (const pattern of UNSUPPORTED) {
    const name = pattern.exec(message)?.[1];
    if (name !== undefined) {
      const command = name.startsWith('\\') ? name : `\\begin{${name}}`;
      return { ok: false, code: EngineIssue.LATEX_UNSUPPORTED, params: { command } };
    }
  }
  const position = (error as { position?: unknown } | null)?.position;
  const at =
    typeof position === 'number' && position >= 0 ? Math.min(position, tex.length) + 1 : tex.length + 1;
  return { ok: false, code: EngineIssue.LATEX_INVALID, params: { at } };
}

/** Converts synchronously, with Temml in the bundle: for servers, the CLI and pages that load everything at once. */
export const latexConverter: LatexConverter = {
  convert(tex: string, display: boolean): LatexResult {
    let markup: string;
    try {
      markup = temml.renderToString(tex, {
        displayMode: display,
        throwOnError: true,
        trust: false,
        macros: { ...MACROS },
      });
    } catch (error) {
      return failure(error, tex);
    }
    const root = parseSource(markup)?.[0];
    if (root === undefined) return { ok: false, code: EngineIssue.LATEX_TOO_COMPLEX, params: {} };
    return { ok: true, nodes: root.type === 'element' ? tidy(root.children) : [] };
  },
};
