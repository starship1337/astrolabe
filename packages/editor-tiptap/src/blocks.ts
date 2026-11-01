/**
 * Blocks (`EditorBlockPlace`): a page's content shown as a list of cards. Each block component directly on a page is
 * one block; the nodes between two of them are one text block. The content format has no blocks, so nothing here
 * changes the schema: decorations draw each card (a head with its number, its type, its points and buttons that move
 * or delete it, the block's issues, then its nodes framed below) and an "Add block" button at the end of each page;
 * the adapter and the heads move and delete blocks, each as one undo step.
 */
import {
  type ComponentManifest,
  directionOf,
  type EditorBlockPlace,
  type Issue,
  type MessageParams,
  type Severity,
} from '@astl/core';
import { type Authoring, EDITOR_NAMESPACE } from '@astl/editor';
import { Extension } from '@tiptap/core';
import { closeHistory, redo, undo } from '@tiptap/pm/history';
import { Fragment, type Node as PMNode } from '@tiptap/pm/model';
import {
  type EditorState,
  NodeSelection,
  Plugin,
  PluginKey,
  Selection,
  TextSelection,
  type Transaction,
} from '@tiptap/pm/state';
import { Decoration, DecorationSet, type EditorView } from '@tiptap/pm/view';
import { sourceOf } from './source.js';

const PAGE = 'astlPage';

/** The cards validate this long after the last change, as the issues list does, so typing is not interrupted. */
const CHECK_DELAY_MS = 300;

/** One block of a page: its nodes' positions (`from` before the first, `to` after the last) and child indices. */
export interface BlockRange {
  readonly from: number;
  readonly to: number;
  /** Its first node's index among the page's children, and one past its last. */
  readonly start: number;
  readonly end: number;
  /** The component of a component block; null for a text block. */
  readonly component: PMNode | null;
}

/** A page, or a document without pages: its id, its node, where its content starts, its blocks. */
export interface BlockContainer {
  readonly page: string | null;
  readonly node: PMNode;
  readonly start: number;
  readonly blocks: readonly BlockRange[];
}

/** Whether a node directly on a page is a block component (a block of its own). */
export type IsBlock = (node: PMNode) => boolean;

/** The component type of an editor node, or null for content and children. */
export type TypeOf = (node: PMNode) => ComponentManifest | null;

/** Block components are blocks of their own. */
export const isBlockOf =
  (typeOf: TypeOf): IsBlock =>
  (node) =>
    typeOf(node)?.display === 'block';

/** What a block transaction did, numbered from 1 on its page: a block moved (to `block`), or block `removed`. */
export type BlockChange =
  | { readonly moved: 'up' | 'down'; readonly block: number }
  | { readonly removed: number };

/** The transaction meta of a block transaction: its `BlockChange`, for the surface to announce. */
export const BLOCK_CHANGE = 'astlBlockChange';

function blocksIn(node: PMNode, start: number, isBlock: IsBlock): BlockRange[] {
  const out: BlockRange[] = [];
  let run: BlockRange | null = null;
  node.forEach((child, offset, index) => {
    const from = start + offset;
    const to = from + child.nodeSize;
    if (isBlock(child)) {
      if (run !== null) out.push(run);
      run = null;
      out.push({ from, to, start: index, end: index + 1, component: child });
    } else {
      run =
        run === null
          ? { from, to, start: index, end: index + 1, component: null }
          : { ...run, to, end: index + 1 };
    }
  });
  if (run !== null) out.push(run);
  return out;
}

/** The pages of `doc` (one container for a document without pages), each with its blocks. */
export function blockContainers(doc: PMNode, isBlock: IsBlock): BlockContainer[] {
  if (doc.firstChild?.type.name !== PAGE)
    return [{ page: null, node: doc, start: 0, blocks: blocksIn(doc, 0, isBlock) }];
  const out: BlockContainer[] = [];
  doc.forEach((page, offset) => {
    const id = (page.attrs.attributes as Record<string, string> | undefined)?.id;
    out.push({
      page: id === undefined || id === '' ? null : id,
      node: page,
      start: offset + 1,
      blocks: blocksIn(page, offset + 1, isBlock),
    });
  });
  return out;
}

