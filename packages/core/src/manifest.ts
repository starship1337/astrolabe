/**
 * ComponentManifest: the ONLY per-type schema. Plain data, shared by the engine (sanitiser allow-list, validation,
 * view allow-list), the player (attribute parsing), the editor (node attributes, default inspector), docs, JSON Schema
 * and agent tool schemas. Nothing else may restate a component's attributes.
 */
import type { ScoringRule } from './scoring.js';
import { STYLE_TEMPLATE_ATTRIBUTE } from './style.js';

/**
 * - `public`: kept in the view as written.
 * - `private`: kept only in the answer key / never leaves the server.
 * - `derived`: computed by the definition's `toView`; authors cannot write it.
 */
export type Visibility = 'public' | 'private' | 'derived';

/**
 * - `id`: a source id local to the component (e.g. an option id); replaced by an opaque id in the view.
 * - `boolean`: HTML boolean attribute (present = true; `"false"` is invalid).
 * - `url`: checked by the engine's UrlPolicy; a blocked URL is removed with a URL_BLOCKED warning.
 * - `tokens`: one or more of `values`, with spaces between them and in any order, as in HTML's `class` (`tokensOf` reads
 *   it). Its `default` is written the same way.
 */
export type AttributeType = 'string' | 'boolean' | 'integer' | 'number' | 'enum' | 'id' | 'url' | 'tokens';

export interface AttributeSpec {
  readonly name: string;
  readonly type: AttributeType;
  readonly visibility: Visibility;
  readonly required?: boolean;
  /** Allowed values for `enum`, and those `tokens` picks from. */
  readonly values?: readonly string[];
  /** Inclusive bounds for `integer` and `number`. */
  readonly min?: number;
  readonly max?: number;
  /** Value used when the attribute is absent. Documented and shown by the editor. */
  readonly default?: string | number | boolean;
  /**
   * Only on a boolean attribute of a graded type: an element that sets it is answered but not graded (a choice that
   * asks for an opinion). Its slots are open ones, stored with no verdict and no points; it has no Check of its own and
   * takes no help. The type lists an ungraded slot kind too (`open`), which only such elements produce.
   */
  readonly ungraded?: boolean;
}

/**
 * A child element type a component accepts, e.g. `<astl-option>` inside `<astl-choice>`.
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
  /**
   * Only in a type with rich content (`content: 'flow'`). Absent: the child sits in that content's text (a word to
   * select). `'lead'`: it stands before the content, never in its text (a prompt, the colours words are marked in);
   * several leading children keep the order they are declared in.
   */
  readonly place?: 'lead';
}

/**
 * Scoring modes an author can pick with the `scoring` attribute, each mapped to one engine rule.
 * Mode names speak the author's language (`all`, `per-option`); rules are the three engine rules.
 */
export interface ScoringSpec {
  readonly default: string;
  readonly modes: Readonly<Record<string, ScoringRule>>;
}

/**
 * Presentation variants, picked by authors with the public `variant` attribute: how the element looks and behaves for
 * the student (a gap that grows while typing, a select with a search box), never what it grades or which answers
 * exist, so every variant of a source grades the same. The engine validates the value (an enum of `values`), elements
 * render it, the authoring kit offers it (labels: `editor.value.variant.<value>` in the manifest's namespace).
 * Adding a variant is not a breaking change; removing one or changing the default is (bump `version`).
 */
export interface VariantSpec {
  /** Used when the attribute is absent or unknown to an older player. */
  readonly default: string;
  /** Kebab-case names, `default` included. */
  readonly values: readonly string[];
}

export interface ComponentManifest {
  /** Custom element name. Built-ins use the `astl-` prefix; third parties use their own. */
  readonly tag: string;
  /** Element format version, written as `v="n"` in views. Bump on incompatible changes and add a migration. */
  readonly version: number;
  /** `inline` sits inside text (a gap); `block` stands between paragraphs (a multiple choice). */
  readonly display: 'inline' | 'block';
  /**
   * Whether the type is scored. Graded types form one scoring group of graded slots. Ungraded types have no scoring
   * and add nothing to the maximum: they produce no slots (flash cards, media), or only slots stored with the attempt
   * for a teacher (a long answer, a drawing).
   */
  readonly graded: boolean;
  /** Type-specific attributes. The common ones (`id`, `v`, `scoring`, `points`) come from `COMMON_ATTRIBUTES`. */
  readonly attributes: readonly AttributeSpec[];
  /**
   * Absent: the element holds its declared children only. `'flow'` (blocks only): it wraps rich content as a page
   * holds it (paragraphs, headings, lists, quotes, figures, formatting, pictures; no components), and its declared
   * children are inline children that sit in that content's text where an inline component may sit (a word to
   * select in a passage), except those with `place: 'lead'`, which come first, before the content and in the order
   * they are declared (a prompt); `min` and `max` count them wherever they are.
   */
  readonly content?: 'flow';
  readonly children: readonly ChildSpec[];
  /** null for ungraded types. */
  readonly scoring: ScoringSpec | null;
  /** null for types with a single presentation. */
  readonly variants: VariantSpec | null;
  /**
   * Slot kinds the definition produces; each must be registered with the engine. Graded types list graded kinds only,
   * ungraded types ungraded ones only (`open`, `writing`, `drawing`, `file`).
   */
  readonly slotKinds: readonly string[];
  /**
   * Only on a type without slots: it serves the questions around it and is nothing without them (a bank of the words
   * gaps take). Like a type with slots, it may not stand in a reference sheet (`fitsReference`).
   */
  readonly servesQuestions?: true;
  /** Issue codes the definition may report (namespace = `messages`). */
  readonly issues: readonly string[];
  /** i18n namespace for this type's messages, e.g. `astl.gap`. */
  readonly messages: string;
  /** Accessibility contract, used by docs and conformance: ARIA pattern and the keys that operate it. */
  readonly a11y: { readonly pattern: string; readonly keys: readonly string[] };
  /** `part` names the element exposes for `::part()` styling. Public theming API. */
  readonly cssParts: readonly string[];
}

