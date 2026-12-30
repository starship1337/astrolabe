/**
 * Authoring contracts, independent of any WYSIWYG editor. These contracts and the authoring kit (`@astl/editor`)
 * need no editor engine; `@astl/editor-tiptap` brings TipTap as the default, and any other editor (ProseMirror,
 * CKEditor, Lexical, a plain textarea) plugs in by implementing EditorAdapter. The kit builds inspectors, insert
 * menus, issue lists and previews on top of this contract.
 */
import type { BubbleSide, InkShape, NoteKind, Paper } from './content.js';
import type { FormulaNotation } from './formula.js';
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
  /**
   * Message key of a line that says what the element's attributes set, with them as its parameters (`{a} + {b}`; `?`
   * for one that is not written). An editing surface that shows only an element's text draws it under that text, in
   * the author's UI locale. Absent where the text says it all.
   */
  readonly summary?: string;
  /** Prefix for generated ids: `gap` gives `gap-1`, `gap-2`, ... */
  readonly idPrefix: string;
  /**
   * Source HTML that insert menus add. Placeholders: `{{id}}` = a fresh unique id, `{{t:key}}` = a message from the
   * manifest's namespace in the author's UI locale (escaped), `{{selection}}` = the text the author selected (escaped,
   * `''` without one), which the snippet then replaces. Local child ids (option ids) stay as written.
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
 * child, keeping the text. A selection inside one word wraps that part of it (a letter, a syllable). Editors offer it
 * as a button labelled `label` (`EditorAdapter.wrap`).
 */