const containerOf = (doc: PMNode, page: string | null, isBlock: IsBlock): BlockContainer | null =>
  blockContainers(doc, isBlock).find((c) => c.page === page) ?? null;

/** The block holding the cursor of `state`, or null (between pages). */
export function cursorIn(state: EditorState, isBlock: IsBlock): EditorBlockPlace | null {
  const { doc, selection } = state;
  const paged = doc.firstChild?.type.name === PAGE;
  const depth = paged ? 1 : 0;
  const { $from } = selection;
  if ($from.depth < depth) return null;
  const containers = blockContainers(doc, isBlock);
  const container = paged ? containers[$from.index(0)] : containers[0];
  if (container === undefined || container.node.childCount === 0) return null;
  const index = Math.min($from.index(depth), container.node.childCount - 1);
  const block = container.blocks.findIndex((b) => index >= b.start && index < b.end);
  return block < 0 ? null : { page: container.page, index: block };
}

/** The index of the block at `pos` on the page `page` of `doc`. */
function indexAt(doc: PMNode, page: string | null, pos: number, isBlock: IsBlock): number {
  return containerOf(doc, page, isBlock)?.blocks.findIndex((b) => pos >= b.from && pos < b.to) ?? -1;
}

/** The cursor on a block at `pos`: a component atom selected whole, else the start of its text. */
function selectionAt(doc: PMNode, pos: number): Selection {
  const node = doc.nodeAt(pos);
  if (node?.isAtom === true && NodeSelection.isSelectable(node)) return NodeSelection.create(doc, pos);
  return Selection.near(doc.resolve(pos + 1));
}

/**
 * Moves a block one place up or down on its page in `tr` (`EditorAdapter.moveBlock`), the cursor with it: its index
 * there after the move, or null, changing nothing, at the page's start or end or for a place without a block.
 */
export function moveBlockIn(
  tr: Transaction,
  place: EditorBlockPlace,
  direction: 'up' | 'down',
  isBlock: IsBlock,
): number | null {
  const container = containerOf(tr.doc, place.page, isBlock);
  const block = container?.blocks[place.index];
  const other = container?.blocks[place.index + (direction === 'up' ? -1 : 1)];
  if (container === null || container === undefined || block === undefined || other === undefined)
    return null;
  const [first, second] = direction === 'up' ? [other, block] : [block, other];
  const nodes: PMNode[] = [];
  for (let i = second.start; i < second.end; i++) nodes.push(container.node.child(i));
  const content = Fragment.from(nodes);
  // The second goes before the first: deleting it first leaves the first's position as it is.
  tr.delete(second.from, second.to);
  tr.insert(first.from, content);
  const at = direction === 'up' ? first.from : first.from + content.size;
  tr.setSelection(selectionAt(tr.doc, at));
  const index = indexAt(tr.doc, place.page, at, isBlock);
  closeHistory(tr)
    .setMeta(BLOCK_CHANGE, { moved: direction, block: index + 1 } satisfies BlockChange)
    .scrollIntoView();
  return index;
}

/**
 * Deletes a block in `tr` (`EditorAdapter.removeBlock`); the page's only block leaves an empty paragraph. The cursor
 * goes to the block that took its place, else the one before. False, changing nothing, for a place without a block.
 */
export function removeBlockIn(tr: Transaction, place: EditorBlockPlace, isBlock: IsBlock): boolean {
  const container = containerOf(tr.doc, place.page, isBlock);
  const block = container?.blocks[place.index];
  const paragraph = tr.doc.type.schema.nodes.paragraph;
  if (container === null || block === undefined || paragraph === undefined) return false;
  const last = place.index === container.blocks.length - 1;
  if (container.blocks.length === 1) tr.replaceWith(block.from, block.to, paragraph.create());
  else tr.delete(block.from, block.to);
  tr.setSelection(
    container.blocks.length === 1
      ? TextSelection.create(tr.doc, block.from + 1)
      : last
        ? Selection.near(tr.doc.resolve(block.from), -1)
        : selectionAt(tr.doc, block.from),
  );
  closeHistory(tr)
    .setMeta(BLOCK_CHANGE, { removed: place.index + 1 } satisfies BlockChange)
    .scrollIntoView();
  return true;
}

