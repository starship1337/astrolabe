/**
 * The built-in style templates, for `definePlayer({ styleTemplates })`, `createEngine({ styleTemplates })` and
 * `createAuthoring({ styleTemplates })`. Each sets the whole light and dark colour scheme (so any document template
 * combined with any component template keeps every contrast pair) and passes `checkStyleTemplate`.
 */
import en from './messages/en.json' with { type: 'json' };
import pl from './messages/pl.json' with { type: 'json' };
import type { StyleTemplateShape, TemplateCatalog } from './templates.js';

/** Label and description of one template from the flat catalogs (`<name>.label`, `<name>.description`). */
function catalogs(name: string): readonly TemplateCatalog[] {
  const of = (locale: string, messages: Readonly<Record<string, string>>): TemplateCatalog => ({
    namespace: `astl.style.${name}`,
    locale,
    messages: { label: messages[`${name}.label`] ?? '', description: messages[`${name}.description`] ?? '' },
  });
  return [of('en', en), of('pl', pl)];
}

const ROUNDED = 'ui-rounded, "SF Pro Rounded", Nunito, "Varela Round", system-ui, sans-serif';
/** Headings only: a bold rounded face that ships with macOS and Office, else the rounded stack. */
const ROUNDED_BOLD =
  'ui-rounded, "Arial Rounded MT Bold", "SF Pro Rounded", Nunito, "Varela Round", system-ui, sans-serif';
const BOOK = '"Iowan Old Style", "Palatino Linotype", Palatino, "Book Antiqua", Georgia, serif';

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
    selected: '#0b6b70',
    'selected-soft': '#e2f5f5',
  },
  dark: {
    canvas: '#150f1f',
    surface: '#211830',
    'surface-raised': '#2a1f3d',
    ink: '#f3eeff',
    'ink-muted': '#c3b6de',
    line: '#45385e',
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
    selected: '#72d7da',
    'selected-soft': '#11333a',
  },
  parts: {
    'astl-choice': {
      option: { 'box-shadow': '0 3px 0 var(--astl-line)' },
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
  },
  light: {
    canvas: '#ece5d4',
    surface: '#fffdf5',
    'surface-raised': '#fffbee',
    ink: '#1c2333',
    'ink-muted': '#485166',
    line: '#b4cbea',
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
  },
  dark: {
    canvas: '#12151b',
    surface: '#1b1f27',
    'surface-raised': '#232833',
    ink: '#e8ecf4',
    'ink-muted': '#adb5c6',
    line: '#384760',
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
  },
  parts: {
    'astl-choice': {
      prompt: { 'font-family': 'var(--astl-font-display)' },
    },
  },
};

/** Low stimulus: muted colours, airy lines, no motion. */
const calm: StyleTemplateShape = {
  name: 'calm',
  version: 1,
  scopes: ['document', 'component'],
  messages: 'astl.style.calm',
  catalogs: catalogs('calm'),
  tokens: {
    'line-height-content': '1.75',
    'duration-fast': '0ms',
    'duration-normal': '0ms',
  },
  light: {
    canvas: '#f3f2ee',
    surface: '#fbfaf7',
    'surface-raised': '#ffffff',
    ink: '#2a2926',
    'ink-muted': '#57554f',
    line: '#dcd8ce',
    outline: '#77736a',
    accent: '#36605f',
    'on-accent': '#ffffff',
    'accent-soft': '#e6efee',
    focus: '#2d5a87',
    success: '#2c6941',
    'success-soft': '#e7f1e9',
    'on-success': '#ffffff',
    danger: '#97382f',
    'danger-soft': '#f6e8e5',
    warning: '#765210',
    'warning-soft': '#f4eddd',
    selected: '#524d78',
    'selected-soft': '#eeedf4',
  },
  dark: {
    canvas: '#1a1b1d',
    surface: '#222326',
    'surface-raised': '#292b2f',
    ink: '#e7e5e0',
    'ink-muted': '#b3b0a8',
    line: '#3b3d42',
    outline: '#8d8a83',
    accent: '#9cc6c3',
    'on-accent': '#122625',
    'accent-soft': '#25383a',
    focus: '#a8c6eb',
    success: '#90c9a1',
    'success-soft': '#1d3226',
    'on-success': '#0b1f12',
    danger: '#e9a69d',
    'danger-soft': '#3a2321',
    warning: '#dfc07b',
    'warning-soft': '#382f1f',
    selected: '#c1bbe7',
    'selected-soft': '#2d2b3c',
  },
};

/** `playful`, `notebook` and `calm`, usable on documents and on every component. */
export const builtInStyleTemplates: readonly StyleTemplateShape[] = [playful, notebook, calm];
