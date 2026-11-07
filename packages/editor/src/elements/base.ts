import {
  type Direction,
  directionOf,
  type EditorAdapter,
  type EditorSelection,
  type MessageParams,
} from '@astl/core';
import { LitElement, type PropertyDeclarations, type PropertyValues } from 'lit';
import type { Authoring } from '../authoring.js';
import { EDITOR_NAMESPACE } from '../messages.js';

/**
 * Base of the kit elements: `authoring` and `adapter` properties, a subscription to the adapter's events while
 * connected (re-rendering by default) and UI strings in the authoring locale.
 */
export class AuthoringElement extends LitElement {
  static override properties: PropertyDeclarations = {
    authoring: { attribute: false },
    adapter: { attribute: false },
  };

  declare authoring: Authoring | null;
  declare adapter: EditorAdapter | null;

  #subscription: { readonly adapter: EditorAdapter; readonly off: () => void } | null = null;

  constructor() {
    super();
    this.authoring = null;
    this.adapter = null;
  }

  override connectedCallback(): void {
    super.connectedCallback();
    this.#subscribe();
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.#unsubscribe();
  }

  protected override willUpdate(changed: PropertyValues<this>): void {
    if (changed.has('adapter')) this.#subscribe();
  }

  #subscribe(): void {
    const adapter = this.isConnected ? this.adapter : null;
    if ((this.#subscription?.adapter ?? null) === adapter) return;
    this.#unsubscribe();
    if (adapter === null) return;
    const offs = [
      adapter.onChange(() => this.sourceChanged()),
      adapter.onSelectionChange((selection) => this.selectionChanged(selection)),
      adapter.onCursorChange?.(() => this.cursorChanged()) ?? (() => {}),
    ];
    this.#subscription = {
      adapter,
      off: () => {
        for (const off of offs) off();
      },
    };
  }

  #unsubscribe(): void {
    this.#subscription?.off();
    this.#subscription = null;
  }

  /** The document changed. */
  protected sourceChanged(): void {
    this.requestUpdate();
  }

  /** The cursor entered or left a component. */
  protected selectionChanged(_selection: EditorSelection | null): void {
    this.requestUpdate();
  }

  /** The cursor moved, or the document or its history changed. Most elements have nothing to do. */
  protected cursorChanged(): void {}

  /** A kit message (`astl.editor`) in the authoring locale. */
  protected t(key: string, params?: MessageParams): string {
    return this.authoring?.t(EDITOR_NAMESPACE, key, params) ?? key;
  }

  /** Language and direction of the UI strings. */
  protected get ui(): { readonly lang: string; readonly dir: Direction } {
    const lang = this.authoring?.locale ?? 'en';
    return { lang, dir: directionOf(lang) };
  }
}
