/**
 * Neutral, brand-free design tokens. Every value becomes a CSS custom property `--astl-<name>`.
 * Hosts brand the player by overriding these properties, never by styling internals.
 */

export type Theme = 'light' | 'dark' | 'hc';

/** `auto` follows `prefers-color-scheme` (light or dark). */
export type ThemeSetting = Theme | 'auto';

export const THEMES: readonly Theme[] = ['light', 'dark', 'hc'];

/** A slot of the group palette. */
export type PaletteSlot = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

/** A colour of the group palette. */
export type PaletteColor = `palette-${PaletteSlot}`;

/** The group palette: a colour (`palette-<n>`) and its soft fill (`palette-<n>-soft`) per slot. */
export type PaletteToken = PaletteColor | `${PaletteColor}-soft`;

/**
 * The group palette in slot order: eight colours that tell groups apart (categories, pairs, zones, joined lines,
 * found words, regions). Give groups the slots in order and start again after the eighth; each colour has a soft
 * fill, `--astl-palette-<n>-soft`, for backgrounds.
 * - Never red or green, the verdict colours: every slot stays at least 15 (CIEDE2000) from success and danger, and
 *   at least 10 from the partial amber (warning).
 * - Neighbours stay apart for red-green colour blindness (protanopia, deuteranopia), also the eighth and the first:
 *   warm and cool slots alternate.
 * - Each colour reads as text on the page and surface backgrounds (4.5:1, 7:1 in hc), and so do ink, ink-muted and
 *   the colour itself on its soft fill.
 * - Colour never carries meaning alone: groups also differ by their label or a pattern. Under forced colours the
 *   palette gives way to system colours (CanvasText, and Canvas for the soft fills).
 */
export const PALETTE: readonly PaletteColor[] = [
  'palette-1',
  'palette-2',
  'palette-3',
  'palette-4',
  'palette-5',
  'palette-6',
  'palette-7',
  'palette-8',
];

/**
 * Per slot: the colour and its soft fill in light, the colour and its soft fill in dark, the colour in hc (darker,
 * for 7:1; its fill is white, like every soft fill of hc). One row per slot keeps the player's first load small.
 */
const PALETTE_COLORS: readonly (readonly [string, string, string, string, string])[] = [
  ['#066086', '#e5f3fe', '#59c7fe', '#152c3a', '#035678'], // blue
  ['#7d5036', '#ffeee4', '#f9914d', '#37261c', '#884501'], // clay (orange in dark and hc)
  ['#6d377e', '#f8edfb', '#d08edc', '#332635', '#663575'], // purple
  ['#7c6301', '#f8f0e1', '#ffe490', '#2f2a19', '#6b5500'], // gold
  ['#016f6f', '#def5f5', '#10c7c8', '#0f2f2f', '#045455'], // teal
  ['#603211', '#ffede4', '#bd8c68', '#37271b', '#4e2104'], // brown
  ['#9a2b64', '#ffecf3', '#e27eaa', '#39242d', '#9a2562'], // magenta
  ['#4b4f00', '#f3f1e2', '#bdc16c', '#2b2b19', '#3d4100'], // olive
];

/** The palette tokens of a theme, or the system colours they become under forced colours. */
function palette(theme: Theme | 'forced'): Readonly<Record<PaletteToken, string>> {
  return Object.fromEntries(
    PALETTE.flatMap((color, i) => {
      const [light = '', lightSoft = '', dark = '', darkSoft = '', hc = ''] = PALETTE_COLORS[i] ?? [];
      const [main, soft] = {
        light: [light, lightSoft],
        dark: [dark, darkSoft],
        hc: [hc, '#ffffff'],
        forced: ['CanvasText', 'Canvas'],
      }[theme];
      return [
        [color, main],
        [`${color}-soft`, soft],
      ];
    }),
  ) as Record<PaletteToken, string>;
}

/** A crayon, by the name a task calls it by. */
export type Crayon = 'red' | 'orange' | 'yellow' | 'green' | 'blue' | 'purple' | 'pink' | 'brown' | 'gray';

/** The colour of a crayon. */
export type CrayonToken = `crayon-${Crayon}`;

/**
 * The crayons students paint with: what the names mean, so red and green are there, and yellow is yellow, unlike in the
 * group palette, whose every colour reads as text. Never for text, and never for what a verdict says. The dark lines of
 * a picture show through each (3:1). In hc a crayon is the ink of its pattern on white (7:1), not a fill
 * (`crayon-ground`), so that what is painted under it stays readable. One row per crayon keeps the player's first load
 * small: its colour in light, in dark and in hc.
 */
