/**
 * EditorAdapter over a TipTap editor. Everything crosses the boundary as source HTML in the content format, so the
 * authoring kit never sees a ProseMirror node, and this file is the whole integration.
 */
import {
  BADGE_TAG,
  CHECK_TAG,
  type ComponentManifest,
  type EditorAdapter,
  type EditorFormat,
  type EditorFormatState,
  type EditorFormula,
  type EditorSelection,
  inertStyles,
  REFERENCE_TAG,
  STYLE_TAG,
  TASK_TAG,
} from '@astl/core';
import { scanElements } from '@astl/editor';
import type { ChainedCommands, Editor } from '@tiptap/core';
import { closeHistory } from '@tiptap/pm/history';
import { DOMSerializer, Fragment, type Node as PMNode, DOMParser as SchemaParser } from '@tiptap/pm/model';
import { NodeSelection, type Selection, TextSelection, type Transaction } from '@tiptap/pm/state';
import {
  BADGE,
  BOX,
  BUBBLE,
  CHECK_NODE,
  contentCount,
  contentEnd,
  cursorFrom,
  cursorIn,
  headCount,
  isBlockOf,
  isHead,
  LAYOUT,
  LAYOUT_COLUMN,
  MATERIALS,
  moveBlockIn,
  NOTE,
  RULE,
  removeBlockIn,
  SHEET,
  STEP,
  STEPS,
  SUBTASK,
  stepsOf,
  TASK,
} from './blocks.js';
import { DIAGRAM, DIAGRAM_BLOCK_NODE, emptyDiagramNodeAt } from './diagrams.js';
import { LATEX, MATH } from './formulas.js';
import {
  addPageIn,
  addReferenceIn,
  attributesOf,
  componentWords,
  hasField,
  mergePageIn,
  nodeName,
  removePageIn,
  removeReferenceIn,
  setPageCheckIn,
  setPagePaperIn,
  splitPageIn,
} from './nodes.js';
import { drawnIn, drawnTag, elementAttributes, FIGURE, PICTURE } from './pictures.js';
import { SCORE_BANDS } from './score-bands.js';
import { inert, sourceOf, toHtml } from './source.js';
import { withWholeBoxes } from './spans.js';
import { createStyles, forgetPageSelection } from './style.js';
import { emptyDataCellAt, isQuestion, TABLE, TABLE_BLOCK_CELL } from './tables.js';

const MARKS: readonly EditorFormat[] = ['bold', 'italic', 'underline', 'link'];
const FORMATS: readonly EditorFormat[] = [
  ...MARKS,
  'paragraph',
  'heading',
  'subheading',
  'bulleted',
  'numbered',
];

/** What an inline snippet holds that the text of a component takes, besides text: no other component. */
const IN_TEXT: ReadonlySet<string> = new Set([PICTURE, LATEX, MATH]);

/** The command of a format on a chain; `active` says whether the format is on at the cursor. */
function formatCommand(
  chain: ChainedCommands,
  format: EditorFormat,
  active: boolean,
  href: string | undefined,
): ChainedCommands {
  switch (format) {
    case 'bold':
      return chain.toggleBold();
    case 'italic':
      return chain.toggleItalic();
    case 'underline':
      return chain.toggleUnderline();
    case 'link':
      return href === undefined || href === ''
        ? chain.extendMarkRange('link').unsetLink()
        : chain.extendMarkRange('link').setLink({ href });
    case 'paragraph':
      return chain.setParagraph();
    case 'heading':
      return active ? chain.setParagraph() : chain.setHeading({ level: 3 });
    case 'subheading':
      return active ? chain.setParagraph() : chain.setHeading({ level: 4 });
    case 'bulleted':
      return chain.toggleBulletList();
    case 'numbered':
      return chain.toggleOrderedList();
  }
}

/**
 * Changes `from` (at `pos`) into `to` with the least replaced, so that a selection inside it maps through: attributes in
 * place; the children both have at the start and at the end (by type, text by text) patched in place, each the same
 * way; only the run between them replaced, so a child added or taken away (a hint, a row) is just that step. Replacing
 * the whole content instead threw a cursor in the block's prompt out of the block, and the inspector lost its element.
 */