export interface EditorWrap {
  /** Message key of the button label. */
  readonly label: string;
  /** The inline child tag, one of the manifest's children. */
  readonly child: string;
  /**
   * Attributes of a new child besides its id, e.g. `{ correct: '' }` for a boolean; one whose field the element rules
   * out (`unless`) is left out.
   */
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
 *   another tag (e.g. the category of each card); with `multiple`, any number of them, always or while the element has
 *   that attribute (e.g. all the columns each row of a grid matches); with `none`, one of them or none.
 * - `child-table`: the children of a tag as rows, each listed by its text (one that says nothing by `item`), with a
 *   control for each of `columns` (by the attribute's type: text, number or a select of its enum values; with
 *   `options`, a select of the ids of the element's children with that tag, listed by their text) and a button that
 *   removes it; a button adds a row, a child with a fresh local id and a first value for each required attribute, one
 *   that no other row has where there is a list of them (e.g. a crossword's words, a timeline's fields and the event of
 *   each); with `present`, only while there is such a child.
 * - `picture-regions`: zones on the element's picture, one child of `tag` each, drawn with a pointer or typed in
 *   number fields. A zone has `id` (local), `shape` (`rect`, `circle` or `polygon`), `x` and `y` (rect: its top-left
 *   corner; circle: its centre), `width` and `height` (rect), `r` (circle, a share of the width), `points`
 *   (polygon: `x,y x,y ...`) and an optional `label`. Every coordinate is a percentage of the picture, which never
 *   mirrors: x of its width from the left edge, y of its height from the top.
 * - `picture-points`: pins on the picture, one child of `tag` each: `id`, `x` and `y` (percent) and `label`.
 * Both show the picture of the element's `url` attribute `src`, which they set by upload or address; with `alt`, the
 * element's attribute that holds the picture's alt text, a picture from the host that comes with alt text fills it
 * in while it is empty. With `when`, only while the element shows a picture: an insert of such a type asks for one
 * first where its template shows it.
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
       * `accept`, e.g. `video/mp4,video/webm`). One that takes pictures (`image/*`) offers the host's library
       * (`pickPicture`) too. Absent, or without either, the address is typed.
       */
      readonly accept?: string;
      /**
       * With `accept`, the element's attribute that holds the picture's alt text, e.g. `alt`: an uploaded or picked
       * picture's `UploadedAsset.alt` fills it in while it is empty. Absent: nothing is filled in.
       */
      readonly alt?: string;
      /**
       * Choices in a select: the ids of the `tag` children of the element whose id is in this element's attribute
       * `from`, listed by their text (e.g. the words of the bank a drop takes its words from); without `from`, of this
       * element's own `tag` children (the option a select shows as its example). Without the document or that
       * element, the attribute's own control.
       */
      readonly options?: { readonly from?: string; readonly tag: string };
      /**
       * Shown only while the element shows one of these variants (its valid `variant`, else the manifest's default),
       * for an attribute that only one presentation reads (a dropdown's `native`). Absent: shown in every variant.
       */
      readonly variants?: readonly string[];
      /**
       * Hidden while the element has this attribute (a choice's `opinion` has no points or scoring). The inspector
       * takes away what is written in the field when an author sets that attribute.
       */
      readonly unless?: string;
      /**
       * Shown only while the element's attribute has one of these values, or a list (`tokens`) one of them in it, as
       * written or else by the manifest's default: for a setting that only one layout reads (a word search's `size`, of
       * its square), or that belongs to one tool of a list. What is written stays for when the layout is back. Absent:
       * always shown.
       */
      readonly when?: { readonly attribute: string; readonly values: readonly string[] };
      /** The text keeps its line breaks (a worked example of several lines): a text area, not a text box. */
      readonly multiline?: boolean;
      /**
       * The attribute holds a formula while the element's attribute `by` has one of these values (a gap's `answer`
       * by its `type`): `maths` and `chemistry` take the formula field students type in (its palette and preview) in
       * the inspector, and editors draw the formula where they show the value; `fraction` keeps a text box, drawn as a
       * fraction. Absent, or another value: plain text.
       */
      readonly formula?: {
        readonly by: string;
        readonly values: Readonly<Record<string, 'fraction' | FormulaNotation>>;
      };
    }
  | {
      readonly kind: 'text-list';
      /** Child tag, e.g. `astl-alt`. */
      readonly tag: string;
      readonly label: string;
      readonly help?: string;
      /** Each child in a text area that keeps its line breaks (a transcript), not on one line. */
      readonly multiline?: boolean;
      /** Hidden while the element has this attribute (a scratch gap accepts no answers). */
      readonly unless?: string;
    }
  | {
      readonly kind: 'child-flag' | 'child-text';
      /** Child tag, e.g. `astl-option`. */
      readonly tag: string;
      /** Attribute on each child: a boolean for `child-flag` (e.g. `correct`), a string for `child-text`. */
      readonly attribute: string;
      readonly label: string;
      readonly help?: string;
      /**
       * Hidden while the element has this attribute (a choice's `opinion` has no correct options), or a child with this
       * tag (with colours to mark in, a word says its colour). The inspector takes away what the field holds when an
       * author sets that attribute; with the first such child, a `child-choice` of its tag takes the flagged children.
       */
      readonly unless?: string;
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
      /**
       * With `options`: each child takes several of the choices, or none, always (`true`) or while the element has
       * this attribute (`astl-match`'s `multiple`). The value is then their ids with spaces between them, `""` for
       * none.
       */
      readonly multiple?: string | true;
      /**
       * Shown only while the element shows one of these variants, as for an `attribute`: a type whose layouts take
       * other choices has one such field for each (the group of a card, or its sets). Absent: in every variant.
       */
      readonly variants?: readonly string[];
      /**
       * Where a child may take none of them (a word in no colour, a pin whose field picks its own side): the message key
       * of the choice that says so, first in the select, which takes the attribute away; enum values are in a select
       * then too. With `options`, the field then shows only while the element has a child to choose (or a child still
       * names one), and removing one takes it away from the children that chose it. Absent: "not set", until one is
       * chosen.
       */
      readonly none?: string;
      /**
       * Shown only while the element's attribute has one of these values, as written or else by the manifest's default:
       * for a choice that only one layout reads (`side` of a pin while `place` is `outside`). Absent: always shown.
       */
      readonly when?: { readonly attribute: string; readonly values: readonly string[] };
      readonly label: string;
      readonly help?: string;
    }
  | {
      readonly kind: 'child-table';
      /** Child tag, e.g. `astl-crossword-word`. */
      readonly tag: string;
      /**
       * The child's attributes edited in each row, in order, each with the message key of its label; `options`, a
       * child tag, makes the control a select of the ids of the element's children with that tag (e.g.
       * `astl-timeline-event` for the event of each field).
       */
      readonly columns: readonly {
        readonly attribute: string;
        readonly label: string;
        readonly options?: string;
      }[];
      readonly label: string;
      readonly help?: string;
      /**
       * Message key of the name of a child that says nothing (a field with no content), with `n` (its position, from 1)
       * and the child's attributes as parameters, e.g. "Field at {at}": of its row, and wherever else the inspector
       * lists it (the colours an area may have). Absent: the kit's "Item n (empty)".
       */
      readonly item?: string;
      /**
       * Shown only while the element has a child of `tag` (`true`) or one with this attribute (an attribute's name):
       * a table for one of a type's ways of answering (a timeline's markers, or its events once they have places).
       * Absent: always shown.
       */
      readonly present?: true | string;
      /**
       * Shown only while the element's attribute has one of these values, as for an `attribute`: a table whose columns
       * only one layout reads (how many parts of a shape to paint in each colour). Absent: always shown.
       */
      readonly when?: { readonly attribute: string; readonly values: readonly string[] };
    }
  | {
      readonly kind: 'picture-regions' | 'picture-points';
      /** Child tag of a zone or a pin, e.g. `astl-region`. */
      readonly tag: string;
      /** The element's `url` attribute that holds the picture, e.g. `src`. */
      readonly src: string;
      /**
       * The element's attribute that holds the picture's alt text, e.g. `alt`: an uploaded or picked picture's
       * `UploadedAsset.alt` fills it in while it is empty. Absent: nothing is filled in.
       */
      readonly alt?: string;
      /**
       * Shown only while the element's attribute has one of these values, as for an `attribute`: a type that takes a
       * picture or draws a shape of its own. Without the field an insert asks for no picture, and an editing surface
       * draws none. Absent: always shown.
       */
      readonly when?: { readonly attribute: string; readonly values: readonly string[] };
      readonly label: string;
      readonly help?: string;
    };

/** The component the cursor is in, by source id; a selected Check element is one too (`tag`: `astl-check`). */
export interface EditorSelection {
  readonly id: string;
  readonly tag: string;
}

/**
 * A formula in content (`EditorAdapter.formula`): the LaTeX of an `<astl-latex>` or the source of a `<math>`, and
 * whether it stands on a line of its own (`display="block"`).
 */
export interface EditorFormula {
  readonly latex?: string;
  readonly mathml?: string;
  readonly block: boolean;
}

/**
 * A text format a toolbar toggles (`EditorAdapter.format`), each one of content format 1: the marks `bold`
 * (`<strong>` or `<b>`), `italic` (`<em>` or `<i>`), `underline` (`<u>`) and `link` (`<a href>`); the text styles
 * `paragraph` (`<p>`), `heading` (`<h3>`, below the page title the player shows as `<h2>`) and `subheading` (`<h4>`);
 * the lists `bulleted` (`<ul>`) and `numbered` (`<ol>`).
 */
