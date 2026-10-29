import { type ColorScheme, type Theme, tokens } from './tokens.js';

/** `selector[attr]`, written `:host([attr])` for shadow hosts (`:host[attr]` never matches). */
function withAttribute(selector: string, attribute: string): string {
  if (selector === ':host') return `:host(${attribute})`;
  const host = /^:host\((.*)\)$/.exec(selector);
  if (host) return `:host(${host[1]}${attribute})`;
  return `${selector}${attribute}`;
}

function declarations(values: Readonly<Record<string, string>>): string {
  return Object.entries(values)
    .map(([name, value]) => `  --astl-${name}: ${value};\n`)
    .join('');
}

function rule(selector: string, body: string): string {
  return `${selector} {\n${body}}\n`;
}

function theme(name: Theme, scheme: 'light' | 'dark', values: ColorScheme): string {
  return `  color-scheme: ${scheme};\n${declarations(values)}${declarations(tokens.themeScale[name])}`;
}

/**
 * The token stylesheet for `selector` (comma-separated selectors allowed, `:host` included):
 * light by default, `data-theme="dark" | "hc"` themes, `data-theme="auto"` following `prefers-color-scheme`,
 * system colours under `forced-colors: active` and no motion under `prefers-reduced-motion: reduce`.
 */
export function tokensCss(selector: string): string {
  const parts = selector
    .split(',')
    .map((s) => s.trim())
    .filter((s) => s !== '');
  const base = parts.join(', ');
  const themed = (value: string) => parts.map((s) => withAttribute(s, `[data-theme="${value}"]`)).join(', ');
  // `[data-theme]` gives the overrides below the same specificity as the theme rules, so they win by order.
  const any = `${base}, ${parts.map((s) => withAttribute(s, '[data-theme]')).join(', ')}`;
  const { light, dark, hc } = tokens.themes;
  return [
    rule(base, `${declarations(tokens.scale)}${theme('light', 'light', light)}`),
    rule(themed('dark'), theme('dark', 'dark', dark)),
    rule(themed('hc'), theme('hc', 'light', hc)),
    `@media (prefers-color-scheme: dark) {\n${rule(themed('auto'), theme('dark', 'dark', dark))}}\n`,
    `@media (forced-colors: active) {\n${rule(any, declarations(tokens.forced))}}\n`,
    `@media (prefers-reduced-motion: reduce) {\n${rule(any, '  --astl-duration-fast: 0ms;\n  --astl-duration-normal: 0ms;\n')}}\n`,
  ].join('');
}
