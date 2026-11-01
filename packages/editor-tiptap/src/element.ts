/**
 * `<astl-editor>`: the authoring kit (toolbar, inspector, issues, preview) around an editing surface. The surface is
 * TipTap by default, imported on demand; any other editor plugs in through `adapter` and a `slot="surface"` child, and
 * then TipTap is never loaded.
 */
import {
  type ComponentDefinition,
  type ComponentManifest,
  directionOf,
  type EditorAdapter,
  type EditorDescriptor,
  type Engine,
  type MessageCatalog,
  type MessageParams,
  type NormalisationProfile,
  negotiateLocale,
  type SlotKind,
  type StyleTemplate,
  type UrlPolicy,
} from '@astl/core';
import {
  type AstlPictureDialog,
  type AstlPreview,
  type AstlToolbar,
  type Authoring,
  createAuthoring,
  EDITOR_NAMESPACE,
  editorMessages,
  type UploadAsset,
} from '@astl/editor';
import { createEngine } from '@astl/engine';
import type { ElementEntry } from '@astl/player';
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
import type { BlockChange } from './blocks.js';
import type { DefineEditorOptions } from './define.js';
import type { PageChange } from './nodes.js';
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
  inheritTokens('astl-toolbar, astl-inspector, astl-issues, astl-preview, astl-picture-dialog'),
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
    .layout,
    .work {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      gap: var(--astl-space-4);
    }
    .work {
      align-items: start;
    }
    .surface,
    .side {
      display: flex;
      flex-direction: column;
      gap: var(--astl-space-4);
      min-inline-size: 0;
    }
    .surface {
      position: relative;
    }
    ::slotted(*) {
      box-sizing: border-box;
      inline-size: 100%;
      max-inline-size: 100%;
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
  // The status line with nothing to say: out of sight, but still in the accessibility tree, so its next message is
  // announced.
  css`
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
  // Wide: the side column beside the surface, between the toolbar and the preview. It stays in view while the content
  // scrolls, within the surface's row only (never over the preview), scrolling on its own when taller than the window.
  css`
    @container (min-inline-size: 48rem) {
      .layout:not(.solo) .work {
        grid-template-columns: minmax(0, 3fr) minmax(18rem, 2fr);
      }
      .side {
        position: sticky;
        inset-block-start: var(--astl-space-4);
        max-block-size: calc(100dvh - 2 * var(--astl-space-4));
        overflow-y: auto;
        padding: var(--astl-focus-width);
        margin: calc(-1 * var(--astl-focus-width));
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
  readonly uploadAsset: UploadAsset | null;
  /** The toolbar's featured inserts (`DefineEditorOptions.featured`). */
  readonly featured: readonly string[];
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
  uploadAsset: null,
  featured: [],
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
    uploadAsset: options.uploadAsset ?? before.uploadAsset,
    featured: options.featured ?? before.featured,
  };
  // Nothing new (the same objects again): connected editors keep their surface, cursor and undo history.
  const maps = ['components', 'editors', 'elements', 'styleTemplates', 'slotKinds'] as const;
  const profile = (p: Lists['profile']) => JSON.stringify(Object.entries(p).sort());
  if (
    registered !== null &&
    maps.every((list) => lists[list].size === before[list].size) &&
    lists.catalogs.length === before.catalogs.length &&
    lists.urlPolicy === before.urlPolicy &&
    lists.uploadAsset === before.uploadAsset &&
    lists.featured.join(' ') === before.featured.join(' ') &&
    profile(lists.profile) === profile(before.profile)
  ) {
    return;
  }
  // The engine and the kit check definitions and descriptors now, not when an editor first renders.
  const engine = engineOf(lists, [...lists.components.values()]);
  createAuthoring({ engine, descriptors: [...lists.editors.values()], locale: 'en' });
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
    ...(r.urlPolicy === null ? {} : { urlPolicy: r.urlPolicy }),
    ...(r.uploadAsset === null ? {} : { uploadAsset: r.uploadAsset }),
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

/** The side panels, in the order `<astl-editor>` shows them by default. */
const PANELS: readonly string[] = ['issues', 'inspector'];

/** A space-separated list attribute as a list (null when absent). */
const listAttribute = {
  fromAttribute: (value: string | null) =>
    value === null ? null : value.split(/\s+/).filter((tag) => tag !== ''),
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
  'more',
];

/** The built-in surface module, once imported. */
let surfaces: typeof import('./surface.js') | null = null;

export class AstlEditor extends LitElement {
  static override properties: PropertyDeclarations = {
    locale: {},
    components: { converter: listAttribute },
    featured: { converter: listAttribute },
    panels: { converter: listAttribute },
    theme: {},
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
  /** `light`, `dark`, `hc` or `auto` (the system's light or dark), passed on as `data-theme`. */
  declare theme: ThemeSetting | null;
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
  };

  /** What the surface tells of pages and blocks: a page added or joined, a block moved or deleted. */
  #pages = (change: PageChange | BlockChange) => {
    this.#pageNotice =
      'added' in change
        ? { key: 'surface.pageAdded', params: { page: change.added } }
        : 'joined' in change
          ? { key: 'surface.pageJoined', params: { page: change.joined, previous: change.joined - 1 } }
          : 'moved' in change
            ? {
                key: change.moved === 'up' ? 'surface.blockMovedUp' : 'surface.blockMovedDown',
                params: { n: change.block },
              }
            : { key: 'surface.blockRemoved', params: { n: change.removed } };
  };

  /** "Add block" at the end of a page: the toolbar's "More", the focus back in the editor when it closes. */
  #addBlock = () => {
    void this.renderRoot.querySelector<AstlToolbar>('astl-toolbar')?.openMore('editor');
  };
  #authoring: { readonly key: string; readonly authoring: Authoring } | null = null;
  #subscription: { readonly adapter: EditorAdapter; readonly off: () => void } | null = null;

  constructor() {
    super();
    this.locale = null;
    this.components = null;
    this.featured = null;
    this.panels = null;
    this.theme = 'auto';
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
    this.addEventListener('astl-add-block', this.#addBlock);
    // Back in the document: the built-in surface again. The first decision waits for the first update, when Lit has
    // applied the properties set before the element was defined (an `adapter`).
    if (this.#builtIn === true) void this.#open();
    this.#subscribe();
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    connected.delete(this);
    this.removeEventListener('astl-add-block', this.#addBlock);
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

  protected override willUpdate(changed: PropertyValues<this>): void {
    if (changed.has('theme')) this.dataset.theme = this.#theme();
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
      );
      this.adapter = this.#surface.adapter;
    }
    this.#subscribe();
  }

  protected override updated(changed: PropertyValues<this>): void {
    // The preview reads its theme when it renders.
    if (changed.has('theme')) this.renderRoot.querySelector<LitElement>('astl-preview')?.requestUpdate();
    const adapter = this.adapter;
    if (adapter !== null && adapter !== this.#readyFor && this.isConnected) {
      this.#readyFor = adapter;
      this.#resolveReady();
      this.dispatchEvent(new Event(READY, { bubbles: true, composed: true }));
    }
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
    const icons = new Set([
      ...KIT_ICONS,
      ...authoring.descriptors.flatMap((d) => [d.icon, ...(d.templates ?? []).map((t) => t.icon ?? d.icon)]),
    ]);
    const exported = [
      'toolbar: toolbar-bar',
      'button: toolbar-button',
      'icon: toolbar-icon',
      'more',
      'menu: more-menu',
    ]
      .concat([...icons].map((name) => `icon-${name}`))
      .join(', ');
    const panel = (name: string) =>
      name === 'issues'
        ? html`<astl-issues part="issues" data-theme=${theme} .authoring=${authoring} .adapter=${adapter}></astl-issues>`
        : html`<astl-inspector part="inspector" data-theme=${theme} .authoring=${authoring} .adapter=${adapter}></astl-inspector>`;
    // The toolbar spans the editor, as a word processor's: above the text and the side column.
    return html`<div class=${panels.length === 0 ? 'layout solo' : 'layout'}>
      <astl-toolbar
        class="toolbar"
        part="toolbar"
        exportparts=${exported}
        data-theme=${theme}
        .authoring=${authoring}
        .adapter=${adapter}
        .featured=${featured}
      ></astl-toolbar>
      <div class="work">
        <div class="surface" part="surface">
          <slot name="surface"></slot>
          <p
            class=${waiting === null ? 'status idle' : 'status'}
            role="status"
            lang=${lang}
            dir=${directionOf(lang)}
          >${keyed(this.#notices, waiting === null ? '' : authoring.t(EDITOR_NAMESPACE, waiting.key, waiting.params))}</p>
          <astl-picture-dialog data-theme=${theme} .authoring=${authoring}></astl-picture-dialog>
        </div>
        ${panels.length === 0 ? nothing : html`<div class="side" part="side">${panels.map(panel)}</div>`}
      </div>
      <astl-preview class="preview" part="preview" data-theme=${theme} .authoring=${authoring} .adapter=${adapter}></astl-preview>
    </div>`;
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
