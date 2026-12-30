import {
  type EditorAdapter,
  type EditorFormat,
  type EditorFormatState,
  type EditorStyleChanges,
  type EditorStyleRule,
  type EditorStyleState,
  type EditorStyleTarget,
  type EditorStyleTargetKind,
  fitsReference,
} from '@astl/core';
import { RovingFocus } from '@astl/player/interaction';
import {
  type CSSResult,
  type CSSResultGroup,
  css,
  html,
  nothing,
  type PropertyDeclarations,
  type PropertyValues,
  type SVGTemplateResult,
  svg,
  type TemplateResult,
} from 'lit';
import { blockTarget, styleMapOf } from '../style-model.js';
import { AuthoringElement } from './base.js';
import {
  type AstlInsertMenu,
  GLYPHS,
  type Glyph,
  type InsertGroup,
  inReference,
  TYPE_GLYPHS,
} from './insert-menu.js';
import { loadStyleElements, STYLE_OPEN, type StyleOpen, targetMessage } from './style-load.js';
import type { StylePopup } from './style-popups.js';
import { fitViewport, inheritTokens, kitStyles, VIEWPORT_MARGIN } from './styles.js';

/** Kit items a host can feature besides component tags (`tag`) and starters (`tag:template`). */
export const FEATURED_ITEMS: readonly string[] = ['text', 'picture', 'formula', 'page-break'];

/**
 * A name of the toolbar's items, for its layout (`ToolbarLayout`). `featured` stands for the featured inserts in their
 * order, `wraps` for the types' commands on the selection ("Mark word") and `views` for the view switch.
 */
export type ToolbarItem =
  | 'style'
  | 'font'
  | 'size'
  | 'bold'
  | 'italic'
  | 'underline'
  | 'link'
  | 'color'
  | 'highlight'
  | 'ink'
  | 'align'
  | 'spacing'
  | 'bulleted'
  | 'numbered'
  | 'clear'
  | 'featured'
  | 'elements'
  | 'templates'
  | 'layouts'
  | 'wraps'
  | 'views'
  | 'undo'
  | 'redo';

/** The toolbar's groups of items, in order: a rule parts each group from the one before. */
export type ToolbarLayout = readonly (readonly ToolbarItem[])[];

/**
 * The toolbar's own layout: the text style; font and size; the marks and link; the colours; alignment and spacing; the
 * lists and clear formatting; the inserts; the types' commands; the view switch; undo and redo.
 */
export const DEFAULT_TOOLBAR_LAYOUT: ToolbarLayout = [
  ['style'],
  ['font', 'size'],
  ['bold', 'italic', 'underline', 'link'],
  ['color', 'highlight', 'ink'],
  ['align', 'spacing'],
  ['bulleted', 'numbered', 'clear'],
  ['featured', 'elements', 'templates', 'layouts'],
  ['wraps'],
  ['views'],
  ['undo', 'redo'],
];

/** Every item of the toolbar, by name, in the default layout's order: the formats, then the actions. */
export const TOOLBAR_ITEMS: readonly ToolbarItem[] = DEFAULT_TOOLBAR_LAYOUT.flat();

/** The formats, from the text style to clear formatting: on a phone a group of them alone scrolls in a row. */
const FORMATS: ReadonlySet<string> = new Set(TOOLBAR_ITEMS.slice(0, TOOLBAR_ITEMS.indexOf('featured')));
const INSERTS: ReadonlySet<string> = new Set(['featured', 'elements', 'templates', 'layouts']);
/** The items of one button each, whose id is their name. */
const SINGLE_ITEMS: readonly string[] = TOOLBAR_ITEMS.filter(
  (name) => name !== 'featured' && name !== 'wraps' && name !== 'views',
);

/** A button's part by its id: a starter's `:`, and anything else a CSS name cannot hold, becomes `_`. */
const partOf = (id: string): string => `button-${id.replace(/[^A-Za-z0-9-]/g, '_')}`;

/**
 * The part of every button a toolbar may draw (`button-<name>`) with these featured inserts, types with a command
 * (their tags) and views, for an element that holds a toolbar and exports its parts.
 */
export function toolbarButtonParts(options: {
  readonly featured: readonly string[];
  readonly wraps: readonly string[];
  readonly views: readonly string[];
}): string[] {
  return [
    ...SINGLE_ITEMS,
    ...options.featured.map((name) => `insert-${name}`),
    ...options.wraps.map((tag) => `wrap-${tag}`),
    ...options.views.map((name) => `view-${name}`),
  ].map(partOf);
}

const ICONS = {
  bold: svg`<path d="M6 4h5a3 3 0 0 1 0 6H6zm0 6h6a3 3 0 0 1 0 6H6z" stroke-width="2"/>`,
  italic: svg`<path d="M9 4h7M4 16h7M12.5 4l-5 12"/>`,
  underline: svg`<path d="M6 3v6a4 4 0 0 0 8 0V3M5 17h10"/>`,
  link: svg`<path d="M8.5 11.5l3-3M7.5 9.5l-2 2a2.8 2.8 0 0 0 4 4l2-2M12.5 10.5l2-2a2.8 2.8 0 0 0-4-4l-2 2"/>`,
  bulleted: svg`<path d="M8 5h9M8 10h9M8 15h9"/><circle cx="4" cy="5" r="1.3"/><circle cx="4" cy="10" r="1.3"/><circle cx="4" cy="15" r="1.3"/>`,
  numbered: svg`<path d="M9 5h8M9 10h8M9 15h8M3 3.5h1.5V8M2.5 12.2c.4-.8 2.5-.9 2.5.4 0 1-2.5 2-2.5 3.4H5" stroke-width="1.5"/>`,
  undo: svg`<path d="M7.5 5L4 8.5 7.5 12M4 8.5h8a4 4 0 0 1 0 8H9"/>`,
  redo: svg`<path d="M12.5 5L16 8.5 12.5 12M16 8.5H8a4 4 0 0 0 0 8h3"/>`,
  text: svg`<path d="M4 5V4h12v1M10 4v12M7.5 16h5"/>`,
  add: svg`<path d="M10 4v12M4 10h12"/>`,
  layouts: GLYPHS.columns,
  templates: svg`<rect x="3" y="3" width="14" height="14" rx="1.5"/><path d="M3 8h14M8 8v9"/>`,
  wrap: svg`<path d="M3 6h14M3 10h6M11 10h6M3 14h14" stroke-width="1.6"/><rect x="8" y="8" width="4" height="4" rx="1" stroke-width="1.4"/>`,
  chevron: svg`<path d="M6 8l4 4 4-4"/>`,
  color: svg`<path d="M5.5 13L10 3l4.5 10M7 10h6" stroke-width="1.8"/>`,
  highlight: svg`<path d="M12.5 3.5l4 4-7.5 7.5H5v-4zM3.5 16.5h6" stroke-width="1.6"/>`,
  ink: svg`<path d="M16.5 8.5c.6 3.2-2.9 6-7.2 6.2S2.6 12.8 3 9.6 7 3.8 11.3 3.9c2.7.1 4.5 1.3 5.2 3.1l.7 1.9" stroke-width="1.5"/><path d="M6.5 10h7" stroke-width="1.6"/>`,
  'align-start': svg`<path d="M3.5 5h13M3.5 9h8M3.5 13h13M3.5 17h8"/>`,
  'align-center': svg`<path d="M3.5 5h13M6 9h8M3.5 13h13M6 17h8"/>`,
  'align-end': svg`<path d="M3.5 5h13M8.5 9h8M3.5 13h13M8.5 17h8"/>`,
  'align-justify': svg`<path d="M3.5 5h13M3.5 9h13M3.5 13h13M3.5 17h13"/>`,
  spacing: svg`<path d="M9 5h8M9 10h8M9 15h8M4.5 4v12M2.5 6l2-2 2 2M2.5 14l2 2 2-2"/>`,
  clear: svg`<path d="M5 5V4h10v1M10 4l-1.5 7M4 16h7M13 11.5l4 4M17 11.5l-4 4"/>`,
} satisfies Readonly<Record<string, SVGTemplateResult>>;

/** The formats with a button of their own (the text styles are in a menu). */
type Toggle = 'bold' | 'italic' | 'underline' | 'link' | 'bulleted' | 'numbered';

