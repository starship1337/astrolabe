/**
 * The style template stylesheet: one CSSStyleSheet, generated from every registered template and adopted by every
 * `<astl-player>`, rebuilt in place when registrations change (so mounted players restyle without a reload).
 *
 * - Document scope: on `.root` (canvas and chrome), from `<astl-doc style-template>` (mirrored to
 *   `.root[data-style-template]`), else from `<astl-player style-template>` (the host's default).
 * - Component scope: on `.canvas <tag>[style-template]` and its subtree, for the tags the template allows.
 * - Precedence by cascade layers: component, then document, then the player default; tokens reach the component's
 *   subtree by inheritance, `::part()` rules of a closer scope win.
 * - Light values for `light`, no theme and `auto` on a light system; dark values for `dark` and for `auto` under
 *   `prefers-color-scheme: dark`. Nothing applies in `hc` or under `forced-colors: active`, and under
 *   `prefers-reduced-motion: reduce` durations stay zero whatever a template says.
 * - Values are checked again here (`isSafeStyleValue`, `PART_PROPERTIES`): templates are trusted, but one bad value
 *   must not break the sheet every player shares.
 * - A template that sets its accent without a soft accent gets a tint of it (`accentSoftCss`), so its soft fills follow
 *   its colour; `templateColors` and `checkStyleTemplate` measure the same tint.
 */
import type { Declarations, StyleTemplate, TokenOverrides } from '@astl/core';
import { accentSoftCss, isSafeStyleValue, PART_PROPERTIES } from '@astl/tokens';
import { runtime } from '../runtime.js';

/** The attribute on `.root` that mirrors the mounted view's `<astl-doc style-template>`. */
export const DOCUMENT_TEMPLATE_ATTRIBUTE = 'data-style-template';

const NAME = /^[a-z][a-z0-9-]*$/;
const TAG = /^[a-z][a-z0-9]*-[a-z0-9-]*$/;
const NOT_HC = ':not([data-theme="hc"])';

/** Token declarations that are safe to write (a bad value is dropped, never allowed to break the sheet). */
function tokenLines(values: TokenOverrides | undefined): string {
  return Object.entries(values ?? {})
    .filter(([name, value]) => NAME.test(name) && isSafeStyleValue(value))
    .map(([name, value]) => `  --astl-${name}: ${value};\n`)
    .join('');
}

/** Part declarations: allowed properties (no borders, colours or display: verdicts and focus stay) and safe values. */
function partLines(declarations: Declarations): string {
  return Object.entries(declarations)
    .filter(([property, value]) => PART_PROPERTIES.has(property) && isSafeStyleValue(value))
    .map(([property, value]) => `  ${property}: ${value};\n`)
    .join('');
}

/** The soft accent of a template that sets its accent alone in `theme` (in `tokens` or in the theme's values). */
function softAccentLine(template: StyleTemplate, theme: 'light' | 'dark'): string {
  const values = { ...template.tokens, ...template[theme] };
  return Object.hasOwn(values, 'accent') && !Object.hasOwn(values, 'accent-soft')
    ? `  --astl-accent-soft: ${accentSoftCss(theme)};\n`
    : '';
}

const rule = (selectors: readonly string[], body: string): string =>
  body === '' ? '' : `${selectors.join(',\n')} {\n${body}}\n`;

/**
 * Rules of one template at one place: `host` adds conditions on the player itself, `target` selects inside its shadow
 * root, `parts` maps a component tag to the selector of its elements there.
 */
