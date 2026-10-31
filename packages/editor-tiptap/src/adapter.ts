/**
 * EditorAdapter over a TipTap editor. Everything crosses the boundary as source HTML in the content format, so the
 * authoring kit never sees a ProseMirror node, and this file is the whole integration.
 */
import type { ComponentManifest, EditorAdapter, EditorSelection } from '@astrolabe/core';
import { scanElements } from '@astrolabe/editor';
import type { Editor } from '@tiptap/core';
import { DOMSerializer, type Node as PMNode, DOMParser as SchemaParser } from '@tiptap/pm/model';
import { NodeSelection, type Selection, TextSelection, type Transaction } from '@tiptap/pm/state';
import { addPageIn, attributesOf, mergePageIn, nodeName, splitPageIn } from './nodes.js';

/** A document without a window: nothing created or parsed in it is upgraded into a player element. */
const inert = document.implementation.createHTMLDocument('');

/** Attribute changes are applied in place (so the selection survives); other changes replace the content. */
function patch(tr: Transaction, pos: number, from: PMNode, to: PMNode): void {
  if (!from.sameMarkup(to)) tr.setNodeMarkup(pos, undefined, to.attrs, from.marks);
  if (from.isLeaf || from.content.eq(to.content)) return;
  const sameShape =
    from.childCount === to.childCount &&
    from.content.content.every(
      (child, i) => child.type === to.child(i).type && (!child.isText || child.eq(to.child(i))),
    );
  if (!sameShape) {
    tr.replaceWith(pos + 1, pos + from.nodeSize - 1, to.content);
    return;
  }
  // Last child first, so earlier positions stay valid.
  const offsets: number[] = [];
  from.forEach((_, offset) => {
    offsets.push(offset);
  });
  for (let i = from.childCount - 1; i >= 0; i--)
    patch(tr, pos + 1 + (offsets[i] ?? 0), from.child(i), to.child(i));
}

/**
 * The `EditorAdapter` over a TipTap editor made with `astrolabeExtensions`: the source in and out, one element by id,
 * the selection and change events, for the kit elements or `<astl-editor>`'s `adapter`. `manifests` are the types of
 * its schema, as given to `astrolabeExtensions`.
 */
export function createTiptapAdapter(editor: Editor, manifests: readonly ComponentManifest[]): EditorAdapter {
  const tags = new Map(manifests.map((m) => [nodeName(m.tag), m.tag]));
  const serializer = DOMSerializer.fromSchema(editor.schema);
  const parser = SchemaParser.fromSchema(editor.schema);
  const isComponent = (node: PMNode): boolean => tags.has(node.type.name);
  const toSelection = (node: PMNode): EditorSelection | null => {
    const id = node.attrs.attributes.id;
    return typeof id === 'string' && id !== '' ? { id, tag: tags.get(node.type.name) ?? '' } : null;
  };

  /** A page or a component by source id, with its position. */
  const find = (id: string): { node: PMNode; pos: number } | null => {
    let found: { node: PMNode; pos: number } | null = null;
    editor.state.doc.descendants((node, pos) => {
      if (found !== null) return false;
      if ((isComponent(node) || node.type.name === 'astlPage') && node.attrs.attributes.id === id) {
        found = { node, pos };
      }
      return found === null;
    });
    return found;
  };

  /** The component the cursor is on: a selected atom, a block around the cursor, or an atom next to it. */
  const selection = (): EditorSelection | null => {
    const current = editor.state.selection;
    if (current instanceof NodeSelection && isComponent(current.node)) return toSelection(current.node);
    const { $from } = current;
    for (let depth = $from.depth; depth > 0; depth--) {
      if (isComponent($from.node(depth))) return toSelection($from.node(depth));
    }
    const near = [$from.nodeAfter, $from.nodeBefore].find((node) => node !== null && isComponent(node));
    return near ? toSelection(near) : null;
  };

  /** Where `select` puts the cursor: on an atom, or at the start of a block or a page. */
  const placeAt = (id: string): Selection | null => {
    const hit = find(id);
    if (hit === null) return null;
    const { doc } = editor.state;
    return hit.node.isAtom
      ? NodeSelection.create(doc, hit.pos)
      : TextSelection.near(doc.resolve(hit.pos + 1));
  };

  const toHtml = (nodes: DocumentFragment | globalThis.Node): string => {
    const box = inert.createElement('div');
    box.append(nodes);
    return box.innerHTML;
  };

  return {
    getSource: () => {
      const quote = (value: string) => value.replaceAll('&', '&amp;').replaceAll('"', '&quot;');
      const attributes = Object.entries(editor.state.doc.attrs.attributes as Record<string, string>)
        .map(([name, value]) => ` ${name}="${quote(value)}"`)
        .join('');
      const body = toHtml(serializer.serializeFragment(editor.state.doc.content, { document: inert }));
      return `<astl-doc${attributes}>${body}</astl-doc>`;
    },
    setSource(source) {
      const body = new DOMParser().parseFromString(source, 'text/html').body;
      const doc = body.querySelector('astl-doc');
      const { content } = parser.parse(doc ?? body);
      const tr = editor.state.tr;
      // A change of the document's own attributes (its look, from the inspector) keeps the content and the cursor.
      if (!content.eq(editor.state.doc.content)) tr.replaceWith(0, editor.state.doc.content.size, content);
      editor.view.dispatch(tr.setDocAttribute('attributes', doc === null ? {} : attributesOf(doc)));
    },
    insert(html) {
      // Never replace or nest into the component at the cursor: insert after it.
      const { selection: current } = editor.state;
      let at: number | null =
        current instanceof NodeSelection && isComponent(current.node) ? current.to : null;
      for (let depth = current.$from.depth; at === null && depth > 0; depth--) {
        if (isComponent(current.$from.node(depth))) at = current.$from.after(depth);
      }
      editor
        .chain()
        .insertContentAt(at ?? { from: current.from, to: current.to }, html)
        .run();
      // The new element becomes the selection, so the inspector shows it (focus stays where it is).
      const id = scanElements(html)[0]?.id;
      const placed = id ? placeAt(id) : null;
      if (placed !== null) editor.view.dispatch(editor.state.tr.setSelection(placed));
    },
    getElement(id) {
      const hit = find(id);
      return hit !== null && isComponent(hit.node)
        ? toHtml(serializer.serializeNode(hit.node, { document: inert }))
        : null;
    },
    replaceElement(id, html) {
      const hit = find(id);
      if (hit === null || !isComponent(hit.node)) return;
      const box = inert.createElement('div');
      box.innerHTML = html;
      let next: PMNode | null = null;
      parser.parseSlice(box).content.descendants((node) => {
        if (next === null && node.type === hit.node.type) next = node;
        return next === null;
      });
      if (next === null) return;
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
      const placed = placeAt(id);
      if (placed === null) return;
      editor.view.dispatch(editor.state.tr.setSelection(placed).scrollIntoView());
      editor.view.focus();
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
  };
}