const STYLES: readonly EditorFormat[] = ['paragraph', 'heading', 'subheading'];
const ELEMENT_GROUPS: readonly InsertGroup[] = ['components', 'content'];
const TEMPLATE_GROUPS: readonly InsertGroup[] = ['exercises'];
const LAYOUT_GROUPS: readonly InsertGroup[] = ['layouts'];
const MENU_GROUPS: Readonly<Record<InsertMenu, readonly InsertGroup[]>> = {
  elements: ELEMENT_GROUPS,
  templates: TEMPLATE_GROUPS,
  layouts: LAYOUT_GROUPS,
};
const INSERT_MENUS: ReadonlySet<string> = new Set(Object.keys(MENU_GROUPS));
const MARKS: readonly Toggle[] = ['bold', 'italic', 'underline'];
const LISTS: readonly Toggle[] = ['bulleted', 'numbered'];

const STYLE_POPUPS: ReadonlySet<string> = new Set([
  'font',
  'size',
  'color',
  'highlight',
  'ink',
  'align',
  'spacing',
]);

/** `panel`: the style form or the rules, the default of a request nobody else took (`astl-style-open`). */
type Popup = 'style' | 'link' | 'panel' | InsertMenu | StylePopup;

/** The toolbar's insert menus: every component and content insert, the named starters, or the layouts. */
export type InsertMenu = 'elements' | 'templates' | 'layouts';

const isMenu = (popup: Popup): popup is InsertMenu => INSERT_MENUS.has(popup);
/** The popover a popup opens: the insert menus share one. */
const popoverOf = (popup: Popup) => (isMenu(popup) ? 'insert' : popup);
/** The button a popup hangs from: the panel, reached from the style menu, hangs from that. */
const openerOf = (popup: Popup) => (popup === 'panel' ? 'style' : popup);

/** The dialogs of the kit, which stand over a popup in the top layer. */
const DIALOGS: ReadonlySet<string> = new Set([
  'astl-picture-dialog',
  'astl-formula-dialog',
  'astl-figure-dialog',
]);
const inDialog = (event: Event): boolean =>
  event.composedPath().some((node) => node instanceof Element && DIALOGS.has(node.localName));

/** A view the toolbar's view switch offers (`AstlToolbar.views`). */
export interface ToolbarView {
  readonly name: string;
  readonly label: string;
  /** What the view shows, said by its option's tooltip and to screen readers (its description). */
  readonly description?: string;
}

/** The event the view switch fires when an author picks a view; `detail.view` is its name. */
export const VIEW_PICKED = 'astl-toolbar-view';

/** One button of the bar, in tab order. */
interface Item {
  readonly id: string;
  readonly label: string;
  /** Shown beside the icon; null: the icon alone (its name is `label`). */
  readonly text: string | null;
  readonly icon: TemplateResult | SVGTemplateResult | null;
  /** The icon's name, for `::part(icon-<name>)`. */
  readonly iconName: string;
  readonly pressed?: boolean;
  /** A view of the view switch: whether it is the current one. */
  readonly checked?: boolean;
  /** Said by the tooltip and as the button's description: what a view shows. */
  readonly description?: string;
  readonly disabled?: boolean;
  readonly popup?: Popup;
  /** A button that says its value (the text style, the font, the size): a chevron after its text. */
  readonly menu?: boolean;
  /** A bar under the icon in this colour (the colour now). */
  readonly bar?: string | null;
  readonly data?: Readonly<Record<string, string>>;
  press(): void;
}

const NO_STATE: EditorFormatState = { active: [], enabled: [], href: null, undo: false, redo: false };

/** A group of the bar, in its layout's order. */
interface Group {
  readonly items: readonly Item[];
  /** Formats alone: on a phone it scrolls in a row with the format groups beside it. */
  readonly format: boolean;
  /** The view switch, a radio group of its own. */
  readonly views: boolean;
  /** It holds inserts (a hook for tests and the class `inserts`). */
  readonly inserts: boolean;
  /** The rest of a layout's group the view switch parted: no rule before it. */
  readonly continued: boolean;
}

/**
 * The bar: groups with a thin rule between them (each group's `separator`, a part a host can redraw), in the order of
 * `layout`; undo and redo, as its last group, at its end. A group that wraps to the start of a row has its rule on the
 * bar's own border, where it does not show. Wider than a phone, the groups wrap into rows when they do not fit, so every
 * button is on show. Each run of groups of formats alone sits in a wrapper (`formats`) and each run of the others in
 * another (`actions`: the inserts, the types' commands, the view switch, undo and redo), which only a phone lays out:
 * there a run of formats is one row that scrolls sideways, as a mobile editor's (wrapped, they would push the text below
 * the fold), and the actions wrap, so none of them is ever out of sight. A shade at an edge of the formats says more
 * buttons lie that way (the covers scroll with the buttons and hide it at either end; the shades start a pixel inside
 * the edges, where a zoomed page, 125% or 150%, left a hairline of them beside a cover), and the arrow keys scroll the
 * focused button into view. The view switch draws no rule, but its frame sits where a rule would, close to the group
 * before it; starting a row (`wrapped`, which the toolbar measures) it starts where the row's buttons do, not on the
 * bar's border. The first group of a run takes the margin of a group after another, and no more weight (`:where`):
 * the view switch keeps its own padding there, and undo with redo their place at the end. The actions wrap button by
 * button, without rules (a group that wrapped as a whole would take a row of its own): only the view switch and undo
 * with redo stay together. The host's own elements (the `start` and `end` slots) sit at the bar's ends and wrap with
 * its groups; on a phone they wrap with the run of actions beside them, or take a row of their own beside a run of
 * formats.
 */
const barStyles: CSSResult = css`
  :host {
    display: block;
    container-type: inline-size;
  }
  .bar {
    box-sizing: border-box;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--astl-space-1) calc(2 * var(--astl-space-2) + var(--astl-outline-width));
    padding: var(--astl-space-2);
    border: var(--astl-outline-width) solid var(--astl-line);
    border-radius: var(--astl-radius-l);
    background: var(--astl-surface);
  }
  .formats,
  .actions,
  .host {
    display: contents;
  }
  .host[hidden] {
    display: none;
  }
  .group {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--astl-space-1);
  }
  .group + .group,
  :where(.formats, .actions) + :where(.formats, .actions) > .group:first-child {
    position: relative;
    margin-inline-start: calc(-1 * var(--astl-space-2) - var(--astl-outline-width));
    padding-inline-start: calc(var(--astl-space-2) + var(--astl-outline-width));
  }
  .separator {
    position: absolute;
    inset-block: 0;
    inset-inline-start: 0;
    border-inline-start: var(--astl-outline-width) solid var(--astl-line);
  }
  .group.views.wrapped {
    margin-inline-start: 0;
  }
  .group.history.end {
    margin-inline-start: auto;
  }
  @container (inline-size < 30rem) {
    .bar {
      flex-flow: column nowrap;
      align-items: stretch;
    }
    .formats,
    .actions,
    .host {
      display: flex;
      align-items: center;
    }
    .actions,
    .host {
      flex-wrap: wrap;
      gap: var(--astl-space-1);
    }
    .actions > .group:not(.views, .history),
    .actions > .host:not([hidden]) {
      display: contents;
    }
    .actions .separator,
    .formats > .group:first-child > .separator {
      display: none;
    }
    .actions > .group,
    .formats > .group:first-child {
      margin-inline-start: 0;
    }
    .formats > .group:first-child,
    .actions > .history {
      padding-inline-start: 0;
    }
    .actions > .history.end {
      margin-inline-start: auto;
    }
    .formats {
      --ring: calc(var(--astl-editor-focus-width, 2px) + var(--astl-editor-focus-offset, 1px));
      gap: var(--astl-space-1) calc(2 * var(--astl-space-2) + var(--astl-outline-width));
      overflow-x: auto;
      scrollbar-width: thin;
      padding: var(--ring);
      margin-block: calc(-1 * var(--ring)) 0;
      margin-inline: calc(-1 * var(--ring));
      background:
        linear-gradient(90deg, var(--astl-surface) 50%, #0000) left / 1.5rem no-repeat local,
        linear-gradient(-90deg, var(--astl-surface) 50%, #0000) right / 1.5rem no-repeat local,
        radial-gradient(farthest-side at 0, var(--astl-outline), #0000) left 1px center / 0.5rem no-repeat,
        radial-gradient(farthest-side at 100%, var(--astl-outline), #0000) right 1px center / 0.5rem no-repeat,
        var(--astl-surface);
    }
    .formats > .group {
      flex: none;
      flex-wrap: nowrap;
    }
  }
`;