export type EditorFormat =
  | 'bold'
  | 'italic'
  | 'underline'
  | 'link'
  | 'paragraph'
  | 'heading'
  | 'subheading'
  | 'bulleted'
  | 'numbered';

/** The formats at the cursor (`EditorAdapter.formatState`), for a toolbar's pressed and disabled buttons. */
export interface EditorFormatState {
  /**
   * The formats in effect: each mark on all of the selected text (at a cursor: the text before it), the text style of
   * the block at the cursor (an `<h2>` counts as `heading`) and the list it is in.
   */
  readonly active: readonly EditorFormat[];
  /**
   * The formats that can be toggled here: none while a component is selected, marks only in text a component holds
   * (an option, a word), all of them in a page's own text.
   */
  readonly enabled: readonly EditorFormat[];
  /** The address of the link at the cursor, or null. */
  readonly href: string | null;
  /** Whether `undo` would change the document. */
  readonly undo: boolean;
  /** Whether `redo` would change the document. */
  readonly redo: boolean;
}

/**
 * A block by its place. A page's content is a list of blocks: each block component (`display: 'block'`) directly on
 * the page is one block, and so is each Check element (`astl-check`); the content between two of them (paragraphs,
 * headings, lists, quotes, pictures, with the inline components in their text) is one text block. The authoring kit's
 * outline lists the same blocks
 * (`OutlinePage.blocks`). The content format has no blocks: they are a way to show and move a page's content. A
 * layout is not a block either: the blocks in its columns are on the page's list, in reading order, and a column's
 * content divides as a page's does; nor is a frame: the blocks it holds are, its title and tag aside.
 */
export interface EditorBlockPlace {
  /**
   * The source id of the page, or of the reference sheet (`astl-reference`), whose content divides as a page's does:
   * ids are unique in a document. Null for the content of a document without pages.
   */
  readonly page: string | null;
  /** The block's index on its page, from 0. */
  readonly index: number;
  /**
   * Set when `page` is a reference sheet: only what `fitsReference` allows may stand there. `getCursor` sets it, so that
   * menus follow the cursor; a command finds the sheet by its id, with it or without.
   */
  readonly reference?: true;
}

/** How `EditorAdapter.insert` places a snippet. */
export interface EditorInsertOptions {
  /**
   * The snippet replaces the selected text (`EditorAdapter.selectedText`), e.g. a gap whose answer is that text.
   * Default false: it goes after the cursor and the selection stays.
   */
  readonly replaceSelection?: boolean;
  /**
   * What goes in instead where no block does: in the text of a component (a prompt, an option), a table's cell or a
   * diagram's box. Default: the snippet itself, a block of it after what the cursor is in.
   */
  readonly inline?: string;
}

/**
 * What takes a style besides the selected text (`EditorStyles`): a picture in text or in a figure, a figure, the text
 * block with the cursor (a paragraph, a heading, a caption, an option, a table's cell), a component, a column, a
 * layout, a frame (`astl-box`), steps (`astl-steps`), a speech bubble (`astl-bubble`), a margin note (`astl-note`), a
 * selected horizontal rule or a table.
 */
export type EditorStyleTargetKind =
  | 'picture'
  | 'figure'
  | 'block'
  | 'component'
  | 'column'
  | 'layout'
  | 'frame'
  | 'steps'
  | 'bubble'
  | 'note'
  | 'rule'
  | 'table'
  | 'diagram'
  | 'chart';

/** An element at the cursor that takes a style (`EditorStyleState.targets`). */
export interface EditorStyleTarget {
  readonly kind: EditorStyleTargetKind;
  /** Its tag in the source: `p`, `img`, `astl-choice`. */
  readonly tag: string;
  /** Its own `style` in the allow-list's normal form (`name: value; name: value`), `''` without one. */
  readonly style: string;
  /** The named style on it (the first, for a source written by hand with more), or null. */
  readonly className: string | null;
}

/** The state at the cursor (`EditorStyles.state`), for a toolbar and a form. */
export interface EditorStyleState {
  /** Whether styles can go on text here: not with a component or a picture selected. */
  readonly textEnabled: boolean;
  /** Text is selected; without it, only a cursor. */
  readonly hasSelection: boolean;
  /** The declarations all of the selected text has, or what typing would get at the cursor. */
  readonly text: Readonly<Record<string, string>>;
  /** The properties that differ across the selected text. */
  readonly mixed: readonly string[];
  /** The named style on all of the selected text, or at the cursor; null: none, or not the same throughout. */
  readonly textClass: string | null;
  /** What the cursor is in, from the inside out. */
  readonly targets: readonly EditorStyleTarget[];
  /**
   * The hand-drawn mark on all of the selected text, or at the cursor (`<astl-ink>`): null for none, or not the same
   * throughout. Absent where the editor has no marks.
   */
  readonly ink?: EditorInkLook | null;
}

/** A hand-drawn mark's look: its shape, and its palette slot (1 to 8; null: the accent). */
export interface EditorInkLook {
  readonly shape: InkShape;
  readonly palette: number | null;
}

/** Declarations to set; null removes one. Only what the style allow-list keeps is ever written. */
export type EditorStyleChanges = Readonly<Record<string, string | null>>;

/** A rule of the document (`<astl-style>`): a named style (`name`, `label`), or the style of a tag (`for`). */
export interface EditorStyleRule {
  readonly name?: string;
  readonly label?: string;
  readonly for?: string;
  readonly style: string;
}

