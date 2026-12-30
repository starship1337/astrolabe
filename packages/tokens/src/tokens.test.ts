import { describe, expect, it } from 'vitest';
import { type CrayonToken, TEXT_PAIRS, THEMES, tokens, tokensCss, UI_PAIRS } from './index.js';

/** WCAG 2.x relative luminance of a `#rrggbb` colour. */
function luminance(hex: string): number {
  const channels = [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16) / 255);
  const [r, g, b] = channels.map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)) as [
    number,
    number,
    number,
  ];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

describe('contrast', () => {
  it('checks the WCAG formula on known pairs', () => {
    expect(contrast('#000000', '#ffffff')).toBeCloseTo(21, 5);
    expect(contrast('#767676', '#ffffff')).toBeCloseTo(4.54, 2);
  });

  for (const theme of THEMES) {
    const colors = tokens.themes[theme];
    const minText = theme === 'hc' ? 7 : 4.5;

    it(`${theme}: every text pair reaches ${minText}:1`, () => {
      const failing = TEXT_PAIRS.map(([fg, bg]) => ({
        pair: `${fg} on ${bg}`,
        ratio: contrast(colors[fg], colors[bg]),
      }))
        .filter((p) => p.ratio < minText)
        .map((p) => `${p.pair} = ${p.ratio.toFixed(2)}`);
      expect(failing).toEqual([]);
    });

    it(`${theme}: outlines, focus rings and verdict borders reach 3:1`, () => {
      const failing = UI_PAIRS.map(([fg, bg]) => ({
        pair: `${fg} on ${bg}`,
        ratio: contrast(colors[fg], colors[bg]),
      }))
        .filter((p) => p.ratio < 3)
        .map((p) => `${p.pair} = ${p.ratio.toFixed(2)}`);
      expect(failing).toEqual([]);
    });
  }

  it('hc is black on white with black control outlines', () => {
    const hc = tokens.themes.hc;
    expect([hc.ink, hc.outline, hc.surface, hc.canvas]).toEqual(['#000000', '#000000', '#ffffff', '#ffffff']);
    expect(tokens.scale['outline-width']).toBe('2px');
  });

  it('gives hc non-colour selection cues and keeps light and dark as they are', () => {
    expect(tokens.themeScale.hc).toMatchObject({ 'selected-bar': '6px', 'selected-weight': '700' });
    for (const theme of ['light', 'dark'] as const)
      expect(tokens.themeScale[theme]['selected-bar']).toBe('0px');
    const css = tokensCss('.x');
    const hcBlock = css.slice(css.indexOf('.x[data-theme="hc"] {'));
    expect(hcBlock.slice(0, hcBlock.indexOf('}'))).toContain('--astl-selected-bar: 6px;');
  });

  it('lets the dark lines of a picture through every crayon, which hc draws as a pattern that reads on white', () => {
    const names = Object.keys(tokens.themes.light).filter((name) =>
      name.startsWith('crayon-'),
    ) as CrayonToken[];
    expect(names).toHaveLength(9);
    for (const name of names) {
      const { light, dark, hc } = tokens.themes;
      for (const fill of [light[name], dark[name]])
        expect(contrast('#2b3038', fill), `${name} ${fill}`).toBeGreaterThanOrEqual(3);
      expect(contrast(hc[name], hc.surface), `${name} in hc`).toBeGreaterThanOrEqual(7);
    }
    expect(THEMES.map((theme) => tokens.themeScale[theme]['crayon-ground'])).toEqual(['1', '1', '0']);
  });

  it('defines every colour in every theme and in forced colours', () => {
    const names = Object.keys(tokens.themes.light).sort();
    for (const theme of THEMES) expect(Object.keys(tokens.themes[theme]).sort()).toEqual(names);
    expect(Object.keys(tokens.forced).sort()).toEqual(names);
  });
});

describe('tokensCss', () => {
  const css = tokensCss(':root, .astl-theme');

  it('writes every token as a --astl-* property', () => {
    for (const name of [
      ...Object.keys(tokens.scale),
      ...Object.keys(tokens.themes.light),
      ...Object.keys(tokens.themeScale.light),
    ]) {
      expect(css).toContain(`--astl-${name}: `);
    }
    expect(css).toContain('--astl-size-content: 1.1875rem;');
    expect(css).toContain('--astl-target-min: 44px;');
    expect(css).toContain('--astl-separator-display: none;');
  });

  it('writes theme blocks, auto, forced colours and reduced motion', () => {
    expect(css).toContain(':root, .astl-theme {');
    expect(css).toContain(':root[data-theme="dark"], .astl-theme[data-theme="dark"] {');
    expect(css).toContain(':root[data-theme="hc"], .astl-theme[data-theme="hc"] {');
    expect(css).toMatch(
      /@media \(prefers-color-scheme: dark\) \{\n:root\[data-theme="auto"\], \.astl-theme\[data-theme="auto"\] \{/,
    );
    expect(css).toMatch(
      /@media \(forced-colors: active\) \{\n:root, \.astl-theme, :root\[data-theme\], \.astl-theme\[data-theme\] \{\n {2}--astl-canvas: Canvas;/,
    );
    expect(css).toMatch(
      /@media \(prefers-reduced-motion: reduce\) \{[^}]*--astl-duration-fast: 0ms;\n {2}--astl-duration-normal: 0ms;/,
    );
  });

  it('uses the functional :host() form for shadow roots', () => {
    const host = tokensCss(':host');
    expect(host).toContain(':host([data-theme="dark"]) {');
    expect(host).toContain(':host, :host([data-theme]) {');
    expect(tokensCss(':host(.x)')).toContain(':host(.x[data-theme="hc"]) {');
  });

  it('has balanced braces and no physical properties', () => {
    expect(css.split('{').length).toBe(css.split('}').length);
    expect(css).not.toMatch(/\b(left|right)\b/);
  });
});
