/**
 * Formulas on the editing surface: `<math>` and `<astl-latex>` as atoms in text that keep what the source says, so
 * they come back unchanged in `getSource()`, drawn as the player draws them: MathML natively, LaTeX through the
 * converter, which loads on first use (until then, and while the LaTeX does not convert, the LaTeX itself shows; the
 * issues list says what is wrong). The formula dialog inserts them ("Formula" in the insert menu) and changes one on a
 * double-click, or Enter while it is selected (`formulaEditing`).
 *
 * Their DOM is built through the DOM and the CSSOM (a part's colour), never parsed, so a strict CSP allows it; only the
 * MathML subset of `@astl/core/mathml` is kept, as the engine keeps it.
 */
import { type Node as AstNode, CLASS_ATTRIBUTE, LATEX_TAG, type LatexConverter, MATH_TAG } from '@astl/core';
import { cleanClass, cleanStyle } from '@astl/core/declarations';
import { type FormulaNotation, formulaText, type MathNode, mathNodes, readFormula } from '@astl/core/formula';
import {
  isMathTag,
  MATH_EMPTY_TAGS,
  MATH_TOKEN_TAGS,
  MATHML_NAMESPACE,
  mathAttribute,
} from '@astl/core/mathml';
import type { FormulaRequest } from '@astl/editor';
import { lazyLatexConverter } from '@astl/engine';
import { type Editor, Extension, Node } from '@tiptap/core';
import { type DOMOutputSpec, DOMSerializer, type Node as PmNode } from '@tiptap/pm/model';
import { NodeSelection, Plugin } from '@tiptap/pm/state';

/** The node names of `<math>` and `<astl-latex>`. */
export const MATH = 'astlMath';
export const LATEX = 'astlLatex';

type Attributes = Record<string, string>;

/** A formula's MathML as data: elements of the subset with the attributes it reads, and text. */
type Part =
  | string
  | { readonly tag: string; readonly attributes: Attributes; readonly children: readonly Part[] };

/** What the subset keeps of an element's attributes: `lang`, `dir`, a `style` as the allow-list keeps it, its own. */
function keptAttributes(tag: string, entries: Iterable<readonly [string, string]>): Attributes {
  const kept: Attributes = {};
  for (const [name, value] of entries) {
    if (name === 'lang' || name === 'dir') kept[name] = value;
    else if (name === 'style' || name === 'data-astl-style') {
      const { style } = cleanStyle(value);
      if (style !== '') kept.style = style;
    } else {
      const read = mathAttribute(tag, name, value);
      if (read !== null) kept[name] = read;
    }
  }
  return kept;
}

/** The parts of a formula read from the DOM the source was parsed into: what is not in the subset goes. */
function readParts(parent: Element): Part[] {
  const leaf = MATH_TOKEN_TAGS.has(parent.localName) || MATH_EMPTY_TAGS.has(parent.localName);
  const out: Part[] = [];
  for (const node of parent.childNodes) {
    if (node.nodeType === globalThis.Node.TEXT_NODE) {
      if (!MATH_EMPTY_TAGS.has(parent.localName)) out.push(node.textContent ?? '');
      continue;
    }
    const el = node as Element;
    if (node.nodeType !== globalThis.Node.ELEMENT_NODE || leaf || el.localName === MATH_TAG) continue;
    if (el.namespaceURI !== MATHML_NAMESPACE || !isMathTag(el.localName)) continue;
    const attributes = keptAttributes(
      el.localName,
      [...el.attributes].map(({ name, value }) => [name, value] as const),
    );
    out.push({ tag: el.localName, attributes, children: readParts(el) });
  }
  return out;
}

/** The same from the converter's nodes (the engine's tree), as the engine would keep them. */
function partsOf(nodes: readonly AstNode[]): Part[] {
  return nodes.flatMap((node): Part[] => {
    if (node.type === 'text') return [node.value];
    if (node.tag === MATH_TAG || !isMathTag(node.tag)) return [];
    const children = MATH_TOKEN_TAGS.has(node.tag)
      ? node.children.filter((child) => child.type === 'text')
      : MATH_EMPTY_TAGS.has(node.tag)
        ? []
        : node.children;
    return [
      {
        tag: node.tag,
        attributes: keptAttributes(node.tag, Object.entries(node.attrs)),
        children: partsOf(children),
      },
    ];
  });
}

/** `getSource()`'s spec: the namespace on `math`, which ProseMirror passes on to its children. */
const specOf = (part: Part): string | DOMOutputSpec =>
  typeof part === 'string' ? part : [part.tag, { ...part.attributes }, ...part.children.map(specOf)];

