/**
 * StyleTemplate: a named look for a whole exercise or for single components, registered by the host (trusted code,
 * like the host's own CSS; exercises only refer to templates by name). Authors pick one with
 * `style-template="<name>"` on `<astl-doc>` or on a component. The closest one wins: the component's, then the
 * document's, then the player's default. A template restyles through design tokens and `::part()` declarations only:
 * it never changes behaviour or grading, and it does not apply in the `hc` theme or under forced colours, so
 * high-contrast users always get the high-contrast look.
 */
import type { MessageCatalog } from './i18n/types.js';

/** The attribute that picks a template, on `<astl-doc>` and on every component. */
export const STYLE_TEMPLATE_ATTRIBUTE = 'style-template';

/** Template names: lowercase kebab-case, 1 to 40 characters, starting with a letter. */
export const STYLE_TEMPLATE_NAME: RegExp = /^(?=.{1,40}$)[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;

/** `document`: the whole exercise (the player's canvas and chrome). `component`: one element and its subtree. */
export type StyleScope = 'document' | 'component';

/** Token values by token name without the `--astl-` prefix, e.g. `{ accent: '#7a3ff2', 'radius-m': '1rem' }`. */
export type TokenOverrides = Readonly<Record<string, string>>;

/** CSS declarations by property name, e.g. `{ 'border-radius': 'var(--astl-radius-l)' }`. */
export type Declarations = Readonly<Record<string, string>>;

export interface StyleTemplate {
  /** What authors write in `style-template`. Matches STYLE_TEMPLATE_NAME. */
  readonly name: string;
  /** Bumped when the look changes visibly. Exercises keep referring to the name. */
  readonly version: number;
  /** Where the template may be used. */
  readonly scopes: readonly StyleScope[];
  /** Component tags it supports at the `component` scope; absent = every registered component. */
  readonly components?: readonly string[];
  /** i18n namespace of its texts: `label` (picker label) and `description` (one line), e.g. `astl.style.notebook`. */
  readonly messages: string;
  /** Catalogs of that namespace. */
  readonly catalogs?: readonly MessageCatalog[];
  /** Token overrides for the light and dark themes (never `hc`). */
  readonly tokens?: TokenOverrides;
  /** Overrides on top of `tokens` for the light theme only. */
  readonly light?: TokenOverrides;
  /** Overrides on top of `tokens` for the dark theme only. */
  readonly dark?: TokenOverrides;
  /**
   * `::part()` declarations by component tag, then part name (a name from the manifest's `cssParts`), e.g.
   * `{ 'astl-choice': { option: { 'border-radius': 'var(--astl-radius-l)' } } }`. Use tokens in values so the
   * declarations follow the theme.
   */
  readonly parts?: Readonly<Record<string, Readonly<Record<string, Declarations>>>>;
}

const SCOPES: readonly unknown[] = ['document', 'component'];

const isRecord = (value: unknown): value is Readonly<Record<string, unknown>> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** Absent, or a record of strings. */
const isStrings = (value: unknown): boolean =>
  value === undefined || (isRecord(value) && Object.values(value).every((v) => typeof v === 'string'));

/**
 * Whether `value` has the shape of a StyleTemplate: a valid name, a positive version, one or both scopes, string tags,
 * a namespace, and records of strings for tokens and parts. Registries use it for hosts without type checking.
 */
export function isStyleTemplate(value: unknown): value is StyleTemplate {
  if (!isRecord(value)) return false;
  const { name, version, scopes, components, messages, catalogs, tokens, light, dark, parts } = value;
  const parted = (byTag: unknown) => isRecord(byTag) && Object.values(byTag).every(isStrings);
  return (
    typeof name === 'string' &&
    STYLE_TEMPLATE_NAME.test(name) &&
    typeof version === 'number' &&
    Number.isInteger(version) &&
    version >= 1 &&
    Array.isArray(scopes) &&
    scopes.length > 0 &&
    new Set(scopes).size === scopes.length &&
    scopes.every((scope) => SCOPES.includes(scope)) &&
    (components === undefined ||
      (Array.isArray(components) && components.every((t) => typeof t === 'string'))) &&
    typeof messages === 'string' &&
    (catalogs === undefined || Array.isArray(catalogs)) &&
    isStrings(tokens) &&
    isStrings(light) &&
    isStrings(dark) &&
    (parts === undefined || (isRecord(parts) && Object.values(parts).every(parted)))
  );
}