/**
 * The styling commands of an editor (`EditorAdapter.style`). Each is one undo step, keeps the cursor and leaves the
 * focus where it is, so a form beside the text can call them on every change.
 */
export interface EditorStyles {
  state(): EditorStyleState;
  /**
   * The hand-drawn mark (`<astl-ink>`) on the selected text, each stretch of text with a fresh id (none on linked text
   * or across a component); with only a cursor in a mark, that mark's look. `null` takes the marks off. Returns whether
   * anything changed.
   */
  setInk?(look: EditorInkLook | null): boolean;
  /**
   * Sets declarations on the selected text; with only a cursor, on what is typed next. Text ends up in one span, whose
   * language and classes stay; a span left with nothing goes. Returns whether anything changed.
   */
  setText(changes: EditorStyleChanges): boolean;
  /** Sets declarations on the target of this kind at the cursor; `block`: on each text block of the selection. */
  setTarget(kind: EditorStyleTargetKind, changes: EditorStyleChanges): boolean;
  /** Replaces the target's own style with what the allow-list keeps of `style` (the "Own CSS" field). */
  replaceTarget(kind: EditorStyleTargetKind, style: string): boolean;
  /**
   * Sets the named style on the selected text (`text`) or a target, in the place of any other; null clears it. With
   * `rule` (a ready style: a named rule of the same `name`), a document without a rule of that name gets it in the same
   * undo step; a rule of the document's own by that name stays as it is. Returns false, changing nothing, for a `rule`
   * of another name or with `for`, a new rule past the limit, or a class that changes nothing (no target, or there).
   */
  setClass(where: 'text' | EditorStyleTargetKind, name: string | null, rule?: EditorStyleRule): boolean;
  /**
   * Clears formatting: the marks and styles of the selected text (a language and a link stay), and the style and named
   * style of the blocks it covers whole; with only a cursor, of its block.
   */
  clear(): boolean;
  /** The document's rules, in order. */
  rules(): readonly EditorStyleRule[];
  /**
   * Adds a rule, or changes the one with its `name` or `for`, in place. A tag's rule without declarations goes. Returns
   * false, changing nothing, for a name the format refuses, or a new rule past the limit.
   */
  setRule(rule: EditorStyleRule): boolean;
  /** Deletes a rule; a named style's class goes from every element too. Returns false for an unknown rule. */
  removeRule(rule: Pick<EditorStyleRule, 'name' | 'for'>): boolean;
  /**
   * Makes the target's own style a named style: a new rule labelled `label`, the target's `style` gone and its class
   * the new name, which it returns. Null, changing nothing, past the limit or without a target of this kind.
   */
  saveRule(kind: EditorStyleTargetKind, label: string): string | null;
  /**
   * Inserts a layout (source HTML, one `<astl-columns>`, one frame, `<astl-box>`, steps, `<astl-steps>`, a speech bubble,
   * `<astl-bubble>`, a margin note, `<astl-note>`, one table or one diagram, `<astl-diagram>`) as `insert` does, the
   * cursor in its first empty block (a new frame's: its title; steps': the title of the first; a bubble's: its words; a
   * table's: its first cell; a diagram's: the end of its first node). A frame never goes into a frame, nor a layout into
   * a frame in a column, nor steps, a frame, a layout or a task into steps or a margin note, nor a note into a note, nor
   * a table into a table, nor a diagram into a diagram, nor anything into a bubble: from inside one, it goes after it. A
   * new margin note with something selected (words of one block of text, a picture, a component) points at it (`for`).
   */
  insertLayout(html: string): boolean;
  /** The layout the cursor is in, or null. Absent: the editor cannot change a layout once inserted. */
  layout?(): EditorLayoutState | null;
  /**
   * Changes the layout the cursor is in, in one undo step: `unwrap` removes the columns and keeps their content in
   * place, one column after another; `delete` removes it with its content (a host asks first when it holds any); a
   * shape gives it that many columns, the content kept: a column that goes gives its content to the last one left.
   * Returns false, changing nothing, without a layout at the cursor or for the shape it has.
   */
  editLayout?(edit: EditorLayoutEdit): boolean;
  /**
   * The picture at the cursor, or null: the selected one, or that of the figure selected or with the cursor in its
   * caption. For a host that shows a picture's alt text beside the page, where the surface does not. Null for a figure
   * its author drew (`astl-figure`) and for music (`astl-music`), elements with an id and a card of their own
   * (`EditorAdapter.getSelection`). Absent:
   * the editor does not tell.
   */
  picture?(): EditorPictureState | null;
  /**
   * Gives the picture at the cursor another alt text (empty: the picture is decorative), in one undo step. Returns
   * false, changing nothing, without a picture at the cursor or for the alt text it has.
   */
  editPicture?(edit: EditorPictureEdit): boolean;
  /** The frame (`astl-box`) the cursor is in, or null. Absent: the editor cannot change a frame once inserted. */
  frame?(): EditorFrameState | null;
  /**
   * Changes the frame the cursor is in, in one undo step: one of its look's attributes (`BOX_ATTRIBUTES`) to a value,
   * or to its default (null); its tag (`astl-box-tag`) added, the cursor in it, or taken away with its text; `unwrap`
   * removes the frame and keeps its content in place, its title a heading and its tag a paragraph before it; `delete`
   * removes it with its content (a host asks first when it holds any). Returns false, changing nothing, without a frame
   * at the cursor or for what it already has.
   */
  editFrame?(edit: EditorFrameEdit): boolean;
  /** The steps (`astl-steps`) the cursor is in, or null. Absent: the editor cannot change steps once inserted. */
  steps?(): EditorStepsState | null;
  /**
   * Changes the steps the cursor is in, in one undo step: their `variant` to a value, or to the default (null); their
   * list of what to get ready (`astl-materials`) added, the cursor in it, or taken away with what it holds; the colour of
   * one of them, by its index (null: the one of its place); `add` puts an empty step after the one with the cursor (the
   * last, from the materials), the cursor in its title; `up` and `down` move the step with the cursor one place, `remove`
   * takes it away with its content; `unwrap` removes the steps and keeps what they hold in place, a title as a heading;
   * `delete` removes them with their content (a host asks first when they hold any). Returns false, changing nothing,
   * without steps at the cursor, for what they already have or for a command `EditorStepsState.can` says no to.
   */
  editSteps?(edit: EditorStepsEdit): boolean;
  /** The speech bubble (`astl-bubble`) the cursor is in, or null. Absent: the editor cannot change one once inserted. */
  bubble?(): EditorBubbleState | null;
  /**
   * Changes the speech bubble the cursor is in, in one undo step: one of its attributes to a value, or to its default
   * (null); the speaker's picture (null: none; the same file keeps its other attributes); `add` puts the next bubble of
   * the dialogue after it, the cursor in it: on the other side, with the name, the picture and the look of the last
   * bubble there, if any; `up` and `down` change its place with the bubble before or after it; `unwrap` makes its words
   * a paragraph; `delete` removes it with its words (a host asks first when it holds any). Returns false, changing
   * nothing, without a bubble at the cursor, for what it already has or for a command `EditorBubbleState.can` says no
   * to.
   */
  editBubble?(edit: EditorBubbleEdit): boolean;
  /** The margin note (`astl-note`) the cursor is in, or null. Absent: the editor cannot change one once inserted. */
  note?(): EditorNoteState | null;
  /**
   * Changes the margin note the cursor is in, in one undo step: its `kind` or its `palette` to a value, or to none
   * (null); what it points at (`target`): one of `EditorNoteState.targets` by its index, which gets an id where it has
   * none, or nothing (null); `unwrap` removes the note and keeps its content in place; `delete` removes it with its
   * content (a host asks first when it holds any). Returns false, changing nothing, without a note at the cursor or for
   * what it already has.
   */
  editNote?(edit: EditorNoteEdit): boolean;
  /** The table the cursor is in, or null. Absent: the editor cannot change a table once inserted. */
  table?(): EditorTableState | null;
  /**
   * Changes the table the cursor is in, at the cell with the cursor, in one undo step: a row above or below it, a
   * column before or after it, its row or column deleted (a merged cell across the line grows or shrinks, one that
   * starts on it moves on); the cell merged with the one after it or below it (their content joined), or split back
   * into single cells; the table's header row (its first row as `th scope="col"` in a `thead`) or header column (each
   * body row's first cell as `th scope="row"`) on or off; its caption added, the cursor in it, or taken away with its
   * text; `delete` removes the table with its content (a host asks first when it holds any). Returns false, changing
   * nothing, without a table at the cursor or for an edit `EditorTableState.can` says no to.
   */
  editTable?(edit: EditorTableEdit): boolean;
  /** The diagram (`astl-diagram`) the cursor is in, or null. Absent: the editor cannot change a diagram once inserted. */
  diagram?(): EditorDiagramState | null;
  /**
   * Changes the diagram the cursor is in, in one undo step: its `shape` or `variant` to a value, or to its default
   * (null); the colour of the node with the cursor (`palette`, null for none); `add` puts a node after the one with the
   * cursor, hanging where that one hangs, the cursor in it; `branch` hangs the node with the cursor on the node before it
   * at its level, `lift` on the node its parent hangs on (the shapes with branches: a tree, a T-chart's items, a mind
   * map); `remove` takes the node with the cursor away, the nodes that hung on it hanging where it hung; `delete`
   * removes the diagram with its content (a host asks first when it holds any). Returns false, changing nothing,
   * without a diagram at the cursor or for an edit `EditorDiagramState.can` says no to.
   */
  editDiagram?(edit: EditorDiagramEdit): boolean;
  /** The chart (`astl-chart`) the cursor is in, or null. Absent: the editor cannot change a chart once inserted. */
  chart?(): EditorChartState | null;
  /**
   * Changes the chart the cursor is in, in one undo step: one of its attributes to a value, or to its default (null),
   * its table and its data kept (a bar chart turned into a pie keeps its rows); `delete` removes the chart with its
   * table. Returns false, changing nothing, without a chart at the cursor or for a value its attribute cannot take.
   */
  editChart?(edit: EditorChartEdit): boolean;
}