const CRAYONS: readonly (readonly [Crayon, string, string, string])[] = [
  ['red', '#e4453f', '#ef6a64', '#9c0000'],
  ['orange', '#f08a24', '#f39c48', '#7a3d00'],
  ['yellow', '#f6cf3a', '#f2d257', '#5a4a00'],
  ['green', '#43a35c', '#5cb877', '#005a1e'],
  ['blue', '#3f86d9', '#6aa5ea', '#0b3d91'],
  ['purple', '#9468d8', '#a884e6', '#5b2a86'],
  ['pink', '#ef86b5', '#f29cc4', '#9a2562'],
  ['brown', '#a47349', '#b98a62', '#4e2104'],
  ['gray', '#9aa2ad', '#a8b0bb', '#3d3d3d'],
];

/** The crayons of a theme, or the system colour they become under forced colours: their patterns tell them apart. */
function crayons(theme: Theme | 'forced'): Readonly<Record<CrayonToken, string>> {
  return Object.fromEntries(
    CRAYONS.map(([name, light, dark, hc]) => [
      `crayon-${name}`,
      { light, dark, hc, forced: 'CanvasText' }[theme],
    ]),
  ) as Record<CrayonToken, string>;
}

export type ColorToken =
  | 'canvas'
  | 'surface'
  | 'surface-raised'
  | 'ink'
  | 'ink-muted'
  | 'line'
  | 'rule'
  | 'example-ink'
  | 'pen-blue'
  | 'pen-red'
  | 'pen-green'
  | 'outline'
  | 'accent'
  | 'on-accent'
  | 'accent-soft'
  | 'focus'
  | 'success'
  | 'success-soft'
  | 'on-success'
  | 'danger'
  | 'danger-soft'
  | 'warning'
  | 'warning-soft'
  | 'selected'
  | 'selected-soft'
  | 'note'
  | CrayonToken
  | PaletteToken;

export type ScaleToken =
  | 'font-body'
  | 'font-display'
  | 'font-mono'
  | 'font-hand'
  | 'font-math'
  | 'paper-step'
  | 'size-content'
  | 'size-ui'
  | 'size-small'
  | 'line-height-content'
  | 'space-1'
  | 'space-2'
  | 'space-3'
  | 'space-4'
  | 'space-5'
  | 'space-6'
  | 'space-7'
  | 'space-8'
  | 'radius-s'
  | 'radius-m'
  | 'radius-l'
  | 'radius-pill'
  | 'outline-width'
  | 'focus-width'
  | 'focus-offset'
  | 'target-min'
  | 'duration-fast'
  | 'duration-normal'
  | 'separator-display';

/** Non-colour values that change with the theme. */
export type ThemeScaleToken = 'selected-bar' | 'selected-weight' | 'crayon-ground';

export type TokenName = ColorToken | ScaleToken | ThemeScaleToken;

export type ColorScheme = Readonly<Record<ColorToken, string>>;

export interface Tokens {
  /** Theme-independent tokens: type, space, radii, widths, durations. */
  readonly scale: Readonly<Record<ScaleToken, string>>;
  /**
   * Theme-dependent non-colour cues. `hc` marks selected items with a bar at their inline start and bold text, so
   * selection never depends on a native control mark or on colour alone (and never looks like a verdict border).
   * `crayon-ground` is how much of what a crayon paints it fills (an opacity): all of it, or nothing in `hc`, where only
   * its pattern is drawn.
   */
  readonly themeScale: Readonly<Record<Theme, Readonly<Record<ThemeScaleToken, string>>>>;
  /** Colours per theme. `hc` is black on white: every text pair reaches 7:1. */
  readonly themes: Readonly<Record<Theme, ColorScheme>>;
  /** System colours used under `forced-colors: active`. */
  readonly forced: ColorScheme;
}

const systemStack =
  'system-ui, -apple-system, "Segoe UI", Roboto, "Noto Sans", Ubuntu, Cantarell, "Helvetica Neue", Arial, sans-serif';

