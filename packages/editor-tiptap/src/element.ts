/**
 * `<astl-editor>`: the authoring kit (insert menu, inspector, issues, preview) around an editing surface. The surface
 * is TipTap by default, imported on demand; any other editor plugs in through `adapter` and a `slot="surface"` child,
 * and then TipTap is never loaded.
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
} from '@astrolabe/core';
import {
  type AstlPictureDialog,
  type Authoring,
  createAuthoring,
  EDITOR_NAMESPACE,
  editorMessages,
  type UploadAsset,
} from '@astrolabe/editor';
import { createEngine } from '@astrolabe/engine';
import type { ElementEntry } from '@astrolabe/player';
import type { ThemeSetting } from '@astrolabe/tokens';
import {
  type CSSResultGroup,
  html,
  LitElement,
  nothing,
  type PropertyDeclarations,
  type PropertyValues,
  type TemplateResult,
} from 'lit';
import type { DefineEditorOptions } from './define.js';
import type { PageChange } from './nodes.js';
import { adoptSurfaceStyles, editorStyles } from './styles.js';
import type { Surface } from './surface.js';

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

/** The built-in surface module, once imported. */
let surfaces: typeof import('./surface.js') | null = null;

export class AstlEditor extends LitElement {
  static override properties: PropertyDeclarations = {
    locale: {},
    components: {
      converter: {
        fromAttribute: (value: string | null) =>
          value === null ? null : value.split(/\s+/).filter((tag) => tag !== ''),
      },
    },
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
  /** The page the surface's edit added or joined, waiting for that edit's change event, which shows it. */
  #pageNotice: Notice | null = null;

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

  /** What the surface tells of pages: one added, or joined to the page before it. */
  #pages = (change: PageChange) => {
    this.#pageNotice =
      'added' in change
        ? { key: 'surface.pageAdded', params: { page: change.added } }
        : { key: 'surface.pageJoined', params: { page: change.joined, previous: change.joined - 1 } };
  };
  #authoring: { readonly key: string; readonly authoring: Authoring } | null = null;
  #subscription: { readonly adapter: EditorAdapter; readonly off: () => void } | null = null;

  constructor() {
    super();
    this.locale = null;
    this.components = null;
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
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    connected.delete(this);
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
      adoptSurfaceStyles(this);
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
    // A button per command on the selection (`EditorDescriptor.wrap`), when the editor runs them. Pressing one keeps
    // the editor's focus and selection.
    const wraps =
      adapter?.wrap === undefined ? [] : authoring.descriptors.filter((d) => d.wrap !== undefined);
    return html`<div class="layout">
      <div class="surface" part="surface">
        ${
          wraps.length === 0
            ? nothing
            : html`<div class="tools" part="tools" lang=${lang} dir=${directionOf(lang)}>
              ${wraps.map(
                (d) => html`<button
                  type="button"
                  @mousedown=${(event: Event) => event.preventDefault()}
                  @click=${() => this.adapter?.wrap?.(d.manifest.tag)}
                >
                  ${authoring.t(d.manifest.messages, d.wrap?.label ?? '')}
                </button>`,
              )}
            </div>`
        }
        <slot name="surface"></slot>
        <p class="status" role="status" lang=${lang} dir=${directionOf(lang)} ?hidden=${waiting === null}>
          ${waiting === null ? '' : authoring.t(EDITOR_NAMESPACE, waiting.key, waiting.params)}
        </p>
        <astl-picture-dialog data-theme=${theme} .authoring=${authoring}></astl-picture-dialog>
      </div>
      <div class="side">
        <astl-insert-menu part="insert-menu" data-theme=${theme} .authoring=${authoring} .adapter=${adapter}></astl-insert-menu>
        <astl-inspector part="inspector" data-theme=${theme} .authoring=${authoring} .adapter=${adapter}></astl-inspector>
        <astl-issues part="issues" data-theme=${theme} .authoring=${authoring} .adapter=${adapter}></astl-issues>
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
  }
}
