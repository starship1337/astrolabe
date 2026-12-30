/**
 * The picture at the cursor, in text (`astlPicture`) or a figure's (`astlFigure`, whose content is its caption): what a
 * host reads of it and changes (`EditorStyles.picture`, `editPicture`), and the bar with its buttons on the surface. A
 * figure its author drew (`astl-figure`) and music (`astl-music`) stand in the same nodes and are handled as pictures.
 */
import {
  DRAWN_FIGURE_TAG,
  type EditorPictureEdit,
  type EditorPictureState,
  type MessageParams,
  MUSIC_KINDS,
  MUSIC_TAG,
} from '@astl/core';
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

/** A kind of picture that the player draws. */
interface DrawnKind {
  readonly tag: typeof DRAWN_FIGURE_TAG | typeof MUSIC_TAG;
  /** Where a node keeps what it is drawn from, its text in a source: in the attribute that a view has it in. */
  readonly name: 'drawing' | 'music';
}

/** The pictures that the player draws. */
export const DRAWN: readonly DrawnKind[] = [
  { tag: DRAWN_FIGURE_TAG, name: 'drawing' },
  { tag: MUSIC_TAG, name: 'music' },
];

/** One of them, with what it is drawn from. */
export interface Drawn extends DrawnKind {
  readonly content: string;
}

/** What the player draws for a node of these attributes, or for the speaker's picture of a bubble (`face`); or null. */
export function drawnOf(attrs: Readonly<Record<string, unknown>> | null | undefined): Drawn | null {
  for (const one of DRAWN) {
    const content = attrs?.[one.name];
    if (typeof content === 'string') return { ...one, content };
  }
  return null;
}

/**
 * Where a node keeps the own attributes of a picture that the player draws (`drawnOf`), its id among them; null for any
 * other node, an image's too.
 */
export const drawnIn = (node: PMNode): PictureAt['holder'] | null =>
  drawnOf(node.attrs) === null ? null : node.type.name === FIGURE ? 'picture' : 'attributes';

/** What the player draws for a node, or for who speaks in it (a bubble's `face`). */
const drawnFor = (node: PMNode): Drawn | null =>
  drawnOf(node.attrs) ?? drawnOf(node.attrs.face as Attributes | null | undefined);

/** The tag of the picture that the player draws for a node, or for who speaks in it; null for none. */
export const drawnTag = (node: PMNode): string | null => drawnFor(node)?.tag ?? null;

/** Where a node keeps the id of a picture that the player draws: as `drawnIn`, or in a bubble's `face`. */
export const drawnIdIn = (node: PMNode): PictureAt['holder'] | 'face' | null =>
  drawnIn(node) ?? (drawnFor(node) === null ? null : 'face');

/** The attributes of the element a node stands for: its own, or those of the picture drawn in a `<figure>`. */
export const elementAttributes = (node: PMNode): Attributes | undefined =>
  node.attrs[drawnIn(node) ?? 'attributes'] as Attributes | undefined;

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

/** The picture at `at` as a host shows it (`EditorStyles.picture`); null for one the player draws, which has a card. */
export function pictureState({ node, holder }: PictureAt): EditorPictureState | null {
  if (drawnIn(node) !== null) return null;
  const { src, alt } = node.attrs[holder] as Attributes;
  return { src: src ?? '', alt: alt ?? null };
}

/** Writes the alt text of the picture at `at` in `tr`. False, changing nothing, for the one it has. */
export function editPictureIn(tr: Transaction, at: PictureAt, { alt }: EditorPictureEdit): boolean {
  const attributes = at.node.attrs[at.holder] as Attributes;
  if (attributes.alt === alt || drawnIn(at.node) !== null) return false;
  tr.setNodeAttribute(at.pos, at.holder, { ...attributes, alt });
  return true;
}

/** What a picture is, in words: its alt text, or that it is decorative, or has none. */
export function pictureText(authoring: Authoring, alt: string | undefined): string {
  const t = (key: string, params?: MessageParams) => authoring.t(EDITOR_NAMESPACE, key, params);
  if (alt === undefined) return t('surface.picture.noAlt');
  return alt === '' ? t('surface.picture.decorative') : t('surface.picture.alt', { alt });
}

/** What students hear of what the player draws: the alt text it has, else what it shows, in the language of its place. */
export function drawnAlt(
  authoring: Authoring,
  own: Attributes,
  { tag, content }: Drawn,
  lang: string,
): string {
  const said = own.lang ?? lang;
  const kind = MUSIC_KINDS.find((one) => one === own.kind) ?? 'staff';
  return (
    own.alt?.trim() ||
    (tag === MUSIC_TAG ? authoring.musicText(content, kind, said) : authoring.figureText(content, said))
  );
}

/** Whether it is music in a line of text: that stands in its line, as large as the letters there, whatever its style. */
const isInline = ({ node, holder }: PictureAt): boolean =>
  drawnTag(node) === MUSIC_TAG &&
  holder === 'attributes' &&
  (node.attrs[holder] as Attributes).kind === 'inline';

/** The language of the content that `el`, a part of the surface, is in. */
export const languageAt = (el: Element): string => el.closest('[lang]')?.getAttribute('lang') ?? '';

/** The line of the bar that says where the picture at the cursor sits, for a drag of its handle to say its width in. */
export const pictureLine = (editor: Editor): HTMLElement | null =>
  editor.view.dom.parentElement?.querySelector(':scope > .astl-picture-tools > .astl-picture-place') ?? null;

/**
 * The figure with the cursor marked (`astl-figure-current`), and the buttons of the picture at the cursor: "Edit", and
 * where it sits and how wide it is, which opens its style form. They are in one bar beside the text box, which the
 * stylesheet puts over the picture: in the picture they would have to fit its width, and would move the text around it.
 * For the pointer: from the keyboard, Enter edits the picture and the toolbar's style menu has its form. `edit` gives
 * what changes the one at the cursor, or null when nothing here does; a double click on a drawn figure runs it too.
 */
export function picturesExtension(
  authoring: Authoring,
  edit: (editor: Editor, at: PictureAt) => (() => void) | null,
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
            // On a caption a double click takes a word.
            handleDoubleClickOn: (_view, _pos, node, pos, event, direct) => {
              const holder = direct ? drawnIn(node) : null;
              if (holder === null || (event.target as Element).closest('.astl-picture') === null)
                return false;
              const change = edit(editor, { pos, node, holder });
              change?.();
              return change !== null;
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
            const change = tool('astl-picture-edit', (at) => edit(editor, at)?.());
            change.textContent = t('surface.picture.edit');
            const place = tool(
              'astl-picture-place',
              openStyle && ((at) => openStyle(at.holder === 'picture' ? 'figure' : 'picture')),
            );
            const update = () => {
              const at = pictureAt(view.state);
              bar.hidden = at === null || isInline(at);
              if (at === null || bar.hidden) return;
              change.hidden = edit(editor, at) === null;
              const { style = '' } = at.node.attrs.attributes as Attributes;
              const said = placeLabel(t, positionOf(style), widthPercent(style));
              place.textContent = said.text;
              place.setAttribute('aria-label', said.label);
              const own = at.node.attrs[at.holder] as Attributes;
              const drawn = drawnOf(at.node.attrs);
              const alt = drawn === null ? '' : drawnAlt(authoring, own, drawn, languageAt(view.dom));
              // What music says in words begins with "Music".
              const music = drawn?.tag === MUSIC_TAG;
              const name =
                drawn === null ? pictureText(authoring, own.alt) : t('surface.figure.alt', { alt });
              bar.setAttribute('aria-label', music ? alt : name);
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