/** What a head shows, and what its key says: the head is drawn again when any of it changes. */
interface Head {
  readonly page: string | null;
  readonly index: number;
  readonly count: number;
  readonly label: string;
  readonly points: number | null;
  /** The component whose own points the head edits, by position; null: points are shown, not edited. */
  readonly component: number | null;
}

/** The document's issues, and the source they are about (it names their components). */
interface Checked {
  readonly issues: readonly Issue[];
  readonly source: string;
}

interface BlocksState {
  readonly checked: Checked;
  readonly decorations: DecorationSet;
}

/** The points a graded component holds: its own `points`, else the default 1. */
export function pointsOf(node: PMNode): number {
  const n = Number((node.attrs.attributes as Record<string, string> | undefined)?.points);
  return Number.isFinite(n) && n > 0 ? n : 1;
}

const SVG = 'http://www.w3.org/2000/svg';
const ICONS = {
  up: 'M10 16V4M5 9l5-5 5 5',
  down: 'M10 4v12M5 11l5 5 5-5',
  remove: 'M4 6h12M8 6V4h4v2M6 6l1 10h6l1-10',
  add: 'M10 4v12M4 10h12',
  error: 'M10 2.5a7.5 7.5 0 1 1 0 15a7.5 7.5 0 1 1 0-15zM7 7l6 6m0-6l-6 6',
  warning: 'M10 2.8l7.6 13.4H2.4zM10 8v3.6M10 14.2v.01',
};

function icon(name: keyof typeof ICONS): SVGSVGElement {
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', '0 0 20 20');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  svg.classList.add('astl-icon');
  const path = svg.appendChild(document.createElementNS(SVG, 'path'));
  path.setAttribute('d', ICONS[name]);
  return svg;
}

/**
 * Undo or redo pressed on one of the surface's own controls (a head's button, a marker), which ProseMirror leaves alone:
 * the editor's history, the focus back in the text first (the control may be gone after). A text field keeps its own.
 */
export function historyKey(view: EditorView, event: KeyboardEvent): void {
  const target = event.target as HTMLElement;
  if (!(event.ctrlKey || event.metaKey) || event.altKey || target.localName === 'input') return;
  const key = event.key.toLowerCase();
  const command = key === 'z' ? (event.shiftKey ? redo : undo) : key === 'y' && !event.shiftKey ? redo : null;
  if (command === null) return;
  event.preventDefault();
  view.focus();
  command(view.state, view.dispatch);
}

/** Selector of a head on the surface, by its block's place. */
const headSelector = (page: string | null, index: number) =>
  `.astl-card-head[data-page="${CSS.escape(page ?? '')}"][data-index="${index}"]`;

/**
 * Gives the focus back to a head's control after a block transaction drew the heads again: the same control of the
 * block at `index`, or the next one that is there (a moved block's up button goes at the page's start).
 */
function refocus(view: EditorView, page: string | null, index: number, action: string): void {
  const head = view.dom.querySelector(headSelector(page, index));
  const order = [action, 'up', 'down', 'remove'];
  for (const name of order) {
    const control = head?.querySelector<HTMLElement>(`[data-action="${name}"]`);
    if (control !== null && control !== undefined && !control.hidden) {
      control.focus();
      return;
    }
  }
  view.focus();
}