/** Attributes every component accepts. `scoring` and `points` only apply to graded types. */
export const COMMON_ATTRIBUTES: readonly AttributeSpec[] = [
  /** Source id, unique in the document. Views carry an opaque id instead. */
  { name: 'id', type: 'id', visibility: 'public', required: true },
  /** Element format version. Optional in sources (absent = 1); the compiler always writes the current one. */
  { name: 'v', type: 'integer', visibility: 'public', min: 1 },
  /** A registered StyleTemplate with the `component` scope (see style.ts); checked by the engine's registry. */
  { name: STYLE_TEMPLATE_ATTRIBUTE, type: 'string', visibility: 'public' },
];

export const SCORING_ATTRIBUTES: readonly AttributeSpec[] = [
  /** One of the manifest's scoring modes; absent = the manifest's default mode. */
  { name: 'scoring', type: 'string', visibility: 'private' },
  /** Points of the element's scoring group. */
  { name: 'points', type: 'number', visibility: 'private', min: 0.01, max: 1000, default: 1 },
];

/** The `variant` attribute of a type with variants: an enum of the manifest's variant names. */
export function variantAttribute(variants: VariantSpec): AttributeSpec {
  return {
    name: 'variant',
    type: 'enum',
    visibility: 'public',
    values: variants.values,
    default: variants.default,
  };
}

/** Every attribute an element of this type may carry, common ones first. */
export function allAttributes(manifest: ComponentManifest): readonly AttributeSpec[] {
  const scoring = manifest.scoring === null ? [] : SCORING_ATTRIBUTES;
  const variant = manifest.variants === null ? [] : [variantAttribute(manifest.variants)];
  return [...COMMON_ATTRIBUTES, ...scoring, ...variant, ...manifest.attributes];
}

/** The values a `tokens` attribute lists, in the order written, each once. */
export function tokensOf(value: string | null | undefined): string[] {
  return [...new Set((value ?? '').split(/\s+/u).filter((token) => token !== ''))];
}

/** Whether elements of the type may stand in a reference sheet: they neither ask anything nor serve what does. */
export function fitsReference(manifest: ComponentManifest): boolean {
  return manifest.slotKinds.length === 0 && manifest.servesQuestions !== true;
}

/** JSON with object keys sorted, so equal specs compare equal whatever order their keys are written in. */
function canonical(value: unknown): string {
  return JSON.stringify(value, (_key, v: unknown) =>
    v !== null && typeof v === 'object' && !Array.isArray(v)
      ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1)))
      : v,
  );
}

/**
 * Whether two child specs may share a tag: the same visibility and attributes (in any order), so the tag carries the
 * same data and keeps the same things private in every type that declares it (`astl-prompt`, `astl-option`). Content
 * and counts are each type's own: a select's options are plain text, a choice's options rich.
 */
export function sameChildSpec(a: ChildSpec, b: ChildSpec): boolean {
  const attributes = (spec: ChildSpec) =>
    canonical([...spec.attributes].sort((x, y) => (x.name < y.name ? -1 : x.name > y.name ? 1 : 0)));
  return a.visibility === b.visibility && attributes(a) === attributes(b);
}

/** A child tag two of the manifests declare with specs that differ (see `sameChildSpec`), or null when none does. */
export function childTagConflict(
  manifests: readonly ComponentManifest[],
): { readonly tag: string; readonly components: readonly [string, string] } | null {
  const first = new Map<string, { readonly component: string; readonly spec: ChildSpec }>();
  for (const manifest of manifests) {
    for (const child of manifest.children) {
      const seen = first.get(child.tag);
      if (seen === undefined) first.set(child.tag, { component: manifest.tag, spec: child });
      else if (!sameChildSpec(seen.spec, child)) {
        return { tag: child.tag, components: [seen.component, manifest.tag] };
      }
    }
  }
  return null;
}