export const tokens: Tokens = {
  scale: {
    'font-body': systemStack,
    'font-display': systemStack,
    'font-mono': 'ui-monospace, SFMono-Regular, Menlo, Consolas, "Liberation Mono", monospace',
    // A worked example's answer, as if written by hand: the systems' own handwriting faces, else the cursive family.
    'font-hand': '"Segoe Print", "Bradley Hand", "Chalkboard SE", "Comic Sans MS", cursive',
    // Formulas: the faces with a MATH table that systems carry (macOS, Windows, TeX), then the generic family, which
    // Chromium maps to a face it does not stretch brackets or place scripts with (seen on macOS beside STIX Two Math).
    'font-math': '"STIX Two Math", "Cambria Math", "Latin Modern Math", math, serif',
    // The spacing of a page's or a frame's paper: the line its text runs on, as a long answer's, so it grows with text.
    'paper-step': 'calc(1.75 * var(--astl-size-content))',
    'size-content': '1.1875rem',
    'size-ui': '1rem',
    'size-small': '0.875rem',
    'line-height-content': '1.6',
    'space-1': '0.25rem',
    'space-2': '0.5rem',
    'space-3': '0.75rem',
    'space-4': '1rem',
    'space-5': '1.5rem',
    'space-6': '2rem',
    'space-7': '3rem',
    'space-8': '4rem',
    'radius-s': '4px',
    'radius-m': '8px',
    'radius-l': '12px',
    'radius-pill': '999px',
    'outline-width': '2px',
    'focus-width': '3px',
    'focus-offset': '2px',
    'target-min': '44px',
    'duration-fast': '120ms',
    'duration-normal': '200ms',
    // `inline` shows the separator between options laid out as words (a select's buttons: "mat / hat"); looks set it.
    'separator-display': 'none',
  },
  themeScale: {
    light: { 'selected-bar': '0px', 'selected-weight': 'normal', 'crayon-ground': '1' },
    dark: { 'selected-bar': '0px', 'selected-weight': 'normal', 'crayon-ground': '1' },
    hc: { 'selected-bar': '6px', 'selected-weight': '700', 'crayon-ground': '0' },
  },
  themes: {
    light: {
      canvas: '#f3f4f6',
      surface: '#ffffff',
      'surface-raised': '#ffffff',
      ink: '#16191d',
      'ink-muted': '#4f5763',
      line: '#d3d7de',
      // The lines of paper (a long answer's ruled, squared or dotted box): decoration, under the text.
      rule: '#c3c9d2',
      // A worked example's answer: pen-blue text, told apart without colour by its handwriting face too.
      'example-ink': '#1f4fa8',
      // The pens of a board beside its ink; an engine draws an answer in these (`drawingSvg`).
      'pen-blue': '#1f4fa8',
      'pen-red': '#c22f1e',
      'pen-green': '#1a7a3c',
      outline: '#6b7380',
      accent: '#1d55c9',
      'on-accent': '#ffffff',
      'accent-soft': '#e7eefb',
      focus: '#1d4fbf',
      success: '#1b7337',
      'success-soft': '#e5f3e9',
      'on-success': '#ffffff',
      danger: '#b3261e',
      'danger-soft': '#fcebea',
      warning: '#8a4f00',
      'warning-soft': '#fcf1df',
      selected: '#5233b8',
      'selected-soft': '#efebfb',
      // A sticky note's paper (a frame `variant="note"` without a palette colour): pale yellow.
      note: '#fdf0a3',
      ...crayons('light'),
      ...palette('light'),
    },
    dark: {
      canvas: '#0f1114',
      surface: '#1a1d21',
      'surface-raised': '#23272c',
      ink: '#eceef1',
      'ink-muted': '#aab1bc',
      line: '#3a3f47',
      rule: '#4a515c',
      'example-ink': '#9cc0ff',
      'pen-blue': '#8fb8ff',
      'pen-red': '#ff8d80',
      'pen-green': '#6fd48f',
      outline: '#8a929e',
      accent: '#8bb3ff',
      'on-accent': '#0a1530',
      'accent-soft': '#1d2a45',
      focus: '#9fc0ff',
      success: '#6dcf8d',
      'success-soft': '#14301f',
      'on-success': '#062010',
      danger: '#ff8a80',
      'danger-soft': '#3d1715',
      warning: '#f0bd62',
      'warning-soft': '#3a2a0d',
      selected: '#b9a6ff',
      'selected-soft': '#2a2448',
      note: '#3b3419',
      ...crayons('dark'),
      ...palette('dark'),
    },
    hc: {
      canvas: '#ffffff',
      surface: '#ffffff',
      'surface-raised': '#ffffff',
      ink: '#000000',
      'ink-muted': '#2b2b2b',
      line: '#000000',
      // Grey, not black: a grid of black lines would cross every letter written on it.
      rule: '#8a8a8a',
      'example-ink': '#000000',
      'pen-blue': '#0b3d91',
      'pen-red': '#9c0000',
      'pen-green': '#005a1e',
      outline: '#000000',
      accent: '#000000',
      'on-accent': '#ffffff',
      'accent-soft': '#ffffff',
      focus: '#000000',
      success: '#005a1e',
      'success-soft': '#ffffff',
      'on-success': '#ffffff',
      danger: '#8f0000',
      'danger-soft': '#ffffff',
      warning: '#5a3600',
      'warning-soft': '#ffffff',
      selected: '#000000',
      'selected-soft': '#ffffff',
      note: '#ffffff',
      ...crayons('hc'),
      ...palette('hc'),
    },
  },
  forced: {
    canvas: 'Canvas',
    surface: 'Canvas',
    'surface-raised': 'Canvas',
    ink: 'CanvasText',
    'ink-muted': 'CanvasText',
    line: 'GrayText',
    rule: 'GrayText',
    'example-ink': 'CanvasText',
    'pen-blue': 'CanvasText',
    'pen-red': 'CanvasText',
    'pen-green': 'CanvasText',
    outline: 'ButtonText',
    accent: 'Highlight',
    'on-accent': 'HighlightText',
    'accent-soft': 'Canvas',
    focus: 'Highlight',
    success: 'CanvasText',
    'success-soft': 'Canvas',
    'on-success': 'Canvas',
    danger: 'CanvasText',
    'danger-soft': 'Canvas',
    warning: 'CanvasText',
    'warning-soft': 'Canvas',
    selected: 'Highlight',
    'selected-soft': 'Canvas',
    note: 'Canvas',
    ...crayons('forced'),
    ...palette('forced'),
  },
};