/** The picture at the cursor (`EditorStyles.picture`). */
export interface EditorPictureState {
  /** Its address, as written. */
  readonly src: string;
  /** Its alt text: empty for a decorative picture, null without one (`IMG_ALT_MISSING`). */
  readonly alt: string | null;
}

/** What `EditorStyles.editPicture` writes on the picture at the cursor. */
export interface EditorPictureEdit {
  readonly alt: string;
}

/** A command on steps, at the step with the cursor (`EditorStyles.editSteps`). */
export type EditorStepsCommand = 'add' | 'up' | 'down' | 'remove' | 'unwrap' | 'delete';

/** What `EditorStyles.editSteps` does to the steps at the cursor. */
export type EditorStepsEdit =
  | EditorStepsCommand
  | { readonly variant: string | null }
  | { readonly materials: boolean }
  | { readonly step: number; readonly palette: number | null };

/** The steps at the cursor (`EditorStyles.steps`). */
export interface EditorStepsState {
  /** Their variant as written; null: the default. */
  readonly variant: string | null;
  /** Whether they have a list of what to get ready. */
  readonly materials: boolean;
  /** Each step, in order: its title as text (empty without one) and its palette slot (null: the one of its place). */
  readonly steps: readonly { readonly title: string; readonly palette: number | null }[];
  /** The index of the step with the cursor, or null outside one (in what to get ready). */
  readonly current: number | null;
  /** Whether each command would change them now, at the step with the cursor. */
  readonly can: Readonly<Record<EditorStepsCommand, boolean>>;
  /** Whether they hold nothing: they can go without asking. */
  readonly empty: boolean;
}

