/**
 * The engine contract. `@astrolabe/engine` implements it with `createEngine(options)`; other implementations
 * (a remote validator, a port in another language) must pass the same conformance fixtures.
 */
import type { Answers } from './answers.js';
import type { AnswerKey, Compilation } from './compiled.js';
import type { InteractionDefinition } from './definition.js';
import type { MessageCatalog } from './i18n/types.js';
import type { Issue } from './issues.js';
import type { InteractionManifest } from './manifest.js';
import type { GradeResult, Solution } from './result.js';
import type { NormalisationProfile, SlotKind } from './slots.js';

/** Decides whether a URL in content may stay. Default: `http:`, `https:` and `mailto:` links only. */
export type UrlPolicy = (
  url: string,
  context: { readonly tag: string; readonly attribute: string },
) => boolean;

export interface EngineOptions {
  readonly interactions: readonly InteractionDefinition[];
  /** Added to the built-in slot kinds (`text`, `number`, `choice`, `flag`). Same kind twice = error. */
  readonly slotKinds?: readonly SlotKind[];
  /** HMAC secret for opaque ids and permutations, at least 16 bytes. Keep it stable: it decides every view. */
  readonly secret: string | Uint8Array;
  readonly urlPolicy?: UrlPolicy;
  /** Overrides of the default text comparison profile. */
  readonly profile?: Partial<NormalisationProfile>;
  /** Extra or replacement message catalogs (e.g. more locales) for `describe`. */
  readonly catalogs?: readonly MessageCatalog[];
}

export interface CompileOptions {
  /** Mixed into opaque ids and permutations, e.g. the exercise id, so two exercises never share ids. */
  readonly salt?: string;
}

export interface GradeOptions {
  /** Grade one view page only (per-page check). */
  readonly page?: string;
}

export interface ValidationReport {
  /** True when there are no errors (warnings allowed). */
  readonly ok: boolean;
  readonly issues: readonly Issue[];
}

export type CompileResult =
  | ({ readonly ok: true; readonly issues: readonly Issue[] } & Compilation)
  | { readonly ok: false; readonly issues: readonly Issue[] };

export interface Engine {
  /** Manifests of the registered interactions, in registration order. */
  readonly manifests: readonly InteractionManifest[];
  validate(source: string): ValidationReport;
  compile(source: string, options?: CompileOptions): Promise<CompileResult>;
  /** Pure and synchronous: safe to call per request. Malformed answers count as unanswered. */
  grade(key: AnswerKey, answers: Answers, options?: GradeOptions): GradeResult;
  solution(key: AnswerKey, options?: GradeOptions): Solution;
  /** Renders an issue in the given UI locale (falls back to English, then to the code). */
  describe(issue: Issue, locale: string): string;
}
