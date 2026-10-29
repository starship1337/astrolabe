/**
 * TipTap nodes derived from component manifests: the editor learns every registered component without any
 * type-specific code. The manifest says how to map an element:
 *
 * - `display: 'inline'` without rich children (a gap, a select): an inline atom. Its attributes and its text children
 *   (accepted alternatives, options, with their own attributes) are kept as data; the inspector edits them.
 * - `display: 'block'` with `content: 'inline'` children (a closed question): a block whose children (prompt,
 *   options) are editable rich text. Child attributes (an option's `correct`) are kept on the child nodes.
 * - `<astl-page>`: a top-level node with an editable label; `<astl-doc lang>` is a document attribute.
 *
 * `renderHTML` writes the real `<astl-*>` tags (that is what `getSource()` serialises). The editing surface uses node
 * views instead, so no `<astl-*>` custom element is ever created inside the editor (the preview defines them).
 */
import type { ComponentManifest } from '@astrolabe/core';
import { Node } from '@tiptap/core';

type Attributes = Record<string, string>;

/** `astl-choice` becomes `astlChoice`: ProseMirror content expressions only take word characters. */
export const nodeName = (tag: string): string =>
  tag.replace(/-([a-z0-9])/g, (_, c: string) => c.toUpperCase());

const attributesOf = (el: HTMLElement): Attributes =>
  Object.fromEntries([...el.attributes].map((a) => [a.name, a.value]));

/** Every source attribute in one record, so attributes the editor does not know (lang, dir) survive too. */
const sourceAttributes = { attributes: { default: {}, rendered: false, parseHTML: attributesOf } };

/** Node views must say whether they took an update; this one re-renders for the same node type. */
const updater =
  (type: string, render: (attributes: Attributes) => void) =>
  (next: { type: { name: string }; attrs: Record<string, unknown> }): boolean => {
    if (next.type.name !== type) return false;
    render(next.attrs.attributes as Attributes);
    return true;
  };

/** A text child of an atom (an accepted alternative, a select's option), with its own attributes (`id`, `correct`). */
interface TextChild {
  readonly tag: string;
  readonly attributes: Attributes;
  readonly text: string;
}

/** An inline atom shown as a chip with its main answer, e.g. "[grey]", or its options, e.g. "[mammal | fish]". */
function atomNode(manifest: ComponentManifest, label: string): Node {
  const name = nodeName(manifest.tag);
  const data = manifest.children.filter((c) => c.content === 'text').map((c) => c.tag);
  // The chip shows the first string attribute of the manifest (a gap's `answer`), else the text children.
  const main = manifest.attributes.find((a) => a.type === 'string')?.name;
  return Node.create({
    name,
    group: 'inline',
    inline: true,
    atom: true,
    selectable: true,
    addAttributes: () => ({
      ...sourceAttributes,
      children: {
        default: [],
        rendered: false,
        parseHTML: (el: HTMLElement) =>
          [...el.children]
            .filter((c) => data.includes(c.localName))
            .map(
              (c): TextChild => ({
                tag: c.localName,
                attributes: attributesOf(c as HTMLElement),
                text: c.textContent ?? '',
              }),
            ),
      },
    }),
    parseHTML: () => [{ tag: manifest.tag }],
    renderHTML: ({ node }) => [
      manifest.tag,
      node.attrs.attributes,
      ...node.attrs.children.map((c: TextChild) => [c.tag, c.attributes, c.text]),
    ],
    addNodeView:
      () =>
      ({ node }) => {
        const dom = document.createElement('span');
        dom.className = 'chip';
        const render = (attrs: Record<string, unknown>) => {
          const attributes = attrs.attributes as Attributes;
          const children = attrs.children as readonly TextChild[];
          const shown =
            main === undefined ? children.map((c) => c.text.trim()).join(' | ') : attributes[main];
          dom.textContent = `[${shown || '?'}]`;
          dom.title = `${label} ${attributes.id ?? ''}`;
        };
        render(node.attrs);
        return {
          dom,
          update: (next: { type: { name: string }; attrs: Record<string, unknown> }) => {
            if (next.type.name !== name) return false;
            render(next.attrs);
            return true;
          },
        };
      },
  });
}

