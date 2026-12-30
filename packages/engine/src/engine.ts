/**
 * createEngine: the reference Engine (see `@astl/core` engine.ts). Options are checked eagerly, so a broken
 * registration fails at start-up instead of on the first exercise.
 */
import {
  allAttributes,
  BADGE_TAG,
  BOX_LABEL_TAG,
  BOX_TAG,
  BOX_TITLE_TAG,
  BUBBLE_TAG,
  CHART_TAG,
  CLASS_ATTRIBUTE,
  COLUMN_TAG,
  COLUMNS_TAG,
  CONTENT_ATTRIBUTES,
  type CompileOptions,
  type CompileResult,
  type ComponentDefinition,
  type ComponentManifest,
  childTagConflict,
  createI18n,
  DEFAULT_PROFILE,
  DIAGRAM_NODE_TAG,
  DIAGRAM_TAG,
  DOC_TAG,
  DRAWN_FIGURE_TAG,
  ELEMENT_TAG_PATTERN,
  type Engine,
  type EngineOptions,
  HELP_ATTRIBUTES,
  HELP_TAGS,
  INK_TAG,
  INSTRUCTION_TAG,
  isSafeUrl,
  isStyleTemplate,
  MATERIALS_TAG,
  MUSIC_TAG,
  type MusicKind,
  NOTE_TAG,
  type NormalisationProfile,
  PAGE_TAG,
  REFERENCE_TAG,
  RUBRIC_ATTRIBUTE,
  RUBRIC_TAGS,
  SCORE_BANDS_TAGS,
  SCORING_RULES,
  type SlotKind,
  STEP_TAG,
  STEP_TITLE_TAG,
  STEPS_TAG,
  STYLE_TAG,
  STYLE_TEMPLATE_NAME,
  type StyleTemplate,
  SUBTASK_TAG,
  strictUrlPolicy,
  TASK_LABEL_TAG,
  TASK_TAG,
} from '@astl/core';
import { parseStyleColor } from '@astl/core/declarations';
import type { DrawingItem } from '@astl/core/drawing';
import type { Music } from '@astl/core/music';
import { analyse } from './analyse.js';
import { compileDocument } from './compile.js';
import { drawingText, FIGURE_NAMESPACE } from './drawing-text.js';
import { gradeKey, solutionOf } from './grade.js';
import { createHmac, secretBytes } from './ids.js';
import { engineMessages } from './messages.js';
import { MUSIC_NAMESPACE, musicText } from './music-text.js';
import { BUILT_IN_SLOT_KINDS, isProfile } from './slot-kinds.js';

const MIN_SECRET_BYTES = 16;
const NAME_PATTERN = /^[a-z][a-z0-9-]*$/;
const KEBAB = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;
/** Elements of the format itself, which no component can be. A child can share a tag: inside its host it wins. */
const FORMAT_TAGS: ReadonlySet<string> = new Set([
  DOC_TAG,
  PAGE_TAG,
  REFERENCE_TAG,
  STYLE_TAG,
  COLUMNS_TAG,
  COLUMN_TAG,
  BADGE_TAG,
  INK_TAG,
  BOX_TAG,
  BOX_TITLE_TAG,
  BOX_LABEL_TAG,
  TASK_TAG,
  INSTRUCTION_TAG,
  TASK_LABEL_TAG,
  SUBTASK_TAG,
  DIAGRAM_TAG,
  STEPS_TAG,
  MATERIALS_TAG,
  STEP_TAG,
  STEP_TITLE_TAG,
  BUBBLE_TAG,
  NOTE_TAG,
  DIAGRAM_NODE_TAG,
  CHART_TAG,
  DRAWN_FIGURE_TAG,
  MUSIC_TAG,
  ...HELP_TAGS,
  ...RUBRIC_TAGS,
  ...SCORE_BANDS_TAGS,
]);

