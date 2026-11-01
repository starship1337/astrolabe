import type { EditorAdapter, EditorFormat, EditorFormatState } from '@astl/core';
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
import { AuthoringElement } from './base.js';
import { type AstlInsertMenu, GLYPHS, type Glyph, TYPE_GLYPHS } from './insert-menu.js';
import { inheritTokens, kitStyles } from './styles.js';

/** Kit items a host can feature besides component tags (`tag`) and starters (`tag:template`). */
export const FEATURED_ITEMS: readonly string[] = ['text', 'picture', 'page-break'];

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
  more: svg`<path d="M10 4v12M4 10h12"/>`,
  wrap: svg`<path d="M3 6h14M3 10h6M11 10h6M3 14h14" stroke-width="1.6"/><rect x="8" y="8" width="4" height="4" rx="1" stroke-width="1.4"/>`,
  chevron: svg`<path d="M6 8l4 4 4-4"/>`,
} satisfies Readonly<Record<string, SVGTemplateResult>>;

/** The formats with a button of their own (the text styles are in a menu). */
type Toggle = 'bold' | 'italic' | 'underline' | 'link' | 'bulleted' | 'numbered';

const STYLES: readonly EditorFormat[] = ['paragraph', 'heading', 'subheading'];
const MARKS: readonly Toggle[] = ['bold', 'italic', 'underline'];
const LISTS: readonly Toggle[] = ['bulleted', 'numbered'];

type Popup = 'style' | 'link' | 'more';

/** One button of the bar, in tab order. */
interface Item {
  readonly id: string;
  readonly label: string;
  /** Shown beside the icon; null: the icon alone (its name is `label`). */
  readonly text: string | null;
  readonly icon: TemplateResult | SVGTemplateResult;
  /** The icon's name, for `::part(icon-<name>)`. */
  readonly iconName: string;
  readonly pressed?: boolean;
  readonly disabled?: boolean;
  readonly popup?: Popup;
  readonly data?: Readonly<Record<string, string>>;
  press(): void;
}

const NO_STATE: EditorFormatState = { active: [], enabled: [], href: null, undo: false, redo: false };

