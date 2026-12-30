/**
 * `<astl-editor>`: the authoring kit (toolbar, inspector, issues, preview) around an editing surface. The surface is
 * TipTap by default, imported on demand; any other editor plugs in through `adapter` and a `slot="surface"` child, and
 * then TipTap is never loaded.
 */
import {
  type AttemptPolicy,
  type ComponentDefinition,
  type ComponentManifest,
  directionOf,
  type EditorAdapter,
  type EditorDescriptor,
  type Engine,
  type GroundColors,
  type Issue,
  LATEX_TAG,
  type LatexConverter,
  type MessageCatalog,
  type MessageParams,
  type NormalisationProfile,
  negotiateLocale,
  PRACTICE_POLICY,
  type SlotKind,
  type StyleTemplate,
  type UrlPolicy,
} from '@astl/core';
import {
  type AstlFigureDialog,
  type AstlFormulaDialog,
  type AstlInspector,
  type AstlIssues,
  type AstlPictureDialog,
  type AstlPreview,
  type AstlToolbar,
  type Authoring,
  createAuthoring,
  DEFAULT_FONTS,
  DEFAULT_STYLES,
  DEFAULT_TOOLBAR_LAYOUT,
  EDITOR_NAMESPACE,
  type EditorFont,
  type EditorStylePreset,
  editorMessages,
  type FigureRequest,
  type FormulaRequest,
  HELP_OPEN,
  type HelpOpen,
  type HelpPart,
  loadFigureDialog,
  loadFormulaDialog,
  type MathNotation,
  type Outline,
  type PickPicture,
  type ToolbarLayout,
  type ToolbarView,
  toolbarButtonParts,
  type UploadAsset,
} from '@astl/editor';
import { createEngine } from '@astl/engine';
import type { ElementEntry, FieldLook, FileStore, HintPosition, PageNav } from '@astl/player';
import { type ThemeSetting, tokens, tokensCss } from '@astl/tokens';
import {
  type CSSResult,
  type CSSResultGroup,
  css,
  html,
  LitElement,
  nothing,
  type PropertyDeclarations,
  type PropertyValues,
  type TemplateResult,
  unsafeCSS,
} from 'lit';
import { keyed } from 'lit/directives/keyed.js';
import type { SurfaceChange } from './blocks.js';
import type { DefineEditorOptions, EditorHostView } from './define.js';
import { PAGE_ACTIONS, type PageAction, pageActionsOf } from './page-actions.js';
import type { Surface } from './surface.js';

/**
 * Every token as `inherit` on `selector`, for elements that redeclare the tokens on their own `:host` (the kit
 * elements): a rule from the outer tree wins over `:host`, so tokens set on `<astl-editor>` reach them. The kit's
 * preview forwards them to its player the same way.
 */
function inheritTokens(selector: string): CSSResult {
  const names = [tokens.scale, tokens.themes.light, tokens.themeScale.light].flatMap(Object.keys);
  const lines = ['color-scheme: inherit;', ...names.map((name) => `--astl-${name}: inherit;`)];
  return unsafeCSS(`${selector} {\n${lines.join('\n')}\n}`);
}

/**
 * The shadow root of `<astl-editor>`: tokens, the toolbar over the surface beside the kit, everything in one column
 * when narrow. The surface's own stylesheet comes with the surface (`styles.ts`).
 */
const editorStyles: CSSResultGroup = [
  // Tokens sit on :host so host pages can override any --astl-* property on <astl-editor> itself.
  unsafeCSS(tokensCss(':host')),
  inheritTokens(
    'astl-toolbar, astl-inspector, astl-issues, astl-preview, astl-picture-dialog, astl-formula-dialog, astl-figure-dialog',
  ),
  css`
    :host {
      display: block;
      container-type: inline-size;
      color: var(--astl-ink);
      font-family: var(--astl-font-body);
      font-size: var(--astl-size-ui);
      line-height: 1.4;
    }
    :host([hidden]) {
      display: none;
    }
  `,
  // The bands are a column of flex items, not a grid: the spec makes a grid item's containing block its grid area,
  // which may hold a host's sticky toolbar (`::part(toolbar)`) to its own row; a flex item's is the whole column.
  css`
    .layout {
      display: flex;
      flex-direction: column;
      gap: var(--astl-editor-layout-gap, var(--astl-space-4));
    }
    .work {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      align-items: start;
      gap: var(--astl-space-4);
    }
    .surface,
    .side,
    .start,
    .end {
      display: flex;
      flex-direction: column;
      gap: var(--astl-space-4);
      min-inline-size: 0;
    }
    .surface {
      position: relative;
    }
    .status {
      margin: 0;
      padding: var(--astl-space-4);
      border: var(--astl-outline-width) solid var(--astl-line);
      border-radius: var(--astl-radius-l);
      background: var(--astl-surface);
      color: var(--astl-ink-muted);
    }
  `,
  // The host's elements take their column's width; those in the toolbar's ends keep their own, as items of its bar.
  css`
    ::slotted(:not([slot='toolbar-start'], [slot='toolbar-end'])) {
      box-sizing: border-box;
      inline-size: 100%;
      max-inline-size: 100%;
    }
  `,
  // The side column and the host's columns in another view, and a host column with nothing slotted: out of the way (the
  // grid keeps no track and no gap for them). The notice line with nothing to say: out of sight, but still in the
  // accessibility tree, so its next message is announced.
  css`
    .side[hidden],
    .start[hidden],
    .end[hidden] {
      display: none;
    }
    .status.idle {
      position: absolute;
      inline-size: 1px;
      block-size: 1px;
      padding: 0;
      border: 0;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }
  `,
  // The status line under the toolbar: the counts in mono, then whether it is ready to share (in words, never the
  // colour alone).
  css`
    .status-line {
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      gap: 0 var(--astl-space-3);
      margin: 0;
      color: var(--astl-ink-muted);
      font-size: var(--astl-size-small);
    }
    .counts {
      font-family: var(--astl-font-mono);
    }
    .counts span + span::before {
      content: '\\00b7' / '';
      margin-inline: var(--astl-space-1);
    }
    .ready {
      color: var(--astl-success);
      font-weight: 600;
    }
    .error {
      color: var(--astl-danger);
    }
  `,
  // Wide: one row, between the toolbar and the preview: the host's `start` column, the surface, the side column (3:2 with
  // the surface, at least 18rem), the host's `end` column. A row, not a grid, so a column that is not there takes no
  // track and no gap. The side column and the host's columns stay in view while the content scrolls, within the work
  // row only (never over the preview), each scrolling on its own when taller than the window. In a page that enlarges
  // itself with `zoom` 100dvh is taller than the window by as much, so it is divided by the zoom (`#measureToolbar`).
  css`
    @container (min-inline-size: 48rem) {
      .work {
        display: flex;
      }
      .surface {
        flex: 3 1 0;
      }
      .side {
        flex: 2 1 0;
        min-inline-size: 18rem;
      }
      .start,
      .end {
        flex: none;
      }
      .side,
      .start,
      .end {
        position: sticky;
        inset-block-start: var(--astl-editor-sticky-top, var(--astl-space-4));
        max-block-size: calc(
          100dvh / var(--astl-zoom, 1) - var(--astl-editor-sticky-top, var(--astl-space-4)) - var(--astl-space-4)
        );
        overflow-y: auto;
        padding: var(--astl-editor-focus-width, 2px);
        margin: calc(-1 * var(--astl-editor-focus-width, 2px));
      }
    }
  `,
];