function checkManifest(manifest: ComponentManifest, slotKinds: ReadonlyMap<string, SlotKind>): void {
  const tag = manifest.tag;
  const bad = (why: string): never => {
    throw new TypeError(`Component manifest ${tag}: ${why}`);
  };
  if (!ELEMENT_TAG_PATTERN.test(tag) || FORMAT_TAGS.has(tag)) {
    bad('tag must be a lowercase custom element name');
  }
  if (!Number.isInteger(manifest.version) || manifest.version < 1) bad('version must be a positive integer');
  if (manifest.display !== 'inline' && manifest.display !== 'block') bad('display must be inline or block');
  if (manifest.content !== undefined && (manifest.content !== 'flow' || manifest.display !== 'block')) {
    bad('content must be absent, or "flow" on a block');
  }
  if (manifest.graded !== (manifest.scoring !== null)) bad('graded types need scoring, ungraded types none');
  if (manifest.variants !== null) {
    const { default: fallback, values } = manifest.variants;
    if (
      values.length === 0 ||
      new Set(values).size !== values.length ||
      !values.every((v) => KEBAB.test(v))
    ) {
      bad('variants must be distinct kebab-case names');
    }
    if (!values.includes(fallback)) bad(`variant default "${fallback}" is not one of its values`);
  }
  if (manifest.scoring !== null) {
    const modes = manifest.scoring.modes;
    if (!Object.hasOwn(modes, manifest.scoring.default)) {
      bad(`scoring default "${manifest.scoring.default}" is not one of its modes`);
    }
    for (const rule of Object.values(modes))
      if (!SCORING_RULES.includes(rule)) bad(`unknown scoring rule ${rule}`);
  }
  const checkAttributes = (list: readonly { readonly name: string }[], owner: string): void => {
    const seen = new Set<string>();
    for (const { name } of list) {
      // `on*` would be an event handler in the view, whatever the manifest calls it.
      if (
        !NAME_PATTERN.test(name) ||
        name.startsWith('on') ||
        CONTENT_ATTRIBUTES.has(name) ||
        HELP_ATTRIBUTES.includes(name) ||
        name === RUBRIC_ATTRIBUTE ||
        name === CLASS_ATTRIBUTE ||
        seen.has(name)
      ) {
        bad(`attribute "${name}" of ${owner} is invalid, reserved or declared twice`);
      }
      seen.add(name);
    }
  };
  checkAttributes(allAttributes(manifest), tag);
  const childTags = new Set<string>();
  for (const child of manifest.children) {
    if (
      !ELEMENT_TAG_PATTERN.test(child.tag) ||
      childTags.has(child.tag) ||
      child.tag === tag ||
      HELP_TAGS.has(child.tag) ||
      RUBRIC_TAGS.has(child.tag) ||
      SCORE_BANDS_TAGS.has(child.tag)
    ) {
      bad(`child tag "${child.tag}" is invalid, reserved or declared twice`);
    }
    if (!Number.isInteger(child.min) || child.min < 0 || (child.max !== null && child.max < child.min)) {
      bad(`child ${child.tag} has an invalid min / max`);
    }
    if (child.place !== undefined && (child.place !== 'lead' || manifest.content !== 'flow')) {
      bad(`child ${child.tag}: place must be absent, or "lead" in a type with content "flow"`);
    }
    childTags.add(child.tag);
    checkAttributes(child.attributes, child.tag);
  }
  if (
    manifest.servesQuestions !== undefined &&
    !(manifest.servesQuestions && manifest.slotKinds.length === 0)
  )
    bad('servesQuestions must be absent, or true on a type without slots');
  // An attribute that leaves an element ungraded (a choice's `opinion`): a boolean of a graded type, whose type then
  // lists an ungraded kind for such elements, beside its graded ones.
  const ungradedBy = manifest.attributes.filter((a) => a.ungraded === true);
  for (const { name, type } of ungradedBy) {
    if (type !== 'boolean' || !manifest.graded)
      bad(`attribute "${name}": ungraded needs a boolean of a graded type`);
  }
  const kinds = manifest.slotKinds.map((name) => slotKinds.get(name));
  manifest.slotKinds.forEach((name, i) => {
    const kind = kinds[i];
    if (kind === undefined) bad(`slot kind "${name}" is not registered`);
    else if (kind.graded !== false && !manifest.graded) {
      bad(`slot kind "${name}" is graded: ungraded types produce only ungraded kinds such as open`);
    } else if (kind.graded === false && manifest.graded && ungradedBy.length === 0) {
      bad(
        `slot kind "${name}" is never graded: only ungraded types (graded: false) and the elements an ungraded attribute leaves ungraded produce it`,
      );
    }
  });
  if (ungradedBy.length > 0 && !kinds.some((kind) => kind?.graded === false)) {
    bad('a type with an ungraded attribute lists an ungraded slot kind such as open');
  }
}