/** Builds a part in the live document: attributes through `setAttribute`, a style through the CSSOM. */
function draw(part: Part): globalThis.Node {
  if (typeof part === 'string') return document.createTextNode(part);
  const el = document.createElementNS(MATHML_NAMESPACE, part.tag) as MathMLElement;
  for (const [name, value] of Object.entries(part.attributes)) {
    if (name === 'style') el.style.cssText = value;
    else el.setAttribute(name, value);
  }
  el.append(...part.children.map(draw));
  return el;
}

/** A `math` element in the live document holding `parts`, with `attributes` on it. */
function formula(attributes: Attributes, parts: readonly Part[]): MathMLElement {
  return draw({
    tag: MATH_TAG,
    attributes: keptAttributes(MATH_TAG, Object.entries(attributes)),
    children: parts,
  }) as MathMLElement;
}

/** What a formula's tooltip says where the editor can change it (`formulaEditing`): how to; else nothing. */
let editHint = '';

/** The box a formula's node view draws in: an atom in text, not editable, where the selection ring goes. */
function box(kind: 'math' | 'latex'): HTMLSpanElement {
  const dom = document.createElement('span');
  dom.className = `astl-formula-box astl-formula-${kind}`;
  dom.contentEditable = 'false';
  if (editHint !== '') dom.title = editHint;
  return dom;
}

const sourceAttributes = {
  attributes: {
    default: {},
    rendered: false,
    parseHTML: (el: HTMLElement): Attributes =>
      keptAttributes(
        el.localName,
        [...el.attributes].map(({ name, value }) => [name, value] as const),
      ),
  },
};

/** `<math>`: its attributes and its parts as data, drawn natively. */
const mathNode: Node = Node.create({
  name: MATH,
  group: 'inline',
  inline: true,
  atom: true,
  selectable: true,
  addAttributes: () => ({
    ...sourceAttributes,
    parts: { default: [], rendered: false, parseHTML: (el: HTMLElement): Part[] => readParts(el) },
  }),
  parseHTML: () => [{ tag: MATH_TAG }],
  renderHTML: ({ node }) => [
    `${MATHML_NAMESPACE} ${MATH_TAG}`,
    { ...(node.attrs.attributes as Attributes) },
    ...(node.attrs.parts as Part[]).map(specOf),
  ],
  addNodeView:
    () =>
    ({ node }) => {
      const dom = box('math');
      const render = (attrs: Record<string, unknown>) => {
        dom.replaceChildren(formula(attrs.attributes as Attributes, attrs.parts as Part[]));
      };
      render(node.attrs);
      return {
        dom,
        update: (next) => {
          if (next.type.name !== MATH) return false;
          render(next.attrs);
          return true;
        },
        ignoreMutation: () => true,
      };
    },
});

/**
 * The converter the surface draws LaTeX with: one for all surfaces, loaded with the first formula. The engine's own
 * (the `latex` option) checks the formulas; this one only draws them.
 */
let drawing: LatexConverter | null = null;

/** `<astl-latex>`: its attributes and its LaTeX as data, drawn as MathML once the converter is there. */
const latexNode: Node = Node.create({
  name: LATEX,
  group: 'inline',
  inline: true,
  atom: true,
  selectable: true,
  addAttributes: () => ({
    attributes: {
      default: {},
      rendered: false,
      parseHTML: (el: HTMLElement): Attributes =>
        Object.fromEntries(
          [...el.attributes].flatMap(({ name, value }): [string, string][] => {
            if (name === 'style' || name === 'data-astl-style') {
              const { style } = cleanStyle(value);
              return style === '' ? [] : [['style', style]];
            }
            if (name === CLASS_ATTRIBUTE) {
              const kept = cleanClass(value);
              return kept === '' ? [] : [[name, kept]];
            }
            // Whatever else is written stays, as on any element: the engine says what goes.
            return /^[A-Za-z_:][\w.:-]*$/.test(name) ? [[name, value]] : [];
          }),
        ),
    },
    tex: { default: '', rendered: false, parseHTML: (el: HTMLElement): string => el.textContent ?? '' },
  }),
  parseHTML: () => [{ tag: LATEX_TAG }],
  renderHTML: ({ node }) => [
    LATEX_TAG,
    { ...(node.attrs.attributes as Attributes) },
    node.attrs.tex as string,
  ],
  addNodeView:
    () =>
    ({ node }) => {
      const dom = box('latex');
      let attrs = node.attrs;
      const render = () => {
        const attributes = attrs.attributes as Attributes;
        const tex = attrs.tex as string;
        drawing ??= lazyLatexConverter();
        const converted = drawing.convert(tex, attributes.display === 'block');
        if (converted?.ok === true) {
          const { display, style, lang, dir } = attributes;
          const own: Attributes = {
            ...(display === undefined ? {} : { display }),
            ...(style === undefined ? {} : { style }),
            ...(lang === undefined ? {} : { lang }),
            ...(dir === undefined ? {} : { dir }),
          };
          dom.replaceChildren(formula(own, partsOf(converted.nodes)));
          dom.removeAttribute('data-tex');
          return;
        }
        // The LaTeX as it is written: while the converter loads, or where it does not convert.
        const code = document.createElement('code');
        code.textContent = tex;
        dom.replaceChildren(code);
        dom.dataset.tex = converted === null ? 'loading' : 'invalid';
        if (converted === null) {
          drawing.ready?.().then(
            () => {
              if (dom.isConnected) render();
            },
            () => undefined,
          );
        }
      };
      render();
      return {
        dom,
        update: (next) => {
          if (next.type.name !== LATEX) return false;
          attrs = next.attrs;
          render();
          return true;
        },
        ignoreMutation: () => true,
      };
    },
});