/** A command on a speech bubble (`EditorStyles.editBubble`). */
export type EditorBubbleCommand = 'add' | 'up' | 'down' | 'unwrap' | 'delete';

/**
 * The speaker's picture in a speech bubble: its address (empty for a figure its author drew), its alt text (empty:
 * decorative) and its size, when known.
 */
export interface EditorBubblePicture {
  readonly src: string;
  readonly alt: string;
  readonly width?: number;
  readonly height?: number;
}

/** The attributes of a speech bubble that `EditorStyles.editBubble` changes (`BUBBLE_ATTRIBUTES`). */
export type EditorBubbleAttribute = 'speaker' | 'side' | 'palette';

/** What `EditorStyles.editBubble` does to the speech bubble at the cursor. */
export type EditorBubbleEdit =
  | EditorBubbleCommand
  | { readonly attribute: EditorBubbleAttribute; readonly value: string | null }
  | { readonly picture: EditorBubblePicture | null };

/** The speech bubble at the cursor (`EditorStyles.bubble`). */
export interface EditorBubbleState {
  /** Who speaks, as written; empty without a name. */
  readonly speaker: string;
  /** The side the speaker stands on. */
  readonly side: BubbleSide;
  /** Its palette slot (null: the look of the page). */
  readonly palette: number | null;
  readonly picture: EditorBubblePicture | null;
  /** Whether each command would change it now. */
  readonly can: Readonly<Record<EditorBubbleCommand, boolean>>;
  /** Whether it holds no words: it can go without asking. */
  readonly empty: boolean;
}

/** What a margin note can point at (`EditorNoteState.targets`): an element of its page. */
export interface EditorNoteTarget {
  /** Its tag in the source: `p`, `h2`, `figure`, `astl-choice`. */
  readonly tag: string;
  /** What tells it from the others: its text, a picture's alt text, a frame's or a step's title. May be empty. */
  readonly text: string;
}

/** What `EditorStyles.editNote` does to the margin note at the cursor. */
export type EditorNoteEdit =
  | 'unwrap'
  | 'delete'
  | { readonly attribute: 'kind' | 'palette'; readonly value: string | null }
  | { readonly target: number | null };

/** The margin note at the cursor (`EditorStyles.note`). */
export interface EditorNoteState {
  /** Its kind; null for a plain note. */
  readonly kind: NoteKind | null;
  /** Its palette slot (null: the colour of its kind). */
  readonly palette: number | null;
  /** The id it points at, as written in its `for`; null: at nothing, it stands beside the block before it. */
  readonly target: string | null;
  /** Which of `targets` that is; null without one, or when no element of its page has that id. */
  readonly current: number | null;
  /** What it can point at, in reading order: elements of its page that hold something. */
  readonly targets: readonly EditorNoteTarget[];
  /** Whether it holds nothing: it can go without asking. */
  readonly empty: boolean;
}

/** The attributes of a chart that `EditorStyles.editChart` changes: all but its id. */
export const EDITOR_CHART_ATTRIBUTES = [
  'type',
  'orientation',
  'values',
  'data',
  'icon',
  'per',
  'min',
  'max',
  'step',
  'unit',
  'variant',
] as const;
export type EditorChartAttribute = (typeof EDITOR_CHART_ATTRIBUTES)[number];

/** What `EditorStyles.editChart` does to the chart at the cursor. */
export type EditorChartEdit =
  | 'delete'
  | { readonly attribute: EditorChartAttribute; readonly value: string | null };

/** The chart at the cursor (`EditorStyles.chart`). */
export interface EditorChartState {
  /** Its attributes as written; absent: the default. */
  readonly attributes: Readonly<Partial<Record<EditorChartAttribute, string>>>;
  /** Its table's categories and series. */
  readonly categories: number;
  readonly series: number;
  /** Whether it holds a field (a number gap): its table stays shown, and it asks first before it goes. */
  readonly fields: boolean;
}

/** A command on a diagram, at the node with the cursor (`EditorStyles.editDiagram`). */
export type EditorDiagramCommand = 'add' | 'branch' | 'lift' | 'remove' | 'delete';

/** What `EditorStyles.editDiagram` does to the diagram at the cursor. */
export type EditorDiagramEdit =
  | EditorDiagramCommand
  | { readonly attribute: 'shape' | 'variant'; readonly value: string | null }
  | { readonly palette: number | null };

/** The diagram at the cursor (`EditorStyles.diagram`). */
export interface EditorDiagramState {
  /** Its shape and variant as written; absent: the default. */
  readonly shape: string | null;
  readonly variant: string | null;
  readonly nodes: number;
  /** The node with the cursor: its palette slot (null for none) and its level below the first node; null outside one. */
  readonly node: { readonly palette: number | null; readonly level: number } | null;
  /** Whether each command would change it now, at the node with the cursor. */
  readonly can: Readonly<Record<EditorDiagramCommand, boolean>>;
  /** Whether its nodes hold nothing: it can go without asking. */
  readonly empty: boolean;
}