/** What `defineEditor` registered: shared by every `<astl-editor>` of this module instance. */
interface Registered {
  readonly components: ReadonlyMap<string, ComponentDefinition>;
  readonly editors: ReadonlyMap<string, EditorDescriptor>;
  readonly elements: ReadonlyMap<string, ElementEntry>;
  readonly styleTemplates: ReadonlyMap<string, StyleTemplate>;
  readonly slotKinds: ReadonlyMap<string, SlotKind>;
  readonly catalogs: readonly MessageCatalog[];
  readonly profile: Partial<NormalisationProfile>;
  readonly urlPolicy: UrlPolicy | null;
  readonly groundColors: GroundColors | null;
  /** The LaTeX converter (`DefineEditorOptions.latex`). */
  readonly latex: LatexConverter | null;
  readonly uploadAsset: UploadAsset | null;
  readonly pickPicture: PickPicture | null;
  /** The notation of formulas the formula dialog writes (`DefineEditorOptions.mathNotation`). */
  readonly mathNotation: MathNotation;
  /** The style controls' fonts (`DefineEditorOptions.fonts`). */
  readonly fonts: readonly EditorFont[];
  /** The ready styles (`DefineEditorOptions.styles`). */
  readonly styles: readonly EditorStylePreset[];
  /** The toolbar's featured inserts (`DefineEditorOptions.featured`). */
  readonly featured: readonly string[];
  /** The host's views (`DefineEditorOptions.views`). */
  readonly views: readonly EditorHostView[];
  /** The toolbar's items and their order (`DefineEditorOptions.toolbarLayout`). */
  readonly toolbarLayout: ToolbarLayout;
  /** The buttons of the page heads (`DefineEditorOptions.pageActions`). */
  readonly pageActions: readonly PageAction[];
  /** The insert menus' catalogs (`DefineEditorOptions.menuMessages`). */
  readonly menuMessages: (() => Promise<readonly MessageCatalog[]>) | null;
  /** The engine of every registered component, for editors without a `components` list. */
  readonly engine: Engine;
  /** Bumped on every registration. */
  readonly version: number;
}

/** The tag of a preview element: the one place that reads the shape of `elements`. */
const elementTag = (element: ElementEntry): string =>
  'load' in element ? element.tag : element.manifest.tag;

let secret: string | null = null;

/**
 * The preview compiles in the browser, so its secret only keeps preview ids apart from published ones: a random one
 * per page, never a known value.
 */
function previewSecret(): string {
  secret ??= Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) =>
    b.toString(16).padStart(2, '0'),
  ).join('');
  return secret;
}

type Lists = Omit<Registered, 'engine' | 'version'>;

function engineOf(lists: Lists, components: readonly ComponentDefinition[]): Engine {
  return createEngine({
    components,
    secret: previewSecret(),
    slotKinds: [...lists.slotKinds.values()],
    profile: lists.profile,
    catalogs: lists.catalogs,
    styleTemplates: [...lists.styleTemplates.values()],
    ...(lists.urlPolicy === null ? {} : { urlPolicy: lists.urlPolicy }),
    ...(lists.groundColors === null ? {} : { groundColors: lists.groundColors }),
    ...(lists.latex === null ? {} : { latex: lists.latex }),
  });
}

const EMPTY: Lists = {
  components: new Map(),
  editors: new Map(),
  elements: new Map(),
  styleTemplates: new Map(),
  slotKinds: new Map(),
  catalogs: [],
  profile: {},
  urlPolicy: null,
  groundColors: null,
  latex: null,
  uploadAsset: null,
  pickPicture: null,
  mathNotation: 'both',
  fonts: DEFAULT_FONTS,
  styles: DEFAULT_STYLES,
  featured: [],
  views: [],
  toolbarLayout: DEFAULT_TOOLBAR_LAYOUT,
  pageActions: PAGE_ACTIONS,
  menuMessages: null,
};

let registered: Registered | null = null;

/** Without `defineEditor` (the class defined by hand): nothing registered. */
function current(): Registered {
  registered ??= { ...EMPTY, engine: engineOf(EMPTY, []), version: 0 };
  return registered;
}

/** Connected editors: a registration re-renders them. */
const connected = new Set<AstlEditor>();

/** `items` added by key: the same object again is skipped, another object under a taken key throws. */
function added<T>(
  into: ReadonlyMap<string, T>,
  items: readonly T[] | undefined,
  key: (item: T) => string,
  what: string,
): ReadonlyMap<string, T> {
  const out = new Map(into);
  for (const item of items ?? []) {
    const name = key(item);
    const taken = out.get(name);
    if (taken !== undefined && taken !== item) throw new Error(`${what} ${name} is already registered`);
    out.set(name, item);
  }
  return out;
}

