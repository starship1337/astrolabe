/**
 * InteractionDefinition: the grading side of one interaction type, registered with the engine.
 * The engine owns parsing, sanitising, ids, pages, groups and hashing; a definition only answers
 * "is this element valid", "which slots and keys does it produce" and "what does its public view look like".
 */
import type { ElementNode } from './ast.js';
import type { Direction } from './format.js';
import type { MessageCatalog } from './i18n/types.js';
import type { IssueParams, Severity } from './issues.js';
import type { JsonObject } from './json.js';
import type { InteractionManifest } from './manifest.js';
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

export interface InteractionDefinition {
  readonly manifest: InteractionManifest;
  /** Catalogs of the manifest's namespace; the engine uses them to describe this type's issues. */
  readonly messages?: readonly MessageCatalog[];
  /**
   * Type-specific checks on a sanitised element. The engine has already checked everything the manifest says
   * (attribute types, enums, required attributes, child tags and counts, `id`).
   */
  validate(element: ElementNode, context: ValidateContext): void;
  /** Slots with their private keys, in reading order. Called only for valid elements. */
  slots(element: ElementNode, context: CompileContext): readonly SlotSpec[];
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