function resolveProfile(overrides: Partial<NormalisationProfile> = {}): NormalisationProfile {
  const profile: NormalisationProfile = {
    form: overrides.form ?? DEFAULT_PROFILE.form,
    space: overrides.space ?? DEFAULT_PROFILE.space,
    case: overrides.case ?? DEFAULT_PROFILE.case,
    marks: overrides.marks ?? DEFAULT_PROFILE.marks,
    punctuation: overrides.punctuation ?? DEFAULT_PROFILE.punctuation,
    quotes: overrides.quotes ?? DEFAULT_PROFILE.quotes,
  };
  if (!isProfile(profile)) throw new TypeError('Engine profile has an unknown value');
  return profile;
}

/** Style templates by name. The engine only reads names, scopes and component tags: looks are the player's job. */
function templateRegistry(templates: readonly StyleTemplate[]): ReadonlyMap<string, StyleTemplate> {
  const byName = new Map<string, StyleTemplate>();
  for (const template of templates) {
    const name = String(template?.name);
    if (!STYLE_TEMPLATE_NAME.test(name)) {
      throw new TypeError(`Style template "${name}": the name must be lowercase kebab-case`);
    }
    if (!isStyleTemplate(template)) {
      throw new TypeError(`Style template "${name}" needs a version, scopes, messages and string values`);
    }
    if (byName.has(template.name))
      throw new TypeError(`Style template "${template.name}" is registered twice`);
    byName.set(template.name, template);
  }
  return byName;
}

/** The secret's bytes, checked: a string or bytes, at least 16 bytes. */
function checkedSecret(secret: unknown): Uint8Array<ArrayBuffer> {
  if (typeof secret !== 'string' && !(secret instanceof Uint8Array)) {
    throw new TypeError('Engine secret must be a string or a Uint8Array');
  }
  const bytes = secretBytes(secret);
  if (bytes.length < MIN_SECRET_BYTES)
    throw new TypeError(`Engine secret must be at least ${MIN_SECRET_BYTES} bytes`);
  return bytes;
}

/**
 * Creates an engine. Throws a TypeError for a secret under 16 bytes, a tag, slot kind or style template registered
 * twice, a manifest slot kind that is not registered, a child tag two manifests declare differently, or a manifest
 * that fails its sanity checks. Without a secret it validates, grades, solves and describes, and `compile` throws a
 * TypeError.
 */