/**
 * The bar: groups of buttons with a thin rule between them, the inserts on a row of their own. A group that wraps to
 * the start of a row has its rule on the bar's own border, where it does not show. Wider than a phone, the groups wrap
 * into rows, so every button is on show; on a phone the bar is one row that scrolls sideways, as a mobile editor's:
 * wrapped, it would push the text below the fold. A shade at an edge says more buttons lie that way (the covers scroll
 * with the buttons and hide it at either end), and the arrow keys scroll the focused button into view.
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
  .group {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--astl-space-1);
  }
  .group + .group {
    margin-inline-start: calc(-1 * var(--astl-space-2) - var(--astl-outline-width));
    padding-inline-start: var(--astl-space-2);
    border-inline-start: var(--astl-outline-width) solid var(--astl-line);
  }
  @container (inline-size >= 30rem) {
    .group.inserts {
      flex: 1 1 100%;
      margin-inline-start: 0;
      padding-block-start: var(--astl-space-1);
      padding-inline-start: 0;
      border-block-start: var(--astl-outline-width) solid var(--astl-line);
      border-inline-start: 0;
    }
    .group.inserts:first-child {
      padding-block-start: 0;
      border-block-start: 0;
    }
  }
  @container (inline-size < 30rem) {
    .bar {
      flex-wrap: nowrap;
      overflow-x: auto;
      scrollbar-width: thin;
      background:
        linear-gradient(90deg, var(--astl-surface) 50%, #0000) left / 1.5rem no-repeat local,
        linear-gradient(-90deg, var(--astl-surface) 50%, #0000) right / 1.5rem no-repeat local,
        radial-gradient(farthest-side at 0, var(--astl-outline), #0000) left / 0.5rem no-repeat,
        radial-gradient(farthest-side at 100%, var(--astl-outline), #0000) right / 0.5rem no-repeat,
        var(--astl-surface);
    }
    .group {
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
`;

/**
 * Unavailable here: dimmed and dashed (not by colour alone), still reachable by the arrow keys. Then the icons (shapes
 * stroked here) and the popups: the text style menu, the link and "More".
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
    box-sizing: border-box;
    position: fixed;
    inset: auto;
    margin: 0;
    padding: var(--astl-space-3);
    border: var(--astl-outline-width) solid var(--astl-outline);
    border-radius: var(--astl-radius-l);
    background: var(--astl-surface);
    color: var(--astl-ink);
    box-shadow: 0 0.5rem 1.5rem rgb(0 0 0 / 0.2);
    overflow: auto;
  }
  [popover]:not(:popover-open) {
    display: none;
  }
  .menu {
    display: flex;
    flex-direction: column;
    gap: var(--astl-space-1);
    min-inline-size: 12rem;
  }
  .menu button {
    justify-content: flex-start;
    border-color: transparent;
  }
  .menu button[aria-checked='true'] {
    border-color: var(--astl-accent);
    background: var(--astl-accent-soft);
    font-weight: 600;
  }
  .more {
    inline-size: min(26rem, calc(100vw - 2 * var(--astl-space-4)));
    max-block-size: min(32rem, calc(100vh - 2 * var(--astl-space-4)));
    padding: 0;
  }
  .more .search {
    position: sticky;
    inset-block-start: 0;
    z-index: 1;
    padding: var(--astl-space-3);
    border-block-end: var(--astl-outline-width) solid var(--astl-line);
    background: var(--astl-surface);
  }
  .more astl-insert-menu::part(root) {
    border: 0;
    border-radius: 0;
  }
  .link {
    display: flex;
    flex-direction: column;
    inline-size: min(22rem, calc(100vw - 2 * var(--astl-space-4)));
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
    .bar button[aria-pressed='true'] {
      border-color: Highlight;
    }
    .bar button[aria-disabled='true'] {
      color: GrayText;
    }
  }
`;

/**
 * `<astl-toolbar>`: a word processor's toolbar for the editor in `adapter`. In order: the text style (a menu:
 * paragraph, heading, subheading), bold, italic, underline, link, the two lists, undo and redo, the types' commands on
 * the selection (`EditorDescriptor.wrap`), then the host's `featured` inserts as buttons, and "More", a popover with
 * every component, starter and content insert, searchable (an `<astl-insert-menu>`). Controls the adapter has no
 * capability for are left out (`format`, `undo`, `wrap`). One tab stop: the arrow keys, Home and End move along it.
 * Format buttons show the state at the cursor: pressed, or unavailable (`aria-disabled`, still focusable). A press
 * never moves the editor's cursor: a pointer's leaves the focus in the editor, and a key's gives it back.
 */
export class AstlToolbar extends AuthoringElement {
  static override properties: PropertyDeclarations = {
    ...AuthoringElement.properties,
    featured: { attribute: false },
  };

  static override styles: CSSResultGroup = [
    kitStyles,
    inheritTokens('astl-insert-menu, astl-picture-dialog'),
    barStyles,
    buttonStyles,
    popupStyles,
  ];

  /**
   * The inserts shown as buttons, in order: component tags (their default template), `tag:template` for a named
   * starter, and the kit items `text` (an empty paragraph after the cursor's block), `picture` and `page-break`.
   * Unknown names are skipped. Default: none (everything is under "More").
   */
  declare featured: readonly string[];