function templateRules(
  template: StyleTemplate,
  host: string,
  target: string,
  parts: (tag: string) => string | null,
): string {
  const at = (condition: string) => `:host(${host}${condition}) ${target}`;
  const scheme = (query: string, body: string) =>
    body === '' ? '' : `@media ${query} {\n${rule([at('[data-theme="auto"]')], body)}}\n`;
  const light = tokenLines(template.light) + softAccentLine(template, 'light');
  const dark = tokenLines(template.dark) + softAccentLine(template, 'dark');
  // `auto` takes the light values only when the system is not dark: a value set for light alone must never reach a
  // dark scheme.
  const out = [
    rule([at(NOT_HC)], tokenLines(template.tokens)),
    rule([at(':not([data-theme])'), at('[data-theme="light"]')], light),
    scheme('not all and (prefers-color-scheme: dark)', light),
    rule([at('[data-theme="dark"]')], dark),
    scheme('(prefers-color-scheme: dark)', dark),
  ];
  for (const [tag, byPart] of Object.entries(template.parts ?? {})) {
    const scope = TAG.test(tag) ? parts(tag) : null;
    if (scope === null) continue;
    for (const [part, declarations] of Object.entries(byPart)) {
      if (NAME.test(part))
        out.push(rule([`:host(${host}${NOT_HC}) ${scope}::part(${part})`], partLines(declarations)));
    }
  }
  return out.join('');
}

/** The stylesheet text for these templates; `tags` are the registered component tags. */
export function styleTemplatesCss(templates: readonly StyleTemplate[], tags: readonly string[]): string {
  const valid = templates.filter((t) => NAME.test(t.name));
  const document = valid.filter((t) => t.scopes.includes('document'));
  const component = valid.filter((t) => t.scopes.includes('component'));
  const docAttribute = (name: string) => `[${DOCUMENT_TEMPLATE_ATTRIBUTE}="${name}"]`;
  // The host's default applies only when the view names no document template this player knows.
  const noDocumentTemplate =
    document.length === 0 ? '.root' : `.root:not(${document.map((t) => docAttribute(t.name)).join(', ')})`;

  const defaults = document.map((t) =>
    templateRules(
      t,
      `[style-template="${t.name}"]`,
      noDocumentTemplate,
      (tag) => `${noDocumentTemplate} ${tag}`,
    ),
  );
  const documents = document.map((t) => {
    const root = `.root${docAttribute(t.name)}`;
    return templateRules(t, '', root, (tag) => `${root} ${tag}`);
  });
  const components = component.flatMap((t) => {
    const allowed = (t.components ?? tags).filter((tag) => TAG.test(tag));
    const element = (tag: string) => `.canvas ${tag}[style-template="${t.name}"]`;
    // One rule list per tag keeps every selector simple: `.canvas astl-gap[style-template="notebook"]`.
    return allowed.map((tag) =>
      templateRules(t, '', element(tag), (owner) => (owner === tag ? element(tag) : null)),
    );
  });
  const layer = (name: string, rules: readonly string[]) => `@layer ${name} {\n${rules.join('')}}\n`;
  return [
    '@layer astl-default, astl-document, astl-component;\n',
    '@media (forced-colors: none) {\n',
    layer('astl-default', defaults),
    layer('astl-document', documents),
    layer('astl-component', components),
    '}\n',
    // Outside the layers, so it beats every template: reduced motion keeps zero durations.
    '@media (prefers-reduced-motion: reduce) {\n',
    '.root,\n.canvas [style-template] {\n  --astl-duration-fast: 0ms;\n  --astl-duration-normal: 0ms;\n}\n',
    '}\n',
  ].join('');
}

let sheet: CSSStyleSheet | null = null;
let built = -1;

/** The one template stylesheet of this module instance, up to date with the registrations. */
export function styleTemplateSheet(): CSSStyleSheet {
  sheet ??= new CSSStyleSheet();
  if (built !== runtime.version) {
    sheet.replaceSync(styleTemplatesCss([...runtime.styleTemplates.values()], [...runtime.elements.keys()]));
    built = runtime.version;
  }
  return sheet;
}

/** After a registration: rebuilds the sheet in place if players already adopted it. */
export function refreshStyleTemplateSheet(): void {
  if (sheet !== null) styleTemplateSheet();
}