/**
 * Text (foreground) on background pairs the themes guarantee: 4.5:1, and 7:1 in `hc`. Built by a pure call, so a
 * bundle that does not use the list (the player) leaves it out.
 */
export const TEXT_PAIRS: readonly (readonly [ColorToken, ColorToken])[] = /* @__PURE__ */ (() => [
  ...(['canvas', 'surface', 'surface-raised'] as const).flatMap((bg) =>
    (['ink', 'ink-muted', 'accent', 'success', 'danger', 'warning', 'selected', 'example-ink'] as const).map(
      (fg) => [fg, bg] as const,
    ),
  ),
  ...(['accent-soft', 'success-soft', 'danger-soft', 'warning-soft', 'selected-soft'] as const).flatMap(
    (bg) => [['ink', bg] as const, ['ink-muted', bg] as const],
  ),
  // A board's sheet is a surface: what is written on it with its pens.
  ...(['pen-blue', 'pen-red', 'pen-green'] as const).map((fg) => [fg, 'surface'] as const),
  ['on-accent', 'accent'],
  ['on-success', 'success'],
  ['accent', 'accent-soft'],
  ['success', 'success-soft'],
  ['danger', 'danger-soft'],
  ['warning', 'warning-soft'],
  ['selected', 'selected-soft'],
  // A sticky note: its text, and its title, which is in ink too, so a look's accent never has to read on the note.
  ...(['ink', 'ink-muted'] as const).map((fg) => [fg, 'note'] as const),
  // The group palette: each colour on the page and surfaces; ink, ink-muted and the colour itself on its soft fill.
  ...PALETTE.flatMap((color) => [
    ...(['canvas', 'surface', 'surface-raised'] as const).map((bg) => [color, bg] as const),
    ...(['ink', 'ink-muted', color] as const).map((fg) => [fg, `${color}-soft`] as const),
  ]),
])();

/** Non-text pairs (control borders, focus rings, verdict borders) the themes guarantee: 3:1. Pure, as above. */
export const UI_PAIRS: readonly (readonly [ColorToken, ColorToken])[] = /* @__PURE__ */ (() =>
  (['canvas', 'surface', 'surface-raised'] as const).flatMap((bg) =>
    (['outline', 'focus', 'accent', 'success', 'danger', 'warning', 'selected'] as const).map(
      (fg) => [fg, bg] as const,
    ),
  ))();