/** Adds to what every `<astl-editor>` offers (`defineEditor`). Checks everything before anything changes. */
export function register(options: DefineEditorOptions): void {
  const before = registered ?? { ...EMPTY, version: 0 };
  const tag = (item: { readonly manifest: ComponentManifest }) => item.manifest.tag;
  const lists: Lists = {
    components: added(before.components, options.components, tag, 'Component'),
    editors: added(before.editors, options.editors, tag, 'Editor descriptor'),
    elements: added(before.elements, options.elements, elementTag, 'Preview element'),
    styleTemplates: added(before.styleTemplates, options.styleTemplates, (t) => t.name, 'Style template'),
    slotKinds: added(before.slotKinds, options.slotKinds, (k) => k.kind, 'Slot kind'),
    catalogs: [...new Set([...before.catalogs, ...(options.catalogs ?? [])])],
    profile: { ...before.profile, ...options.profile },
    urlPolicy: options.urlPolicy ?? before.urlPolicy,
    groundColors: options.groundColors ?? before.groundColors,
    latex: options.latex ?? before.latex,
    uploadAsset: options.uploadAsset ?? before.uploadAsset,
    pickPicture: options.pickPicture ?? before.pickPicture,
    mathNotation: options.mathNotation ?? before.mathNotation,
    fonts: options.fonts ?? before.fonts,
    styles: options.styles ?? before.styles,
    featured: options.featured ?? before.featured,
    views: options.views ?? before.views,
    toolbarLayout: options.toolbarLayout ?? before.toolbarLayout,
    pageActions: options.pageActions ?? before.pageActions,
    menuMessages: options.menuMessages ?? before.menuMessages,
  };
  // Nothing new (the same objects again): connected editors keep their surface, cursor and undo history.
  const maps = ['components', 'editors', 'elements', 'styleTemplates', 'slotKinds'] as const;
  const profile = (p: Lists['profile']) => JSON.stringify(Object.entries(p).sort());
  const sameKit =
    registered !== null &&
    maps.every((list) => lists[list].size === before[list].size) &&
    lists.catalogs.length === before.catalogs.length &&
    lists.urlPolicy === before.urlPolicy &&
    JSON.stringify(lists.groundColors) === JSON.stringify(before.groundColors) &&
    lists.latex === before.latex &&
    lists.uploadAsset === before.uploadAsset &&
    lists.pickPicture === before.pickPicture &&
    lists.mathNotation === before.mathNotation &&
    lists.menuMessages === before.menuMessages &&
    JSON.stringify(lists.fonts) === JSON.stringify(before.fonts) &&
    JSON.stringify(lists.styles) === JSON.stringify(before.styles) &&
    profile(lists.profile) === profile(before.profile);
  // Only the toolbar's and the page heads' layout changed: the same authoring, so the editors keep their surfaces.
  if (registered !== null && sameKit) {
    const layout = (r: Lists) => JSON.stringify([r.featured, r.views, r.toolbarLayout, r.pageActions]);
    if (layout(lists) === layout(before)) return;
    registered = { ...registered, ...lists };
    for (const editor of connected) editor.requestUpdate();
    return;
  }
  // The engine and the kit check definitions and descriptors now, not when an editor first renders.
  const engine = engineOf(lists, [...lists.components.values()]);
  createAuthoring({
    engine,
    descriptors: [...lists.editors.values()],
    locale: 'en',
    fonts: lists.fonts,
    styles: lists.styles,
  });
  registered = { ...lists, engine, version: before.version + 1 };
  for (const editor of connected) editor.requestUpdate();
}

/** The authoring of one editor: every registered type, or those `allowed` names. */
function authoringFor(r: Registered, locale: string, allowed: readonly string[] | null): Authoring {
  const keep = <T>(items: ReadonlyMap<string, T>) =>
    [...items.entries()].filter(([tag]) => allowed === null || allowed.includes(tag)).map(([, item]) => item);
  return createAuthoring({
    engine: allowed === null ? r.engine : engineOf(r, keep(r.components)),
    descriptors: keep(r.editors),
    elements: keep(r.elements),
    locale,
    catalogs: r.catalogs,
    styleTemplates: [...r.styleTemplates.values()],
    fonts: r.fonts,
    styles: r.styles,
    mathNotation: r.mathNotation,
    ...(r.urlPolicy === null ? {} : { urlPolicy: r.urlPolicy }),
    ...(r.uploadAsset === null ? {} : { uploadAsset: r.uploadAsset }),
    ...(r.pickPicture === null ? {} : { pickPicture: r.pickPicture }),
    ...(r.menuMessages === null ? {} : { menuMessages: r.menuMessages }),
  });
}

const THEMES: readonly ThemeSetting[] = ['light', 'dark', 'hc', 'auto'];

/** A message of the status line: a key of the kit's namespace and its parameters. */
interface Notice {
  readonly key: string;
  readonly params?: MessageParams;
}
const CHANGE = 'astl-editor-change';
const READY = 'astl-editor-ready';
const VIEW = 'astl-editor-view';
/** The toolbar's block size in px, kept on the element for a host's layout (a sticky toolbar, columns under it). */
const TOOLBAR_SIZE = '--astl-editor-toolbar-block-size';

/** The views of every editor: the surface, and the source as HTML (not for a surface that is the source already). */
const OWN_VIEWS: readonly string[] = ['visual', 'source'];

/** The status line counts this long after the last change, as the issues list does. */
const COUNT_DELAY_MS = 300;

/** The side panels, in the order `<astl-editor>` shows them by default. */
const PANELS: readonly string[] = ['issues', 'inspector'];

/** A space-separated list attribute as a list (null when absent). */
const listAttribute = {
  fromAttribute: (value: string | null) =>
    value === null ? null : value.split(/\s+/).filter((tag) => tag !== ''),
};

/** The `views` attribute: a JSON list of `{ name, label }` (null when absent or not JSON). */
const viewsAttribute = {
  fromAttribute: (value: string | null): unknown => {
    try {
      return value === null ? null : JSON.parse(value);
    } catch {
      return null;
    }
  },
};

/** The icon parts of the toolbar, forwarded so hosts can draw their own icons (`::part(icon-text-t)`). */
const KIT_ICONS: readonly string[] = [
  'chevron',
  'bold',
  'italic',
  'underline',
  'link',
  'bulleted',
  'numbered',
  'undo',
  'redo',
  'wrap',
  'text',
  'image',
  'files',
  'add',
  'templates',
];