/** The buttons: hovered, pressed. */
const buttonStyles: CSSResult = css`
  .bar button {
    justify-content: center;
    padding-inline: var(--astl-space-2);
    border-color: transparent;
    background: transparent;
    white-space: nowrap;
  }
  .bar button.labelled {
    padding-inline: var(--astl-space-2) var(--astl-space-3);
  }
  .bar button:hover {
    border-color: var(--astl-line);
    background: var(--astl-accent-soft);
  }
  .bar button[aria-pressed='true'] {
    border-color: var(--astl-accent);
    background: var(--astl-accent-soft);
    color: var(--astl-ink);
  }
  .group.views {
    gap: 0;
    padding: calc(2 * var(--astl-outline-width));
    border: var(--astl-outline-width) solid var(--astl-outline);
    border-radius: var(--astl-radius-m);
  }
  .bar .views [aria-checked='true'] {
    background: var(--astl-accent);
    color: var(--astl-on-accent);
    forced-color-adjust: none;
    font-weight: 600;
  }
`;

/**
 * Unavailable here: dimmed and dashed (not by colour alone), still reachable by the arrow keys. Then the icons (shapes
 * stroked here) and the popups: the text style menu, the link and the insert menus. Popups are compact: little
 * padding, items without a frame (the hover's fill shows them; a disabled entry keeps its dashed one), the target kept
 * (`--astl-target-min`). An insert menu has no visible title: the button that opened it names it, and the title is
 * still the section's name.
 */
const popupStyles: CSSResult = css`
  .bar button[aria-disabled='true'] {
    border-color: var(--astl-line);
    border-style: dashed;
    background: transparent;
    color: var(--astl-ink-muted);
    cursor: not-allowed;
  }
  .bar button[aria-expanded='true'] {
    border-color: var(--astl-outline);
  }
  .icon {
    fill: none;
    stroke: currentColor;
    stroke-width: 1.8;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .icon circle {
    fill: currentColor;
    stroke: none;
  }
  .chevron {
    inline-size: 1rem;
    block-size: 1rem;
  }
  [popover] {
    --room-inline: calc(100vw - 2 * var(--astl-space-4));
    --room-block: calc(100dvh - 2 * var(--astl-space-4));
    box-sizing: border-box;
    position: fixed;
    inset: auto;
    margin: 0;
    padding: var(--astl-space-2);
    border: var(--astl-outline-width) solid var(--astl-line);
    border-radius: var(--astl-radius-m);
    background: var(--astl-surface);
    color: var(--astl-ink);
    box-shadow: 0 0.5rem 1.5rem rgb(0 0 0 / 0.2);
    overflow: auto;
    max-inline-size: var(--room-inline);
    max-block-size: var(--room-block);
  }
  [popover]:not(:popover-open) {
    display: none;
  }
  .menu {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-inline-size: min(12rem, var(--room-inline));
  }
  .menu button {
    justify-content: flex-start;
    padding: var(--astl-space-1) var(--astl-space-2);
    border-color: transparent;
  }
  .menu button[aria-checked='true'] {
    border-color: var(--astl-accent);
    background: var(--astl-accent-soft);
    font-weight: 600;
  }
  .insert {
    inline-size: min(26rem, var(--room-inline));
    max-block-size: min(32rem, var(--room-block));
    padding: 0;
  }
  .insert:has(> astl-insert-menu[picking]) {
    inline-size: min(44rem, var(--room-inline));
  }
  .insert .search {
    position: sticky;
    inset-block-start: 0;
    z-index: 1;
    padding: var(--astl-space-2);
    border-block-end: var(--astl-outline-width) solid var(--astl-line);
    background: var(--astl-surface);
  }
  .insert astl-insert-menu::part(root) {
    padding: var(--astl-space-2);
    border: 0;
    border-radius: 0;
  }
  .insert astl-insert-menu::part(title) {
    display: none;
  }
  .insert astl-insert-menu::part(button) {
    padding-inline: var(--astl-space-2);
  }
  .insert astl-insert-menu::part(button):enabled {
    border-color: transparent;
  }
  .link {
    display: flex;
    flex-direction: column;
    inline-size: min(22rem, var(--room-inline));
  }
  .menu .menu-section {
    display: contents;
  }
  .menu .menu-group {
    margin-block: var(--astl-space-2) 0;
    padding-inline: var(--astl-space-2);
    color: var(--astl-ink-muted);
    font-size: var(--astl-size-small);
    font-weight: 600;
  }
  .menu hr {
    inline-size: 100%;
    margin-block: var(--astl-space-1);
    border: 0;
    border-block-start: var(--astl-outline-width) solid var(--astl-line);
  }
  .bar button .value {
    max-inline-size: 8rem;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .color-mark {
    position: absolute;
    inset-inline: 25%;
    inset-block-end: var(--astl-space-1);
    block-size: 0.2rem;
    border: var(--astl-outline-width) solid var(--astl-outline);
    forced-color-adjust: none;
  }
  .bar button[data-popup='color'],
  .bar button[data-popup='highlight'] {
    position: relative;
  }
  .link > * + * {
    margin-block-start: var(--astl-space-2);
  }
  .link > [role='alert']:empty {
    margin-block-start: 0;
  }
  .link label {
    font-weight: 600;
  }
  .link .buttons {
    display: flex;
    flex-wrap: wrap;
    gap: var(--astl-space-2);
  }
  .link .error {
    margin: 0;
    padding: var(--astl-space-2);
    border-inline-start: var(--astl-space-1) solid var(--astl-danger);
    background: var(--astl-danger-soft);
  }
  @media (forced-colors: active) {
    .bar button:is([aria-pressed='true'], [aria-checked='true']) {
      border-color: Highlight;
    }
    .bar button[aria-disabled='true'] {
      color: GrayText;
    }
  }
`;

/**
 * `<astl-toolbar>`: a word processor's toolbar for the editor in `adapter`, one row while it fits. By default, in order:
 * the text style (a menu: paragraph, heading, subheading), bold, italic, underline, link, the two lists; the host's
 * `featured` inserts as buttons, "Elements" (every component and content insert) and "Templates" (the named starters),
 * menus with a search over one `<astl-insert-menu>`; the types' commands on the selection (`EditorDescriptor.wrap`,
 * "Mark word"); the view switch (`views`, two or more: a segmented control of radios); undo and redo at the end.
 * `layout` names the items and their order. Controls the adapter has no capability for are left out (`format`, `undo`,
 * `wrap`). One tab stop: the arrow keys, Home and End move along it. Format buttons show the state at the cursor:
 * pressed, or unavailable (`aria-disabled`, still focusable). A press never moves the editor's cursor: a pointer's
 * leaves the focus in the editor, and a key's gives it back. Each button is a part, `button button-<name>`. The host's
 * elements in the slots `start` and `end` sit at the bar's ends, each with its own tab stop.
 */
export class AstlToolbar extends AuthoringElement {
  static override properties: PropertyDeclarations = {
    ...AuthoringElement.properties,
    featured: { attribute: false },
    views: { attribute: false },
    view: {},
    layout: { attribute: false },
  };

  static override styles: CSSResultGroup = [
    kitStyles,
    inheritTokens(
      'astl-insert-menu, astl-picture-dialog, astl-formula-dialog, astl-figure-dialog, astl-style-form, astl-style-rules',
    ),
    barStyles,
    buttonStyles,
    popupStyles,
  ];

  /**
   * The inserts shown as buttons, in order: component tags (their default template), `tag:template` for a named
   * starter, and the kit items `text` (an empty paragraph after the cursor's block), `picture` and `page-break`.
   * Unknown names are skipped. Default: none (everything is under "Elements" and "Templates").
   */
  declare featured: readonly string[];
  /**
   * The views of the view switch, in order; the first is the one the adapter edits, and in any other only the switch
   * works. A pick fires `astl-toolbar-view` (bubbles, composed) with the view's name in `detail.view`; the host then
   * sets `view`. Fewer than two (default: none): no switch.
   */
  declare views: readonly ToolbarView[];
  /** The name of the current view. */
  declare view: string;
  /**
   * The items and their order: groups of item names (`TOOLBAR_ITEMS`), a rule between groups. An item that is not named
   * is not drawn; an unknown name is skipped, a name given twice shows at its first place, and the view switch is a
   * group of its own. Default: `DEFAULT_TOOLBAR_LAYOUT`.
   */
  declare layout: ToolbarLayout;