  #state: EditorFormatState = NO_STATE;
  #popup: Popup | null = null;
  #query = '';
  #linkError = false;
  #off: { readonly adapter: EditorAdapter; readonly off: () => void } | null = null;
  #items: readonly Item[] = [];
  readonly #roving = new RovingFocus(this, {
    count: () => this.#items.length,
    item: (index) => this.renderRoot.querySelector<HTMLElement>(`.bar [data-item="${index}"]`),
    axis: 'inline',
  });

  constructor() {
    super();
    this.featured = [];
  }

  /** The insert menu "More" holds: insert from it as a host would from `<astl-insert-menu>`. */
  get menu(): AstlInsertMenu | null {
    return this.renderRoot.querySelector<AstlInsertMenu>('astl-insert-menu');
  }

  /**
   * Opens "More" with its search; `returnTo` is where the focus goes when it closes without an insert: the "More"
   * button (default), or the editor.
   */
  async openMore(returnTo: 'button' | 'editor' = 'button'): Promise<void> {
    this.#returnTo = returnTo;
    await this.#open('more');
  }

  #returnTo: 'button' | 'editor' = 'button';

  override connectedCallback(): void {
    super.connectedCallback();
    this.#follow();
    document.addEventListener('pointerdown', this.#outside, true);
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.#follow();
    document.removeEventListener('pointerdown', this.#outside, true);
  }

  protected override willUpdate(changed: PropertyValues<this>): void {
    super.willUpdate(changed);
    if (changed.has('adapter')) this.#follow();
    this.#state = this.adapter?.formatState?.() ?? NO_STATE;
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

  /** A press outside the open popup and its button closes it. */
  #outside = (event: Event): void => {
    if (this.#popup === null) return;
    const path = event.composedPath();
    const popup = this.renderRoot.querySelector(`#${this.#popup}`);
    const opener = this.renderRoot.querySelector(`[data-popup="${this.#popup}"]`);
    if ((popup !== null && path.includes(popup)) || (opener !== null && path.includes(opener))) return;
    // The picture dialog of "More" sits outside the popover in the top layer, above it.
    if (path.some((node) => node instanceof Element && node.localName === 'astl-picture-dialog')) return;
    this.#close(false);
  };

  async #open(popup: Popup): Promise<void> {
    if (this.#popup !== null && this.#popup !== popup) this.#close(false);
    this.#popup = popup;
    this.#linkError = false;
    if (popup === 'more') this.#query = '';
    this.requestUpdate();
    await this.updateComplete;
    const element = this.renderRoot.querySelector<HTMLElement>(`#${popup}`);
    const opener = this.renderRoot.querySelector<HTMLElement>(`[data-popup="${popup}"]`);
    if (element === null || opener === null) return;
    if (!element.matches(':popover-open')) element.showPopover();
    this.#place(element, opener);
    const first =
      popup === 'style'
        ? (element.querySelector<HTMLElement>('[aria-checked="true"]') ?? element.querySelector('button'))
        : element.querySelector<HTMLElement>('input');
    first?.focus();
  }

  /** Closes the open popup; the focus goes back to its button (`back`), or wherever `#returnTo` says. */
  #close(back: boolean): void {
    const popup = this.#popup;
    if (popup === null) return;
    this.#popup = null;
    const element = this.renderRoot.querySelector<HTMLElement>(`#${popup}`);
    if (element?.matches(':popover-open') === true) element.hidePopover();
    const returnTo = this.#returnTo;
    this.#returnTo = 'button';
    if (back && returnTo === 'editor') this.adapter?.focus?.();
    else if (back) this.renderRoot.querySelector<HTMLElement>(`[data-popup="${popup}"]`)?.focus();
    this.requestUpdate();
  }

  /** Puts a popup below its button, its start edge on the button's, inside the viewport. */
  #place(popup: HTMLElement, opener: HTMLElement): void {
    const rect = opener.getBoundingClientRect();
    const rtl = getComputedStyle(opener).direction === 'rtl';
    const width = popup.offsetWidth;
    const room = document.documentElement.clientWidth;
    const start = rtl ? room - rect.right : rect.left;
    const inset = Math.max(8, Math.min(start, room - width - 8));
    popup.style.setProperty('inset-inline-start', `${inset}px`);
    popup.style.setProperty('inset-block-start', `${rect.bottom + 4}px`);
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
      if (name === 'page-break') {
        if (this.adapter?.splitPage === undefined) continue;
        const label = this.t('insert.pageBreak');
        items.push({
          id: 'insert-page-break',
          label,
          text: label,
          icon: GLYPHS.page,
          iconName: 'files',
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
        disabled,
        data: template === undefined ? { tag } : { tag, template },
        press: () => void this.#insert(name),
      });
    }
    return items;
  }

  /** The bar's buttons in order, by group. */
  #groups(): Item[][] {
    const adapter = this.adapter;
    const authoring = this.authoring;
    const state = this.#state;
    const groups: Item[][] = [];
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
      const styleName = this.t(`toolbar.${current ?? 'paragraph'}`);
      groups.push([
        {
          id: 'style',
          label: this.t('toolbar.style', { style: styleName }),
          text: styleName,
          icon: ICONS.chevron,
          iconName: 'chevron',
          disabled: !STYLES.some((style) => state.enabled.includes(style)),
          popup: 'style',
          press: () => void this.#open('style'),
        },
      ]);
      groups.push([...MARKS.map((mark) => formatItem(mark)), formatItem('link', 'link')]);
      groups.push(LISTS.map((list) => formatItem(list)));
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
      groups.push([history('undo'), history('redo')]);
    }
    if (adapter?.wrap !== undefined && authoring !== null) {
      const wraps = authoring.descriptors.filter((d) => d.wrap !== undefined);
      if (wraps.length > 0) {
        groups.push(
          wraps.map((d) => {
            const label = authoring.t(d.manifest.messages, d.wrap?.label ?? '');
            return {
              id: `wrap-${d.manifest.tag}`,
              label,
              text: label,
              icon: ICONS.wrap,
              iconName: 'wrap',
              data: { wrap: d.manifest.tag },
              press: () => {
                this.adapter?.wrap?.(d.manifest.tag);
                this.#done();
              },
            };
          }),
        );
      }
    }
    const more: Item = {
      id: 'more',
      label: this.t('toolbar.more'),
      text: this.t('toolbar.more'),
      icon: ICONS.more,
      iconName: 'more',
      disabled: adapter === null,
      popup: 'more',
      press: () => {
        if (this.#popup === 'more') this.#close(true);
        else void this.#open('more');
      },
    };
    groups.push([...this.#featuredItems(), more]);
    return groups;
  }

  #keydown(event: KeyboardEvent): void {
    const target = (event.target as HTMLElement).closest<HTMLElement>('[data-item]');
    if (target === null) return;
    const index = Number(target.dataset.item);
    const item = this.#items[index];
    if (item?.popup === 'style' && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
      event.preventDefault();
      if (item.disabled !== true) void this.#open('style');
      return;
    }
    this.#roving.keydown(event, index);
  }

  #button(item: Item, index: number): TemplateResult {
    const unavailable = item.disabled === true;
    return html`<button
      type="button"
      part="button"
      class=${item.text === null ? 'icon-only' : 'labelled'}
      data-item=${index}
      data-id=${item.id}
      data-tag=${item.data?.tag ?? nothing}
      data-template=${item.data?.template ?? nothing}
      data-content=${item.data?.content ?? nothing}
      data-popup=${item.popup ?? nothing}
      tabindex=${this.#roving.tabIndex(index)}
      aria-label=${item.text === null || item.id === 'style' ? item.label : nothing}
      title=${item.text === null ? item.label : nothing}
      aria-pressed=${item.pressed === undefined ? nothing : String(item.pressed)}
      aria-disabled=${unavailable ? 'true' : nothing}
      aria-haspopup=${item.popup === undefined ? nothing : item.popup === 'style' ? 'menu' : 'dialog'}
      aria-expanded=${item.popup === undefined ? nothing : String(this.#popup === item.popup)}
      aria-controls=${item.popup ?? nothing}
      @click=${() => {
        this.#roving.focus(index);
        if (!unavailable) item.press();
      }}
    >
      ${
        item.id === 'style'
          ? html`<span>${item.text}</span>
            <svg class="icon chevron" part="icon icon-chevron" viewBox="0 0 20 20" aria-hidden="true" focusable="false">${item.icon}</svg>`
          : html`<svg class="icon" part="icon icon-${item.iconName}" data-icon=${item.iconName} viewBox="0 0 20 20" aria-hidden="true" focusable="false">${item.icon}</svg>
            ${item.text === null ? nothing : html`<span>${item.text}</span>`}`
      }
    </button>`;
  }

  #styleMenu(): TemplateResult {
    const state = this.#state;
    const choose = (style: EditorFormat) => {
      this.#close(false);
      if (!state.active.includes(style) || style === 'paragraph') this.#format(style);
      else this.#done();
    };
    const keydown = (event: KeyboardEvent) => {
      const buttons = [...(event.currentTarget as HTMLElement).querySelectorAll<HTMLElement>('button')];
      const at = buttons.indexOf(event.target as HTMLElement);
      const step = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0;
      if (step !== 0) {
        event.preventDefault();
        buttons[(at + step + buttons.length) % buttons.length]?.focus();
      } else if (event.key === 'Home' || event.key === 'End') {
        event.preventDefault();
        buttons[event.key === 'Home' ? 0 : buttons.length - 1]?.focus();
      } else if (event.key === 'Escape') {
        event.preventDefault();
        this.#close(true);
      } else if (event.key === 'Tab') this.#close(false);
    };
    return html`<div
      id="style"
      class="menu"
      popover="manual"
      role="menu"
      aria-label=${this.t('toolbar.style', { style: this.t(`toolbar.${STYLES.find((s) => state.active.includes(s)) ?? 'paragraph'}`) })}
      part="style-menu"
      @keydown=${keydown}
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
        if (event.key === 'Escape') {
          event.preventDefault();
          this.#close(true);
        } else if (event.key === 'Enter' && (event.target as HTMLElement).localName === 'input') {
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

  #morePopup(): TemplateResult {
    const authoring = this.authoring;
    return html`<div
      id="more"
      class="more"
      popover="manual"
      role="dialog"
      aria-label=${this.t('toolbar.more')}
      part="more"
      @keydown=${(event: KeyboardEvent) => {
        if (event.key === 'Escape') {
          event.preventDefault();
          this.#close(true);
        }
      }}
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
      ></astl-insert-menu>
    </div>`;
  }

  protected override render(): TemplateResult | typeof nothing {
    if (this.authoring === null) return nothing;
    const { lang, dir } = this.ui;
    const groups = this.#groups();
    this.#items = groups.flat();
    let index = 0;
    // The picture dialog is outside the popovers: a picture asked for from "More" or a featured button shows while
    // they are closed.
    return html`<div
        class="bar"
        part="toolbar"
        role="toolbar"
        aria-label=${this.t('toolbar.label')}
        lang=${lang}
        dir=${dir}
        @mousedown=${(event: MouseEvent) => {
          // A press keeps the editor's focus and selection.
          if ((event.target as HTMLElement).closest('button') !== null) event.preventDefault();
        }}
        @keydown=${(event: KeyboardEvent) => this.#keydown(event)}
      >
        ${groups.map(
          (
            group,
            at,
          ) => html`<div class=${at === groups.length - 1 ? 'group inserts' : 'group'} role="presentation">
            ${group.map((item) => this.#button(item, index++))}
          </div>`,
        )}
      </div>
      <div lang=${lang} dir=${dir}>${this.#styleMenu()} ${this.#linkPopup()} ${this.#morePopup()}</div>
      <astl-picture-dialog .authoring=${this.authoring}></astl-picture-dialog>`;
  }

  protected override updated(changed: PropertyValues<this>): void {
    super.updated(changed);
    const menu = this.menu;
    if (menu !== null) menu.dialog = this.renderRoot.querySelector('astl-picture-dialog');
    // Popups stay where their buttons are while the page scrolls or the bar wraps.
    if (this.#popup === null) return;
    const element = this.renderRoot.querySelector<HTMLElement>(`#${this.#popup}`);
    const opener = this.renderRoot.querySelector<HTMLElement>(`[data-popup="${this.#popup}"]`);
    if (element !== null && opener !== null && element.matches(':popover-open')) this.#place(element, opener);
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'astl-toolbar': AstlToolbar;
  }
}