export function createEngine(options: EngineOptions): Engine {
  const secret = options.secret === undefined ? null : checkedSecret(options.secret);

  const slotKinds = new Map<string, SlotKind>();
  for (const kind of [...BUILT_IN_SLOT_KINDS, ...(options.slotKinds ?? [])]) {
    if (slotKinds.has(kind.kind)) throw new TypeError(`Slot kind "${kind.kind}" is registered twice`);
    if (kind.graded !== undefined && typeof kind.graded !== 'boolean') {
      throw new TypeError(`Slot kind "${kind.kind}": graded must be a boolean`);
    }
    slotKinds.set(kind.kind, kind);
  }
  const definitions = new Map<string, ComponentDefinition>();
  for (const definition of options.components) {
    const tag = definition.manifest.tag;
    if (definitions.has(tag)) throw new TypeError(`Component ${tag} is registered twice`);
    checkManifest(definition.manifest, slotKinds);
    definitions.set(tag, definition);
  }
  for (const definition of definitions.values()) {
    for (const child of definition.manifest.children) {
      if (definitions.has(child.tag)) {
        throw new TypeError(
          `Component manifest ${definition.manifest.tag}: child ${child.tag} is a component`,
        );
      }
    }
  }
  // One child tag, one meaning: types share a child tag (`astl-prompt`) only with the same attributes and visibility.
  const conflict = childTagConflict([...definitions.values()].map((d) => d.manifest));
  if (conflict !== null) {
    const [first, second] = conflict.components;
    throw new TypeError(
      `Component manifests ${first} and ${second} declare the child ${conflict.tag} differently: a shared child tag needs the same attributes and visibility`,
    );
  }

  const profile = resolveProfile(options.profile);
  if (options.urlPolicy !== undefined && typeof options.urlPolicy !== 'function') {
    throw new TypeError('urlPolicy must be a function');
  }
  const urlPolicy = strictUrlPolicy(options.urlPolicy ?? isSafeUrl);
  const hmac = secret === null ? null : createHmac(secret);
  const registered = [...definitions.values()];
  const i18n = createI18n({
    catalogs: [
      ...engineMessages,
      ...registered.flatMap((d) => d.messages ?? []),
      ...(options.catalogs ?? []),
    ],
  });
  const styleTemplates = templateRegistry(options.styleTemplates ?? []);
  const { groundColors } = options;
  if (
    groundColors !== undefined &&
    (parseStyleColor(groundColors.surface) === null || parseStyleColor(groundColors.ink) === null)
  ) {
    throw new TypeError('groundColors must be colours written in hex or rgb()');
  }
  const { latex } = options;
  const analyseOptions = {
    definitions,
    urlPolicy,
    profile,
    styleTemplates,
    ...(groundColors === undefined ? {} : { groundColors }),
    ...(latex === undefined ? {} : { latex }),
    drawingText: (items: readonly DrawingItem[], lang: string) =>
      drawingText(items, lang, i18n.translator(lang, FIGURE_NAMESPACE)),
    musicText: (music: Music, kind: MusicKind, lang: string) =>
      musicText(music, kind, lang, i18n.translator(lang, MUSIC_NAMESPACE)),
  };

  return {
    manifests: registered.map((d) => d.manifest),
    validate(source) {
      const { ok, issues, latexPending } = analyse(source, analyseOptions);
      return latexPending ? { ok, issues, pending: true } : { ok, issues };
    },
    async compile(source: string, compileOptions: CompileOptions = {}): Promise<CompileResult> {
      if (hmac === null) {
        throw new TypeError(
          'Engine secret is missing: compile needs createEngine({ secret }), at least 16 bytes',
        );
      }
      let analysis = analyse(source, analyseOptions);
      if (analysis.latexPending) {
        // A lazy converter met its first formula: wait for it, then read again. One that cannot load makes every
        // formula LATEX_UNAVAILABLE, never a view without them.
        await latex?.ready?.().catch(() => undefined);
        analysis = analyse(source, { ...analyseOptions, latexLoading: 'unavailable' });
      }
      if (!analysis.ok || analysis.doc === null) return { ok: false, issues: analysis.issues };
      const salt = compileOptions.salt ?? '';
      const compilation = await compileDocument(analysis.doc, { hmac, salt, profile, slotKinds, urlPolicy });
      return { ok: true, issues: analysis.issues, ...compilation };
    },
    grade(key, answers, gradeOptions = {}) {
      return gradeKey(key, answers, gradeOptions, slotKinds);
    },
    solution(key, gradeOptions = {}) {
      return solutionOf(key, gradeOptions, slotKinds);
    },
    describe(issue, locale) {
      return i18n.t(locale, issue.namespace, issue.code, issue.params);
    },
  };
}