  #state: EditorFormatState = NO_STATE;
  #styles: EditorStyleState | null = null;
  /** Whether the cursor is in a reference sheet: what may not stand there is unavailable, in its place. */
  #sheet = false;
  #popup: Popup | null = null;
  /** The popups of the style controls, once one was asked for. */
  #stylePopupsModule: typeof import('./style-popups.js') | null = null;
  /** What the panel shows. */
  #panel: StyleOpen['target'] = 'block';
  /** A typed colour was refused, in the open colours popup. */
  #colorError = false;
  /** The insert menu shown last: its groups stay while closed. */
  #menu: InsertMenu = 'elements';
  #query = '';
  #linkError = false;
  #off: { readonly adapter: EditorAdapter; readonly off: () => void } | null = null;
  #items: readonly Item[] = [];
  readonly #roving = new RovingFocus(this, {
    count: () => this.#items.length,
    item: (index) => this.renderRoot.querySelector<HTMLElement>(`.bar [data-item="${index}"]`),
    axis: 'inline',
  });

  /** Whether the host's `start` and `end` slots have elements: an end is laid out only while its slot has. */
  #slotted = { start: false, end: false };
  /** Where Escape is heard: the toolbar's root (the shadow root of an editor around it) and the document. */
  #heard: readonly (Document | ShadowRoot)[] = [];
  /** Watches the toolbar's size, made when it first connects (it is not there outside a browser). */
  #sized: ResizeObserver | null = null;
  /** Watches the insert menus' popup, which grows beside its list (the table picker): placed again as it does. */
  #menuSized: ResizeObserver | null = null;
  /** The frame the view switch is measured in, once a frame. */
  #placing = 0;

  constructor() {
    super();
    this.featured = [];
    this.views = [];
    this.view = '';
    this.layout = DEFAULT_TOOLBAR_LAYOUT;
  }

  /** The insert menu of "Elements" and "Templates": insert from it as a host would from `<astl-insert-menu>`. */
  get menu(): AstlInsertMenu | null {
    return this.renderRoot.querySelector<AstlInsertMenu>('astl-insert-menu');
  }

  /**
   * Whether one of the toolbar's popups is open: the style menu, the link dialog, an insert menu, a style popup or the
   * style panel. An Escape that closes one goes no further than the toolbar's root, so a keydown listener on an
   * editor around it never hears it.
   */
  get popupOpen(): boolean {
    return this.#popup !== null;
  }

  /** Opens "Elements", "Templates" or "Layout" with its search, as its button does. */
  async openMenu(menu: InsertMenu): Promise<void> {
    await this.#open(menu);
  }

  /**
   * Asks for the style form of a target at the cursor, or the rules, as the style menu does: fires `astl-style-open`,
   * and unless a host cancels it, shows them in a popup (they load now).
   */
  async openStyle(target: StyleOpen['target']): Promise<void> {
    const detail: StyleOpen = { target };
    this.#close(false);
    const event = new CustomEvent(STYLE_OPEN, { detail, bubbles: true, composed: true, cancelable: true });
    if (!this.dispatchEvent(event)) return;
    await loadStyleElements();
    this.#panel = target;
    await this.#open('panel');
  }

  /** Loads the popups of the style controls and their styles, once; false if that failed (it says so in the console). */
  async #loadStylePopups(): Promise<boolean> {
    if (this.#stylePopupsModule !== null) return true;
    try {
      const module = await import('./style-popups.js');
      const root = this.renderRoot as ShadowRoot;
      const sheet = module.stylePopupStyles.styleSheet;
      if (this.#stylePopupsModule === null && sheet !== undefined)
        root.adoptedStyleSheets = [...root.adoptedStyleSheets, sheet];
      this.#stylePopupsModule = module;
      return true;
    } catch (error) {
      console.error(error);
      return false;
    }
  }

  override connectedCallback(): void {
    super.connectedCallback();
    this.#follow();
    document.addEventListener('pointerdown', this.#outside, true);
    // The root first: an Escape from inside an editor around the toolbar (its text, its card) passes it before it
    // reaches the editor and the host's listeners there. The document hears the rest of the page.
    const root = this.getRootNode();
    this.#heard = root instanceof ShadowRoot ? [root, document] : [document];
    for (const target of this.#heard) target.addEventListener('keydown', this.#escape as EventListener);
    window.addEventListener('resize', this.#replace);
    // The view switch may start a row, or no longer, when the toolbar's size changes or a font loads (the labels'
    // widths change, perhaps not the toolbar's size).
    this.#sized ??= new ResizeObserver(this.#placeViews);
    this.#sized.observe(this);
    document.fonts.addEventListener('loadingdone', this.#placeViews);
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.#follow();
    document.removeEventListener('pointerdown', this.#outside, true);
    for (const target of this.#heard) target.removeEventListener('keydown', this.#escape as EventListener);
    this.#heard = [];
    window.removeEventListener('resize', this.#replace);
    this.#sized?.disconnect();
    this.#menuSized?.disconnect();
    this.#menuSized = null;
    document.fonts.removeEventListener('loadingdone', this.#placeViews);
    cancelAnimationFrame(this.#placing);
    this.#placing = 0;
  }

  protected override willUpdate(changed: PropertyValues<this>): void {
    super.willUpdate(changed);
    if (changed.has('adapter')) this.#follow();
    this.#state = this.adapter?.formatState?.() ?? NO_STATE;
    this.#styles = this.adapter?.style?.state() ?? null;
    this.#sheet = inReference(this.adapter);
  }

  /** Follows the cursor of the adapter: every move may change the state at it. */
  #follow(): void {
    const adapter = this.isConnected ? this.adapter : null;
    if ((this.#off?.adapter ?? null) === adapter) return;
    this.#off?.off();
    this.#off = null;
    const listen = adapter?.onCursorChange;
    if (adapter === null || listen === undefined) return;
    this.#off = { adapter, off: listen.call(adapter, () => this.requestUpdate()) };
  }

  /**
   * Whether an end has the host's elements: flattened, as an editor around the toolbar passes its own slot on, and it
   * tells of changes there too (its event bubbles through this slot).
   */
  #slotChange = (event: Event): void => {
    const slot = event.currentTarget as HTMLSlotElement;
    const name = slot.name === 'end' ? 'end' : 'start';
    const has = slot.assignedElements({ flatten: true }).length > 0;
    if (this.#slotted[name] === has) return;
    this.#slotted[name] = has;
    this.requestUpdate();
  };

  /** A press outside the open popup and its button closes it. */
  #outside = (event: Event): void => {
    if (this.#popup === null) return;
    const path = event.composedPath();
    const popup = this.renderRoot.querySelector(`#${popoverOf(this.#popup)}`);
    const opener = this.renderRoot.querySelector(`[data-popup="${openerOf(this.#popup)}"]`);
    if ((popup !== null && path.includes(popup)) || (opener !== null && path.includes(opener))) return;
    // The dialogs an insert menu asks with sit outside the popover in the top layer, above it.
    if (inDialog(event)) return;
    this.#close(false);
  };

  /**
   * Escape closes the open popup, from inside it (the focus goes back to its button) or from anywhere else: the style
   * panel is not modal, and the focus can leave it, by Tab or to the surface after an undo, while it stays open over
   * what it covers. The key goes no further, so a host's listener on an editor around the toolbar hears only the
   * Escapes no popup used: `defaultPrevented` cannot tell it, as ProseMirror claims every Escape in the text.
   */
  #escape = (event: KeyboardEvent): void => {
    const open = this.#popup;
    // In a dialog over the popup, a picture's that its form asks for, the key is the dialog's.
    if (open === null || event.key !== 'Escape' || inDialog(event)) return;
    const popup = this.renderRoot.querySelector(`#${popoverOf(open)}`);
    const inside = popup !== null && event.composedPath().includes(popup);
    event.stopPropagation();
    // Inside, a field may have its own use for the key (a rename): the popup stays.
    if (inside && event.defaultPrevented) return;
    event.preventDefault();
    this.#close(inside);
  };

  async #open(popup: Popup): Promise<void> {
    if ((popup === 'panel' || STYLE_POPUPS.has(popup)) && !(await this.#loadStylePopups())) return;
    if (this.#popup !== null && this.#popup !== popup) this.#close(false);
    this.#popup = popup;
    this.#linkError = false;
    this.#colorError = false;
    if (isMenu(popup)) {
      this.#query = '';
      this.#menu = popup;
    }
    this.requestUpdate();
    await this.updateComplete;
    const element = this.renderRoot.querySelector<HTMLElement>(`#${popoverOf(popup)}`);
    const opener = this.renderRoot.querySelector<HTMLElement>(`[data-popup="${openerOf(popup)}"]`);
    if (element === null || opener === null) return;
    if (!element.matches(':popover-open')) element.showPopover();
    if (isMenu(popup)) {
      this.#menuSized ??= new ResizeObserver(this.#replace);
      this.#menuSized.observe(element);
    }
    // Its descriptions load now (`menuMessages`), not with the editor.
    this.menu?.requestUpdate();
    this.#place(element, opener);
    const first =
      popup === 'style' || STYLE_POPUPS.has(popup)
        ? (element.querySelector<HTMLElement>('[aria-checked="true"], [aria-pressed="true"]') ??
          element.querySelector('button'))
        : popup === 'panel'
          ? element
          : element.querySelector<HTMLElement>('input');
    first?.focus();
  }

  /** Closes the open popup; the focus goes back to its button with `back`. */
  #close(back: boolean): void {
    const popup = this.#popup;
    if (popup === null) return;
    this.#popup = null;
    const element = this.renderRoot.querySelector<HTMLElement>(`#${popoverOf(popup)}`);
    if (element?.matches(':popover-open') === true) element.hidePopover();
    if (back) this.renderRoot.querySelector<HTMLElement>(`[data-popup="${openerOf(popup)}"]`)?.focus();
    this.requestUpdate();
  }

  /**
   * Puts a popup below its button, its start edge on the button's, and keeps it inside the viewport: no wider or taller
   * than the viewport less a margin (`fitViewport`: it scrolls inside), moved along to fit, and above the button where
   * it fits only there (else as low as it fits). Rectangles are in the viewport's pixels, the popup's insets in its own,
   * zoomed ones (a page that enlarges its text with `zoom`).
   */
  #place(popup: HTMLElement, opener: HTMLElement): void {
    const zoom = fitViewport(popup);
    const margin = VIEWPORT_MARGIN;
    const { clientWidth: width, clientHeight: height } = document.documentElement;
    // Measured at the start, where a popup that sizes to its content has the whole width to take.
    popup.style.setProperty('inset-inline-start', `${margin / zoom}px`);
    popup.style.setProperty('inset-block-start', `${margin / zoom}px`);
    const box = popup.getBoundingClientRect();
    const rect = opener.getBoundingClientRect();
    const rtl = getComputedStyle(opener).direction === 'rtl';
    const start = rtl ? width - rect.right : rect.left;
    const inline = Math.max(margin, Math.min(start, width - box.width - margin));
    const below = rect.bottom + 4;
    const above = rect.top - 4 - box.height;
    const block =
      below + box.height <= height - margin
        ? below
        : above >= margin
          ? above
          : Math.max(margin, height - margin - box.height);
    popup.style.setProperty('inset-inline-start', `${inline / zoom}px`);
    popup.style.setProperty('inset-block-start', `${block / zoom}px`);
  }

  /** After a command: the editor gets the focus back when a key pressed the button (a pointer never took it). */
  #done(): void {
    this.adapter?.focus?.();
  }

  #format(format: EditorFormat, href?: string): void {
    if (!this.#state.enabled.includes(format)) return;
    this.adapter?.format?.(format, href);
    this.#done();
    this.requestUpdate();
  }

  /** A style on the selected text (with only a cursor, on what is typed next), the popup closed. */
  #setText(changes: EditorStyleChanges): void {
    this.adapter?.style?.setText(changes);
    this.#close(false);
    this.#done();
    this.requestUpdate();
  }

  /** A style on each text block of the selection, the popup closed. */
  #setBlock(changes: EditorStyleChanges): void {
    this.adapter?.style?.setTarget('block', changes);
    this.#close(false);
    this.#done();
    this.requestUpdate();
  }

  /**
   * Where a named style goes: on the selected text, and with only a cursor on what the cursor is in. A style of boxes
   * (`box`) goes on what the cursor is in, words selected or not, as a paragraph style does in a word processor.
   */
  #namedTarget(box = false): 'text' | EditorStyleTargetKind | null {
    const styles = this.#styles;
    if (styles === null) return null;
    return styles.hasSelection && !box ? 'text' : (styles.targets[0]?.kind ?? null);
  }

  /** The named style on that target. */
  #namedNow(box = false): string | null {
    const where = this.#namedTarget(box);
    return where === 'text'
      ? (this.#styles?.textClass ?? null)
      : (this.#styles?.targets.find((target) => target.kind === where)?.className ?? null);
  }

  /** Whether a named style is a ready style of boxes: its rule in the document keeps that way of going on. */
  #isBox(name: string): boolean {
    return this.authoring?.styles.some((ready) => ready.name === name && ready.text !== true) ?? false;
  }

  /** Sets a named style, or takes it away when it is there; a ready style (`rule`) brings its rule in the same step. */
  #setNamed(name: string, rule?: EditorStyleRule): void {
    const box = this.#isBox(name);
    const where = this.#namedTarget(box);
    if (where !== null) {
      if (rule === undefined)
        this.adapter?.style?.setClass(where, this.#namedNow(box) === name ? null : name);
      else this.adapter?.style?.setClass(where, name, rule);
    }
    this.#close(false);
    this.#done();
    this.requestUpdate();
  }

  /** The style at the cursor as a font's name: the host's, else the stack's first name; '' with none or a mix. */
  #fontName(): string {
    const stack = this.#styles?.text['font-family'];
    if (stack === undefined) return '';
    const known = this.authoring?.fonts.find((font) => font.stack === stack);
    return known?.name ?? (stack.split(',')[0] ?? '').replace(/"/g, '').trim();
  }

  /** The bar's style controls (font, size, the colours, alignment, spacing) and clear formatting; their ids are names. */
  #styleItems(): Item[] {
    const styles = this.#styles;
    if (styles === null) return [];
    const { text, textEnabled } = styles;
    const block = blockTarget(styles);
    const popupItem = (
      popup: StylePopup,
      label: string,
      enabled: boolean,
      icon: SVGTemplateResult,
      iconName: string,
    ): Item => ({
      id: popup,
      label,
      text: null,
      icon,
      iconName,
      disabled: !enabled,
      popup,
      press: () => {
        if (this.#popup === popup) this.#close(true);
        else void this.#open(popup);
      },
    });
    const font = this.#fontName();
    const size = /^(\d+(?:\.\d+)?)px$/.exec(text['font-size'] ?? '')?.[1] ?? text['font-size'] ?? '';
    const valued = (popup: StylePopup, label: string, value: string): Item => ({
      ...popupItem(
        popup,
        this.t(label, { value: value === '' ? this.t('toolbar.default') : value }),
        textEnabled,
        ICONS.chevron,
        'chevron',
      ),
      text: value === '' ? this.t(`toolbar.${popup}.name`) : value,
      menu: true,
    });
    const align = styleMapOf(block?.style ?? '').get('text-align');
    const alignIcon =
      align === 'right' || align === 'end'
        ? 'align-end'
        : align === 'center'
          ? 'align-center'
          : align === 'justify'
            ? 'align-justify'
            : 'align-start';
    return [
      valued('font', 'toolbar.font', font),
      valued('size', 'toolbar.size', size),
      {
        ...popupItem('color', this.t('toolbar.color'), textEnabled, ICONS.color, 'color'),
        bar: text.color ?? null,
      },
      {
        ...popupItem('highlight', this.t('toolbar.highlight'), textEnabled, ICONS.highlight, 'highlight'),
        bar: text['background-color'] ?? null,
      },
      // A mark goes on selected text, or changes the one the cursor is in.
      popupItem(
        'ink',
        this.t('toolbar.ink'),
        this.adapter?.style?.setInk !== undefined &&
          textEnabled &&
          (styles.hasSelection || (styles.ink ?? null) !== null),
        ICONS.ink,
        'ink',
      ),
      popupItem('align', this.t('toolbar.align'), block !== undefined, ICONS[alignIcon], alignIcon),
      popupItem('spacing', this.t('toolbar.spacing'), block !== undefined, ICONS.spacing, 'spacing'),
      {
        id: 'clear',
        label: this.t('toolbar.clear'),
        text: null,
        icon: ICONS.clear,
        iconName: 'clear',
        disabled: !textEnabled && block === undefined,
        press: () => {
          this.adapter?.style?.clear();
          this.#done();
          this.requestUpdate();
        },
      },
    ];
  }

  async #insert(name: string): Promise<void> {
    const menu = this.menu;
    const adapter = this.adapter;
    if (menu === null || adapter === null) return;
    if (name === 'text') {
      adapter.insert('<p></p>');
      this.#done();
      return;
    }
    if (name === 'picture') await menu.insertPicture();
    else if (name === 'formula') await menu.insertFormula();
    else if (name === 'page-break') menu.insertPageBreak();
    else {
      const [tag = '', template] = name.split(':');
      await menu.add(tag, template);
    }
    this.#done();
  }

  /** The featured names this editor can insert, as buttons. */
  #featuredItems(): Item[] {
    const authoring = this.authoring;
    if (authoring === null) return [];
    const disabled = this.adapter === null;
    const items: Item[] = [];
    for (const name of this.featured) {
      if (name === 'text' || name === 'picture') {
        const label = this.t(name === 'text' ? 'insert.text' : 'insert.picture');
        items.push({
          id: `insert-${name}`,
          label,
          text: label,
          icon: name === 'text' ? ICONS.text : GLYPHS.picture,
          iconName: name === 'text' ? 'text' : 'image',
          disabled,
          data: { content: name },
          press: () => void this.#insert(name),
        });
        continue;
      }
      if (name === 'formula') {
        const label = this.t('insert.formula');
        items.push({
          id: 'insert-formula',
          label,
          text: label,
          icon: TYPE_GLYPHS.get('formula') ?? GLYPHS.inline,
          iconName: 'formula',
          disabled,
          data: { content: name },
          press: () => void this.#insert(name),
        });
        continue;
      }
      if (name === 'page-break') {
        if (this.adapter?.splitPage === undefined) continue;
        const label = this.t('insert.pageBreak');
        items.push({
          id: 'insert-page-break',
          label,
          text: label,
          icon: GLYPHS.page,
          iconName: 'files',
          disabled: this.#sheet,
          data: { content: name },
          press: () => void this.#insert(name),
        });
        continue;
      }
      const [tag = '', template] = name.split(':');
      const descriptor = authoring.descriptor(tag);
      if (descriptor === null) continue;
      const starter = template === undefined ? null : authoring.templates(tag).find((t) => t.id === template);
      if (starter === undefined) continue;
      const label = authoring.t(descriptor.manifest.messages, starter?.label ?? descriptor.label);
      const icon = starter?.icon ?? descriptor.icon;
      items.push({
        id: `insert-${name}`,
        label,
        text: label,
        icon: TYPE_GLYPHS.get(icon) ?? GLYPHS[descriptor.manifest.display as Glyph],
        iconName: icon,
        disabled: disabled || (this.#sheet && !fitsReference(descriptor.manifest)),
        data: template === undefined ? { tag } : { tag, template },
        press: () => void this.#insert(name),
      });
    }
    return items;
  }

  /**
   * The bar's groups, from `layout`: each name once, at its first place, with what the adapter can do; the view switch
   * a group of its own; groups left empty go.
   */
  #groups(): Group[] {
    const available = this.#available();
    const seen = new Set<string>();
    const groups: Group[] = [];
    let continued = false;
    const push = (items: readonly Item[], names: readonly string[], views = false) => {
      if (items.length === 0) return;
      groups.push({
        items,
        views,
        continued,
        format: names.every((name) => FORMATS.has(name)),
        inserts: names.some((name) => INSERTS.has(name)),
      });
      continued = views;
    };
    for (const group of Array.isArray(this.layout) ? this.layout : []) {
      if (!Array.isArray(group)) continue;
      continued = false;
      let items: Item[] = [];
      let names: string[] = [];
      for (const name of group as readonly string[]) {
        const found = seen.has(name) ? undefined : available.get(name);
        seen.add(name);
        if (found === undefined) continue;
        if (name === 'views') {
          push(items, names);
          push(found, [name], true);
          items = [];
          names = [];
        } else {
          items.push(...found);
          if (found.length > 0) names.push(name);
        }
      }
      push(items, names);
    }
    return groups;
  }

  /** What the bar can show, by name of the layout: none where the adapter has no capability for it. */
  #available(): ReadonlyMap<string, readonly Item[]> {
    const adapter = this.adapter;
    const authoring = this.authoring;
    const state = this.#state;
    const available = new Map<string, readonly Item[]>();
    const add = (...items: Item[]) => {
      for (const item of items) available.set(item.id, [item]);
    };
    const formatItem = (format: Toggle, popup?: Popup): Item => ({
      id: format,
      label: this.t(`toolbar.${format}`),
      text: null,
      icon: ICONS[format],
      iconName: format,
      pressed: state.active.includes(format),
      disabled: !state.enabled.includes(format),
      ...(popup === undefined ? {} : { popup }),
      press: () => {
        if (popup !== undefined) void this.#open(popup);
        else this.#format(format);
      },
    });
    if (adapter?.format !== undefined && adapter.formatState !== undefined) {
      const current = STYLES.find((style) => state.active.includes(style));
      // The named style on what the menu would change says more than the tag.
      const named = this.#namedNow();
      const rule = named === null ? undefined : adapter.style?.rules().find((one) => one.name === named);
      const styleName = rule?.label ?? rule?.name ?? this.t(`toolbar.${current ?? 'paragraph'}`);
      add(
        {
          id: 'style',
          label: this.t('toolbar.style', { style: styleName }),
          text: styleName,
          icon: ICONS.chevron,
          iconName: 'chevron',
          menu: true,
          // A selected picture or component has no text style, but its style form is in this menu.
          disabled:
            !STYLES.some((one) => state.enabled.includes(one)) && (this.#styles?.targets.length ?? 0) === 0,
          popup: 'style',
          press: () => void this.#open('style'),
        },
        ...MARKS.map((mark) => formatItem(mark)),
        formatItem('link', 'link'),
        ...LISTS.map((list) => formatItem(list)),
        ...this.#styleItems(),
      );
    }
    const menu = (popup: InsertMenu, icon: 'add' | 'templates' | 'layouts'): Item => ({
      id: popup,
      label: this.t(`toolbar.${popup}`),
      text: this.t(`toolbar.${popup}`),
      icon: ICONS[icon],
      iconName: icon,
      disabled: adapter === null,
      popup,
      press: () => {
        if (this.#popup === popup) this.#close(true);
        else void this.#open(popup);
      },
    });
    available.set('featured', this.#featuredItems());
    add(menu('elements', 'add'));
    if (authoring?.descriptors.some((d) => (d.templates ?? []).length > 0) === true)
      add(menu('templates', 'templates'));
    // Layouts are styles: a host without the style API has none to insert.
    if (adapter?.style !== undefined) add(menu('layouts', 'layouts'));
    if (adapter?.wrap !== undefined && authoring !== null) {
      available.set(
        'wraps',
        authoring.descriptors
          .filter((d) => d.wrap !== undefined)
          .map((d) => {
            const label = authoring.t(d.manifest.messages, d.wrap?.label ?? '');
            return {
              id: `wrap-${d.manifest.tag}`,
              label,
              text: label,
              icon: ICONS.wrap,
              iconName: 'wrap',
              disabled: this.#sheet && !fitsReference(d.manifest),
              data: { wrap: d.manifest.tag },
              press: () => {
                this.adapter?.wrap?.(d.manifest.tag);
                this.#done();
              },
            };
          }),
      );
    }
    // A switch needs two views at least.
    if (this.views.length > 1) {
      available.set(
        'views',
        this.views.map((view) => ({
          id: `view-${view.name}`,
          label: view.label,
          text: view.label,
          icon: null,
          iconName: '',
          checked: view.name === this.view,
          ...(view.description === undefined ? {} : { description: view.description }),
          press: () => {
            if (view.name === this.view) return;
            const detail = { view: view.name };
            this.dispatchEvent(new CustomEvent(VIEW_PICKED, { detail, bubbles: true, composed: true }));
          },
        })),
      );
    }
    if (adapter?.undo !== undefined && adapter.redo !== undefined) {
      const history = (name: 'undo' | 'redo'): Item => ({
        id: name,
        label: this.t(`toolbar.${name}`),
        text: null,
        icon: ICONS[name],
        iconName: name,
        disabled: !state[name],
        press: () => {
          if (!state[name]) return;
          adapter[name]?.();
          this.#done();
        },
      });
      add(history('undo'), history('redo'));
    }
    return available;
  }

  /** The bar's own button an event came from: never a host's element in a slot, nor one of its ancestors. */
  #buttonOf(event: Event): HTMLElement | null {
    const button = (event.target as HTMLElement).closest<HTMLElement>('[data-item]');
    return button !== null && button.getRootNode() === this.renderRoot ? button : null;
  }

  #keydown(event: KeyboardEvent): void {
    const target = this.#buttonOf(event);
    if (target === null) return;
    const index = Number(target.dataset.item);
    const item = this.#items[index];
    const menu = item?.popup === 'style' || STYLE_POPUPS.has(item?.popup ?? '');
    if (menu && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
      event.preventDefault();
      if (item?.disabled !== true && item?.popup !== undefined) void this.#open(item.popup);
      return;
    }
    this.#roving.keydown(event, index);
  }

  #button(item: Item, index: number): TemplateResult {
    const unavailable = item.disabled === true;
    // The parts: every button, and each by its name; an icon-only one is also an `icon-button`, and an option of the
    // view switch a `view`.
    const kind =
      item.checked !== undefined ? 'button view' : item.text === null ? 'button icon-button' : 'button';
    const part = `${kind} ${partOf(item.id)}`;
    return html`<button
      type="button"
      part=${part}
      class=${item.text === null ? 'icon-only' : 'labelled'}
      data-item=${index}
      data-id=${item.id}
      data-tag=${item.data?.tag ?? nothing}
      data-template=${item.data?.template ?? nothing}
      data-content=${item.data?.content ?? nothing}
      data-popup=${item.popup ?? nothing}
      tabindex=${this.#roving.tabIndex(index)}
      aria-label=${item.text === null || item.menu === true ? item.label : nothing}
      title=${item.description ?? (item.text === null ? item.label : nothing)}
      aria-pressed=${item.pressed === undefined ? nothing : String(item.pressed)}
      role=${item.checked === undefined ? nothing : 'radio'}
      aria-checked=${item.checked === undefined ? nothing : String(item.checked)}
      aria-disabled=${unavailable ? 'true' : nothing}
      aria-haspopup=${
        item.popup === undefined
          ? nothing
          : item.popup === 'style' ||
              item.menu === true ||
              item.popup === 'align' ||
              item.popup === 'spacing' ||
              item.popup === 'ink'
            ? 'menu'
            : 'dialog'
      }
      aria-expanded=${item.popup === undefined ? nothing : String(this.#popup === item.popup)}
      aria-controls=${item.popup === undefined ? nothing : popoverOf(item.popup)}
      @click=${() => {
        this.#roving.focus(index);
        if (!unavailable) item.press();
      }}
    >
      ${
        item.menu === true
          ? html`<span class="value">${item.text}</span>
            <svg class="icon chevron" part="icon icon-chevron" viewBox="0 0 20 20" aria-hidden="true" focusable="false">${item.icon}</svg>`
          : html`${item.icon === null ? nothing : html`<svg class="icon" part="icon icon-${item.iconName}" data-icon=${item.iconName} viewBox="0 0 20 20" aria-hidden="true" focusable="false">${item.icon}</svg>`}
            ${item.text === null ? nothing : html`<span>${item.text}</span>`}${
              item.bar === undefined || item.bar === null
                ? nothing
                : html`<span class="color-mark" data-color=${item.bar}></span>`
            }`
      }
    </button>`;
  }

  /** The arrows, Home and End along a menu's buttons; Tab goes on (Escape: `#escape`). */
  #menuKeydown = (event: KeyboardEvent): void => {
    const buttons = [...(event.currentTarget as HTMLElement).querySelectorAll<HTMLElement>('button')];
    const at = buttons.indexOf(event.target as HTMLElement);
    const step = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0;
    if (step !== 0) {
      event.preventDefault();
      buttons[(at + step + buttons.length) % buttons.length]?.focus();
    } else if (event.key === 'Home' || event.key === 'End') {
      event.preventDefault();
      buttons[event.key === 'Home' ? 0 : buttons.length - 1]?.focus();
    } else if (event.key === 'Tab') this.#close(false);
  };

  /**
   * The rest of the style menu: the document's named styles, the ready styles it does not have yet, then the forms of
   * what the cursor is in.
   */
  #styleMenuMore(): TemplateResult | typeof nothing {
    const styles = this.#styles;
    if (styles === null) return nothing;
    const named = this.adapter?.style?.rules().filter((rule) => rule.name !== undefined) ?? [];
    const own = new Set(named.map((rule) => rule.name));
    const ready = (this.authoring?.styles ?? []).filter((preset) => !own.has(preset.name));
    const targets: readonly EditorStyleTarget[] = styles.targets;
    const group = (label: string, items: readonly TemplateResult[]) => html`<hr />
      <div class="menu-section" role="group" aria-label=${label}>
        <div class="menu-group" aria-hidden="true">${label}</div>
        ${items}
      </div>`;
    return html`${
      named.length === 0
        ? nothing
        : group(
            this.t('toolbar.myStyles'),
            named.map((rule) => {
              const name = rule.name ?? '';
              const box = this.#isBox(name);
              const none = this.#namedTarget(box) === null;
              return html`<button
                type="button"
                role="menuitemradio"
                tabindex="-1"
                data-named=${name}
                aria-checked=${String(this.#namedNow(box) === name)}
                aria-disabled=${none ? 'true' : nothing}
                @click=${() => {
                  if (!none) this.#setNamed(name);
                }}
              >
                ${rule.label ?? name}
              </button>`;
            }),
          )
    }
      ${
        ready.length === 0
          ? nothing
          : group(
              this.t('toolbar.readyStyles'),
              ready.map(({ name, label, style, text }) => {
                const none = this.#namedTarget(text !== true) === null;
                return html`<button
                  type="button"
                  role="menuitem"
                  tabindex="-1"
                  data-ready=${name}
                  aria-disabled=${none ? 'true' : nothing}
                  @click=${() => {
                    // Its label as the author reads it now: from here on it is a style of this exercise.
                    if (!none) this.#setNamed(name, { name, label, style });
                  }}
                >
                  ${label}
                </button>`;
              }),
            )
      }
      <hr />
      ${targets.map(
        (target) => html`<button
          type="button"
          role="menuitem"
          tabindex="-1"
          data-style-target=${target.kind}
          @click=${() => void this.openStyle(target.kind)}
        >
          ${this.t('style.target.more', { target: this.t(targetMessage(target.kind, targets)) })}
        </button>`,
      )}
      <button
        type="button"
        role="menuitem"
        tabindex="-1"
        data-style-target="rules"
        @click=${() => void this.openStyle('rules')}
      >
        ${this.t('style.rules.open')}
      </button>`;
  }

  /** The open popup of the style controls, from its module. */
  #stylePopup(): TemplateResult | typeof nothing {
    const module = this.#stylePopupsModule;
    const popup = this.#popup;
    const styles = this.#styles;
    if (module === null || styles === null || (popup !== 'panel' && !STYLE_POPUPS.has(popup ?? '')))
      return nothing;
    return module.stylePopup({
      popup: popup === 'panel' ? { panel: this.#panel } : (popup as StylePopup),
      styles,
      fonts: this.authoring?.fonts ?? [],
      colorError: this.#colorError,
      authoring: this.authoring,
      adapter: this.adapter,
      t: (key, params) => this.t(key, params),
      setText: (changes) => this.#setText(changes),
      setBlock: (changes) => this.#setBlock(changes),
      refuseColor: () => {
        this.#colorError = true;
        this.requestUpdate();
      },
      close: (back) => this.#close(back),
      menuKeydown: this.#menuKeydown,
    });
  }

  #styleMenu(): TemplateResult {
    const state = this.#state;
    const choose = (style: EditorFormat) => {
      this.#close(false);
      if (!state.active.includes(style) || style === 'paragraph') this.#format(style);
      else this.#done();
    };
    return html`<div
      id="style"
      class="menu"
      popover="manual"
      role="menu"
      aria-label=${this.t('toolbar.style', { style: this.t(`toolbar.${STYLES.find((s) => state.active.includes(s)) ?? 'paragraph'}`) })}
      part="style-menu"
      @keydown=${this.#menuKeydown}
    >
      ${STYLES.map(
        (style) => html`<button
          type="button"
          role="menuitemradio"
          tabindex="-1"
          data-format=${style}
          aria-checked=${String(state.active.includes(style))}
          aria-disabled=${state.enabled.includes(style) ? nothing : 'true'}
          @click=${() => choose(style)}
        >
          ${this.t(`toolbar.${style}`)}
        </button>`,
      )}
      ${this.#styleMenuMore()}
    </div>`;
  }

  #linkPopup(): TemplateResult {
    const state = this.#state;
    const apply = () => {
      const input = this.renderRoot.querySelector<HTMLInputElement>('#link-address');
      const href = input?.value.trim() ?? '';
      if (href === '') {
        this.#close(false);
        this.#format('link');
        return;
      }
      if (this.authoring?.urlPolicy(href, { tag: 'a', attribute: 'href' }) !== true) {
        this.#linkError = true;
        this.requestUpdate();
        input?.focus();
        return;
      }
      this.#close(false);
      this.#format('link', href);
    };
    return html`<div
      id="link"
      class="link"
      popover="manual"
      role="dialog"
      aria-label=${this.t('toolbar.link')}
      part="link"
      @keydown=${(event: KeyboardEvent) => {
        if (event.key === 'Enter' && (event.target as HTMLElement).localName === 'input') {
          event.preventDefault();
          apply();
        }
      }}
    >
      <label for="link-address">${this.t('toolbar.link.address')}</label>
      <input
        id="link-address"
        type="url"
        inputmode="url"
        .value=${this.#popup === 'link' ? (state.href ?? '') : ''}
        aria-invalid=${this.#linkError ? 'true' : nothing}
        aria-describedby=${this.#linkError ? 'link-error' : nothing}
      />
      <div role="alert">${this.#linkError ? html`<p class="error" id="link-error">${this.t('toolbar.link.blocked')}</p>` : nothing}</div>
      <div class="buttons">
        <button type="button" class="primary" @click=${apply}>${this.t('toolbar.link.apply')}</button>
        ${
          state.href === null
            ? nothing
            : html`<button
              type="button"
              @click=${() => {
                this.#close(false);
                this.#format('link');
              }}
            >
              ${this.t('toolbar.link.remove')}
            </button>`
        }
      </div>
    </div>`;
  }

  #insertPopup(): TemplateResult {
    const authoring = this.authoring;
    return html`<div
      id="insert"
      class="insert"
      popover="manual"
      role="dialog"
      aria-label=${this.t(`toolbar.${this.#menu}`)}
      part="insert"
      @focusout=${(event: FocusEvent) => {
        const next = event.relatedTarget as Node | null;
        if (next !== null && !(event.currentTarget as HTMLElement).contains(next)) this.#close(false);
      }}
      @astl-inserted=${() => {
        this.#close(false);
        this.#done();
      }}
    >
      <div class="search">
        <input
          type="search"
          aria-label=${this.t('toolbar.search')}
          placeholder=${this.t('toolbar.search')}
          .value=${this.#query}
          @input=${(event: Event) => {
            this.#query = (event.target as HTMLInputElement).value;
            this.requestUpdate();
          }}
          @keydown=${(event: KeyboardEvent) => {
            if (event.key !== 'Enter') return;
            event.preventDefault();
            const first = this.menu?.renderRoot.querySelector<HTMLButtonElement>(
              'button.insert:not(:disabled)',
            );
            first?.click();
          }}
        />
      </div>
      <astl-insert-menu
        part="menu"
        .authoring=${authoring}
        .adapter=${this.adapter}
        .filter=${this.#query}
        .groups=${MENU_GROUPS[this.#menu]}
      ></astl-insert-menu>
    </div>`;
  }

  protected override render(): TemplateResult | typeof nothing {
    if (this.authoring === null) return nothing;
    const { lang, dir } = this.ui;
    // Out of the editing view (the first), only the switch works.
    const away = this.views.length > 0 && this.view !== this.views[0]?.name;
    const groups = this.#groups().map((group) =>
      away
        ? {
            ...group,
            items: group.items.map((item) =>
              item.checked === undefined ? { ...item, disabled: true } : item,
            ),
          }
        : group,
    );
    this.#items = groups.flatMap((group) => group.items);
    let index = 0;
    const last = groups.length - 1;
    const group = (g: Group, at: number) => {
      const history = g.items.every((item) => item.id === 'undo' || item.id === 'redo');
      // Undo and redo at the end of the bar go to the end of their row, as in a word processor.
      const name = `group${g.inserts ? ' inserts' : ''}${g.views ? ' views' : ''}${history ? ` history${at === last ? ' end' : ''}` : ''}`;
      return html`<div class=${name} role=${g.views ? 'radiogroup' : 'presentation'}
        part=${g.views ? 'views' : nothing}
        aria-label=${g.views ? this.t('toolbar.view') : nothing}>
        ${at === 0 || g.views || g.continued ? nothing : html`<span class="separator" part="separator" aria-hidden="true"></span>`}
        ${g.items.map((item) => this.#button(item, index++))}
      </div>`;
    };
    // Runs of groups of formats alone, and of the others: on a phone a run of formats scrolls in a row (barStyles).
    const runs: { readonly format: boolean; readonly groups: Group[]; readonly start: number }[] = [];
    groups.forEach((g, at) => {
      const run = runs.at(-1);
      if (run?.format === g.format) run.groups.push(g);
      else runs.push({ format: g.format, groups: [g], start: at });
    });
    const host = (name: 'start' | 'end') =>
      html`<div class="host" ?hidden=${!this.#slotted[name]}><slot name=${name} @slotchange=${this.#slotChange}></slot></div>`;
    // Beside a run of actions, the host's elements wrap with it on a phone, rather than taking a row of their own.
    const first = runs[0]?.format === false;
    const final = runs.at(-1)?.format === false;
    // The picture dialog is outside the popovers: a picture asked for from a menu or a featured button shows while
    // they are closed.
    return html`<div
        class="bar"
        part="toolbar"
        role="toolbar"
        aria-label=${this.t('toolbar.label')}
        lang=${lang}
        dir=${dir}
        @mousedown=${(event: MouseEvent) => {
          // A press keeps the editor's focus and selection; the host's elements in the slots are the host's.
          if (this.#buttonOf(event) !== null) event.preventDefault();
        }}
        @keydown=${(event: KeyboardEvent) => this.#keydown(event)}
      >
        ${first ? nothing : host('start')}${runs.map(
          (run, at) =>
            html`<div class=${run.format ? 'formats' : 'actions'}>${at === 0 && first ? host('start') : nothing}${run.groups.map((g, i) => group(g, run.start + i))}${at === runs.length - 1 && final ? host('end') : nothing}</div>`,
        )}${final ? nothing : host('end')}
      </div>
      <div lang=${lang} dir=${dir}>
        ${this.#styleMenu()} ${this.#linkPopup()} ${this.#insertPopup()} ${this.#stylePopup()}
      </div>
      <astl-picture-dialog .authoring=${this.authoring}></astl-picture-dialog>
      <astl-formula-dialog .authoring=${this.authoring}></astl-formula-dialog>
      <astl-figure-dialog .authoring=${this.authoring}></astl-figure-dialog>`;
  }

  protected override updated(changed: PropertyValues<this>): void {
    super.updated(changed);
    const menu = this.menu;
    if (menu !== null) {
      menu.dialog = this.renderRoot.querySelector('astl-picture-dialog');
      menu.formulaDialog = this.renderRoot.querySelector('astl-formula-dialog');
      menu.figureDialog = this.renderRoot.querySelector('astl-figure-dialog');
    }
    // Through the CSSOM: a strict Content Security Policy blocks a style attribute, which Lit's styleMap writes on its
    // first render.
    for (const mark of this.renderRoot.querySelectorAll<HTMLElement>('.color-mark')) {
      mark.style.background = mark.dataset.color ?? '';
    }
    for (const choice of this.renderRoot.querySelectorAll<HTMLElement>('[data-font]')) {
      choice.style.fontFamily = choice.dataset.font ?? '';
    }
    // Popups stay where their buttons are while the page scrolls or the bar wraps.
    this.#replace();
    // A label's width changes with the cursor (the text style, the font): the view switch may wrap without a resize.
    this.#placeViews();
  }

  /**
   * Marks the view switch `wrapped` while it starts a row (`barStyles`): below the button before it. Once a frame,
   * before the frame paints. Measured with the margin a switch after another group takes, so the bar breaks its rows
   * where it would without the mark, whatever the mark was before.
   */
  #placeViews = (): void => {
    if (this.#placing !== 0) return;
    this.#placing = requestAnimationFrame(() => {
      this.#placing = 0;
      const views = this.renderRoot.querySelector<HTMLElement>('.bar .views');
      if (views === null) return;
      views.classList.remove('wrapped');
      const items = [...this.renderRoot.querySelectorAll('.bar [data-item]')];
      const before = items[items.indexOf(views.querySelector('[data-item]') as Element) - 1];
      // A row apart, there is at least the bar's row gap between them; a toolbar out of sight measures 0 for both.
      if (before !== undefined && views.getBoundingClientRect().top > before.getBoundingClientRect().bottom)
        views.classList.add('wrapped');
    });
  };

  /** Places the open popup again: its button moved, or the viewport changed (a turned phone). */
  #replace = (): void => {
    if (this.#popup === null) return;
    const element = this.renderRoot.querySelector<HTMLElement>(`#${popoverOf(this.#popup)}`);
    const opener = this.renderRoot.querySelector<HTMLElement>(`[data-popup="${openerOf(this.#popup)}"]`);
    if (element !== null && opener !== null && element.matches(':popover-open')) this.#place(element, opener);
  };
}

declare global {
  interface HTMLElementTagNameMap {
    'astl-toolbar': AstlToolbar;
  }
}
