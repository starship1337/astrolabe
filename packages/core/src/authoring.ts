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
  /** Inspector fields. Absent = derived from the manifest by the authoring kit. */
  readonly fields?: readonly InspectorField[];
  /**
   * The element this type works with, such as the word bank of a gap: an insert writes into `attribute` the id of the
   * first `tag` element of the document, and adds that tag's template at the end of the document when it has none.
   */
  readonly companion?: { readonly tag: string; readonly attribute: string };
}

/**
 * One inspector control:
 * - `attribute`: an attribute of the element (control picked from the AttributeSpec type);
 * - `text-list`: repeated private text children (e.g. accepted alternatives `<astl-alt>`);
 * - `child-flag`: a boolean attribute on each child of a tag, listed by the child's text (e.g. which options are
 *   correct);
 * - `child-choice`: one value of an attribute on each child of a tag, listed by the child's text: one of the
 *   attribute's enum values (e.g. whether each statement is true or false), or with `options`, the id of a child of
 *   another tag (e.g. the category of each card).
 * Rich content (prompts, option texts) is edited in the WYSIWYG itself.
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
    }
  | {
      readonly kind: 'text-list';
      /** Child tag, e.g. `astl-alt`. */
      readonly tag: string;
      readonly label: string;
      readonly help?: string;
    }
  | {
      readonly kind: 'child-flag';
      /** Child tag, e.g. `astl-option`. */
      readonly tag: string;
      /** Boolean attribute on the child, e.g. `correct`. */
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
}
