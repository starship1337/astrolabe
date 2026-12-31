/**
 * ComponentDefinition: the grading side of one component type, registered with the engine.
 * The engine owns parsing, sanitising, ids, pages, groups and hashing; a definition only answers
 * "is this element valid", "which slots and keys does it produce" and "what does its public view look like".
 */
import type { ElementNode } from './ast.js';
import type { Direction } from './format.js';
import type { MessageCatalog } from './i18n/types.js';
import type { IssueParams, Severity } from './issues.js';
import type { JsonObject } from './json.js';
import type { ComponentManifest } from './manifest.js';
import type { NormalisationProfile } from './slots.js';

export interface ValidateContext {
  /** Content language at this element (nearest `lang`, else the document's). */
  readonly lang: string;
  /** Engine-wide text comparison defaults (for duplicate checks); definitions apply their own attributes on top. */
  readonly profile: NormalisationProfile;
  /**
   * Reports an issue on the current element, or on one of its children (for a precise path).
   * `code` must be listed in the manifest's `issues`. Default severity: `error`.
   */
  report(code: string, params?: IssueParams, options?: { severity?: Severity; child?: ElementNode }): void;
  /**
   * Another component on the same page, by source id, sanitised as its own definition sees it (a drop names its word
   * bank); undefined when the page has none. Pages are played one at a time, so elements that work together share a
   * page. Definitions run once the whole document is read, so the element may come later in the source.
   */
  find(id: string): ElementNode | undefined;
}

export interface CompileContext {
  readonly lang: string;
  readonly dir: Direction;
  /** Engine-wide text comparison defaults; definitions apply their own attributes on top. */
  readonly profile: NormalisationProfile;
  /**
   * Opaque id for the current element (no argument) or for a source id local to it, e.g. an option id.
   * Deterministic for (secret, salt, element id, local id), so recompiling gives the same view.
   */
  opaque(localId?: string): string;
  /**
   * The opaque id of another component (by source id) or of a source id local to it, as that component's view writes
   * it: what a drop's view and key need of its word bank. Throws for an id `validate` did not check (no such component,
   * or no such local id).
   */
  opaqueOf(id: string, localId?: string): string;
  /**
   * Keyed permutation, a pure function of (element seed, `salt`, item count): calling it twice gives the same order,
   * so `slots` and `toView` agree. With `avoidOriginal`, 2+ items never come back in source order (use it when the
   * source order is the answer, e.g. ordering tasks). Use different salts for independent permutations.
   */
  permute<T>(items: readonly T[], options?: { avoidOriginal?: boolean; salt?: string }): T[];
}

/** One graded unit produced by an element. `key` must satisfy the registered SlotKind's `isKey`. */
export interface SlotSpec {
  /** Opaque slot id, from `context.opaque(...)`. */
  readonly id: string;
  readonly kind: string;
  readonly key: JsonObject;
}

/** A scoring group of an element graded in parts (see `ComponentDefinition.groups`). */
export interface GroupSpec {
  /** Opaque group id, from `context.opaque(localId)`: never the element's own id or one of its slot ids. */
  readonly id: string;
  /** Some of the element's slot ids, in reading order. A slot may sit in several groups (a crossword's crossing). */
  readonly slots: readonly string[];
}

/** Slots of an element that count together as one item (see `ComponentDefinition.items`). */
export interface ItemSpec {
  /** Opaque item id, from `context.opaque(localId)`: never the element's own id or one of its slot ids. */
  readonly id: string;
  /** Some of the element's slot ids, in reading order. A slot sits in one item only. */
  readonly slots: readonly string[];
}

export interface ComponentDefinition {
  readonly manifest: ComponentManifest;
  /** Catalogs of the manifest's namespace; the engine uses them to describe this type's issues. */
  readonly messages?: readonly MessageCatalog[];
  /**
   * Type-specific checks on a sanitised element. The engine has already checked everything the manifest says
   * (attribute types, enums, required attributes, child tags and counts, `id`).
   */
  validate(element: ElementNode, context: ValidateContext): void;
  /**
   * Local ids of slots that no child stands for (a crossword's cells), read from the valid element. Each gets an
   * opaque id as a child's id does: `context.opaque(localId)`, fixture ref `<id>/<localId>`. Start them with a digit,
   * so they never meet a child's id (source ids start with a letter). Absent: the children's ids only.
   */
  localIds?(element: ElementNode): readonly string[];
  /** Slots with their private keys, in reading order. Called only for valid elements. */
  slots(element: ElementNode, context: CompileContext): readonly SlotSpec[];
  /**
   * Whether the element shows a worked example (its `example` attribute): it is answered already, read-only, so it
   * has no slots and no scoring group, counts towards no score and needs no Check. Absent: never an example.
   */
  example?(element: ElementNode): boolean;
  /**
   * The scoring groups of an element graded in parts (a crossword's words): each scores by the rule of the
   * element's scoring mode and gets its points, and together they hold every slot. An `all-correct` part is `empty`,
   * not `incorrect`, until every slot of it has an answer (selection slots aside): what is in it may be another part's.
   * Null or absent: one group, with the element's id, of all its slots. Called for valid graded elements only, after
   * `slots`.
   */
  groups?(element: ElementNode, context: CompileContext): readonly GroupSpec[] | null;
  /**
   * What a rule that counts (`per-slot`, `proportional`) counts, where that is not each slot: slots that count
   * together, right when all of them are (a row of a grid whose cells are ticked one by one). Together they hold every
   * slot, each once. Null or absent: each slot counts. Called after `groups`, for elements that rule scores in one
   * group.
   */
  items?(element: ElementNode, context: CompileContext): readonly ItemSpec[] | null;
  /**
   * The public view element. Must not contain private attributes or private children; the engine enforces the
   * manifest allow-list afterwards and fails the compile if a private value would leak.
   */
  toView(element: ElementNode, context: CompileContext): ElementNode;
  /** Extra numbers for metadata (e.g. `{ words: 12 }`), stored as `<tag>.<name>`. */
  metadata?(element: ElementNode): Readonly<Record<string, number>>;
  /** `migrations[n]` upgrades a source element written for version n to n + 1. */
  readonly migrations?: Readonly<Record<number, (element: ElementNode) => ElementNode>>;
}