/** A command on a table, at the cell with the cursor (`EditorStyles.editTable`). */
export type EditorTableCommand =
  | 'row-before'
  | 'row-after'
  | 'row-delete'
  | 'column-before'
  | 'column-after'
  | 'column-delete'
  | 'merge-right'
  | 'merge-down'
  | 'split'
  | 'delete';

/** What `EditorStyles.editTable` does to the table at the cursor. */
export type EditorTableEdit =
  | EditorTableCommand
  | { readonly headerRow: boolean }
  | { readonly headerColumn: boolean }
  | { readonly caption: boolean };

/** The table at the cursor (`EditorStyles.table`). */
export interface EditorTableState {
  /** Its rows, the header's among them, and its columns, as its cells and their spans make them. */
  readonly rows: number;
  readonly columns: number;
  /** Whether its first row is a header row (a `thead`), each body row starts with a row header, it has a caption. */
  readonly headerRow: boolean;
  readonly headerColumn: boolean;
  readonly caption: boolean;
  /**
   * Whether each command would change it now, at the cell with the cursor (a merge needs a neighbour of the same span,
   * a split a merged cell, a deletion another row or column), and whether its header row and header column can switch
   * (a cell that holds a question can never be a header).
   */
  readonly can: Readonly<Record<EditorTableCommand | 'headerRow' | 'headerColumn', boolean>>;
  /** Whether its caption and cells hold nothing: it can go without asking. */
  readonly empty: boolean;
}

/** The shapes a layout can be changed to: two or three equal columns, or a wide and a narrow one. */
export type EditorLayoutShape = 'two' | 'three' | 'wide-narrow' | 'narrow-wide';

/** What `EditorStyles.editLayout` does to the layout at the cursor. */
export type EditorLayoutEdit = 'unwrap' | 'delete' | EditorLayoutShape;

/** The layout at the cursor (`EditorStyles.layout`). */
export interface EditorLayoutState {
  /** Its shape, or null for one of none (four columns, other widths). */
  readonly shape: EditorLayoutShape | null;
  readonly columns: number;
  /** Whether its columns hold nothing but empty paragraphs: it can go without asking. */
  readonly empty: boolean;
}

/** An attribute of a frame's look (`BOX_ATTRIBUTES`). */
export type EditorFrameAttribute = 'title-place' | 'variant' | 'icon' | 'palette' | 'paper';

/** What `EditorStyles.editFrame` does to the frame at the cursor. */
export type EditorFrameEdit =
  | 'unwrap'
  | 'delete'
  | { readonly attribute: EditorFrameAttribute; readonly value: string | null }
  | { readonly tag: boolean };

