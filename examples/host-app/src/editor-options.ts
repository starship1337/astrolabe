/**
 * How this host sets up `<astl-editor>`: one module for the author page and for Node (the seed and the tests define the
 * same editor there), so what the server checks is what authors get.
 */
import {
  DEFAULT_TOOLBAR_LAYOUT,
  type DefineEditorOptions,
  PAGE_ACTIONS,
  type PageAction,
  type ToolbarItem,
  type ToolbarLayout,
  UploadRefused,
} from '@astl/astrolabe/editor';

/**
 * What this host's authors do without: fonts and sizes, colours, alignment and spacing, clear formatting, layouts and
 * the types' commands. With them gone, the toolbar and the host's two buttons keep one row on a desktop screen.
 */
const LEFT_OUT: readonly ToolbarItem[] = [
  'font',
  'size',
  'color',
  'highlight',
  'align',
  'spacing',
  'clear',
  'layouts',
  'wraps',
];
const FIRST: readonly ToolbarItem[] = ['undo', 'redo'];

/** The toolbar: undo and redo first, then the default's groups without what is left out (an empty group goes). */
export const toolbarLayout: ToolbarLayout = [
  FIRST,
  ...DEFAULT_TOOLBAR_LAYOUT.map((group) =>
    group.filter((item) => !LEFT_OUT.includes(item) && !FIRST.includes(item)),
  ).filter((group) => group.length > 0),
];

/** The page heads: "Check this page" first, then the title, and no "Join": authors join pages with Backspace. */
export const pageActions: readonly PageAction[] = [
  'check',
  ...PAGE_ACTIONS.filter((action) => action !== 'check' && action !== 'join'),
];

/** What the upload says: this site keeps no files. */
export const UPLOAD_REFUSED = 'This site keeps no files: give the address of a picture on the web instead.';

export const editorOptions: Partial<DefineEditorOptions> = {
  toolbarLayout,
  pageActions,
  // A host stores the file and returns its address; this one refuses, in its own words, which the editor shows.
  uploadAsset: () => Promise.reject(new UploadRefused(UPLOAD_REFUSED)),
};
