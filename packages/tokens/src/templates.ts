/**
 * Style templates on the token side: the shape of `@astrolabe/core`'s StyleTemplate restated structurally (this
 * package depends on nothing; a type-checked test keeps both in step), WCAG contrast, the colours a theme gets with
 * templates applied, and `checkStyleTemplate`, the check built-in templates pass and hosts can run in CI.
 */
import { type ColorScheme, type ColorToken, TEXT_PAIRS, type TokenName, tokens, UI_PAIRS } from './tokens.js';

/** = core `STYLE_TEMPLATE_NAME`: lowercase kebab-case, 1 to 40 characters, starting with a letter. */
export const TEMPLATE_NAME: RegExp = /^(?=.{1,40}$)[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;

/** = core `StyleScope`. */
export type TemplateScope = 'document' | 'component';

/** = core `MessageCatalog`. */
export interface TemplateCatalog {
  readonly namespace: string;
  readonly locale: string;
  readonly messages: Readonly<Record<string, string>>;
}

/** The shape of core's `StyleTemplate` (see `@astrolabe/core` style.ts for the meaning of each field). */
export interface StyleTemplateShape {
  readonly name: string;
  readonly version: number;
  readonly scopes: readonly TemplateScope[];
  readonly components?: readonly string[];
  readonly messages: string;
  readonly catalogs?: readonly TemplateCatalog[];
  readonly tokens?: Readonly<Record<string, string>>;
  readonly light?: Readonly<Record<string, string>>;
  readonly dark?: Readonly<Record<string, string>>;
  readonly parts?: Readonly<Record<string, Readonly<Record<string, Readonly<Record<string, string>>>>>>;
}

/** Themes a template changes: never `hc`. */
export type TemplateTheme = 'light' | 'dark';

/**
 * CSS properties a template may set on `::part()`: shape, spacing and type. Outer `::part()` rules beat a component's
 * own styles, so borders, outlines, colours, display and text size stay out: they carry verdicts, focus rings,
 * selection and contrast. The player drops every other property.
 */
export const PART_PROPERTIES: ReadonlySet<string> = new Set([
  'border-radius',
  'border-start-start-radius',
  'border-start-end-radius',
  'border-end-start-radius',
  'border-end-end-radius',
  'box-shadow',
  'padding',
  'padding-block',
  'padding-block-start',
  'padding-block-end',
  'padding-inline',
  'padding-inline-start',
  'padding-inline-end',
  'gap',
  'row-gap',
  'column-gap',
  'font-family',
  'font-style',
  'letter-spacing',
  'line-height',
]);

/** Token names (without `--astl-`): what templates may override. */
// Pure, so a bundle that only takes isSafeStyleValue and PART_PROPERTIES from here (the player) drops them.
const TOKEN_NAMES: ReadonlySet<string> = /* @__PURE__ */ (() =>
  new Set<TokenName>([
    ...(Object.keys(tokens.scale) as TokenName[]),
    ...(Object.keys(tokens.themes.light) as TokenName[]),
    ...(Object.keys(tokens.themeScale.light) as TokenName[]),
  ]))();
const COLOR_NAMES: ReadonlySet<string> = /* @__PURE__ */ (() => new Set(Object.keys(tokens.themes.light)))();

/** Tokens with an accessible floor, in px (1rem = 16px): 44px targets, 2px focus rings, 14px readable text. */
const MINIMUM_PX: Readonly<Record<string, number>> = {
  'target-min': 44,
  'focus-width': 2,
  'outline-width': 1,
  'size-content': 14,
  'size-ui': 14,
  'size-small': 14,
};

/** `12px` or `0.75rem` in px, or null for any other form. */
function pixels(value: string): number | null {
  const match = /^(\d+(?:\.\d+)?|\.\d+)(px|rem)$/.exec(value.trim());
  return match === null ? null : Number(match[1]) * (match[2] === 'rem' ? 16 : 1);
}

/** Backgrounds a component shows through where it paints none (its text sits on the enclosing scope's colours). */
const PAGE_BACKGROUNDS: ReadonlySet<ColorToken> = new Set(['canvas', 'surface', 'surface-raised']);

const TAG = /^[a-z][a-z0-9]*-[a-z0-9-]*$/;
const PART_NAME = /^[a-z][a-z0-9-]*$/;

/**
 * Whether a value can go into a generated declaration without ending it, its rule or a `<style>`: no `{ } ; < >`,
 * no comment opener, no backslash (an escape could swallow the `;` after it), no line breaks, closed quotes and
 * balanced `( )` and `[ ]` outside them (an open `calc(` would swallow everything after it), not blank.
 */
export function isSafeStyleValue(value: string): boolean {
  if (typeof value !== 'string' || value.trim() === '' || /[{};<>\\\n\r\f]|\/\*/.test(value)) return false;
  const open: string[] = [];
  let quote: string | null = null;
  for (const ch of value) {
    if (quote !== null) {
      if (ch === quote) quote = null;
    } else if (ch === '"' || ch === "'") {
      quote = ch;
    } else if (ch === '(' || ch === '[') {
      open.push(ch === '(' ? ')' : ']');
    } else if ((ch === ')' || ch === ']') && open.pop() !== ch) {
      return false;
    }
  }
  return quote === null && open.length === 0;
}

/** `#rgb` or `#rrggbb` as 0-255 channels, or null. */
function channels(color: string): readonly [number, number, number] | null {
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(color.trim())?.[1];
  if (hex === undefined) return null;
  const full = hex.length === 3 ? [...hex].map((c) => c + c).join('') : hex;
  return [0, 2, 4].map((i) => Number.parseInt(full.slice(i, i + 2), 16)) as [number, number, number];
}

/** WCAG 2 relative luminance. */
function luminance([r, g, b]: readonly [number, number, number]): number {
  const linear = (c: number) => {
    const s = c / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
}

/** WCAG 2 contrast ratio (1 to 21) of two `#rgb` or `#rrggbb` colours. Throws a TypeError for other formats. */
export function contrastRatio(a: string, b: string): number {
  const x = channels(a);
  const y = channels(b);
  if (x === null || y === null) throw new TypeError(`Not a #rgb or #rrggbb colour: ${x === null ? a : b}`);
  const [hi, lo] = [luminance(x), luminance(y)].sort((p, q) => q - p) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

/**
 * The colours of the light or dark theme with templates applied in order, e.g. `[documentTemplate,
 * componentTemplate]`: each template's `tokens`, then its `light` or `dark` values. Non-colour tokens are ignored.
 */
export function templateColors(theme: TemplateTheme, templates: readonly StyleTemplateShape[]): ColorScheme {
  const colors: Record<string, string> = { ...tokens.themes[theme] };
  for (const template of templates) {
    for (const [name, value] of Object.entries({ ...template.tokens, ...template[theme] })) {
      if (COLOR_NAMES.has(name)) colors[name] = value;
    }
  }
  return colors as ColorScheme;
}

export interface StyleTemplateProblem {
  readonly kind:
    | 'name'
    | 'version'
    | 'scopes'
    | 'components'
    | 'messages'
    | 'token'
    | 'value'
    | 'color'
    | 'property'
    | 'part'
    | 'text-contrast'
    | 'ui-contrast';
  /** Where, e.g. `name`, `dark.ink`, `parts.astl-choice.option.box-shadow`, `light: ink-muted on surface`. */
  readonly at: string;
  /** For developers (like `checkCatalog` in core): English, never shown to students or authors. */
  readonly detail: string;
}

export interface CheckStyleTemplateOptions {
  /** Component manifests (tag and `cssParts` are enough): `components` and `parts` must name their tags and parts. */
  readonly manifests?: readonly { readonly tag: string; readonly cssParts: readonly string[] }[];
  /**
   * Templates already applied around this one, e.g. the document's when checking a component template. Default
   * none: the template on top of the plain light and dark themes.
   */
  readonly within?: readonly StyleTemplateShape[];
}

/** The pairs every template keeps, with their minimum ratio (WCAG 2.2 AA: 1.4.3 text, 1.4.11 non-text). */
const CONTRAST = [
  ['text-contrast', TEXT_PAIRS, 4.5],
  ['ui-contrast', UI_PAIRS, 3],
] as const;

/**
 * Problems of a template: name, version, scopes, component tags, messages, token names, values that are unsafe,
 * colours that are not `#rgb` / `#rrggbb`, targets, focus rings, control borders and text sizes under their
 * accessible minimum (MINIMUM_PX), part properties and names, and contrast. Contrast: every TEXT_PAIRS pair at
 * least 4.5:1 and every UI_PAIRS pair at least 3:1 in light and dark after applying the template (on top of
 * `within`); for templates with the `component` scope also against the enclosing scope's backgrounds, which show
 * through where a component paints none. An empty list means the template is fine.
 */
export function checkStyleTemplate(
  template: StyleTemplateShape,
  options: CheckStyleTemplateOptions = {},
): StyleTemplateProblem[] {
  const problems: StyleTemplateProblem[] = [];
  const add = (kind: StyleTemplateProblem['kind'], at: string, detail: string) =>
    problems.push({ kind, at, detail });
  const known = options.manifests === undefined ? null : new Map(options.manifests.map((m) => [m.tag, m]));

  if (!TEMPLATE_NAME.test(template.name)) {
    add('name', 'name', `"${template.name}" is not lowercase kebab-case of 1 to 40 characters`);
  }
  if (!Number.isInteger(template.version) || template.version < 1) {
    add('version', 'version', 'version must be a positive integer');
  }
  const scopes = template.scopes ?? [];
  if (
    scopes.length === 0 ||
    new Set(scopes).size !== scopes.length ||
    scopes.some((s) => s !== 'document' && s !== 'component')
  ) {
    add('scopes', 'scopes', 'scopes must list "document" and/or "component", each once');
  }
  for (const tag of template.components ?? []) {
    if (!TAG.test(tag)) add('components', `components.${tag}`, `"${tag}" is not a custom element name`);
    else if (known !== null && !known.has(tag))
      add('components', `components.${tag}`, `no manifest for ${tag}`);
  }
  if (template.components !== undefined && template.components.length === 0) {
    add('components', 'components', 'leave components out instead of listing none');
  }

  if (typeof template.messages !== 'string' || template.messages === '') {
    add('messages', 'messages', 'messages must name the i18n namespace of the label and description');
  }
  for (const catalog of template.catalogs ?? []) {
    const at = `catalogs.${catalog.locale}`;
    if (catalog.namespace !== template.messages) {
      add('messages', at, `namespace ${catalog.namespace} is not ${template.messages}`);
    }
    for (const key of ['label', 'description']) {
      const text = Object.hasOwn(catalog.messages, key) ? catalog.messages[key] : undefined;
      if (typeof text !== 'string' || text.trim() === '')
        add('messages', `${at}.${key}`, `${key} is missing`);
    }
  }

  let colorsOk = true;
  for (const group of ['tokens', 'light', 'dark'] as const) {
    for (const [name, value] of Object.entries(template[group] ?? {})) {
      const at = `${group}.${name}`;
      if (!TOKEN_NAMES.has(name)) add('token', at, `--astl-${name} is not a token`);
      if (!isSafeStyleValue(value)) {
        add('value', at, `unsafe or empty value: ${JSON.stringify(value)}`);
        if (COLOR_NAMES.has(name)) colorsOk = false;
      } else if (COLOR_NAMES.has(name) && channels(value) === null) {
        add('color', at, `${value} is not #rgb or #rrggbb, so its contrast cannot be checked`);
        colorsOk = false;
      } else if (Object.hasOwn(MINIMUM_PX, name)) {
        const min = MINIMUM_PX[name] ?? 0;
        const px = pixels(value);
        if (px === null) add('value', at, `write px or rem, so the minimum of ${min}px can be checked`);
        else if (px < min) add('value', at, `${value} is below the accessible minimum of ${min}px`);
      }
    }
  }

  for (const [tag, byPart] of Object.entries(template.parts ?? {})) {
    const manifest = known?.get(tag);
    if (!TAG.test(tag)) add('part', `parts.${tag}`, `"${tag}" is not a custom element name`);
    else if (known !== null && manifest === undefined) add('part', `parts.${tag}`, `no manifest for ${tag}`);
    for (const [part, declarations] of Object.entries(byPart)) {
      const at = `parts.${tag}.${part}`;
      if (!PART_NAME.test(part)) add('part', at, `"${part}" is not a part name`);
      else if (manifest !== undefined && !manifest.cssParts.includes(part)) {
        add('part', at, `${tag} has no part "${part}" (cssParts: ${manifest.cssParts.join(', ')})`);
      }
      for (const [property, value] of Object.entries(declarations)) {
        if (!PART_PROPERTIES.has(property)) {
          add('property', `${at}.${property}`, `${property} is not allowed on parts (see PART_PROPERTIES)`);
        }
        if (!isSafeStyleValue(value)) {
          add('value', `${at}.${property}`, `unsafe or empty value: ${JSON.stringify(value)}`);
        }
      }
    }
  }

  const within = options.within ?? [];
  const component = scopes.includes('component');
  for (const theme of colorsOk ? (['light', 'dark'] as const) : []) {
    const enclosing = templateColors(theme, within);
    const colors = templateColors(theme, [...within, template]);
    if (Object.values(enclosing).some((c) => channels(c) === null)) {
      add('color', `within (${theme})`, 'a template in within has a colour that is not #rgb or #rrggbb');
      continue;
    }
    for (const [kind, list, min] of CONTRAST) {
      for (const [fg, bg] of list) {
        const own = contrastRatio(colors[fg], colors[bg]);
        if (own < min) add(kind, `${theme}: ${fg} on ${bg}`, `${own.toFixed(2)}:1, needs ${min}:1`);
        if (!component || !PAGE_BACKGROUNDS.has(bg)) continue;
        const around = contrastRatio(colors[fg], enclosing[bg]);
        if (around < min) {
          add(kind, `${theme}: ${fg} on the enclosing ${bg}`, `${around.toFixed(2)}:1, needs ${min}:1`);
        }
      }
    }
  }
  return problems;
}
