/**
 * InteractionManifest: the ONLY per-type schema. Plain data, shared by the engine (sanitiser allow-list, validation,
 * view allow-list), the player (attribute parsing), the editor (node attributes, default inspector), docs, JSON Schema
 * and agent tool schemas. Nothing else may restate an interaction's attributes.
 */
import type { ScoringRule } from './scoring.js';

/**
 * - `public`: kept in the view as written.
 * - `private`: kept only in the answer key / never leaves the server.
 * - `derived`: computed by the definition's `toView`; authors cannot write it.
 */
export type Visibility = 'public' | 'private' | 'derived';

/**
 * - `id`: a source id local to the interaction (e.g. an option id); replaced by an opaque id in the view.
 * - `boolean`: HTML boolean attribute (present = true; `"false"` is invalid).
 * - `url`: checked by the engine's UrlPolicy; a blocked URL is removed with a URL_BLOCKED warning.
 */
export type AttributeType = 'string' | 'boolean' | 'integer' | 'number' | 'enum' | 'id' | 'url';

export interface AttributeSpec {
  readonly name: string;
  readonly type: AttributeType;
  readonly visibility: Visibility;
  readonly required?: boolean;
  /** Allowed values for `enum`. */
  readonly values?: readonly string[];
  /** Inclusive bounds for `integer` and `number`. */
  readonly min?: number;
  readonly max?: number;
  /** Value used when the attribute is absent. Documented and shown by the editor. */
  readonly default?: string | number | boolean;
}

/**
 * A child element type an interaction accepts, e.g. `<astl-option>` inside `<astl-choice>`.
 * - `content: 'text'`: plain text only (e.g. an accepted alternative answer).
 * - `content: 'inline'`: rich inline content (emphasis, `lang` spans, math).
 */
export interface ChildSpec {
  readonly tag: string;
  readonly visibility: 'public' | 'private';
  readonly content: 'text' | 'inline';
  readonly min: number;
  /** null = unbounded. */
  readonly max: number | null;
  readonly attributes: readonly AttributeSpec[];
}

/**
 * Scoring modes an author can pick with the `scoring` attribute, each mapped to one engine rule.
 * Mode names speak the author's language (`all`, `per-option`); rules are the three engine rules.
 */
export interface ScoringSpec {
  readonly default: string;
  readonly modes: Readonly<Record<string, ScoringRule>>;
}

export interface InteractionManifest {
  /** Custom element name. Built-ins use the `astl-` prefix; third parties use their own. */
  readonly tag: string;
  /** Element format version, written as `v="n"` in views. Bump on incompatible changes and add a migration. */
  readonly version: number;
  /** `inline` sits inside text (a gap); `block` stands between paragraphs (a multiple choice). */
  readonly display: 'inline' | 'block';
  /** Ungraded types (flashcards, media) have no slots and no scoring. */
  readonly graded: boolean;
  /** Type-specific attributes. The common ones (`id`, `v`, `scoring`, `points`) come from `COMMON_ATTRIBUTES`. */
  readonly attributes: readonly AttributeSpec[];
  readonly children: readonly ChildSpec[];
  /** null for ungraded types. */
  readonly scoring: ScoringSpec | null;
  /** Slot kinds the definition produces; each must be registered with the engine. */
  readonly slotKinds: readonly string[];
  /** Issue codes the definition may report (namespace = `messages`). */
  readonly issues: readonly string[];
  /** i18n namespace for this type's messages, e.g. `astl.gap`. */
  readonly messages: string;
  /** Accessibility contract, used by docs and conformance: ARIA pattern and the keys that operate it. */
  readonly a11y: { readonly pattern: string; readonly keys: readonly string[] };
  /** `part` names the element exposes for `::part()` styling. Public theming API. */
  readonly cssParts: readonly string[];
}

/** Attributes every interaction accepts. `scoring` and `points` only apply to graded types. */
export const COMMON_ATTRIBUTES: readonly AttributeSpec[] = [
  /** Source id, unique in the document. Views carry an opaque id instead. */
  { name: 'id', type: 'id', visibility: 'public', required: true },
  /** Element format version. Optional in sources (absent = 1); the compiler always writes the current one. */
  { name: 'v', type: 'integer', visibility: 'public', min: 1 },
];

export const SCORING_ATTRIBUTES: readonly AttributeSpec[] = [
  /** One of the manifest's scoring modes; absent = the manifest's default mode. */
  { name: 'scoring', type: 'string', visibility: 'private' },
  /** Points of the element's scoring group. */
  { name: 'points', type: 'number', visibility: 'private', min: 0.01, max: 1000, default: 1 },
];

/** Every attribute an element of this type may carry, common ones first. */
export function allAttributes(manifest: InteractionManifest): readonly AttributeSpec[] {
  const scoring = manifest.scoring === null ? [] : SCORING_ATTRIBUTES;
  return [...COMMON_ATTRIBUTES, ...scoring, ...manifest.attributes];
}