/**
 * Block cards over the pages: decorations only. Each block gets a head (`surface.blockTitle`, its points, move up,
 * move down, delete: named with its number) and its nodes the classes `astl-card-part` (`-first`, `-last`,
 * `-current` for the block with the cursor, `-error` or `-warning` for a block with issues); each page an "Add block"
 * button at its end (`surface.addBlock`), which adds an empty paragraph there, puts the cursor in it and fires
 * `astl-add-block` (bubbling, composed) for a host to offer what to add. The cards validate the document a moment after
 * each change: a block with issues (those of its components, as the outline counts them) says them after its head,
 * errors first, as `authoring.describe` names them without the page.
 */
export function blocksExtension(authoring: Authoring, typeOf: TypeOf): Extension {
  const t = (key: string, params?: MessageParams) => authoring.t(EDITOR_NAMESPACE, key, params);
  const ui = { lang: authoring.locale, dir: directionOf(authoring.locale) };
  const isBlock = isBlockOf(typeOf);
  const graded = (node: PMNode) => typeOf(node)?.graded === true;
  const typeLabel = (node: PMNode | null, points: number | null): string => {
    if (node === null) return t(points === null ? 'block.text' : 'block.gap');
    const tag = typeOf(node)?.tag ?? node.type.name;
    const descriptor = authoring.descriptor(tag);
    if (descriptor === null) return tag;
    const label = authoring.t(descriptor.manifest.messages, descriptor.label);
    return label === descriptor.label ? tag : label;
  };
  const sum = (values: readonly number[]): number | null =>
    values.length === 0 ? null : Math.round(values.reduce((a, b) => a + b, 0) * 100) / 100;

  const button = (action: string, label: string, name: keyof typeof ICONS, press: () => void) => {
    const control = Object.assign(document.createElement('button'), {
      type: 'button',
      className: `astl-card-${action}`,
    });
    control.dataset.action = action;
    control.setAttribute('aria-label', label);
    control.title = label;
    control.append(icon(name));
    control.addEventListener('click', press);
    return control;
  };

  const headDom = (view: EditorView, head: Head): HTMLElement => {
    const n = head.index + 1;
    const dom = Object.assign(document.createElement('div'), { className: 'astl-card-head', ...ui });
    dom.contentEditable = 'false';
    dom.dataset.page = head.page ?? '';
    dom.dataset.index = String(head.index);
    const title = dom.appendChild(document.createElement('span'));
    title.className = 'astl-card-title';
    title.textContent = t('surface.blockTitle', { n, type: head.label });
    if (head.points !== null && head.component !== null) {
      const field = dom.appendChild(document.createElement('label'));
      field.className = 'astl-card-points';
      const input = Object.assign(document.createElement('input'), {
        type: 'number',
        min: '0.01',
        max: '1000',
        step: 'any',
        value: String(head.points),
      });
      input.dataset.action = 'points';
      input.setAttribute('aria-label', t('surface.pointsField', { n }));
      const unit = field.appendChild(document.createElement('span'));
      unit.textContent = t('surface.pointsUnit', { points: head.points });
      unit.setAttribute('aria-hidden', 'true');
      field.prepend(input);
      const pos = head.component;
      input.addEventListener('change', () => {
        const value = input.valueAsNumber;
        const node = view.state.doc.nodeAt(pos);
        if (node === null || !(value >= 0.01 && value <= 1000)) {
          input.value = String(head.points);
          return;
        }
        const { points: _, ...rest } = node.attrs.attributes as Record<string, string>;
        const next = value === 1 ? rest : { ...rest, points: String(value) };
        const focused = document.activeElement === input || input.matches(':focus');
        view.dispatch(closeHistory(view.state.tr.setNodeAttribute(pos, 'attributes', next)));
        if (focused) refocus(view, head.page, head.index, 'points');
      });
      input.addEventListener('keydown', (event) => {
        if (event.key === 'Enter') input.dispatchEvent(new Event('change'));
      });
    } else if (head.points !== null) {
      const points = dom.appendChild(document.createElement('span'));
      points.className = 'astl-card-points';
      points.textContent = t('surface.points', { points: head.points });
    }
    const actions = dom.appendChild(document.createElement('span'));
    actions.className = 'astl-card-actions';
    const place = { page: head.page, index: head.index };
    const move = (direction: 'up' | 'down') => () => {
      const tr = view.state.tr;
      const index = moveBlockIn(tr, place, direction, isBlock);
      if (index === null) return;
      view.dispatch(tr);
      refocus(view, head.page, index, direction);
    };
    const up = button('up', t('surface.moveUp', { n }), 'up', move('up'));
    const down = button('down', t('surface.moveDown', { n }), 'down', move('down'));
    up.hidden = head.index === 0;
    down.hidden = head.index === head.count - 1;
    const remove = button('remove', t('surface.remove', { n }), 'remove', () => {
      const tr = view.state.tr;
      if (!removeBlockIn(tr, place, isBlock)) return;
      view.dispatch(tr);
      const count = containerOf(view.state.doc, head.page, isBlock)?.blocks.length ?? 0;
      refocus(view, head.page, Math.min(head.index, count - 1), 'remove');
    });
    actions.append(up, down, remove);
    dom.addEventListener('keydown', (event) => historyKey(view, event));
    return dom;
  };

  /** A block's issues: the severity word for a screen reader, then the sentence, after an icon. */
  const notesDom = (severity: Severity, notes: readonly (readonly [Severity, string])[]): HTMLElement => {
    const dom = Object.assign(document.createElement('div'), {
      className: `astl-card-notes astl-card-${severity}`,
      ...ui,
    });
    dom.contentEditable = 'false';
    for (const [level, sentence] of notes) {
      const note = dom.appendChild(document.createElement('div'));
      note.className = 'astl-card-note';
      note.dataset.severity = level;
      const word = Object.assign(document.createElement('span'), { className: 'astl-vh' });
      word.textContent = t(`severity.${level}`);
      const said = Object.assign(document.createElement('span'), { className: 'astl-card-note-text' });
      said.textContent = sentence;
      note.append(icon(level), word, said);
    }
    return dom;
  };

  const addDom = (view: EditorView, page: string | null): HTMLElement => {
    const dom = Object.assign(document.createElement('div'), { className: 'astl-add-block', ...ui });
    dom.contentEditable = 'false';
    const control = Object.assign(document.createElement('button'), { type: 'button' });
    control.append(icon('add'), t('surface.addBlock'));
    control.addEventListener('click', () => {
      const container = containerOf(view.state.doc, page, isBlock);
      const paragraph = view.state.schema.nodes.paragraph;
      if (container === null || paragraph === undefined) return;
      const end = container.start + container.node.content.size;
      const last = container.node.lastChild;
      const tr = view.state.tr;
      // An empty paragraph at the end already: the cursor goes there.
      if (last?.type === paragraph && last.content.size === 0) {
        tr.setSelection(TextSelection.create(tr.doc, end - 1));
      } else {
        tr.insert(end, paragraph.create());
        tr.setSelection(TextSelection.create(tr.doc, end + 1));
      }
      view.dispatch(closeHistory(tr).scrollIntoView());
      view.focus();
      view.dom.dispatchEvent(new CustomEvent('astl-add-block', { bubbles: true, composed: true }));
    });
    dom.append(control);
    dom.addEventListener('keydown', (event) => historyKey(view, event));
    return dom;
  };

  /** The issues of a block: those of its components (a child's are its component's), errors first. */
  const issuesOf = (state: EditorState, block: BlockRange, checked: Checked): Issue[] => {
    const ids = new Set<string>();
    state.doc.nodesBetween(block.from, block.to, (node) => {
      if (typeOf(node) === null) return true;
      const id = (node.attrs.attributes as Record<string, string> | undefined)?.id;
      if (id !== undefined) ids.add(id);
      return false;
    });
    return checked.issues
      .filter((issue) => issue.at.element !== null && ids.has(issue.at.element))
      .sort((a, b) => Number(a.severity !== 'error') - Number(b.severity !== 'error'));
  };

  const decorate = (state: EditorState, checked: Checked): DecorationSet => {
    const decorations: Decoration[] = [];
    const cursor = cursorIn(state, isBlock);
    for (const container of blockContainers(state.doc, isBlock)) {
      const count = container.blocks.length;
      container.blocks.forEach((block, index) => {
        const component = block.component;
        const own = component !== null && graded(component) ? pointsOf(component) : null;
        const inner: number[] = [];
        if (component === null) {
          state.doc.nodesBetween(block.from, block.to, (node) => {
            if (node.isInline && graded(node)) inner.push(pointsOf(node));
            return true;
          });
        }
        const issues = issuesOf(state, block, checked);
        const severity = issues[0]?.severity ?? null;
        const points = component === null ? sum(inner) : own;
        const head: Head = {
          page: container.page,
          index,
          count,
          label: typeLabel(component, points),
          points,
          component: own === null ? null : block.from,
        };
        const key = `head\n${JSON.stringify(head)}`;
        // The head first, then the notes: the lower side comes first at one position.
        decorations.push(
          Decoration.widget(block.from, (view) => headDom(view, head), {
            key,
            side: -2,
            stopEvent: () => true,
            ignoreSelection: true,
          }),
        );
        if (severity !== null) {
          const notes = issues.map(
            (issue) => [issue.severity, authoring.describe(issue, checked.source, { page: false })] as const,
          );
          decorations.push(
            Decoration.widget(block.from, () => notesDom(severity, notes), {
              key: `notes\n${JSON.stringify(notes)}`,
              side: -1,
              stopEvent: () => true,
              ignoreSelection: true,
            }),
          );
        }
        const current = cursor !== null && cursor.page === container.page && cursor.index === index;
        let pos = block.from;
        for (let i = block.start; i < block.end; i++) {
          const node = container.node.child(i);
          const classes = ['astl-card-part'];
          if (i === block.start) classes.push('astl-card-first');
          if (i === block.end - 1) classes.push('astl-card-last');
          if (current) classes.push('astl-card-current');
          if (severity !== null) classes.push(`astl-card-${severity}`);
          decorations.push(Decoration.node(pos, pos + node.nodeSize, { class: classes.join(' ') }));
          pos += node.nodeSize;
        }
      });
      const end = container.start + container.node.content.size;
      decorations.push(
        Decoration.widget(end, (view) => addDom(view, container.page), {
          key: `add\n${container.page ?? ''}`,
          side: 1,
          stopEvent: () => true,
          ignoreSelection: true,
        }),
      );
    }
    return DecorationSet.create(state.doc, decorations);
  };

  const key = new PluginKey<BlocksState>('astlBlocks');
  const check = (doc: PMNode): Checked => {
    const source = sourceOf(doc);
    return { issues: authoring.validate(source).issues, source };
  };
  return Extension.create({
    name: 'astlBlocks',
    addProseMirrorPlugins: () => [
      new Plugin<BlocksState>({
        key,
        state: {
          init: (_, state) => {
            const checked = check(state.doc);
            return { checked, decorations: decorate(state, checked) };
          },
          apply: (tr, previous, _, state) => {
            const checked = (tr.getMeta(key) as Checked | undefined) ?? previous.checked;
            return tr.docChanged || tr.selectionSet || checked !== previous.checked
              ? { checked, decorations: decorate(state, checked) }
              : previous;
          },
        },
        props: { decorations: (state) => key.getState(state)?.decorations ?? DecorationSet.empty },
        // A change is validated once typing pauses; until then, the cards keep the issues they had, by component.
        view: () => {
          let timer: ReturnType<typeof setTimeout> | undefined;
          return {
            update: (view, previous) => {
              if (view.state.doc === previous.doc) return;
              clearTimeout(timer);
              timer = setTimeout(() => {
                if (view.isDestroyed) return;
                view.dispatch(
                  view.state.tr.setMeta(key, check(view.state.doc)).setMeta('addToHistory', false),
                );
              }, CHECK_DELAY_MS);
            },
            destroy: () => clearTimeout(timer),
          };
        },
      }),
    ],
  });
}
