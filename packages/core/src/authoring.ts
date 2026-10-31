/**
 * Authoring contracts, independent of any WYSIWYG editor. These contracts and the authoring kit (`@astrolabe/editor`)
 * need no editor engine; `@astrolabe/editor-tiptap` brings TipTap as the default, and any other editor (ProseMirror,
 * CKEditor, Lexical, a plain textarea) plugs in by implementing EditorAdapter. The kit builds inspectors, insert
 * menus, issue lists and previews on top of this contract.
 */
import type { MessageCatalog } from './i18n/types.js';
import type { ComponentManifest } from './manifest.js';

/**
 * How authors create and edit one component type. Plain data, so it can also feed agent tools and docs.
 * Message keys are looked up in the manifest's `messages` namespace.
 */
export interface EditorDescriptor {
  readonly manifest: ComponentManifest;
  /** Catalogs of the manifest's namespace (labels, help texts, template texts). */
  readonly messages?: readonly MessageCatalog[];
  /** Message key of the menu label, e.g. `editor.label`. */
  readonly label: string;
  /** Message key of a one-line description for insert menus. */
  readonly description: string;
  /** Icon name in the host's icon set (Phosphor names recommended), e.g. `text-t`. */
  readonly icon: string;
  /** Prefix for generated ids: `gap` gives `gap-1`, `gap-2`, ... */
  readonly idPrefix: string;
  /**
   * Source HTML that insert menus add. Placeholders: `{{id}}` = a fresh unique id, `{{t:key}}` = a message from the
   * manifest's namespace in the author's UI locale (escaped). Local child ids (option ids) stay as written.
   */
  readonly template: string;
  /**
   * Named starters: whole exercises with sample content, listed apart from the default `template` (which stays what
   * the type's own entry inserts).
   */
  readonly templates?: readonly EditorTemplate[];
  /** Inspector fields. Absent = derived from the manifest by the authoring kit. */
  readonly fields?: readonly InspectorField[];
  /**
   * The element this type works with, such as the word bank of a gap: an insert writes into an empty `attribute` the
   * id of the first `tag` element of the inserted template (a starter that brings one), else of the new element's
   * page (pages play one at a time), and adds that tag's template at the end of the page when it has none.
   */
  readonly companion?: { readonly tag: string; readonly attribute: string };
  /** A command on the author's selection, for a type that holds rich content (`content: 'flow'`). */
  readonly wrap?: EditorWrap;
}

/**
 * Wraps the selected words in an inline child (`Mark word`): the editor puts each selected word in a new `child`
 * element (a fresh local id, `attributes` as given) and the blocks around them in an element of this type when they
 * are in none (with a fresh id, joined to one right before or after); on words already in the child it removes the
 * child, keeping the text. Editors offer it as a button labelled `label` (`EditorAdapter.wrap`).
 */
export interface EditorWrap {
  /** Message key of the button label. */
  readonly label: string;
  /** The inline child tag, one of the manifest's children. */
  readonly child: string;
  /** Attributes of a new child besides its id, e.g. `{ correct: '' }` for a boolean. */
  readonly attributes?: Readonly<Record<string, string>>;
}

/** A named starter of a type, inserted like its default template. */
export interface EditorTemplate {
  /** Kebab-case, unique among the descriptor's templates, e.g. `two-gaps`. */
  readonly id: string;
  /** Message key of the menu label. */
  readonly label: string;
  /** Message key of a one-line description. */
  readonly description?: string;
  /** Icon name; default: the descriptor's. */
  readonly icon?: string;
  /**
   * Source HTML with the placeholders of `EditorDescriptor.template` (one `{{id}}`, texts as `{{t:key}}`). Other
   * components in it (the gaps of a word bank) are written without an id: each insert gives them fresh ones.
   */
  readonly template: string;
}

/**
 * One inspector control:
 * - `attribute`: an attribute of the element (control picked from the AttributeSpec type);
 * - `text-list`: repeated private text children (e.g. accepted alternatives `<astl-alt>`);
 * - `child-flag`: a boolean attribute on each child of a tag, listed by the child's text (e.g. which options are
 *   correct); its label and help messages get `count` (children) and `checked` (children with the flag);
 * - `child-text`: a free-text attribute on each child of a tag, listed by the child's text (e.g. the word each clue
 *   hides); an empty value removes the attribute;
 * - `child-choice`: one value of an attribute on each child of a tag, listed by the child's text: one of the
 *   attribute's enum values (e.g. whether each statement is true or false), or with `options`, the id of a child of
 *   another tag (e.g. the category of each card).
 * - `child-table`: the children of a tag as rows, each listed by its text, with a control for each of `columns` (by
 *   the attribute's type: text, number or a select of its enum values) and a button that removes it; a button adds a
 *   row, a child with a fresh local id and a first value for each required attribute (e.g. a crossword's words).
 * - `picture-regions`: zones on the element's picture, one child of `tag` each, drawn with a pointer or typed in
 *   number fields. A zone has `id` (local), `shape` (`rect`, `circle` or `polygon`), `x` and `y` (rect: its top-left
 *   corner; circle: its centre), `width` and `height` (rect), `r` (circle, a share of the width), `points`
 *   (polygon: `x,y x,y ...`) and an optional `label`. Every coordinate is a percentage of the picture, which never
 *   mirrors: x of its width from the left edge, y of its height from the top.
 * - `picture-points`: pins on the picture, one child of `tag` each: `id`, `x` and `y` (percent) and `label`.
 * Both show the picture of the element's `url` attribute `src`, which they set by upload or address.
 * Rich content (prompts, option texts) is edited in the WYSIWYG itself. The children of a tag are found anywhere in
 * the element, so the inline children of a type with rich content (`content: 'flow'`) are listed too.
 */