function patch(tr: Transaction, pos: number, from: PMNode, to: PMNode): void {
  if (!from.sameMarkup(to)) tr.setNodeMarkup(pos, undefined, to.attrs, from.marks);
  if (from.isLeaf || from.content.eq(to.content)) return;
  const same = (a: PMNode, b: PMNode) => a.type === b.type && (!a.isText || a.eq(b));
  const shortest = Math.min(from.childCount, to.childCount);
  let start = 0;
  while (start < shortest && same(from.child(start), to.child(start))) start++;
  let end = 0;
  while (
    end < shortest - start &&
    same(from.child(from.childCount - 1 - end), to.child(to.childCount - 1 - end))
  )
    end++;
  const offsets: number[] = [];
  from.forEach((_, offset) => {
    offsets.push(offset);
  });
  const at = (i: number) => pos + 1 + (i < from.childCount ? (offsets[i] ?? 0) : from.content.size);
  // Last first, so earlier positions stay valid: the children at the end, the run between, the children at the start.
  for (let k = 0; k < end; k++) {
    patch(
      tr,
      at(from.childCount - 1 - k),
      from.child(from.childCount - 1 - k),
      to.child(to.childCount - 1 - k),
    );
  }
  const [fromEnd, toEnd] = [from.childCount - end, to.childCount - end];
  if (start < fromEnd || start < toEnd) {
    tr.replaceWith(at(start), at(fromEnd), Fragment.fromArray(to.content.content.slice(start, toEnd)));
  }
  for (let i = start - 1; i >= 0; i--) patch(tr, at(i), from.child(i), to.child(i));
}

/**
 * The `EditorAdapter` over a TipTap editor made with `astrolabeExtensions`: the source in and out, one element by id,
 * the selection and change events, for the kit elements or `<astl-editor>`'s `adapter`. `manifests` are the types of
 * its schema, as given to `astrolabeExtensions`.
 */