/** The inspector's parts, forwarded so hosts can restyle its header, banners and fields (`::part(inspector-issue)`). */
const INSPECTOR_PARTS =
  'header: inspector-header, id: inspector-id, actions: inspector-actions, issue: inspector-issue, field: inspector-field, label: inspector-label, style: inspector-style, help: inspector-help, help-toggle: inspector-help-toggle, help-summary: inspector-help-summary, help-body: inspector-help-body, help-add: inspector-help-add, help-move: inspector-help-move, help-remove: inspector-help-remove, rubric: inspector-rubric, rubric-picture: inspector-rubric-picture, rubric-tool: inspector-rubric-tool, rubric-add: inspector-rubric-add, rubric-remove: inspector-rubric-remove, rubric-total: inspector-rubric-total, rubric-clear: inspector-rubric-clear, check-targets: inspector-check-targets, checked-by: inspector-checked-by';

/**
 * The parts of the preview player's help and comparisons with a model answer, forwarded so hosts can restyle them
 * (`::part(preview-hint-cost)`).
 */
const PREVIEW_PARTS = [
  'help',
  'check',
  'check-summary',
  'advice',
  'advice-icon',
  'help-actions',
  'check-button',
  'hint-offer',
  'hint-button',
  'hint-icon',
  'hint-cost',
  'hints',
  'hint',
  'hint-label',
  'hint-key',
  'hint-button-key',
  'hint-label-key',
  'hint-star',
  'help-feedback',
  'help-why',
  'help-problem',
  'help-top',
  'help-offer',
  'help-button',
  'help-icon',
  'help-note',
  'help-note-label',
  'why-offer',
  'why-button',
  'why-icon',
  'why',
  'why-label',
  'hint-close',
  'why-close',
  'help-close',
  'help-tip',
  'rubric',
  'rubric-actions',
  'rubric-button',
  'rubric-reason',
  'rubric-box',
  'rubric-title',
  'model-answer',
  'criteria',
  'criterion',
  'rubric-missing',
  'teacher-points',
  'teacher-points-waiting',
  'teacher-points-given',
]
  .map((name) => `${name}: preview-${name}`)
  .join(', ');

/** The built-in surface module, once imported. */
let surfaces: typeof import('./surface.js') | null = null;
/** The source view's module, once imported (when the view first opens). */
let sourceViews: typeof import('./source-view.js') | null = null;

export class AstlEditor extends LitElement {
  static override properties: PropertyDeclarations = {
    locale: {},
    components: { converter: listAttribute },
    featured: { converter: listAttribute },
    panels: { converter: listAttribute },
    toolbarLayout: { attribute: false },
    pageActions: { attribute: 'page-actions', converter: listAttribute },
    view: {},
    views: { converter: viewsAttribute },
    theme: {},
    hintPosition: { attribute: 'hint-position', reflect: true },
    fieldLook: { attribute: 'field-look', reflect: true },
    pageNav: { attribute: 'page-nav', reflect: true },
    previewPolicy: { attribute: false },
    fileStore: { attribute: false },
    adapter: { attribute: false },
  };

  static override styles: CSSResultGroup = editorStyles;

  /** UI locale (`en`, `pl`); default: the `lang` attribute, else the browser languages, else `en`. */
  declare locale: string | null;
  /**
   * The component types authors can use (space-separated tags in the attribute); null: every registered type. Others
   * stay in the document, reported as unknown elements.
   */
  declare components: readonly string[] | null;
  /**
   * The toolbar's featured inserts, as buttons before "More" (space-separated in the attribute): component tags,
   * `tag:template` for a named starter, and `text`, `picture`, `page-break`. Null: the list `defineEditor` got.
   */
  declare featured: readonly string[] | null;
  /**
   * The side column's panels, in order (space-separated in the attribute): `issues` and `inspector`. Null: both,
   * issues first. Empty: no side column, the surface takes the width; a host then shows its own `<astl-inspector>`
   * or `<astl-issues>`, wired with `authoring` and `adapter` once the editor is ready.
   */
  declare panels: readonly string[] | null;
  /**
   * The toolbar's items and their order, for this editor, in place of the `toolbarLayout` of `defineEditor`: groups of
   * item names (`TOOLBAR_ITEMS`), a rule between groups; an item not named is not drawn. Null: the registered layout.
   */
  declare toolbarLayout: ToolbarLayout | null;
  /**
   * The controls of each page's head on the TipTap surface, in order (space-separated in the attribute): `add-title`,
   * `check`, `paper`, `join`, `delete`; one not listed is not drawn, and a change redraws the heads at once. A reference
   * sheet's head takes `paper` and `delete` from it. Null: the list `defineEditor` got. The adapter's `addPage`,
   * `mergePage`, `removePage`, `removeReference`, `setPageCheck` and `setPagePaper` stay for a host's own controls.
   */
  declare pageActions: readonly PageAction[] | null;
  /**
   * What the editor shows: `visual` (default) the surface; `source` the document's HTML in a text area, which leaving
   * applies (with errors the editor stays there and lists them, so no text is lost); or the `name` of one of `views`.
   * The toolbar's view switch sets it; each change fires `astl-editor-view` (bubbles, composed; `detail.view`).
   */
  declare view: string;
  /**
   * The host's views, after "Visual" and "HTML" in the view switch: `{ name, label }` each (the attribute: a JSON
   * list). One shows the host's `slot="view-<name>"` children in place of the editor. Null: the list `defineEditor` got.
   */
  declare views: readonly EditorHostView[] | null;
  /** `light`, `dark`, `hc` or `auto` (the system's light or dark), passed on as `data-theme`. */
  declare theme: ThemeSetting | null;
  /**
   * Where the preview's player puts a question's hint (`hint-position`), as on `<astl-player>`: `row`, in its help row
   * after its Check (the default), or `top`, at the top of the question; another value is `row`. Set it as your
   * students' player has it. A change applies at once.
   */
  declare hintPosition: HintPosition;
  /**
   * How the preview's fields in running text look (`field-look`), as on `<astl-player>`: `box` (the default) or `line`,
   * a line under each. Set it as your students' player has it. A change applies at once.
   */
  declare fieldLook: FieldLook;
  /**
   * How the preview's player shows a view of several pages (`page-nav`), as on `<astl-player>`: `bar` (the default)
   * or `contents`, a table of contents. Set it as your students' player has it. A change applies at once.
   */
  declare pageNav: PageNav;
  /**
   * The policy the preview plays under: the one the host's students get, when it offers less than practice (no hints,
   * no check of one interaction). Null: `PRACTICE_POLICY`. A change plays a shown preview again.
   */
  declare previewPolicy: AttemptPolicy | null;
  /**
   * Where the preview's questions send the files an author tries them with, as `AstlPlayer.fileStore`. Null, the
   * default: they say that files are off. Set it where your students have such a place, best to one that forgets.
   */
  declare fileStore: FileStore | null;
  /**
   * The editor the kit drives. Default: TipTap, on a surface this element creates when it first renders without an
   * adapter and without a `slot="surface"` child. Setting another adapter swaps the editor; null brings the TipTap
   * surface back (with its document), unless a `slot="surface"` child is there.
   */
  declare adapter: EditorAdapter | null;

