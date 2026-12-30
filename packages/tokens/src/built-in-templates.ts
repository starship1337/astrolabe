/**
 * The built-in style templates, for `definePlayer({ styleTemplates })`, `createEngine({ styleTemplates })` and
 * `createAuthoring({ styleTemplates })`. Each sets the whole light and dark colour scheme (so any document template
 * combined with any component template keeps every contrast pair) and passes `checkStyleTemplate`.
 */
import en from './messages/en.json' with { type: 'json' };
import pl from './messages/pl.json' with { type: 'json' };
import type { StyleTemplateShape, TemplateCatalog, TemplateTheme } from './templates.js';
import { type ColorToken, PALETTE, tokens } from './tokens.js';

/**
 * The group palette of a theme, a board's pens and the crayons. The built-in looks keep them as they are: they pass on
 * their backgrounds too, and groups and drawings keep their colours from one look to another.
 */
function palette(theme: TemplateTheme): Readonly<Record<string, string>> {
  const colors = tokens.themes[theme];
  const kept: readonly ColorToken[] = [
    ...PALETTE.flatMap((color) => [color, `${color}-soft`] as const),
    'pen-blue',
    'pen-red',
    'pen-green',
    ...(Object.keys(colors) as ColorToken[]).filter((name) => name.startsWith('crayon-')),
  ];
  return Object.fromEntries(kept.map((name) => [name, colors[name]]));
}

/** Label and description of one template from the flat catalogs (`<name>.label`, `<name>.description`). */
function catalogs(name: string): readonly TemplateCatalog[] {
  const of = (locale: string, messages: Readonly<Record<string, string>>): TemplateCatalog => ({
    namespace: `astl.style.${name}`,
    locale,
    messages: { label: messages[`${name}.label`] ?? '', description: messages[`${name}.description`] ?? '' },
  });
  return [of('en', en), of('pl', pl)];
}

const ROUNDED =
  'ui-rounded, "SF Pro Rounded", "Hiragino Maru Gothic ProN", Nunito, "Varela Round", system-ui, sans-serif';
/** Headings only: a bold rounded face that ships with macOS and Office, else the rounded stack. */
const ROUNDED_BOLD =
  'ui-rounded, "Arial Rounded MT Bold", "SF Pro Rounded", Nunito, "Varela Round", system-ui, sans-serif';
const BOOK = '"Iowan Old Style", "Palatino Linotype", Palatino, "Book Antiqua", Georgia, serif';

/** The built-in types with a `prompt` part: the notebook look sets their questions in the book face. */
const PROMPTS = [
  'astl-arithmetic',
  'astl-categorise',
  'astl-choice',
  'astl-color',
  'astl-crossword',
  'astl-drawing',
  'astl-hotspot',
  'astl-image-drop',
  'astl-image-label',
  'astl-long-answer',
  'astl-mark-words',
  'astl-match',
  'astl-memory',
  'astl-order',
  'astl-recording',
  'astl-timeline',
  'astl-true-false',
  'astl-upload',
  'astl-word-search',
];