/** A block with rich children, framed and labelled in the editor. */
function blockNode(manifest: ComponentManifest, label: string, children: readonly string[]): Node {
  const name = nodeName(manifest.tag);
  return Node.create({
    name,
    group: 'block',
    content: `(${children.join(' | ')})+`,
    defining: true,
    isolating: true,
    addAttributes: () => sourceAttributes,
    parseHTML: () => [{ tag: manifest.tag }],
    renderHTML: ({ node }) => [manifest.tag, node.attrs.attributes, 0],
    addNodeView:
      () =>
      ({ node }) => {
        const dom = document.createElement('div');
        dom.className = 'block';
        const head = document.createElement('div');
        head.className = 'block-head';
        head.contentEditable = 'false';
        const contentDOM = document.createElement('div');
        dom.append(head, contentDOM);
        const render = (attributes: Attributes) => {
          head.textContent = `${label} · ${attributes.id ?? ''}`;
        };
        render(node.attrs.attributes);
        return {
          dom,
          contentDOM,
          update: updater(name, render),
          ignoreMutation: (m) => head.contains(m.target),
        };
      },
  });
}

/** A rich child of a block (prompt, option). It renders its own tag, which no custom element claims. */
function childNode(tag: string): Node {
  return Node.create({
    name: nodeName(tag),
    content: 'inline*',
    addAttributes: () => sourceAttributes,
    parseHTML: () => [{ tag }],
    renderHTML: ({ node }) => [tag, node.attrs.attributes, 0],
  });
}

/**
 * Nodes for every manifest the generic mapping covers; `label` names a type in the UI. A child tag several blocks
 * share (`astl-prompt`) becomes one node: TipTap needs unique node names.
 */
export function componentNodes(
  manifests: readonly ComponentManifest[],
  label: (tag: string) => string,
): Node[] {
  const children = new Set<string>();
  return manifests.flatMap((m) => {
    const rich = m.children.filter((c) => c.content === 'inline').map((c) => c.tag);
    if (m.display === 'inline' && rich.length === 0) return [atomNode(m, label(m.tag))];
    if (m.display === 'block' && rich.length > 0) {
      const fresh = rich.filter((tag) => !children.has(tag));
      for (const tag of fresh) children.add(tag);
      return [blockNode(m, label(m.tag), rich.map(nodeName)), ...fresh.map(childNode)];
    }
    return []; // Other shapes need a mapping of their own.
  });
}

/** `<astl-page>` with its label editable in place. */
export function pageNode(placeholder: string): Node {
  return Node.create({
    name: 'astlPage',
    content: 'block+',
    defining: true,
    isolating: true,
    addAttributes: () => sourceAttributes,
    parseHTML: () => [{ tag: 'astl-page' }],
    renderHTML: ({ node }) => ['astl-page', node.attrs.attributes, 0],
    addNodeView:
      () =>
      ({ node, getPos, editor }) => {
        const dom = document.createElement('section');
        dom.className = 'page';
        const head = document.createElement('div');
        head.contentEditable = 'false';
        const input = Object.assign(document.createElement('input'), {
          className: 'page-label',
          placeholder,
        });
        input.setAttribute('aria-label', placeholder);
        head.append(input);
        const contentDOM = document.createElement('div');
        dom.append(head, contentDOM);
        let attributes = node.attrs.attributes as Attributes;
        input.value = attributes.label ?? '';
        input.addEventListener('input', () => {
          const pos = getPos();
          if (typeof pos !== 'number') return;
          const { label: _, ...rest } = attributes;
          const next = input.value === '' ? rest : { ...rest, label: input.value };
          editor.view.dispatch(editor.state.tr.setNodeAttribute(pos, 'attributes', next));
        });
        const render = (next: Attributes) => {
          attributes = next;
          if (input.value !== (next.label ?? '')) input.value = next.label ?? '';
        };
        return {
          dom,
          contentDOM,
          update: updater('astlPage', render),
          // The label input is not document content: ProseMirror must leave its events and mutations alone.
          stopEvent: (event) => head.contains(event.target as HTMLElement),
          ignoreMutation: (m) => head.contains(m.target),
        };
      },
  });
}

/**
 * The document: pages, or loose blocks (one implicit page). `lang` is the content language of `<astl-doc>`,
 * `styleTemplate` its `style-template` (the look of the whole exercise, set in the inspector), or null.
 */
export const docNode: Node = Node.create({
  name: 'doc',
  topNode: true,
  content: '(astlPage+ | block+)',
  addAttributes: () => ({
    lang: { default: 'en', rendered: false },
    styleTemplate: { default: null, rendered: false },
  }),
});
