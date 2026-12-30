/**
 * Compile outputs. A source compiles to three artefacts:
 * - view: public HTML (no answers), cacheable on a CDN under its SHA-256;
 * - key: private answer key, only for whoever grades;
 * - metadata: public facts for catalogues and hosts.
 */
import type { DocKind } from './content.js';
import type { FeedbackVariant } from './help.js';
import type { JsonObject } from './json.js';
import type { Criterion } from './rubric.js';
import type { ScoreBand } from './score-bands.js';
import type { ScoringGroup } from './scoring.js';

export const KEY_FORMAT_VERSION = 1;

export interface KeySlot {
  readonly kind: string;
  readonly key: JsonObject;
  /**
   * Opaque id of the component the slot belongs to, which is also the id of its scoring group, unless the component
   * is graded in parts (`ComponentDefinition.groups`): then its groups list the slot. Open slots (an ungraded kind)
   * belong to no group: no `groups` entry has this id or lists them.
   */
  readonly group: string;
  /** View page id. */
  readonly page: string;
}

/** A hint as the key holds it: its content (HTML of format 1) and the fraction 0..1 of the points it costs. */
export interface KeyHint {
  readonly html: string;
  readonly cost: number;
}

/** The help of one interaction, page or task (see help.ts): key-side, as it may give the answer away. */
export interface KeyHelp {
  readonly hints: readonly KeyHint[];
  /** HTML; null when there is none. */
  readonly explanation: string | null;
  /** HTML by variant, only the variants written. */
  readonly feedback: Readonly<Partial<Record<FeedbackVariant, string>>>;
  /**
   * A task's help, keyed by its Check element's view id: the view ids of the questions that Check has. Its hints cost
   * on their groups, and a check of all of them brings its feedback (by their overall verdict) and explanation.
   * Absent for an interaction's or a page's help.
   */
  readonly elements?: readonly string[];
}

/** The rubric of an open answer (see rubric.ts): key-side, as it holds the answer. */
export interface KeyRubric {
  /** The most a person may give; 0 when the rubric is only to compare with. */
  readonly points: number;
  readonly criteria: readonly (Criterion & { readonly points: number })[];
  /** An answer as the question's slot (`KeySlot.kind`) keeps it; null when there is none. */
  readonly modelAnswer: string | null;
  /** Plain text for whoever grades, never for a student; null when there is none. */
  readonly graderNote: string | null;
}

/** The text for a band of scores (see score-bands.ts), HTML of format 1. */
export interface KeyScoreBand extends ScoreBand {
  readonly html: string;
}

/** The advice by score: key-side, as it may say what the answers are. Only the parts there are. */
export interface KeyScoreBands {
  /** By the points of the whole document. */
  readonly document?: readonly KeyScoreBand[];
  /** By the points of a page, by view page id. */
  readonly pages?: Readonly<Record<string, readonly KeyScoreBand[]>>;
}

export interface AnswerKey {
  readonly format: typeof KEY_FORMAT_VERSION;
  /** Content language of the document. Slots inherit it unless their key says otherwise. */
  readonly lang: string;
  /** View hash this key belongs to. Hosts must store and serve them together. */
  readonly viewHash: string;
  readonly slots: Readonly<Record<string, KeySlot>>;
  readonly groups: readonly ScoringGroup[];
  /** View page ids in order. */
  readonly pages: readonly string[];
  /** Help by view element id, view page id and a task's Check element id; absent when the source has none. */
  readonly help?: Readonly<Record<string, KeyHelp>>;
  /** Rubrics by the view id of their open answer; absent when the source has none. */
  readonly rubrics?: Readonly<Record<string, KeyRubric>>;
  /** Advice by score; absent when the source has none. */
  readonly scoreBands?: KeyScoreBands;
}

export interface PageMetadata {
  /** View page id. */
  readonly id: string;
  readonly label: string | null;
  /** Answer slots on the page, open ones included. */
  readonly slots: number;
  readonly maxScore: number;
}

/** A reference sheet, which is no page: it counts in nothing else of the metadata. */
export interface ReferenceMetadata {
  /** View id of the sheet. */
  readonly id: string;
  readonly label: string;
}

export interface Metadata {
  readonly format: number;
  readonly lang: string;
  readonly dir: 'ltr' | 'rtl';
  /**
   * The document's `kind` when it is not `exercise`, the default: as in the view, the metadata of every exercise (and
   * every conformance golden) stays as it was. Absent means `exercise`.
   */
  readonly kind?: DocKind;
  readonly viewHash: string;
  readonly pages: readonly PageMetadata[];
  /** The reference sheets, in order; absent without any, so the metadata of every document without them stays as it was. */
  readonly references?: readonly ReferenceMetadata[];
  /** Element counts by tag, e.g. `{ "astl-gap": 5 }`. */
  readonly elements: Readonly<Record<string, number>>;
  /** Answer slots, open ones included: what a player's `astl-ready` counts. */
  readonly slots: number;
  /**
   * Ids of the slots stored for a teacher and never graded (`open`, `writing`, `drawing`, `file`: the key says which), in
   * reading order, so a server or a teacher's view can pick these answers out of a submission. They add nothing to
   * `maxScore`.
   */
  readonly open: readonly string[];
  /**
   * The points a person may give open answers by their rubrics: in all, and by slot. They are outside `maxScore`.
   * Absent without any.
   */
  readonly openPoints?: { readonly total: number; readonly slots: Readonly<Record<string, number>> };
  readonly groups: number;
  readonly maxScore: number;
  /** Words of running text, for reading-time estimates. */
  readonly words: number;
  /** Numbers contributed by component `metadata` hooks, keyed `tag.name`. */
  readonly extra: Readonly<Record<string, number>>;
}

export interface Compilation {
  readonly view: string;
  /** Lowercase hex SHA-256 of the UTF-8 view. */
  readonly viewHash: string;
  readonly key: AnswerKey;
  readonly metadata: Metadata;
}

/** Narrow check for keys loaded from storage. Full validation happens in the engine. */
export function isAnswerKey(value: unknown): value is AnswerKey {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Partial<AnswerKey>;
  return (
    v.format === KEY_FORMAT_VERSION &&
    typeof v.lang === 'string' &&
    typeof v.viewHash === 'string' &&
    typeof v.slots === 'object' &&
    v.slots !== null &&
    Array.isArray(v.groups) &&
    Array.isArray(v.pages) &&
    (v.help === undefined || (typeof v.help === 'object' && v.help !== null)) &&
    (v.rubrics === undefined || (typeof v.rubrics === 'object' && v.rubrics !== null)) &&
    (v.scoreBands === undefined || (typeof v.scoreBands === 'object' && v.scoreBands !== null))
  );
}
