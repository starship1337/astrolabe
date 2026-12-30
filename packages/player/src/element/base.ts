/**
 * Base classes for component elements. They implement the parts of PlayerElementApi every element shares, so an
 * component author writes rendering and answer mapping only. Elements also work outside a player: until
 * `attach()` is called they use an English context built from their own catalogs.
 */
import {
  type Answers,
  type AttributeSpec,
  allAttributes,
  type ChangeDetail,
  type ComponentManifest,
  createI18n,
  type Direction,
  directionOf,
  type ElementFeedback,
  type GroupVerdict,
  type MessageCatalog,
  type MessageParams,
  type PlayerElementApi,
  PlayerEvent,
  type SlotId,
  type SlotVerdict,
  type Solution,
  type Translate,
  tokensOf,
  type Units,
} from '@astl/core';
import { html, LitElement, nothing, type PropertyDeclarations, type TemplateResult } from 'lit';
import { announce, documentLiveRegion, renderVerdict, type VerdictOptions } from '../a11y.js';
import type { PlayerContext } from '../files.js';
import { elementTranslator, PLAYER_NAMESPACE, playerMessages } from '../messages.js';

function defaultContext(type: typeof AstlElement): PlayerContext {
  const i18n = createI18n({ catalogs: [...playerMessages, ...type.messages] });
  return {
    locale: 'en',
    t: elementTranslator(i18n, 'en', type.manifest?.messages ?? PLAYER_NAMESPACE),
    announce: (message) => announce(documentLiveRegion(), message),
    number: 0,
    seed: null,
  };
}