/** The frame at the cursor (`EditorStyles.frame`). */
export interface EditorFrameState {
  /** Its look as written, by attribute; an attribute it does not have is absent (the default). */
  readonly look: Readonly<Partial<Record<EditorFrameAttribute, string>>>;
  /** Whether it has a tag. */
  readonly tag: boolean;
  /** Whether it holds nothing but empty paragraphs, with an empty title and tag: it can go without asking. */
  readonly empty: boolean;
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
  /**
   * Inserts a source snippet (an instantiated template) at the cursor. Components do not nest: a component goes after
   * the one the cursor is in, as blocks do. With `replaceSelection`, an inline snippet takes the place of the selected
   * text. A rich-text editor puts text, pictures and formulas into the text of a component too (a prompt, an option),
   * and keeps the text whole: a snippet of blocks (a block component, a paragraph) goes after the element the cursor is
   * in directly on its page or column (a paragraph, a heading, a list), or in the place of that element when it is an
   * empty paragraph; a layout goes after the layout the cursor is in, as layouts do not nest. A source editor (the
   * textarea adapter) puts any snippet at the caret, as the author would type it, or after the component it is in.
   */
  insert(html: string, options?: EditorInsertOptions): void;
  /** Source HTML of one component element, or null when the id is not in the document. */
  getElement(id: string): string | null;
  /**
   * Replaces one component element in place (inspector edits); the rest of the document is untouched. A cursor inside
   * the element stays inside it: the inspector follows the element at the cursor while it writes.
   */
  replaceElement(id: string, html: string): void;
  /** The component at the cursor, or null. */
  getSelection(): EditorSelection | null;
  /**
   * Moves the cursor to an element by source id (a component, a page or a reference sheet), focuses the editor and
   * scrolls to the element, so that it shows; a page or a sheet, as near the top as the editor can bring it.
   */
  select(id: string): void;
  /** Subscribe to document changes. Returns an unsubscribe function. */
  onChange(listener: () => void): () => void;
  /** Subscribe to selection changes. Returns an unsubscribe function. */
  onSelectionChange(listener: (selection: EditorSelection | null) => void): () => void;
  /**
   * True when the editor shows and edits the source HTML as text (the textarea adapter, a code editor): `<astl-editor>`
   * then names its view "HTML" and offers no HTML view of its own, which would show the same text. Absent: a visual
   * editor.
   */
  readonly editsSource?: boolean;
  /**
   * Runs the `wrap` command of the type `tag` (`EditorDescriptor.wrap`) on the selection and focuses the editor;
   * returns whether the document changed. Absent: the editor offers no such command.
   */
  wrap?(tag: string): boolean;
  /**
   * A page break at the cursor (at the start of a selection, which stays): a new page from there on, whose id it
   * returns, or null when the cursor is in no page's content. In a paragraph or a heading directly on a page, the page
   * breaks at the cursor (at its start: before it; at its end: after it); anywhere else (a component, a rich block, a
   * list, a column of a layout) after the block directly on the page, which stays whole. A side left without content gets one empty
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
  /**
   * Deletes the page `id` and everything on it. The cursor goes to the start of the page before it, or of the next
   * page when it was the first. Returns false, changing nothing, for the only page or an id that is not a page's. One
   * undo step.
   */
  removePage?(id: string): boolean;
  /**
   * Sets (`check: true`) or clears `check` on the page `page`, or on every page when it is left out: a page's own Check
   * in practice. A document without pages becomes one page with a fresh id (`page-<n>`) and `check` in the same step;
   * clearing keeps the pages as they are. Returns whether anything changed (false when it was so already, or for an id
   * that is not a page's). One undo step. Absent: the editor cannot set it.
   */
  setPageCheck?(check: boolean, page?: string): boolean;
  /**
   * Sets the paper of the page or the reference sheet `page` (`PAPERS`), or with null takes it away, so it has its
   * document's. Returns whether anything changed (false when it was so already, or for an id that is neither's). One
   * undo step. Absent: the editor cannot set it (the document's paper is an attribute of `astl-doc`, as its inspector
   * sets it).
   */
  setPagePaper?(paper: Paper | null, page: string): boolean;
  /**
   * Adds an empty reference sheet (`astl-reference`, one empty paragraph) after the sheet `after`, or after the last one
   * when `after` is not the id of one, and returns its id: fresh (`reference-<n>`), with an empty `label` and no `lang`
   * or `dir`. Sheets come after the pages, or after the content of a document without pages, which gets no page. The
   * cursor goes to its title: a sheet needs one. One undo step. Absent: the editor cannot add sheets.
   */
  addReference?(after?: string): string;
  /**
   * Deletes the reference sheet `id` and everything in it. The cursor goes to the sheet before it, or to the next one
   * when it was the first, or to the end of the pages when it was the only one. Returns false, changing nothing, for an
   * id that is not a sheet's. One undo step.
   */
  removeReference?(id: string): boolean;
  /**
   * Toggles a format on the selection and focuses the editor; returns whether the document changed. A mark goes on
   * all of the selected text, or off when all of it has it; `link` with an `href` links the selected text (or changes
   * the link at the cursor) and without one removes the link at the cursor; a text style sets the blocks of the
   * selection to it (`heading` or `subheading` again sets `paragraph`); a list wraps them in that list, turns the
   * other list into it, or lifts them out of it. One undo step. Absent (with `formatState`): no formatting commands.
   */
  format?(format: EditorFormat, href?: string): boolean;
  /** The formats at the cursor and whether undo or redo can run. Present with `format`. */
  formatState?(): EditorFormatState;
  /** Undoes the last step and focuses the editor; returns whether the document changed. Absent: no history. */
  undo?(): boolean;
  /** Redoes the last undone step and focuses the editor; returns whether the document changed. */
  redo?(): boolean;
  /**
   * Moves a block one place up or down within its page, the cursor with it; returns false, changing nothing, at the
   * page's start or end or for a place that holds no block. One undo step. Absent: blocks do not move. A block in a
   * column stays in its column; a block directly on the page moves past a whole layout, which itself never moves. A
   * block next to a frame moves into it (its last place going up, its first going down), and a frame's first or last
   * block out of it; a frame itself never moves.
   */
  moveBlock?(block: EditorBlockPlace, direction: 'up' | 'down'): boolean;
  /**
   * Deletes a block: its component, or all of its text; a page, a column or a frame left without content keeps one
   * empty paragraph.
   * Returns false, changing nothing, for a place that holds no block. One undo step.
   */
  removeBlock?(block: EditorBlockPlace): boolean;
  /**
   * The block holding the cursor (in a document without pages: `page` null), or null while the editor has no cursor
   * in content. A host follows it to show the page being edited.
   */
  getCursor?(): EditorBlockPlace | null;
  /**
   * Subscribe to every move of the cursor and every change of the document or its history: what `getCursor` and
   * `formatState` return may have changed. Returns an unsubscribe function. Present with either.
   */
  onCursorChange?(listener: () => void): () => void;
  /**
   * The plain text of the selection when it lies within one text block (trimmed), else `''`. A template's
   * `{{selection}}` takes it, and `insert` with `replaceSelection` puts the snippet in its place. Absent: `''`.
   */
  selectedText?(): string;
  /**
   * The formula selected as a whole (an `<astl-latex>` or a `<math>`, as a click on one selects it), or null.
   * `onCursorChange` reports each change of it. Absent: the editor does not select formulas.
   */
  formula?(): EditorFormula | null;
  /**
   * Puts a formula, as source (an `<astl-latex>` or a `<math>` element), in the place of the selected one, which
   * stays selected, and leaves the focus where it is (a form beside the editor keeps it); returns whether the document
   * changed (false, changing nothing, without a selected formula or a formula in `source`). Changes of one formula
   * written one after another undo together, as typing does. Present with `formula`.
   */
  setFormula?(source: string): boolean;
  /**
   * Focuses the editor, its cursor where it was (after a toolbar press from the keyboard). An editor that has the focus
   * is left as it is, so a click there a moment before keeps its cursor.
   */
  focus?(): void;
  /** Styles at the cursor, named styles and layouts. Absent: an editor of source text (the textarea), no controls. */
  readonly style?: EditorStyles;
}