export type InspectorField =
  | {
      readonly kind: 'attribute';
      /** Attribute name, e.g. `answer`. */
      readonly name: string;
      /** Message key of the label. */
      readonly label: string;
      /** Message key of help text, optional. */
      readonly help?: string;
      /**
       * A `url` attribute: the files an author may upload for it with the host's `uploadAsset` (a file input's
       * `accept`, e.g. `video/mp4,video/webm`). Absent, or without an upload, the address is typed.
       */
      readonly accept?: string;
      /**
       * Choices from another element of the document, in a select: the ids of the `tag` children of the element whose
       * id is in this element's attribute `from`, listed by their text (e.g. the words of the bank a drop takes its
       * words from). Without the document or that element, the attribute's own control.
       */
      readonly options?: { readonly from: string; readonly tag: string };
      /**
       * Shown only while the element shows one of these variants (its valid `variant`, else the manifest's default),
       * for an attribute that only one presentation reads (a dropdown's `native`). Absent: shown in every variant.
       */
      readonly variants?: readonly string[];
    }
  | {
      readonly kind: 'text-list';
      /** Child tag, e.g. `astl-alt`. */
      readonly tag: string;
      readonly label: string;
      readonly help?: string;
      /** Each child in a text area that keeps its line breaks (a transcript), not on one line. */
      readonly multiline?: boolean;
    }
  | {
      readonly kind: 'child-flag' | 'child-text';
      /** Child tag, e.g. `astl-option`. */
      readonly tag: string;
      /** Attribute on each child: a boolean for `child-flag` (e.g. `correct`), a string for `child-text`. */
      readonly attribute: string;
      readonly label: string;
      readonly help?: string;
    }
  | {
      readonly kind: 'child-choice';
      /** Child tag, e.g. `astl-statement` or `astl-card`. */
      readonly tag: string;
      /** Attribute on each child, e.g. `answer` or `category`. */
      readonly attribute: string;
      /**
       * Where the choices come from. Absent: the attribute's enum values (`editor.value.<attribute>.<value>`, e.g.
       * true / false of each statement). A child tag: the ids of the element's children with that tag, listed by their
       * text (e.g. `astl-category` for the category of each card).
       */
      readonly options?: string;
      readonly label: string;
      readonly help?: string;
    }
  | {
      readonly kind: 'child-table';
      /** Child tag, e.g. `astl-crossword-word`. */
      readonly tag: string;
      /** The child's attributes edited in each row, in order, each with the message key of its label. */
      readonly columns: readonly { readonly attribute: string; readonly label: string }[];
      readonly label: string;
      readonly help?: string;
    }
  | {
      readonly kind: 'picture-regions' | 'picture-points';
      /** Child tag of a zone or a pin, e.g. `astl-region`. */
      readonly tag: string;
      /** The element's `url` attribute that holds the picture, e.g. `src`. */
      readonly src: string;
      readonly label: string;
      readonly help?: string;
    };

/** The component the cursor is in, by source id. */
export interface EditorSelection {
  readonly id: string;
  readonly tag: string;
}

/**
 * What a WYSIWYG integration must provide so the authoring kit can drive it. Everything is in source HTML
 * (the `<astl-doc>` format), so an adapter is free to use any internal model.
 */
export interface EditorAdapter {
  /** The whole document as source HTML. */
  getSource(): string;
  /** Replaces the whole document. */
  setSource(source: string): void;
  /** Inserts a source snippet (an instantiated template) at the cursor. */
  insert(html: string): void;
  /** Source HTML of one component element, or null when the id is not in the document. */
  getElement(id: string): string | null;
  /** Replaces one component element in place (inspector edits); the rest of the document is untouched. */
  replaceElement(id: string, html: string): void;
  /** The component at the cursor, or null. */
  getSelection(): EditorSelection | null;
  /** Moves the cursor to an element by source id (a component or a page) and focuses the editor. */
  select(id: string): void;
  /** Subscribe to document changes. Returns an unsubscribe function. */
  onChange(listener: () => void): () => void;
  /** Subscribe to selection changes. Returns an unsubscribe function. */
  onSelectionChange(listener: (selection: EditorSelection | null) => void): () => void;
  /**
   * Runs the `wrap` command of the type `tag` (`EditorDescriptor.wrap`) on the selection and focuses the editor;
   * returns whether the document changed. Absent: the editor offers no such command.
   */
  wrap?(tag: string): boolean;
  /**
   * A page break at the cursor (at the start of a selection, which stays): a new page from there on, whose id it
   * returns, or null when the cursor is in no page's content. In a paragraph or a heading directly on a page, the page
   * breaks at the cursor (at its start: before it; at its end: after it); anywhere else (a component, a rich block, a
   * list) after the block directly on the page, which stays whole. A side left without content gets one empty
   * paragraph. The new page has a fresh id `page-<n>` (pages and components share one namespace), no `label`, and the
   * `lang` and `dir` of the page it comes from; the cursor goes to the start of its first line. A document without
   * pages becomes pages in the same step, the first with a fresh id too. One undo step. Absent: the editor cannot
   * split pages.
   */
  splitPage?(): string | null;
  /**
   * Adds an empty page (one empty paragraph) after the page `after`, or after the last page when `after` is not the
   * id of one, and returns its id: fresh (`page-<n>`), without a `label`, `lang` or `dir`. The cursor goes into it. A
   * document without pages becomes its first page in the same step. One undo step.
   */
  addPage?(after?: string): string;
  /**
   * Joins the page `id` to the page before it: its content follows that page's content, and that page keeps its id,
   * `label`, `lang` and `dir`. The cursor goes to the start of the joined content. Returns false, changing nothing, for
   * the first page or an id that is not a page's. One undo step.
   */
  mergePage?(id: string): boolean;
}