/** The "funny" look: rounder, bolder, more colourful, but calm enough for reading. */
const playful: StyleTemplateShape = {
  name: 'playful',
  version: 1,
  scopes: ['document', 'component'],
  messages: 'astl.style.playful',
  catalogs: catalogs('playful'),
  tokens: {
    'font-body': ROUNDED,
    'font-display': ROUNDED_BOLD,
    'radius-s': '6px',
    'radius-m': '16px',
    'radius-l': '24px',
    'outline-width': '3px',
  },
  light: {
    canvas: '#f5f0ff',
    surface: '#ffffff',
    'surface-raised': '#ffffff',
    ink: '#1f1830',
    'ink-muted': '#544a6b',
    line: '#d8ccf3',
    rule: '#cbbdee',
    'example-ink': '#3d2f94',
    outline: '#7556b8',
    accent: '#7428c9',
    'on-accent': '#ffffff',
    'accent-soft': '#f0e6ff',
    focus: '#b3136a',
    success: '#17733f',
    'success-soft': '#e3f5ea',
    'on-success': '#ffffff',
    danger: '#b3261e',
    'danger-soft': '#fdebea',
    warning: '#8a4b00',
    'warning-soft': '#fff0db',
    selected: '#1f5bc6',
    'selected-soft': '#e8effc',
    note: '#fdf0a3',
    ...palette('light'),
  },
  dark: {
    canvas: '#150f1f',
    surface: '#211830',
    'surface-raised': '#2a1f3d',
    ink: '#f3eeff',
    'ink-muted': '#c3b6de',
    line: '#45385e',
    rule: '#55476f',
    'example-ink': '#c5b5ff',
    outline: '#a492cf',
    accent: '#c7a2ff',
    'on-accent': '#1c0b36',
    'accent-soft': '#33214f',
    focus: '#ff8fd0',
    success: '#70d498',
    'success-soft': '#15301f',
    'on-success': '#06200f',
    danger: '#ff8f85',
    'danger-soft': '#3d1716',
    warning: '#f6bf66',
    'warning-soft': '#3a290d',
    selected: '#8fb8ff',
    'selected-soft': '#16284a',
    note: '#3b3419',
    ...palette('dark'),
  },
  parts: {
    ...Object.fromEntries(
      ['astl-choice', 'astl-true-false', 'astl-match'].map((tag) => [
        tag,
        { option: { 'box-shadow': '0 3px 0 var(--astl-line)' } },
      ]),
    ),
    // The dropdown's list lifts like the cards, and its option in focus rounds. Its own parts only: a select's `option`
    // is also a button of the buttons variant, whose pick ring is an inset shadow.
    'astl-select': {
      listbox: { 'box-shadow': '0 3px 0 var(--astl-line)' },
      'option-active': { 'border-radius': 'var(--astl-radius-s)' },
    },
  },
};

/** Paper-like: cream sheets on a kraft desk, ink-blue text, a book face for questions, small corners. */
const notebook: StyleTemplateShape = {
  name: 'notebook',
  version: 1,
  scopes: ['document', 'component'],
  messages: 'astl.style.notebook',
  catalogs: catalogs('notebook'),
  tokens: {
    'font-display': BOOK,
    'radius-s': '2px',
    'radius-m': '3px',
    'radius-l': '4px',
    'radius-pill': '4px',
    // Printed exercises separate the words to choose from: "mat / hat".
    'separator-display': 'inline',
  },
  light: {
    canvas: '#ece5d4',
    surface: '#fffdf5',
    'surface-raised': '#fffbee',
    ink: '#1c2333',
    'ink-muted': '#485166',
    line: '#b4cbea',
    rule: '#a9c2e6',
    'example-ink': '#1d4a9a',
    outline: '#5c6c8c',
    accent: '#1c4ba3',
    'on-accent': '#ffffff',
    'accent-soft': '#e5edfa',
    focus: '#2152b0',
    success: '#1d6b3a',
    'success-soft': '#e6f2e6',
    'on-success': '#ffffff',
    danger: '#ad2a22',
    'danger-soft': '#fbe9e4',
    warning: '#844b00',
    'warning-soft': '#fbeed6',
    selected: '#6c3796',
    'selected-soft': '#f2e9f8',
    note: '#fdf0a3',
    ...palette('light'),
  },
  dark: {
    canvas: '#12151b',
    surface: '#1b1f27',
    'surface-raised': '#232833',
    ink: '#e8ecf4',
    'ink-muted': '#adb5c6',
    line: '#384760',
    rule: '#465773',
    'example-ink': '#a3c4ff',
    outline: '#8491a8',
    accent: '#9bbfff',
    'on-accent': '#0c1a33',
    'accent-soft': '#1d2a43',
    focus: '#a9c8ff',
    success: '#76cf92',
    'success-soft': '#15301e',
    'on-success': '#06200f',
    danger: '#ff8f85',
    'danger-soft': '#3b1816',
    warning: '#f0be66',
    'warning-soft': '#382a10',
    selected: '#d4abf2',
    'selected-soft': '#2d2340',
    note: '#3b3419',
    ...palette('dark'),
  },
  parts: Object.fromEntries(
    PROMPTS.map((tag) => [tag, { prompt: { 'font-family': 'var(--astl-font-display)' } }]),
  ),
};

/** `playful` and `notebook`, usable on documents and on every component. The default look is no template at all. */
export const builtInStyleTemplates: readonly StyleTemplateShape[] = [playful, notebook];
