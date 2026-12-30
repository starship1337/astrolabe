/**
 * The engine contract. `@astl/engine` implements it with `createEngine(options)`; other implementations
 * (a remote validator, a port in another language) must pass the same conformance fixtures.
 */
import type { Answers } from './answers.js';
import type { Node } from './ast.js';
import type { AnswerKey, Compilation } from './compiled.js';
import type { ComponentDefinition } from './definition.js';
import type { MessageCatalog } from './i18n/types.js';
import type { Issue, IssueParams } from './issues.js';
import type { ComponentManifest } from './manifest.js';
import type { ExternalScores, GradeResult, Solution } from './result.js';
import type { NormalisationProfile, SlotKind } from './slots.js';
import type { StyleTemplate } from './style.js';

/**
 * Decides whether a URL in content may stay: asked with the element's tag and attribute (`img` and `src` for a
 * picture in text, a component's tag and its `url` attribute). Only `true` keeps it: engines, players and the
 * authoring kit treat a throw or any other answer as no (`strictUrlPolicy`). Default (`isSafeUrl`): absolute
 * `http:`, `https:` and `mailto:` URLs.
 */
export type UrlPolicy = (
  url: string,
  context: { readonly tag: string; readonly attribute: string },
) => boolean;

export interface EngineOptions {
  readonly components: readonly ComponentDefinition[];
  /** Added to the built-in slot kinds (listed in slots.ts). Same kind twice = error. */
  readonly slotKinds?: readonly SlotKind[];
  /**
   * HMAC secret for opaque ids and permutations, at least 16 bytes. Keep it stable: it decides every view. Only
   * `compile` needs it and throws without one. There is no default: a known secret undoes the keyed option order.
   */
  readonly secret?: string | Uint8Array;
  /** Which URLs stay in sources and views (`UrlPolicy`). Default `isSafeUrl`. */
  readonly urlPolicy?: UrlPolicy;
  /** Overrides of the default text comparison profile. */
  readonly profile?: Partial<NormalisationProfile>;
  /** Extra or replacement message catalogs (e.g. more locales) for `describe`. */
  readonly catalogs?: readonly MessageCatalog[];
  /**
   * Style templates the hosts' players register, so `style-template` values can be checked: a name that is not
   * registered, or not allowed at its scope or for its tag, gives the warning STYLE_TEMPLATE_UNKNOWN (the attribute
   * stays in the view). Same name twice = error.
   */
  readonly styleTemplates?: readonly StyleTemplate[];
  /**
   * The colours a page shows text on (hex), for the warning STYLE_LOW_CONTRAST: a colour declared in a `style` is
   * compared with these where nothing else is declared around it. Without them, only colours both declared are
   * compared.
   */
  readonly groundColors?: GroundColors;
  /**
   * Turns the LaTeX of `<astl-latex>` into MathML (`@astl/engine/latex` has `latexConverter`, and `@astl/engine` has
   * `lazyLatexConverter()`, which loads it on first use). Without one, a LaTeX formula is the error LATEX_UNAVAILABLE.
   */
  readonly latex?: LatexConverter;
}

/**
 * LaTeX to MathML, for `<astl-latex>`. `validate` takes what `convert` gives at once: while a converter that loads
 * lazily is not there yet (null), its formulas go unchecked (`ValidationReport.pending`), and nothing is wrong because
 * of them: a card with only a formula is not empty. `compile` waits for `ready` and checks them.
 */
export interface LatexConverter {
  /**
   * A formula as the children of a `math` element (`display`: a formula on a line of its own), or why it cannot be one;
   * null while the converter is still loading.
   */
  convert(tex: string, display: boolean): LatexResult | null;
  /** Loads a converter that loads lazily: resolves once `convert` gives results, rejects when it cannot load. */
  ready?(): Promise<void>;
}

/**
 * A converted formula (MathML nodes, which the engine cleans like any other), or the issue that says why not:
 * `LATEX_INVALID` with `at`, the character (from 1) where the LaTeX stops making sense, `LATEX_UNSUPPORTED` with the
 * `command`, or `LATEX_TOO_COMPLEX`.
 */
export type LatexResult =
  | { readonly ok: true; readonly nodes: readonly Node[] }
  | {
      readonly ok: false;
      readonly code: 'LATEX_INVALID' | 'LATEX_UNSUPPORTED' | 'LATEX_TOO_COMPLEX';
      readonly params: IssueParams;
    };

/** The colours a page shows text on (hex or `rgb()`). */
export interface GroundColors {
  readonly surface: string;
  readonly ink: string;
}

export interface CompileOptions {
  /** Mixed into opaque ids and permutations, e.g. the exercise id, so two exercises never share ids. */
  readonly salt?: string;
}

export interface GradeOptions {
  /** Grade one view page only (per-page check). */
  readonly page?: string;
  /** Grade one view element only (a check of one interaction): the groups of its slots. */
  readonly element?: string;
  /** Grade these view elements only (a Check element's questions): the groups of their slots. */
  readonly elements?: readonly string[];
  /**
   * Hints used, by view element id or view page id (the first n of its hints). A group loses the costs of the hints
   * used of its element and of its page, each a fraction of the group's maximum, never below 0. Its verdict stays.
   */
  readonly hintsUsed?: Readonly<Record<string, number>>;
  /**
   * What a person gave the open answers whose rubric has points, by slot; `{}` while nobody has. With it the result
   * counts what was given and says what still waits (`GradeResult.openPoints`); without it open answers are no part of
   * a result. A score that no person could give (too many points, a slot that takes none) is the host's error: `grade`
   * throws.
   */
  readonly external?: ExternalScores;
}

export interface ValidationReport {
  /** True when there are no errors (warnings allowed). */
  readonly ok: boolean;
  readonly issues: readonly Issue[];
  /**
   * True while formulas went unchecked because the LaTeX converter was still loading (`LatexConverter.ready`): more
   * issues may come once it is there. Left out when everything was checked.
   */
  readonly pending?: boolean;
}

export type CompileResult =
  | ({ readonly ok: true; readonly issues: readonly Issue[] } & Compilation)
  | { readonly ok: false; readonly issues: readonly Issue[] };

export interface Engine {
  /** Manifests of the registered components, in registration order. */
  readonly manifests: readonly ComponentManifest[];
  validate(source: string): ValidationReport;
  compile(source: string, options?: CompileOptions): Promise<CompileResult>;
  /** Pure and synchronous: safe to call per request. Malformed answers count as unanswered. */
  grade(key: AnswerKey, answers: Answers, options?: GradeOptions): GradeResult;
  solution(key: AnswerKey, options?: GradeOptions): Solution;
  /** Renders an issue in the given UI locale (falls back to English, then to the code). */
  describe(issue: Issue, locale: string): string;
}
