/**
 * The group palette (`palette-1` to `palette-8`, each with a soft fill): never red or green, neighbours apart for
 * red-green colour blindness, distinct, readable on every background, system colours under forced colours.
 *
 * Colour difference is CIEDE2000, implemented after G. Sharma, W. Wu and E. N. Dalal, "The CIEDE2000 Color-Difference
 * Formula: Implementation Notes, Supplementary Test Data, and Mathematical Observations", Color Research and
 * Application 30(1), 2005, and checked against its test data below.
 *
 * Colour blindness is simulated with G. M. Machado, M. M. Oliveira and L. A. F. Fernandes, "A Physiologically-based
 * Model for Simulation of Color Vision Deficiency", IEEE Transactions on Visualization and Computer Graphics 15(6),
 * 2009: the severity 1.0 matrices (protanopia, deuteranopia) from the authors' page
 * https://www.inf.ufrgs.br/~oliveira/pubs_files/CVD_Simulation/CVD_Simulation.html, applied to linear-light sRGB (as
 * colorspacious does).
 */
import { describe, expect, it } from 'vitest';
import {
  builtInStyleTemplates,
  contrastRatio,
  PALETTE,
  TEXT_PAIRS,
  type TemplateTheme,
  THEMES,
  templateColors,
  tokens,
  tokensCss,
} from './index.js';

/** Every slot at least this far (CIEDE2000) from the correct and wrong colours: clearly another colour. */
const VERDICT_DISTANCE = 15;
/** Every slot at least this far from the partial amber, so a group never reads as a partly right answer. */
const WARNING_DISTANCE = 10;
/** Neighbouring slots (and the eighth and the first) at least this far apart for protanopes and deuteranopes. */
const NEIGHBOUR_DISTANCE = 15;
/** Any two slots at least this far apart in normal colour vision. */
const SLOT_DISTANCE = 10;

type Lab = readonly [number, number, number];
type Matrix = readonly (readonly [number, number, number])[];

const PROTANOPIA: Matrix = [
  [0.152286, 1.052583, -0.204868],
  [0.114503, 0.786281, 0.099216],
  [-0.003882, -0.048116, 1.051998],
];
const DEUTERANOPIA: Matrix = [
  [0.367322, 0.860646, -0.227968],
  [0.280085, 0.672501, 0.047413],
  [-0.01182, 0.04294, 0.968881],
];

