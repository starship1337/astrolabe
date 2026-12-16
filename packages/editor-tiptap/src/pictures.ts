/**
 * The picture at the cursor, in text (`astlPicture`) or a figure's (`astlFigure`, whose content is its caption): what a
 * host reads of it and changes (`EditorStyles.picture`, `editPicture`), and the bar with its buttons on the surface.
 */
import type { EditorPictureEdit, EditorPictureState, MessageParams } from '@astl/core';
import { type Authoring, EDITOR_NAMESPACE, positionOf, widthPercent } from '@astl/editor';
import { type Editor, Extension } from '@tiptap/core';
import type { Node as PMNode } from '@tiptap/pm/model';
import { type EditorState, NodeSelection, Plugin, type Transaction } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';
import { placeLabel } from './blocks.js';

/** The node names of a picture in text and of a figure. */
export const PICTURE = 'astlPicture';
export const FIGURE = 'astlFigure';

type Attributes = Record<string, string>;

/** A picture in the document: its node (or its figure), where that starts, and the attribute with the picture's own. */
export interface PictureAt {
  readonly pos: number;
  readonly node: PMNode;
  readonly holder: 'attributes' | 'picture';
}

/** The picture at the cursor: the selected one, or that of the figure selected or with the cursor in its caption. */
export function pictureAt(state: Pick<EditorState, 'selection'>): PictureAt | null {
  const { selection } = state;
  if (selection instanceof NodeSelection) {
    const { node, from: pos } = selection;
    if (node.type.name === PICTURE) return { pos, node, holder: 'attributes' };
    if (node.type.name === FIGURE) return { pos, node, holder: 'picture' };
  }
  const { $from } = selection;
  for (let depth = $from.depth; depth > 0; depth--) {
    const node = $from.node(depth);
    if (node.type.name === FIGURE) return { pos: $from.before(depth), node, holder: 'picture' };
  }
  return null;
}

/** The picture at `at` as a host shows it (`EditorStyles.picture`). */
export function pictureState({ node, holder }: PictureAt): EditorPictureState {
  const { src, alt } = node.attrs[holder] as Attributes;
  return { src: src ?? '', alt: alt ?? null };
}

/** Writes the alt text of the picture at `at` in `tr`. False, changing nothing, for the one it has. */
export function editPictureIn(tr: Transaction, at: PictureAt, { alt }: EditorPictureEdit): boolean {
  const attributes = at.node.attrs[at.holder] as Attributes;
  if (attributes.alt === alt) return false;
  tr.setNodeAttribute(at.pos, at.holder, { ...attributes, alt });
  return true;
}

/** What a picture is, in words: its alt text, or that it is decorative, or has none. */
export function pictureText(authoring: Authoring, alt: string | undefined): string {
  const t = (key: string, params?: MessageParams) => authoring.t(EDITOR_NAMESPACE, key, params);
  if (alt === undefined) return t('surface.picture.noAlt');
  return alt === '' ? t('surface.picture.decorative') : t('surface.picture.alt', { alt });
}

/** The line of the bar that says where the picture at the cursor sits, for a drag of its handle to say its width in. */
export const pictureLine = (editor: Editor): HTMLElement | null =>
  editor.view.dom.parentElement?.querySelector(':scope > .astl-picture-tools > .astl-picture-place') ?? null;

/**
 * The figure with the cursor marked (`astl-figure-current`), and the buttons of the picture at the cursor: "Edit", and
 * where it sits and how wide it is, which opens its style form. They are in one bar beside the text box, which the
 * stylesheet puts over the picture: in the picture they would have to fit its width, and would move the text around it.
 * For the pointer: from the keyboard, Enter edits the picture and the toolbar's style menu has its form.
 */
export function picturesExtension(
  authoring: Authoring,
  edit: ((editor: Editor, at: PictureAt) => void) | undefined,
  openStyle: ((kind: 'picture' | 'figure') => void) | undefined,
): Extension {
  const t = (key: string, params?: MessageParams) => authoring.t(EDITOR_NAMESPACE, key, params);
  return Extension.create({
    name: 'astlPictures',
    addProseMirrorPlugins() {
      const { editor } = this;
      return [
        new Plugin({
          props: {
            decorations: ({ doc, selection }) => {
              const at = pictureAt({ selection });
              if (at?.node.type.name !== FIGURE) return DecorationSet.empty;
              return DecorationSet.create(doc, [
                Decoration.node(at.pos, at.pos + at.node.nodeSize, { class: 'astl-figure-current' }),
              ]);
            },
            // A click on a figure's picture, where no cursor can go, selects the figure, as one on a picture in text
            // selects that.
            handleClickOn: (view, _, node, pos, event, direct) => {
              if (!direct || node.type.name !== FIGURE) return false;
              if ((event.target as Element).closest('.astl-picture') === null) return false;
              view.dispatch(view.state.tr.setSelection(NodeSelection.create(view.state.doc, pos)));
              view.focus();
              return true;
            },
          },
          view: (view) => {
            const bar = document.createElement('div');
            bar.className = 'astl-picture-tools';
            bar.setAttribute('role', 'group');
            // The text keeps the focus, and the picture its selection.
            bar.addEventListener('mousedown', (event) => event.preventDefault());
            const tool = (name: string, run: ((at: PictureAt) => void) | undefined): HTMLElement => {
              const el = bar.appendChild(document.createElement(run === undefined ? 'span' : 'button'));
              el.className = name;
              if (run === undefined) return el;
              el.classList.add('astl-picture-button');
              Object.assign(el, { type: 'button', tabIndex: -1 });
              el.addEventListener('click', () => {
                const at = pictureAt(view.state);
                if (at !== null) run(at);
              });
              return el;
            };
            if (edit !== undefined)
              tool('astl-picture-edit', (at) => edit(editor, at)).textContent = t('surface.picture.edit');
            const place = tool(
              'astl-picture-place',
              openStyle && ((at) => openStyle(at.holder === 'picture' ? 'figure' : 'picture')),
            );
            const update = () => {
              const at = pictureAt(view.state);
              bar.hidden = at === null;
              if (at === null) return;
              const { style = '' } = at.node.attrs.attributes as Attributes;
              const said = placeLabel(t, positionOf(style), widthPercent(style));
              place.textContent = said.text;
              place.setAttribute('aria-label', said.label);
              bar.setAttribute(
                'aria-label',
                pictureText(authoring, (at.node.attrs[at.holder] as Attributes).alt),
              );
            };
            update();
            view.dom.after(bar);
            return { update, destroy: () => bar.remove() };
          },
        }),
      ];
    },
  });
}