  /** A value set while there is no adapter to take it. */
  #pending: string | null = null;
  /** Whether this element uses the built-in surface: decided when it first connects. */
  #builtIn: boolean | null = null;
  #surface: Surface | null = null;
  #opening = false;
  #failed = false;
  /**
   * The status line's message until the next edit: why a pasted or dropped picture was not inserted (no upload), or
   * the page an edit added or joined.
   */
  #notice: Notice | null = null;
  /** The page or block the surface's edit changed, waiting for that edit's change event, which shows it. */
  #pageNotice: Notice | null = null;
  /** Counts notices: the same message again is a new one for screen readers. */
  #notices = 0;
  /** The adapter the last ready event was for. */
  #readyFor: EditorAdapter | null = null;
  #resolveReady: () => void = () => {};
  readonly #ready: Promise<void> = new Promise((resolve) => {
    this.#resolveReady = resolve;
  });

  /** What the surface asks about pictures: the picture dialog of this element. */
  #pictures = {
    ask: (request: Parameters<AstlPictureDialog['ask']>[0]) =>
      this.renderRoot.querySelector<AstlPictureDialog>('astl-picture-dialog')?.ask(request) ??
      Promise.resolve(null),
    refuse: () => {
      this.#notice = { key: 'picture.pasteRefused' };
      this.requestUpdate();
    },
    style: (kind: 'picture' | 'figure' | 'component' | 'bubble' | 'note') => {
      void this.renderRoot.querySelector<AstlToolbar>('astl-toolbar')?.openStyle(kind);
    },
    // A tag on a frame: `astl-help-open` for a host's inspector, else this element's own opens the help there.
    help: (part: HelpPart) => {
      const element = this.adapter?.getSelection()?.id;
      if (element === undefined) return;
      const detail: HelpOpen = { element, part };
      const event = new CustomEvent(HELP_OPEN, { detail, bubbles: true, composed: true, cancelable: true });
      if (this.dispatchEvent(event))
        void this.renderRoot.querySelector<AstlInspector>('astl-inspector')?.openHelp(part);
    },
    // A formula on the surface to change: this element's formula dialog, its module loaded first.
    formula: async (request: FormulaRequest): Promise<string | null> => {
      await loadFormulaDialog();
      return this.renderRoot.querySelector<AstlFormulaDialog>('astl-formula-dialog')?.ask(request) ?? null;
    },
    // A figure on the surface to draw on: the board of this element's figure dialog, likewise.
    figure: async (request: FigureRequest): Promise<string | null> => {
      await loadFigureDialog();
      return this.renderRoot.querySelector<AstlFigureDialog>('astl-figure-dialog')?.ask(request) ?? null;
    },
  };

  /** What the surface tells of pages and blocks: a page added, joined or deleted, a block moved or deleted. */
  #pages = (change: SurfaceChange) => {
    this.#pageNotice = change;
  };

  /** Whether the host's `start` and `end` slots have elements: a column exists only while its slot does. */
  #slotted = { start: false, end: false };
  #slotChange = (event: Event): void => {
    const slot = event.target as HTMLSlotElement;
    const name = slot.name === 'end' ? 'end' : 'start';
    const has = slot.assignedElements().length > 0;
    if (this.#slotted[name] === has) return;
    this.#slotted[name] = has;
    this.requestUpdate();
  };

  /**
   * The source view: the value laid out for reading when it opened (null until it shows), the author's text once they
   * type (null before), and the errors that kept it there.
   */
  #shown: string | null = null;
  #draft: string | null = null;
  #errors: readonly Issue[] = [];
  /** What the status line counts, a moment after each change. */
  #outline: Outline | null = null;
  #counting: ReturnType<typeof setTimeout> | undefined;
  #authoring: { readonly key: string; readonly authoring: Authoring } | null = null;
  #subscription: { readonly adapter: EditorAdapter; readonly off: () => void } | null = null;

  constructor() {
    super();
    this.locale = null;
    this.components = null;
    this.featured = null;
    this.panels = null;
    this.toolbarLayout = null;
    this.pageActions = null;
    this.view = 'visual';
    this.views = null;
    this.theme = 'auto';
    this.hintPosition = 'row';
    this.fieldLook = 'box';
    this.pageNav = 'bar';
    this.previewPolicy = null;
    this.fileStore = null;
    this.adapter = null;
    // A value set before the element was defined is an own property that hides the accessor.
    if (Object.hasOwn(this, 'value')) {
      const value: unknown = (this as { value?: unknown }).value;
      delete (this as { value?: unknown }).value;
      if (typeof value === 'string') this.value = value;
    }
  }

  /** The source HTML (`<astl-doc>`): the adapter's, or a value waiting for it, or an empty document. */
  get value(): string {
    return (
      this.adapter?.getSource() ?? this.#pending ?? `<astl-doc lang="${this.authoring.locale}"></astl-doc>`
    );
  }

  set value(source: string) {
    if (this.adapter === null) this.#pending = source;
    else this.adapter.setSource(source);
  }

  /**
   * Resolves when the editor is first ready: its surface loaded (or the host's `adapter` set) and the value in place,
   * so `adapter`, `authoring` and `value` are usable. Each time an editor becomes ready (again after a swap or a
   * reconnect, with a new `adapter`), `astl-editor-ready` fires (bubbles, composed).
   */
  get ready(): Promise<void> {
    return this.#ready;
  }

  /**
   * The toolbar (`<astl-toolbar>`, `part="toolbar"`) once the editor has rendered, else null: for its box, its
   * `popupOpen` and its `openMenu` and `openStyle`.
   */
  get toolbar(): AstlToolbar | null {
    return this.shadowRoot?.querySelector<AstlToolbar>('astl-toolbar') ?? null;
  }

  /**
   * Keeps `--astl-editor-toolbar-block-size` on this element: the toolbar's block size, one row or more. Made when the
   * editor first connects: a host may construct the element where there is no browser (a server reads its `authoring`).
   */
  #toolbarSize: ResizeObserver | null = null;

  /** Measures the toolbar while connected (the same element across renders), and the page's zoom with it. */
  #measureToolbar(): void {
    this.#toolbarSize?.disconnect();
    const toolbar = this.isConnected ? this.toolbar : null;
    if (toolbar === null) return;
    this.#toolbarSize ??= new ResizeObserver(([entry]) => {
      const size = entry?.borderBoxSize[0]?.blockSize;
      if (size !== undefined) this.style.setProperty(TOOLBAR_SIZE, `${size}px`);
      const work = this.renderRoot.querySelector<HTMLElement>('.work');
      work?.style.setProperty('--astl-zoom', `${this.currentCSSZoom || 1}`);
    });
    this.#toolbarSize.observe(toolbar);
  }

  /**
   * Compiles the current value and plays it in the preview, as the preview's own button does. Resolves when it plays,
   * or shows why it cannot.
   */
  async preview(): Promise<void> {
    await this.updateComplete;
    await this.renderRoot.querySelector<AstlPreview>('astl-preview')?.refresh();
  }

  /** The kit's logic, built from the registrations, the UI locale and `components`. */
  get authoring(): Authoring {
    const r = current();
    const locale = this.#uiLocale(r);
    // The property also takes the attribute's form, a space-separated string.
    const given = this.components as readonly string[] | string | null;
    const allowed = typeof given === 'string' ? given.split(/\s+/).filter((tag) => tag !== '') : given;
    const key = `${r.version}\n${locale}\n${allowed === null ? '*' : allowed.join(' ')}`;
    if (this.#authoring?.key !== key) this.#authoring = { key, authoring: authoringFor(r, locale, allowed) };
    return this.#authoring.authoring;
  }

  override connectedCallback(): void {
    super.connectedCallback();
    connected.add(this);
    // Back in the document: the built-in surface again. The first decision waits for the first update, when Lit has
    // applied the properties set before the element was defined (an `adapter`).
    if (this.#builtIn === true) void this.#open();
    this.#subscribe();
    this.#measureToolbar();
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    connected.delete(this);
    clearTimeout(this.#counting);
    this.#measureToolbar();
    this.#readyFor = null;
    this.#subscribe();
    // ProseMirror listens on the document: a removed editor is destroyed, its source kept for a reconnect.
    const surface = this.#surface;
    if (surface === null) return;
    this.#pending = surface.adapter.getSource();
    surface.destroy();
    this.#surface = null;
    this.adapter = null;
  }

  /** The page heads' buttons: the element's (also in the attribute's form, a string), else the registered ones. */
  #pageActions(): readonly PageAction[] {
    const given = this.pageActions as readonly string[] | string | null;
    const list = typeof given === 'string' ? given.split(/\s+/) : given;
    return pageActionsOf(Array.isArray(list) ? list : current().pageActions);
  }

  /** The host's views: the element's, else the registered ones. */
  #hostViews(): readonly EditorHostView[] {
    const views = this.views ?? current().views;
    return Array.isArray(views) ? views : [];
  }

  /** The editor's own views: without `source` when the surface edits the source as text. */
  #ownViews(): readonly string[] {
    return this.adapter?.editsSource === true ? ['visual'] : OWN_VIEWS;
  }

  /** The view on show: `view` when it names one, else `visual`. */
  #view(): string {
    const names = [...this.#ownViews(), ...this.#hostViews().map((v) => v.name)];
    return names.includes(this.view) ? this.view : 'visual';
  }

  /**
   * Applies the source view's text, unless it has errors: then they show and the editor stays there. Only text that
   * says something else than what was shown is applied (laid out the same, it is the same document): looking changes
   * nothing.
   */
  #leaveSource(): boolean {
    const text = this.#draft ?? this.#shown ?? this.value;
    const errors = this.authoring.validate(text).issues.filter((issue) => issue.severity === 'error');
    this.#errors = errors;
    if (errors.length > 0) {
      this.#notice = { key: 'view.sourceErrors', params: { n: errors.length } };
      this.#notices++;
      return false;
    }
    if (this.#draft !== null && sourceViews?.formatHtml(this.#draft) !== this.#shown)
      this.value = this.#draft;
    this.#draft = null;
    return true;
  }

  /** Counts the document for the status line, after `delay` ms. */
  #count(delay: number): void {
    clearTimeout(this.#counting);
    this.#counting = setTimeout(() => {
      const adapter = this.adapter;
      this.#outline = adapter === null ? null : this.authoring.outline(adapter.getSource());
      this.requestUpdate();
    }, delay);
  }

  protected override willUpdate(changed: PropertyValues<this>): void {
    if (changed.has('theme')) this.dataset.theme = this.#theme();
    // A surface that edits the source has no source view to leave or to load.
    if (changed.has('view') && this.adapter?.editsSource !== true) {
      const before = changed.get('view');
      if (before === 'source' && this.view !== 'source' && !this.#leaveSource()) this.view = 'source';
      else if (this.view === 'source' && before !== 'source') {
        this.#shown = this.#draft = null;
        this.#errors = [];
        if (sourceViews === null) {
          import('./source-view.js').then(
            (module) => {
              sourceViews = module;
              this.requestUpdate();
            },
            (error: unknown) => console.error(error),
          );
        }
      }
    }
    const surface = this.#surface;
    if (surface !== null && this.adapter !== surface.adapter) {
      // Another editor plugged in, or none (null): the built-in one goes, keeping its document for a comeback.
      if (this.adapter === null) this.#pending = surface.adapter.getSource();
      surface.destroy();
      this.#surface = null;
    }
    if (this.adapter !== null && this.#surface === null) {
      this.#builtIn = false;
      if (this.#pending !== null) this.adapter.setSource(this.#pending);
      this.#pending = null;
    } else if (this.adapter === null && this.#surface === null) {
      // The first update, or the host took its editor away: the built-in surface, unless one is in the slot.
      if (this.isConnected && (this.#builtIn === null || changed.has('adapter'))) this.#decide();
    } else if (this.#surface !== null && surfaces !== null && this.#surface.authoring !== this.authoring) {
      // Other labels or other types: the same document in a new editor.
      const source = this.#surface.adapter.getSource();
      this.#surface.destroy();
      this.#surface = surfaces.createSurface(
        this,
        this.authoring,
        current().engine.manifests,
        source,
        this.#pictures,
        this.#pages,
        this.#pageActions(),
      );
      this.adapter = this.#surface.adapter;
    }
    this.#subscribe();
  }

  protected override firstUpdated(): void {
    this.#measureToolbar();
  }

  protected override updated(changed: PropertyValues<this>): void {
    // The preview reads its theme when it renders.
    if (changed.has('theme')) this.renderRoot.querySelector<LitElement>('astl-preview')?.requestUpdate();
    // The element's list, or a registration's: the heads draw again only when it says something new.
    this.#surface?.setPageActions(this.#pageActions());
    const adapter = this.adapter;
    if (adapter !== null && adapter !== this.#readyFor && this.isConnected) {
      this.#readyFor = adapter;
      this.#count(0);
      this.#resolveReady();
      this.dispatchEvent(new Event(READY, { bubbles: true, composed: true }));
      this.#checkFormulas(adapter);
    }
    const before = changed.get('view');
    if (changed.has('view') && before !== undefined && before !== this.view) {
      this.dispatchEvent(
        new CustomEvent(VIEW, { detail: { view: this.view }, bubbles: true, composed: true }),
      );
    }
  }

  /**
   * A lazy LaTeX converter checks no formula until it has loaded: once it has, the issues and the inspector check the
   * source again. Later formulas are checked with the next change, as everything is.
   */
  #checkFormulas(adapter: EditorAdapter): void {
    const latex = current().latex;
    if (latex?.ready === undefined || !adapter.getSource().includes(`<${LATEX_TAG}`)) return;
    latex.ready().then(
      () => {
        if (this.adapter !== adapter) return;
        this.renderRoot.querySelector<AstlIssues>('astl-issues')?.validate();
        this.renderRoot.querySelector<LitElement>('astl-inspector')?.requestUpdate();
        this.#count(0);
      },
      () => undefined,
    );
  }

  #decide(): void {
    // An element the HTML parser is still filling may not have its slot="surface" child yet.
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => this.requestUpdate('adapter'), { once: true });
      return;
    }
    this.#builtIn = this.querySelector(':scope > [slot="surface"]') === null;
    if (this.#builtIn) void this.#open();
  }

  async #open(): Promise<void> {
    if (this.#opening || this.#surface !== null) return;
    this.#opening = true;
    this.#failed = false;
    try {
      surfaces ??= await import('./surface.js');
      if (!this.isConnected || !this.#builtIn || this.adapter !== null || this.#surface !== null) return;
      this.#surface = surfaces.createSurface(
        this,
        this.authoring,
        current().engine.manifests,
        this.value,
        this.#pictures,
        this.#pages,
        this.#pageActions(),
      );
      this.#pending = null;
      this.adapter = this.#surface.adapter;
    } catch (error) {
      // A failed chunk load is not cached by every browser: the next connect tries again.
      this.#failed = true;
      console.error(error);
    } finally {
      this.#opening = false;
      this.requestUpdate();
    }
  }

  #subscribe(): void {
    const adapter = this.isConnected ? this.adapter : null;
    if ((this.#subscription?.adapter ?? null) === adapter) return;
    this.#subscription?.off();
    this.#subscription =
      adapter === null
        ? null
        : {
            adapter,
            off: adapter.onChange(() => {
              const notice = this.#pageNotice;
              this.#pageNotice = null;
              if (this.#notice !== null || notice !== null) {
                this.#notice = notice;
                if (notice !== null) this.#notices++;
                this.requestUpdate();
              }
              this.#count(COUNT_DELAY_MS);
              this.dispatchEvent(new Event(CHANGE, { bubbles: true, composed: true }));
            }),
          };
  }

  #uiLocale(r: Registered): string {
    const requested = this.locale
      ? [this.locale]
      : this.lang
        ? [this.lang]
        : [...(navigator.languages ?? []), navigator.language].filter((l) => !!l);
    const available = [...editorMessages, ...r.catalogs]
      .filter((c) => c.namespace === EDITOR_NAMESPACE)
      .map((c) => c.locale);
    return negotiateLocale(requested, [...new Set(available)], 'en');
  }

  #theme(): ThemeSetting {
    const theme = this.theme;
    return theme !== null && THEMES.includes(theme) ? theme : 'auto';
  }

  protected override render(): TemplateResult {
    const { authoring, adapter } = this;
    const theme = this.#theme();
    const waiting: Notice | null = this.#failed
      ? { key: 'surface.failed' }
      : this.#builtIn && adapter === null
        ? { key: 'surface.loading' }
        : this.#notice;
    const lang = authoring.locale;
    // Given as a string (the attribute's form) or a list.
    const list = (value: readonly string[] | string | null) =>
      typeof value === 'string' ? value.split(/\s+/).filter((name) => name !== '') : value;
    const featured = list(this.featured) ?? current().featured;
    const panels = (list(this.panels) ?? PANELS).filter((name) => PANELS.includes(name));
    const toolbarLayout = Array.isArray(this.toolbarLayout) ? this.toolbarLayout : current().toolbarLayout;
    const t = (key: string, params?: MessageParams) => authoring.t(EDITOR_NAMESPACE, key, params);
    const view = this.#view();
    // A surface that edits the source as text is the HTML already: its one view takes the HTML view's name and
    // description, as it makes that view needless.
    const views: ToolbarView[] = [
      ...this.#ownViews().map((name) => {
        const shown = adapter?.editsSource === true ? 'source' : name;
        return { name, label: t(`view.${shown}`), description: t(`view.${shown}Hint`) };
      }),
      ...this.#hostViews(),
    ];
    const icons = new Set([
      ...KIT_ICONS,
      ...authoring.descriptors.flatMap((d) => [d.icon, ...(d.templates ?? []).map((t) => t.icon ?? d.icon)]),
    ]);
    // Every button by its name too, so a host restyles one (`::part(toolbar-button-bold)`).
    const buttons = toolbarButtonParts({
      featured,
      wraps: authoring.descriptors.filter((d) => d.wrap !== undefined).map((d) => d.manifest.tag),
      views: views.map((one) => one.name),
    });
    const exported = [
      'toolbar: toolbar-bar',
      'button: toolbar-button',
      'icon-button: toolbar-icon-button',
      'views: toolbar-views',
      'view: toolbar-view',
      'separator: toolbar-separator',
      'icon: toolbar-icon',
      'insert',
      'menu: insert-menu',
      'style-menu',
      'style-colors',
      'style-panel',
    ]
      .concat([...icons].map((name) => `icon-${name}`))
      .concat(buttons.map((name) => `${name}: toolbar-${name}`))
      .join(', ');
    const panel = (name: string) =>
      name === 'issues'
        ? html`<astl-issues part="issues" data-theme=${theme} .authoring=${authoring} .adapter=${adapter}></astl-issues>`
        : html`<astl-inspector part="inspector" exportparts=${INSPECTOR_PARTS} data-theme=${theme} .authoring=${authoring} .adapter=${adapter}></astl-inspector>`;
    // The toolbar spans the editor, as a word processor's: above the text and the side column.
    // Another view takes the surface's place, without the side column; the notice line stays, the one live region.
    const away = view !== 'visual';
    return html`<div class=${panels.length === 0 || away ? 'layout solo' : 'layout'}>
      <astl-toolbar part="toolbar" exportparts=${exported} data-theme=${theme} .authoring=${authoring}
        .adapter=${adapter} .featured=${featured} .views=${views} .view=${view} .layout=${toolbarLayout}
        @astl-toolbar-view=${(event: CustomEvent<{ view: string }>) => {
          this.view = event.detail.view;
        }}><slot name="toolbar-start" slot="start"></slot><slot name="toolbar-end" slot="end"></slot></astl-toolbar>
      ${this.#statusLine()}
      <div class="work" part="work">
        <div class="start" part="start" ?hidden=${away || !this.#slotted.start}>
          <slot name="start" @slotchange=${this.#slotChange}></slot>
        </div>
        <div class="surface" part="surface">
          ${away ? nothing : html`<slot name="surface"></slot>`}
          ${view === 'source' ? this.#source() : away ? html`<slot name="view-${view}"></slot>` : nothing}
          <p class=${waiting === null ? 'status idle' : 'status'} role="status" lang=${lang} dir=${directionOf(lang)}
          >${keyed(this.#notices, waiting === null ? '' : authoring.t(EDITOR_NAMESPACE, waiting.key, waiting.params))}</p>
          <astl-picture-dialog data-theme=${theme} .authoring=${authoring}></astl-picture-dialog>
          <astl-formula-dialog data-theme=${theme} .authoring=${authoring}></astl-formula-dialog>
          <astl-figure-dialog data-theme=${theme} .authoring=${authoring}></astl-figure-dialog>
        </div>
        ${panels.length === 0 ? nothing : html`<div class="side" part="side" ?hidden=${away}>${panels.map(panel)}</div>`}
        <div class="end" part="end" ?hidden=${away || !this.#slotted.end}>
          <slot name="end" @slotchange=${this.#slotChange}></slot>
        </div>
      </div>
      <astl-preview part="preview" exportparts=${PREVIEW_PARTS} data-theme=${theme} .authoring=${authoring}
        .adapter=${adapter} .policy=${this.previewPolicy ?? PRACTICE_POLICY} .hintPosition=${this.hintPosition} .fieldLook=${this.fieldLook}
        .pageNav=${this.pageNav} .fileStore=${this.fileStore}></astl-preview>
    </div>`;
  }

  /**
   * The status line (`part="status-line"`): how many elements and points the document has, then "Ready to share" or
   * its errors and warnings. Text to read, not a live region: the notice line stays the editor's one.
   */
  #statusLine(): TemplateResult | typeof nothing {
    const outline = this.#outline;
    if (outline === null) return nothing;
    const { authoring } = this;
    const t = (key: string, params?: MessageParams) => authoring.t(EDITOR_NAMESPACE, key, params);
    const elements = outline.pages.reduce((n, page) => n + page.components.length, 0);
    const ready = outline.errors === 0;
    const lang = authoring.locale;
    return html`<p class="status-line" part="status-line" lang=${lang} dir=${directionOf(lang)}>
      <span class="counts"><span>${t('status.elements', { n: elements })}</span>${
        outline.points === null
          ? nothing
          : html`<span>${t('surface.points', { points: outline.points })}</span>`
      }</span>
      <span class=${ready ? 'ready' : 'counts error'}>${
        ready
          ? t('status.ready')
          : html`<span>${t('status.errors', { n: outline.errors })}</span><span>${t('status.warnings', { n: outline.warnings })}</span>`
      }</span>
    </p>`;
  }

  /**
   * The source view (`source-view.ts`, nothing until its module has loaded), with the value laid out for reading once
   * per opening.
   */
  #source(): TemplateResult | typeof nothing {
    const views = sourceViews;
    if (views === null) return nothing;
    this.#shown ??= views.formatHtml(this.value);
    return views.renderSource(
      this.renderRoot,
      this.authoring,
      this.#draft ?? this.#shown,
      this.#errors,
      (text) => {
        this.#draft = text;
      },
    );
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'astl-editor': AstlEditor;
  }
  interface HTMLElementEventMap {
    'astl-editor-change': Event;
    'astl-editor-ready': Event;
  }
}