/** `#rrggbb` to linear-light sRGB. */
function linear(hex: string): [number, number, number] {
  return [1, 3, 5].map((i) => {
    const c = Number.parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
}

/** Linear-light sRGB to CIELAB (D65). */
function labOfLinear([r, g, b]: readonly [number, number, number]): Lab {
  const xyz = [
    (0.4124564 * r + 0.3575761 * g + 0.1804375 * b) / 0.95047,
    0.2126729 * r + 0.7151522 * g + 0.072175 * b,
    (0.0193339 * r + 0.119192 * g + 0.9503041 * b) / 1.08883,
  ];
  const [fx, fy, fz] = xyz.map((t) => (t > 216 / 24389 ? Math.cbrt(t) : ((24389 / 27) * t + 16) / 116)) as [
    number,
    number,
    number,
  ];
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}

const lab = (hex: string): Lab => labOfLinear(linear(hex));

/** What a dichromat sees: the colour through the simulation matrix, clipped to sRGB. */
function simulated(hex: string, matrix: Matrix): Lab {
  const c = linear(hex);
  return labOfLinear(
    matrix.map(([r, g, b]) => Math.min(1, Math.max(0, r * c[0] + g * c[1] + b * c[2]))) as [
      number,
      number,
      number,
    ],
  );
}

/** CIEDE2000 colour difference (kL = kC = kH = 1). */
function deltaE2000([L1, a1, b1]: Lab, [L2, a2, b2]: Lab): number {
  const rad = Math.PI / 180;
  const meanC = (Math.hypot(a1, b1) + Math.hypot(a2, b2)) / 2;
  const G = 0.5 * (1 - Math.sqrt(meanC ** 7 / (meanC ** 7 + 25 ** 7)));
  const [ap1, ap2] = [(1 + G) * a1, (1 + G) * a2];
  const [C1, C2] = [Math.hypot(ap1, b1), Math.hypot(ap2, b2)];
  const hue = (b: number, ap: number) => (b === 0 && ap === 0 ? 0 : (Math.atan2(b, ap) / rad + 360) % 360);
  const [h1, h2] = [hue(b1, ap1), hue(b2, ap2)];
  let dh = 0;
  if (C1 * C2 !== 0) dh = h2 - h1 > 180 ? h2 - h1 - 360 : h2 - h1 < -180 ? h2 - h1 + 360 : h2 - h1;
  const dH = 2 * Math.sqrt(C1 * C2) * Math.sin((dh / 2) * rad);
  const L = (L1 + L2) / 2;
  const C = (C1 + C2) / 2;
  let h = h1 + h2;
  if (C1 * C2 !== 0) h = Math.abs(h1 - h2) <= 180 ? h / 2 : h < 360 ? (h + 360) / 2 : (h - 360) / 2;
  const T =
    1 -
    0.17 * Math.cos((h - 30) * rad) +
    0.24 * Math.cos(2 * h * rad) +
    0.32 * Math.cos((3 * h + 6) * rad) -
    0.2 * Math.cos((4 * h - 63) * rad);
  const RT =
    -2 * Math.sqrt(C ** 7 / (C ** 7 + 25 ** 7)) * Math.sin(60 * Math.exp(-(((h - 275) / 25) ** 2)) * rad);
  const SL = 1 + (0.015 * (L - 50) ** 2) / Math.sqrt(20 + (L - 50) ** 2);
  const SC = 1 + 0.045 * C;
  const SH = 1 + 0.015 * C * T;
  return Math.sqrt(
    ((L2 - L1) / SL) ** 2 + ((C2 - C1) / SC) ** 2 + (dH / SH) ** 2 + RT * ((C2 - C1) / SC) * (dH / SH),
  );
}

const distance = (a: string, b: string) => deltaE2000(lab(a), lab(b));

/** The themes and the built-in looks, each with its palette and its verdict colours. */
const SCHEMES = [
  ...THEMES.map((theme) => ({ name: theme, colors: tokens.themes[theme] })),
  ...builtInStyleTemplates.flatMap((template) =>
    (['light', 'dark'] as const satisfies readonly TemplateTheme[]).map((theme) => ({
      name: `${template.name} ${theme}`,
      colors: templateColors(theme, [template]),
    })),
  ),
];

describe('the colour science of these tests', () => {
  it('computes CIEDE2000 as the test data of Sharma, Wu and Dalal (2005)', () => {
    const data: readonly (readonly [Lab, Lab, number])[] = [
      [[50, 2.6772, -79.7751], [50, 0, -82.7485], 2.0425],
      [[50, 3.1571, -77.2803], [50, 0, -82.7485], 2.8615],
      [[50, 2.8361, -74.02], [50, 0, -82.7485], 3.4412],
      [[50, 0, 0], [50, -1, 2], 2.3669],
      [[50, 2.5, 0], [50, 0, -2.5], 4.3065],
      [[50, 2.5, 0], [73, 25, -18], 27.1492],
      [[50, 2.5, 0], [61, -5, 29], 22.8977],
      [[60.2574, -34.0099, 36.2677], [60.4626, -34.1751, 39.4387], 1.2644],
      [[2.0776, 0.0795, -1.135], [0.9033, -0.0636, -0.5514], 0.9082],
    ];
    for (const [a, b, expected] of data) expect(deltaE2000(a, b)).toBeCloseTo(expected, 4);
  });

  it('simulates red-green colour blindness: greys stay, correct and wrong come close', () => {
    for (const matrix of [PROTANOPIA, DEUTERANOPIA]) {
      for (const grey of ['#000000', '#777777', '#ffffff'])
        expect(deltaE2000(simulated(grey, matrix), lab(grey))).toBeLessThan(0.01);
      // About 60 apart for most students, close for protanopes and deuteranopes: why verdicts never rely on colour.
      for (const theme of THEMES) {
        const { success, danger } = tokens.themes[theme];
        expect(distance(success, danger), theme).toBeGreaterThan(50);
        expect(deltaE2000(simulated(success, matrix), simulated(danger, matrix)), theme).toBeLessThan(15);
      }
    }
  });
});

describe('group palette', () => {
  it('has eight slots with a soft fill each, in every theme and the built-in looks; hc fills are white', () => {
    expect(PALETTE).toEqual(Array.from({ length: 8 }, (_, k) => `palette-${k + 1}`));
    for (const { name, colors } of SCHEMES) {
      for (const color of PALETTE) {
        expect(colors[color], `${name} ${color}`).toMatch(/^#[0-9a-f]{6}$/);
        expect(colors[`${color}-soft`], `${name} ${color}-soft`).toMatch(/^#[0-9a-f]{6}$/);
      }
    }
    for (const color of PALETTE) expect(tokens.themes.hc[`${color}-soft`]).toBe('#ffffff');
  });

  it(`is never red or green: every slot at least ${VERDICT_DISTANCE} (CIEDE2000) from success and danger`, () => {
    const close = SCHEMES.flatMap(({ name, colors }) =>
      PALETTE.flatMap((color) =>
        (['success', 'danger'] as const)
          .map((verdict) => ({
            at: `${name}: ${color} to ${verdict}`,
            d: distance(colors[color], colors[verdict]),
          }))
          .filter(({ d }) => d < VERDICT_DISTANCE)
          .map(({ at, d }) => `${at} = ${d.toFixed(1)}`),
      ),
    );
    expect(close).toEqual([]);
  });

  it(`stays apart from the partial amber: every slot at least ${WARNING_DISTANCE} from warning`, () => {
    const close = SCHEMES.flatMap(({ name, colors }) =>
      PALETTE.map((color) => ({
        at: `${name}: ${color} to warning`,
        d: distance(colors[color], colors.warning),
      }))
        .filter(({ d }) => d < WARNING_DISTANCE)
        .map(({ at, d }) => `${at} = ${d.toFixed(1)}`),
    );
    expect(close).toEqual([]);
  });

  for (const [vision, matrix] of [
    ['protanopia', PROTANOPIA],
    ['deuteranopia', DEUTERANOPIA],
  ] as const) {
    it(`keeps neighbouring slots at least ${NEIGHBOUR_DISTANCE} apart with ${vision}, also the eighth and the first`, () => {
      const close = THEMES.flatMap((theme) =>
        PALETTE.map((color, k) => {
          const next = PALETTE[(k + 1) % PALETTE.length] as typeof color;
          const colors = tokens.themes[theme];
          const d = deltaE2000(simulated(colors[color], matrix), simulated(colors[next], matrix));
          return d < NEIGHBOUR_DISTANCE ? `${theme}: ${color} and ${next} = ${d.toFixed(1)}` : '';
        }).filter((line) => line !== ''),
      );
      expect(close).toEqual([]);
    });
  }

  it(`keeps any two slots at least ${SLOT_DISTANCE} apart in normal colour vision`, () => {
    const close = THEMES.flatMap((theme) =>
      PALETTE.flatMap((a, i) =>
        PALETTE.slice(i + 1)
          .map((b) => ({
            at: `${theme}: ${a} and ${b}`,
            d: distance(tokens.themes[theme][a], tokens.themes[theme][b]),
          }))
          .filter(({ d }) => d < SLOT_DISTANCE)
          .map(({ at, d }) => `${at} = ${d.toFixed(1)}`),
      ),
    );
    expect(close).toEqual([]);
  });

  for (const { name, colors } of SCHEMES) {
    const min = name === 'hc' ? 7 : 4.5;
    it(`${name}: each colour reaches ${min}:1 on the page and surfaces; ink, ink-muted and the colour on its soft fill too`, () => {
      const failing = PALETTE.flatMap((color) => [
        ...(['canvas', 'surface', 'surface-raised'] as const).map((bg) => [color, bg] as const),
        ...(['ink', 'ink-muted', color] as const).map((fg) => [fg, `${color}-soft` as const] as const),
      ])
        .map(([fg, bg]) => ({ pair: `${fg} on ${bg}`, ratio: contrastRatio(colors[fg], colors[bg]) }))
        .filter((p) => p.ratio < min)
        .map((p) => `${p.pair} = ${p.ratio.toFixed(2)}`);
      expect(failing).toEqual([]);
    });
  }

  it('is in TEXT_PAIRS, so the theme tests, the style template check and the token reference cover it', () => {
    const pairs = new Set(TEXT_PAIRS.map(([fg, bg]) => `${fg} on ${bg}`));
    for (const color of PALETTE) {
      for (const pair of [
        `${color} on canvas`,
        `${color} on surface`,
        `${color} on surface-raised`,
        `ink on ${color}-soft`,
        `ink-muted on ${color}-soft`,
        `${color} on ${color}-soft`,
      ])
        expect(pairs.has(pair), pair).toBe(true);
    }
  });

  it('gives way to system colours under forced colours', () => {
    for (const color of PALETTE) {
      expect(tokens.forced[color]).toBe('CanvasText');
      expect(tokens.forced[`${color}-soft`]).toBe('Canvas');
    }
    const css = tokensCss('.x');
    const forced = css.slice(css.indexOf('@media (forced-colors: active)'));
    expect(forced).toContain('--astl-palette-1: CanvasText;');
    expect(forced).toContain('--astl-palette-8-soft: Canvas;');
    expect(css).toContain('--astl-palette-4: #7c6301;');
  });
});