/** 32-bit FNV-1a hash of a string. */
function hash(value: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < value.length; i++) {
    h ^= value.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** mulberry32: a small, good-enough PRNG for UI shuffles (not for anything secret). */
function random(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Deterministic Fisher-Yates shuffle: the same seed always gives the same order. */
export function seededShuffle<T>(items: readonly T[], seed: string): T[] {
  const next = random(hash(seed));
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [out[i], out[j]] = [out[j] as T, out[i] as T];
  }
  return out;
}

export abstract class AstlElement extends LitElement implements PlayerElementApi {
  /** The element type's manifest: drives the typed attribute getters and the default message namespace. */
  static manifest: ComponentManifest | null = null;
  /** Catalogs of the manifest's namespace, used until a player attaches its own context. */
  static messages: readonly MessageCatalog[] = [];

  static override properties: PropertyDeclarations = {
    feedback: { attribute: false },
    solution: { attribute: false },
    disabled: { type: Boolean },
  };

  /** Verdicts to show; null clears them. Editing a slot clears its own verdict and the group verdict. */
  declare feedback: ElementFeedback | null;
  /** Correct answers to show next to the student's; null hides them. */
  declare solution: Solution | null;
  declare disabled: boolean;
  #context: PlayerContext | null = null;
  /** `t` as a value, for `renderVerdict`. */
  readonly #t: Translate = (key, params) => this.t(key, params);

  constructor() {
    super();
    this.feedback = null;
    this.solution = null;
    this.disabled = false;
    // A controller runs after every render, before the element's own `updated()`, which need not call super.
    this.addController({ hostUpdated: () => this.#assignSlots() });
  }

  /**
   * Source content in a player's light DOM (HTML with answers) is input for the compiler and never shown: such
   * elements stay inert, with no shadow root and no render. The player mounts its own copy of the compiled view.
   */
  override connectedCallback(): void {
    if (this.closest('astl-player') !== null) return;
    super.connectedCallback();
  }

  abstract get slotIds(): readonly SlotId[];
  abstract getAnswers(): Answers;
  abstract setAnswers(answers: Answers): void;
  abstract units(): Units;

  /** The player's context, or the default English one. */
  get context(): PlayerContext {
    this.#context ??= defaultContext(this.constructor as typeof AstlElement);
    return this.#context;
  }

  attach(context: PlayerContext): void {
    this.#context = context;
    this.requestUpdate();
  }

  /** A message in the UI locale: the element's namespace first, then the shared `astl.player` one. */
  protected t(key: string, params?: MessageParams): string {
    return this.context.t(key, params);
  }

  protected announce(message: string): void {
    this.context.announce(message);
  }

  /** UI language and direction (the context locale), for UI strings rendered inside content. */
  protected get uiLanguage(): { readonly lang: string; readonly dir: Direction } {
    const lang = this.context.locale;
    return { lang, dir: directionOf(lang) };
  }

  /** Content language at this element (closest `lang`), for inputs and spell checking. */
  protected get contentLang(): string {
    return this.closest('[lang]')?.getAttribute('lang') ?? '';
  }

  /**
   * Reports changed slots (`''` = cleared) to the player and clears their verdicts, and that of `item`, the item of
   * several slots they count in (`feedback.items`): the other items keep theirs.
   */
  protected emitChange(answers: Answers, item?: string): void {
    const feedback = this.feedback;
    if (feedback) {
      const slots = { ...feedback.slots };
      for (const id of Object.keys(answers)) delete slots[id];
      const items = { ...feedback.items };
      if (item !== undefined) delete items[item];
      this.feedback = { slots, group: null, ...(item === undefined ? {} : { items }) };
    }
    this.dispatchEvent(
      new CustomEvent<ChangeDetail>(PlayerEvent.change, {
        detail: { answers },
        bubbles: true,
        composed: true,
      }),
    );
  }

  protected slotVerdict(id: SlotId): SlotVerdict | null {
    return this.feedback?.slots[id] ?? null;
  }

  /** The verdict of an item of several slots (`ComponentDefinition.items`), by its id. */
  protected itemVerdict(id: string): GroupVerdict | null {
    return this.feedback?.items?.[id] ?? null;
  }

  protected get groupVerdict(): GroupVerdict | null {
    return this.feedback?.group ?? null;
  }

  /** A verdict's icon and word (`renderVerdict`) in the UI language, as part `verdict`; nothing without a verdict. */
  protected renderVerdict(
    verdict: GroupVerdict | null,
    options: VerdictOptions = {},
  ): TemplateResult | typeof nothing {
    return verdict === null
      ? nothing
      : renderVerdict(verdict, this.#t, { part: 'verdict', ...this.uiLanguage, ...options });
  }

  /** The group verdict line of a block (`p.group-verdict`, part `verdict`); nothing without a verdict. */
  protected renderGroupVerdict(
    verdict: GroupVerdict | null = this.groupVerdict,
  ): TemplateResult | typeof nothing {
    return verdict === null
      ? nothing
      : html`<p class="group-verdict" part="verdict" data-verdict=${verdict}>
          ${renderVerdict(verdict, this.#t, this.uiLanguage)}
        </p>`;
  }

  /** The light-DOM children with this tag and an id, in view order. */
  protected childElements(tag: string): HTMLElement[] {
    return Array.from(this.children).filter(
      (child): child is HTMLElement => child.localName === tag && child.id !== '',
    );
  }

  /**
   * Manual slot assignment (a shadow root with `slotAssignment: 'manual'`): the light DOM is projected as it is, never
   * moved or rewritten. `<slot data-tag="astl-prompt">` shows the first child with that tag; any other
   * `<slot data-<name>="<id>">` (`data-option`, `data-card`) the child with that id (child ids are unique in an element).
   */
  #assignSlots(): void {
    const root = this.shadowRoot;
    if (root?.slotAssignment !== 'manual') return;
    const children = Array.from(this.children);
    for (const slot of root.querySelectorAll('slot')) {
      const { tag, ...named } = slot.dataset;
      const [id] = Object.values(named);
      const child = children.find((c) =>
        tag === undefined ? id !== '' && c.id === id : c.localName === tag,
      );
      slot.assign(...(child === undefined ? [] : [child]));
    }
  }

  /** `items` in view order, or shuffled per attempt when the context has a seed (stable per seed and id). */
  protected shuffled<T>(items: readonly T[]): readonly T[] {
    const seed = this.context.seed;
    return seed === null ? items : seededShuffle(items, `${seed}:${this.id}`);
  }

  protected attributeSpec(name: string): AttributeSpec | undefined {
    const manifest = (this.constructor as typeof AstlElement).manifest;
    return manifest ? allAttributes(manifest).find((a) => a.name === name) : undefined;
  }

  /** A string, id or enum attribute; enum values outside the manifest's list give the default. */
  protected stringAttribute(name: string): string | null {
    const spec = this.attributeSpec(name);
    const value = this.getAttribute(name);
    const fallback = spec?.default === undefined ? null : String(spec.default);
    if (value === null) return fallback;
    if (spec?.type === 'enum' && !(spec.values ?? []).includes(value)) return fallback;
    return value;
  }

  /** An integer or number attribute within the manifest's bounds, else the default (or null). */
  protected numberAttribute(name: string): number | null {
    const spec = this.attributeSpec(name);
    const fallback = typeof spec?.default === 'number' ? spec.default : null;
    const raw = this.getAttribute(name);
    if (raw === null || raw.trim() === '') return fallback;
    const value = Number(raw);
    if (!Number.isFinite(value) || (spec?.type === 'integer' && !Number.isInteger(value))) return fallback;
    if ((spec?.min !== undefined && value < spec.min) || (spec?.max !== undefined && value > spec.max)) {
      return fallback;
    }
    return value;
  }

  /** The values a `tokens` attribute lists that the manifest knows, in its order; the default's when there are none. */
  protected tokensAttribute(name: string): readonly string[] {
    const spec = this.attributeSpec(name);
    const known = (text: string | null): readonly string[] => {
      const tokens = tokensOf(text);
      return (spec?.values ?? []).filter((value) => tokens.includes(value));
    };
    const written = known(this.getAttribute(name));
    return written.length > 0 ? written : known(String(spec?.default ?? ''));
  }

  /** An HTML boolean attribute: present = true. */
  protected booleanAttribute(name: string): boolean {
    return this.hasAttribute(name);
  }
}

/** An element with exactly one slot whose id is the element id (a gap, a single choice, a slider). */
export abstract class SingleSlotElement extends AstlElement {
  static override properties: PropertyDeclarations = {
    value: { state: true },
  };

  /** The current answer; `''` = unanswered. */
  declare protected value: string;

  constructor() {
    super();
    this.value = '';
  }

  /** A worked example (`example` in the view): answered already, read-only, with no slot and nothing to count. */
  protected get example(): string | null {
    const example = this.getAttribute('example');
    return example === null || example.trim() === '' ? null : example;
  }

  get slotIds(): readonly SlotId[] {
    return this.id === '' || this.example !== null ? [] : [this.id];
  }

  getAnswers(): Answers {
    return this.id === '' || this.value === '' || this.example !== null ? {} : { [this.id]: this.value };
  }

  setAnswers(answers: Answers): void {
    const value = answers[this.id];
    if (value !== undefined && this.example === null) this.value = value;
  }

  units(): Units {
    if (this.example !== null) return { answered: 0, total: 0 };
    return { answered: this.value.trim() === '' ? 0 : 1, total: 1 };
  }

  /** Sets the answer from student input and reports it. */
  protected updateValue(value: string): void {
    if (value === this.value) return;
    this.value = value;
    this.emitChange({ [this.id]: value });
  }

  /** The slot verdict, else the group verdict (e.g. `empty`). */
  protected get verdict(): GroupVerdict | null {
    return this.slotVerdict(this.id) ?? this.groupVerdict;
  }

  /** The correct answer for this slot, when shown. */
  protected get solutionValue(): string | null {
    return this.solution?.[this.id] ?? null;
  }
}