/** The formula nodes, for the surface's extensions. */
export const formulaNodes: readonly Node[] = [mathNode, latexNode];

/** Asks for a formula in the formula dialog: the new source, or null when the author cancels. */
export type AskFormula = (request: FormulaRequest) => Promise<string | null>;

const isFormula = (node: PmNode): boolean => node.type.name === MATH || node.type.name === LATEX;

/**
 * Opens the formula dialog on the formula at `pos` and puts what it gives in its place, one step to undo. The dialog
 * shows a LaTeX formula as students type it where it can, a MathML one as its source. A formula that changed while
 * the dialog was open (another edit) is left as it is.
 */
async function changeFormula(editor: Editor, ask: AskFormula, pos: number, node: PmNode): Promise<void> {
  const attributes = node.attrs.attributes as Attributes;
  const block = attributes.display === 'block';
  let current: FormulaRequest['current'];
  if (node.type.name === LATEX) current = { latex: node.attrs.tex as string, block };
  else {
    const dom = DOMSerializer.fromSchema(editor.schema).serializeNode(node);
    current = { mathml: dom instanceof Element ? dom.outerHTML : '', block };
  }
  const lang = editor.view.dom.getAttribute('lang') ?? '';
  const source = await ask({ current, ...(lang === '' ? {} : { lang }) });
  if (source === null || editor.isDestroyed || editor.state.doc.nodeAt(pos) !== node) return;
  editor
    .chain()
    .focus()
    .insertContentAt({ from: pos, to: pos + node.nodeSize }, source)
    // The new formula is in what the old one was in: a box, a link, bold words.
    .command(({ tr }) => {
      for (const mark of node.marks) tr.addMark(pos, pos + 1, mark);
      return true;
    })
    .setNodeSelection(pos)
    .run();
}

/**
 * Changing a formula on the surface: a double-click on it, or Enter while it is selected, opens the formula dialog
 * (`ask`, the editor's), which puts the new formula in its place; `hint` is the formulas' tooltip saying so. Without
 * `ask`, formulas are only kept and drawn.
 */
export function formulaEditing(ask: AskFormula | undefined, hint = ''): Extension {
  editHint = ask === undefined ? '' : hint;
  return Extension.create({
    name: 'astlFormulaEditing',
    addProseMirrorPlugins() {
      const editor = this.editor;
      if (ask === undefined) return [];
      const open = (pos: number): boolean => {
        const node = editor.state.doc.nodeAt(pos);
        if (node === null || !isFormula(node) || !editor.isEditable) return false;
        void changeFormula(editor, ask, pos, node);
        return true;
      };
      return [
        new Plugin({
          props: {
            handleDoubleClickOn: (_view, _pos, node, nodePos, _event, direct) =>
              direct && isFormula(node) ? open(nodePos) : false,
            handleKeyDown: (view, event) => {
              if (event.key !== 'Enter' || event.shiftKey || event.altKey || event.ctrlKey || event.metaKey)
                return false;
              const { selection } = view.state;
              return selection instanceof NodeSelection && isFormula(selection.node)
                ? open(selection.from)
                : false;
            },
          },
        }),
      ];
    },
  });
}

/** A MathML node built through the DOM, attributes through `setAttribute` (a strict CSP draws it). */
function drawMath(node: MathNode): globalThis.Node {
  if (typeof node === 'string') return document.createTextNode(node);
  const el = document.createElementNS(MATHML_NAMESPACE, node.tag);
  for (const [name, value] of Object.entries(node.attrs)) el.setAttribute(name, value);
  for (const child of node.children) el.append(drawMath(child));
  return el;
}

/**
 * An answer drawn as a formula (a fraction or formula gap's, on its chip), as students see it: its MathML, named by its
 * words for screen readers. Null when the notation's reader cannot read all of it: the chip shows the text.
 */
export function drawAnswer(text: string, notation: FormulaNotation, decimalComma: boolean): Element | null {
  const formula = readFormula(text, { notation, decimalComma });
  if (formula.problems.length > 0) return null;
  const math = drawMath(mathNodes(formula.tree)) as Element;
  math.setAttribute('aria-label', formulaText(formula));
  return math;
}