export function createTiptapAdapter(editor: Editor, manifests: readonly ComponentManifest[]): EditorAdapter {
  // The elements the kit selects, reads and replaces by id: the components, the Check elements, the badges, the tasks;
  // and the figures authors draw and their music, which stand in the nodes of pictures.
  const tags = new Map([
    ...manifests.map((m) => [nodeName(m.tag), m.tag] as const),
    [CHECK_NODE, CHECK_TAG],
    [BADGE, BADGE_TAG],
    [TASK, TASK_TAG],
  ]);
  const types = new Map(manifests.map((m) => [nodeName(m.tag), m]));
  const childTags = new Map(
    manifests.flatMap((m) => (m.children ?? []).map((child) => [nodeName(child.tag), child.tag] as const)),
  );
  const isBlock = isBlockOf((node) => types.get(node.type.name) ?? null);
  const serializer = DOMSerializer.fromSchema(editor.schema);
  const parser = SchemaParser.fromSchema(editor.schema);
  /** A component: what takes formats and styles as one. */
  const isComponent = (node: PMNode): boolean => types.has(node.type.name);
  const tagOf = (node: PMNode): string | undefined =>
    drawnIn(node) === null ? tags.get(node.type.name) : (drawnTag(node) ?? undefined);
  /** What the kit selects, reads and replaces by id. */
  const isElement = (node: PMNode): boolean => tagOf(node) !== undefined;
  /** A page or a reference sheet: what holds blocks at the top of the document. */
  const isTop = (node: PMNode): boolean => node.type.name === 'astlPage' || node.type.name === SHEET;
  const toSelection = (node: PMNode): EditorSelection | null => {
    const id = elementAttributes(node)?.id;
    return id === undefined || id === '' ? null : { id, tag: tagOf(node) ?? '' };
  };

  /** A page, a reference sheet or a component by source id, with its position. */
  const find = (id: string): { node: PMNode; pos: number } | null => {
    let found: { node: PMNode; pos: number } | null = null;
    editor.state.doc.descendants((node, pos) => {
      if (found !== null) return false;
      if ((isElement(node) || isTop(node)) && elementAttributes(node)?.id === id) {
        found = { node, pos };
      }
      return found === null;
    });
    return found;
  };

  /**
   * The component the cursor is on: a selected atom (a Check element, a drawn figure or music too), a block around the
   * cursor (that figure, with the cursor in its caption), or an atom next to it.
   */
  const selection = (): EditorSelection | null => {
    const current = editor.state.selection;
    if (current instanceof NodeSelection && isElement(current.node)) return toSelection(current.node);
    const { $from } = current;
    for (let depth = $from.depth; depth > 0; depth--) {
      const node = $from.node(depth);
      if (isComponent(node) || drawnIn(node) !== null) return toSelection(node);
    }
    const near = [$from.nodeAfter, $from.nodeBefore].find((node) => node !== null && isComponent(node));
    if (near) return toSelection(near);
    // In a task's own text: the task, for its card.
    for (let depth = $from.depth; depth > 0; depth--) {
      if ($from.node(depth).type.name === TASK) return toSelection($from.node(depth));
    }
    return null;
  };

  /** Where `select` puts the cursor: on an atom, or at the start of a block, a page or a reference sheet. */
  const placeAt = (id: string): Selection | null => {
    const hit = find(id);
    if (hit === null) return null;
    const { doc } = editor.state;
    return hit.node.isAtom
      ? NodeSelection.create(doc, hit.pos)
      : TextSelection.near(doc.resolve(hit.pos + 1));
  };

  /**
   * The cursor at the start of the line after the rule at `pos`, to write on: a new paragraph when the rule ends its
   * page or its column. Before another kind of block, the cursor stays where the insert left it.
   */
  const writeAfter = (pos: number): void => {
    const { doc, tr } = editor.state;
    const rule = doc.nodeAt(pos);
    if (rule?.type.name !== RULE) return;
    const after = pos + rule.nodeSize;
    const $after = doc.resolve(after);
    const paragraph = editor.schema.nodes.paragraph;
    if ($after.index() === contentCount($after.parent) && paragraph !== undefined)
      tr.insert(after, paragraph.create());
    else if ($after.nodeAfter?.isTextblock !== true) return;
    editor.view.dispatch(tr.setSelection(TextSelection.create(tr.doc, after + 1)));
  };

  /** The selected text when the selection is text in one text block outside components, else ''. */
  const selectedText = (): string => {
    const { doc, selection: current } = editor.state;
    if (!(current instanceof TextSelection) || current.empty || !current.$from.sameParent(current.$to))
      return '';
    for (let depth = current.$from.depth; depth > 0; depth--)
      if (isComponent(current.$from.node(depth))) return '';
    let plain = true;
    doc.nodesBetween(current.from, current.to, (node) => {
      if (node.isInline && !node.isText) plain = false;
      return plain;
    });
    return plain ? doc.textBetween(current.from, current.to).trim() : '';
  };

  /** The formula selected as a whole (an `<astl-latex>` or a `<math>`), with its position. */
  const selectedFormula = (): { node: PMNode; pos: number } | null => {
    const current = editor.state.selection;
    if (!(current instanceof NodeSelection)) return null;
    const name = current.node.type.name;
    return name === LATEX || name === MATH ? { node: current.node, pos: current.from } : null;
  };

  const formula = (): EditorFormula | null => {
    const hit = selectedFormula();
    if (hit === null) return null;
    const block = (hit.node.attrs.attributes as Record<string, string>).display === 'block';
    return hit.node.type.name === LATEX
      ? { latex: hit.node.attrs.tex as string, block }
      : { mathml: toHtml(serializer.serializeNode(hit.node, { document: inert })), block };
  };

  /** The selected formula changed in place: no focus taken, the formula still selected, merged with the edits before. */
  const setFormula = (source: string): boolean => {
    const hit = selectedFormula();
    if (hit === null) return false;
    const box = inert.createElement('div');
    box.innerHTML = inertStyles(source);
    let next: PMNode | null = null;
    parser.parseSlice(box).content.descendants((node) => {
      if (next === null && (node.type.name === LATEX || node.type.name === MATH)) next = node;
      return next === null;
    });
    if (next === null) return false;
    const made = (next as PMNode).mark(hit.node.marks);
    if (made.eq(hit.node)) return false;
    const tr = editor.state.tr.replaceWith(hit.pos, hit.pos + hit.node.nodeSize, made);
    editor.view.dispatch(tr.setSelection(NodeSelection.create(tr.doc, hit.pos)));
    forgetPageSelection(editor);
    return true;
  };

  /** Where formats apply: nowhere on a selected component, marks only in a component's children or with any selected. */
  const allowed = (): readonly EditorFormat[] => {
    const current = editor.state.selection;
    if (current instanceof NodeSelection && isElement(current.node)) return [];
    // Nor in a speech bubble, a line of its own: a heading or a list made of it would forget who speaks.
    if (hasField(current, { has: (name) => name === BUBBLE || childTags.has(name) })) return MARKS;
    for (let depth = current.$from.depth; depth > 0; depth--) {
      const node = current.$from.node(depth);
      if (isComponent(node)) return types.get(node.type.name)?.content === 'flow' ? FORMATS : MARKS;
    }
    return FORMATS;
  };

  const formatState = (): EditorFormatState => {
    const { selection: current } = editor.state;
    const active: EditorFormat[] = [];
    const parent = current.$from.parent;
    const component = current instanceof NodeSelection && isElement(current.node);
    for (const mark of ['bold', 'italic', 'underline', 'link'] as const)
      if (editor.isActive(mark)) active.push(mark);
    if (!component && parent.type.name === 'paragraph') active.push('paragraph');
    if (!component && parent.type.name === 'heading')
      active.push(parent.attrs.level === 4 ? 'subheading' : 'heading');
    if (editor.isActive('bulletList')) active.push('bulleted');
    if (editor.isActive('orderedList')) active.push('numbered');
    const can = editor.can();
    const possible: Record<EditorFormat, () => boolean> = {
      bold: () => can.toggleBold(),
      italic: () => can.toggleItalic(),
      underline: () => can.toggleUnderline(),
      link: () => (!current.empty || editor.isActive('link')) && can.setLink({ href: 'https://example.org' }),
      paragraph: () => can.setParagraph() || active.includes('paragraph'),
      heading: () => can.setHeading({ level: 3 }) || active.includes('heading'),
      subheading: () => can.setHeading({ level: 4 }) || active.includes('subheading'),
      bulleted: () => can.toggleBulletList(),
      numbered: () => can.toggleOrderedList(),
    };
    const href = editor.getAttributes('link').href;
    return {
      active,
      enabled: allowed().filter((format) => possible[format]()),
      href: typeof href === 'string' ? href : null,
      undo: can.undo(),
      redo: can.redo(),
    };
  };

  /** Runs a command chain on the editor, focused, as an undo step of its own: whether the document changed. */
  const step = (build: (chain: ChainedCommands) => ChainedCommands): boolean => {
    const before = editor.state.doc;
    build(
      editor
        .chain()
        .focus()
        .command(({ tr }) => {
          closeHistory(tr);
          return true;
        }),
    ).run();
    return editor.state.doc !== before;
  };

  const adapter: EditorAdapter = {
    getSource: () => sourceOf(editor.state.doc),
    setSource(source) {
      const body = new DOMParser().parseFromString(inertStyles(source), 'text/html').body;
      const doc = body.querySelector('astl-doc');
      // The document's rules are kept on its node, wherever among its children they are: they print first.
      const rules = doc === null ? [] : [...doc.children].filter((el) => el.localName === STYLE_TAG);
      for (const rule of rules) rule.remove();
      const kept = rules.map(attributesOf);
      // Its sheets come after its pages or its content, wherever they are written: on a page, or in another sheet.
      const sheets = [...(doc ?? body).querySelectorAll(REFERENCE_TAG)];
      for (const sheet of sheets) sheet.remove();
      const type = editor.schema.nodes[SHEET];
      const last = sheets.flatMap((sheet) =>
        type === undefined
          ? []
          : parser.parse(sheet, { topNode: type.create({ attributes: attributesOf(sheet) }) }),
      );
      const written = parser.parse(doc ?? body).content.append(Fragment.from(last));
      const content = withWholeBoxes(written, kept);
      const tr = editor.state.tr;
      // A change of the document's own attributes (its look, from the inspector) keeps the content and the cursor.
      if (!content.eq(editor.state.doc.content)) tr.replaceWith(0, editor.state.doc.content.size, content);
      if (JSON.stringify(kept) !== JSON.stringify(editor.state.doc.attrs.rules))
        tr.setDocAttribute('rules', kept);
      editor.view.dispatch(tr.setDocAttribute('attributes', doc === null ? {} : attributesOf(doc)));
    },
    insert(block, options = {}) {
      const { doc, selection: current } = editor.state;
      const { $to } = current;
      // In text where no block goes: a component's (a prompt, an option), a table's cell, a diagram's box.
      let inner = false;
      for (let depth = $to.parent.inlineContent ? $to.depth : 0; depth > 0; depth--) {
        const node = $to.node(depth);
        if (isComponent(node) || node.type.name === TABLE || node.type.name === DIAGRAM) inner = true;
      }
      const html = inner ? (options.inline ?? block) : block;
      const parsed = inertStyles(html);
      const box = inert.createElement('div');
      box.innerHTML = parsed;
      const slice = parser.parseSlice(box);
      const first = slice.content.firstChild;
      const inline = first?.isInline ?? true;
      const outer =
        first == null ? undefined : [LAYOUT, BOX, TASK, STEPS, NOTE].find((name) => name === first.type.name);
      // Never replace or nest into the component at the cursor: insert after it, all but what its text takes. A selected
      // component in text takes inline snippets after it; a block goes after its block, below.
      const text =
        inner && inline && slice.content.content.every((node) => node.isText || IN_TEXT.has(node.type.name));
      const selected = current instanceof NodeSelection && isElement(current.node) ? current.node : null;
      let at: number | { from: number; to: number } | null =
        selected !== null && (inline || !selected.isInline) ? current.to : null;
      for (let depth = text ? 0 : current.$from.depth; at === null && depth > 0; depth--) {
        if (isComponent(current.$from.node(depth))) at = current.$from.after(depth);
      }
      // A layout never nests, nor a frame, a task, steps or a margin note: from inside one, a new one goes after the
      // outermost. So a layout goes after the frame in a column it would be in, two levels deep already. Steps and notes
      // hold none of them, but for a note in a step.
      const past = outer === NOTE ? [NOTE] : [outer, STEPS, NOTE];
      for (let depth = current.$from.depth; outer !== undefined && depth > 0; depth--) {
        if (past.includes(current.$from.node(depth).type.name)) at = current.$from.after(depth);
      }
      // Advice by score stands on the page itself: from inside a block, it goes after it.
      const advice = first?.type.name === SCORE_BANDS;
      const onPage = current.$from.depth > 0 && isTop(current.$from.node(1)) ? 2 : 1;
      if (advice && current.$from.depth > onPage) at = current.$from.after(onPage);
      // A question goes into the empty data cell with the cursor, in the place of its empty lines: a data cell holds one.
      // So does a diagram's empty box with the cursor.
      const question = at === null && first != null && isQuestion(first);
      const cell = question ? emptyDataCellAt(editor.state) : null;
      const place = cell ?? (question ? emptyDiagramNodeAt(editor.state) : null);
      const rich = editor.schema.nodes[cell !== null ? TABLE_BLOCK_CELL : DIAGRAM_BLOCK_NODE];
      if (place !== null && rich?.validContent(slice.content) === true) {
        const tr = editor.state.tr.replaceWith(
          place.pos,
          place.pos + place.node.nodeSize,
          rich.create(place.node.attrs, slice.content),
        );
        editor.view.dispatch(tr);
        const id = scanElements(html)[0]?.id;
        const placed = id ? placeAt(id) : null;
        if (placed !== null) editor.view.dispatch(editor.state.tr.setSelection(placed));
        return;
      }
      const replace = options.replaceSelection === true && at === null && selectedText() !== '';
      if (at === null && replace) {
        // The selected text without the spaces around it: "word " becomes the snippet and a space.
        const text = doc.textBetween(current.from, current.to);
        at = {
          from: current.from + (text.length - text.trimStart().length),
          to: current.to - (text.length - text.trimEnd().length),
        };
      } else if (at === null && !inline) {
        // Blocks go after the element the cursor is in on its page, in its column, its frame, its task, its sub-task,
        // its step or its margin note, or in the place of an empty paragraph; from a frame's, a task's or a step's head,
        // first in it. What to get ready for steps holds no question: from there one goes first in the first step.
        const { $from } = current;
        let top = $from.depth > 0 && isTop($from.node(1)) ? 1 : 0;
        for (let depth = $from.depth; depth > top; depth--) {
          if (
            [LAYOUT_COLUMN, BOX, TASK, SUBTASK, STEP, MATERIALS, NOTE].includes($from.node(depth).type.name)
          )
            top = depth;
        }
        const holder = $from.node(top);
        if (
          holder.type.name === MATERIALS &&
          holder.type.contentMatch.matchFragment(slice.content) === null
        ) {
          const step = stepsOf($from.node(top - 1), $from.before(top - 1))[0];
          at =
            step === undefined ? $from.after(top - 1) : step.pos + 1 + (step.node.firstChild?.nodeSize ?? 0);
        } else if ($from.depth > top) {
          const node = $from.node(top + 1);
          const parent = $from.node(top);
          let start = $from.start(top);
          for (let i = 0; i < headCount(parent); i++) start += parent.child(i).nodeSize;
          at = isHead(node)
            ? start
            : node.type.name === 'paragraph' && node.content.size === 0
              ? { from: $from.before(top + 1), to: $from.after(top + 1) }
              : $from.after(top + 1);
        } else at = Math.min(current.to, contentEnd(doc));
      }
      editor
        .chain()
        .insertContentAt(at ?? current.to, parsed)
        .run();
      // The new element becomes the selection, so the inspector shows it (focus stays where it is); a word that
      // became an inline element keeps the cursor after it, for the author to write on.
      const id = scanElements(html)[0]?.id;
      const placed = id ? placeAt(id) : null;
      if (placed instanceof NodeSelection && replace && placed.node.isInline) {
        editor.view.dispatch(editor.state.tr.setSelection(TextSelection.create(editor.state.doc, placed.to)));
      } else if (placed !== null) editor.view.dispatch(editor.state.tr.setSelection(placed));
      else if (first?.type.name === RULE && at !== null) writeAfter(typeof at === 'number' ? at : at.from);
      else if (advice && at !== null) {
        // Its first band is the one to write first.
        const tr = editor.state.tr;
        cursorFrom(tr, typeof at === 'number' ? at : at.from);
        editor.view.dispatch(tr);
      }
    },
    getElement(id) {
      const hit = find(id);
      if (hit === null || !isElement(hit.node)) return null;
      const dom = serializer.serializeNode(hit.node, { document: inert });
      // Of a `<figure>`, what is drawn in it: its caption is text of the page.
      const drawn = hit.node.type.name === FIGURE && dom instanceof Element ? drawnTag(hit.node) : null;
      return toHtml((drawn === null ? null : (dom as Element).querySelector(drawn)) ?? dom);
    },
    replaceElement(id, html) {
      const hit = find(id);
      if (hit === null || !isElement(hit.node)) return;
      const box = inert.createElement('div');
      box.innerHTML = inertStyles(html);
      const figure = hit.node.type.name === FIGURE;
      const type = figure ? editor.schema.nodes[PICTURE] : hit.node.type;
      let made: PMNode | undefined;
      withWholeBoxes(parser.parseSlice(box).content, editor.state.doc.attrs.rules).descendants((node) => {
        if (made === undefined && node.type === type) made = node;
        return made === undefined;
      });
      if (made === undefined) return;
      const { attributes, ...drawn } = (made as PMNode).attrs;
      const next = figure
        ? hit.node.type.create({ ...hit.node.attrs, picture: attributes, ...drawn }, hit.node.content)
        : made;
      const selected =
        editor.state.selection instanceof NodeSelection && editor.state.selection.from === hit.pos;
      const tr = editor.state.tr;
      patch(tr, hit.pos, hit.node, next);
      if (!tr.docChanged) return;
      if (selected) tr.setSelection(NodeSelection.create(tr.doc, hit.pos));
      editor.view.dispatch(tr);
    },
    getSelection: selection,
    select(id) {
      const hit = find(id);
      const placed = placeAt(id);
      if (hit === null || placed === null) return;
      const tr = editor.state.tr.setSelection(placed);
      // The focus first, which scrolls nothing: ProseMirror scrolls only to a selection that is the browser's too, and a
      // host's list of pages, just clicked, has taken it.
      editor.view.focus();
      if (isTop(hit.node)) {
        // A page or a sheet is gone to, not only shown: its head at the top, under a toolbar that stays in view
        // (styles.ts).
        editor.view.dispatch(tr);
        const top = editor.view.nodeDOM(hit.pos);
        if (top instanceof Element) top.scrollIntoView({ block: 'start' });
      } else editor.view.dispatch(tr.scrollIntoView());
    },
    onChange(listener) {
      const run = () => listener();
      editor.on('update', run);
      return () => editor.off('update', run);
    },
    wrap(tag) {
      const changed = editor.commands.astlWrap(tag);
      editor.view.focus();
      return changed;
    },
    splitPage() {
      const tr = editor.state.tr;
      const id = splitPageIn(tr);
      if (id !== null) editor.view.dispatch(tr);
      return id;
    },
    addPage(after) {
      const tr = editor.state.tr;
      const id = addPageIn(tr, after);
      editor.view.dispatch(tr);
      return id;
    },
    mergePage(id) {
      const tr = editor.state.tr;
      const joined = mergePageIn(tr, id);
      if (joined) editor.view.dispatch(tr);
      return joined;
    },
    removePage(id) {
      const tr = editor.state.tr;
      const removed = removePageIn(tr, id);
      if (removed) editor.view.dispatch(tr);
      return removed;
    },
    setPageCheck(check, page) {
      const tr = editor.state.tr;
      const changed = setPageCheckIn(tr, check, page);
      if (changed) editor.view.dispatch(tr);
      return changed;
    },
    setPagePaper(paper, page) {
      const tr = editor.state.tr;
      const changed = setPagePaperIn(tr, paper, page);
      if (changed) editor.view.dispatch(tr);
      return changed;
    },
    addReference(after) {
      const tr = editor.state.tr;
      const id = addReferenceIn(tr, after);
      editor.view.dispatch(tr);
      // Its title is what to write first. In a moment: a toolbar gives the focus back to the text when its command is
      // done.
      queueMicrotask(() => {
        const added = editor.isDestroyed ? null : find(id);
        const dom = added === null ? null : editor.view.nodeDOM(added.pos);
        if (dom instanceof Element) dom.querySelector<HTMLElement>('.astl-page-label')?.focus();
      });
      return id;
    },
    removeReference(id) {
      const tr = editor.state.tr;
      const removed = removeReferenceIn(tr, id);
      if (removed) editor.view.dispatch(tr);
      return removed;
    },
    format(format, href) {
      if (!allowed().includes(format)) return false;
      const active = formatState().active.includes(format);
      return step((chain) => formatCommand(chain, format, active, href));
    },
    formatState,
    undo() {
      const before = editor.state.doc;
      editor.chain().focus().undo().run();
      return editor.state.doc !== before;
    },
    redo() {
      const before = editor.state.doc;
      editor.chain().focus().redo().run();
      return editor.state.doc !== before;
    },
    moveBlock(block, direction) {
      const tr = editor.state.tr;
      if (moveBlockIn(tr, block, direction, isBlock) === null) return false;
      editor.view.dispatch(tr);
      return true;
    },
    removeBlock(block) {
      const tr = editor.state.tr;
      if (!removeBlockIn(tr, block, isBlock)) return false;
      editor.view.dispatch(tr);
      return true;
    },
    getCursor: () => cursorIn(editor.state, isBlock),
    onCursorChange(listener) {
      // Focus and blur are transactions too: they change nothing a toolbar shows.
      const run = ({ transaction }: { transaction: Transaction }) => {
        if (transaction.docChanged || transaction.selectionSet || transaction.storedMarksSet) listener();
      };
      editor.on('transaction', run);
      return () => editor.off('transaction', run);
    },
    selectedText,
    formula,
    setFormula,
    focus() {
      // A surface that has the focus keeps it: focusing again writes the last known cursor over a click's new one.
      if (!editor.view.hasFocus()) editor.view.focus();
    },
    onSelectionChange(listener) {
      let last = selection();
      const run = () => {
        const now = selection();
        if (now?.id === last?.id && now?.tag === last?.tag) return;
        last = now;
        listener(now);
      };
      editor.on('selectionUpdate', run);
      editor.on('update', run);
      return () => {
        editor.off('selectionUpdate', run);
        editor.off('update', run);
      };
    },
    style: createStyles(
      editor,
      isComponent,
      (node) => tags.get(node.type.name) ?? childTags.get(node.type.name) ?? node.type.name,
      (html) => adapter.insert(html),
      componentWords(manifests),
    ),
  };
  return adapter;
}
