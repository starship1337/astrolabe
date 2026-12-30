/**
 * `@astl/astrolabe/editor`: `<astl-editor>` with every built-in component, editor descriptor, preview element
 * and look. Only the main entry of `@astl/editor-tiptap`, never its `/tiptap` entry: importing this module
 * never loads TipTap, which `<astl-editor>` imports on demand when it creates its own surface. Hosts that build
 * their own TipTap editor install `@astl/editor-tiptap` and take `astrolabeExtensions` and
 * `createTiptapAdapter` from its `/tiptap` entry.
 */
import { builtInDefinitions } from '@astl/components/definitions';
import { builtInEditors } from '@astl/components/editors';
import { builtInElements } from '@astl/components/elements';
import type { MessageCatalog } from '@astl/core';
import {
  createAuthoring,
  createTextareaAdapter,
  DEFAULT_FONTS,
  DEFAULT_STYLES,
  DEFAULT_TOOLBAR_LAYOUT,
  EDITOR_NAMESPACE,
  HELP_OPEN,
  insertBadge,
  insertChart,
  insertCheck,
  insertDiagram,
  insertFigure,
  insertMusic,
  insertScoreBands,
  insertTask,
  loadFigureDialog,
  loadFormulaDialog,
  loadHelpForm,
  loadRubricForm,
  loadStyleElements,
  STYLE_OPEN,
  TOOLBAR_ITEMS,
  UploadRefused,
} from '@astl/editor';
import {
  type DefineEditorOptions,
  defineEditor as defineBaseEditor,
  PAGE_ACTIONS,
} from '@astl/editor-tiptap';
import { lazyLatexConverter } from '@astl/engine';
import { builtInStyleTemplates, tokens, tokensCss } from '@astl/tokens';

export * from '@astl/core';
export type {
  AstlFigureDialog,
  AstlFormulaDialog,
  AstlFormulaForm,
  AstlHelpForm,
  AstlInspector,
  AstlIssues,
  AstlRubricForm,
  AstlStyleForm,
  AstlStyleRules,
  AstlToolbar,
  Authoring,
  AuthoringOptions,
  DescribeOptions,
  EditorFont,
  EditorStylePreset,
  FigureRequest,
  FormulaRequest,
  HelpOpen,
  HelpPart,
  MathNotation,
  Outline,
  OutlineBlock,
  OutlineCheck,
  OutlineComponent,
  OutlinePage,
  OutlineReference,
  PickPicture,
  PreviewOptions,
  PreviewResult,
  RubricChange,
  StyleOpen,
  TextareaAdapter,
  ToolbarItem,
  ToolbarLayout,
  UploadAsset,
  UploadedAsset,
} from '@astl/editor';
export type { DefineEditorOptions, PageAction } from '@astl/editor-tiptap';
export { AstlEditor } from '@astl/editor-tiptap';
// `tokensCss`: the --astl-* tokens for the page around the editor, with the same themes.
// `createAuthoring`: the kit's logic without the element (validate, outline, preview), Node-safe.
// `UploadRefused`: what a host's upload or picture library rejects with to tell the author why.
// `DEFAULT_FONTS` and `DEFAULT_STYLES`: the `fonts` and `styles` defaults, to extend. `loadStyleElements`: for a host
// that places `<astl-style-form>` or `<astl-style-rules>` itself. `STYLE_OPEN`: the event of a request for them.
// `HELP_OPEN`: the event of a request for an element's help for students (a tag on its frame); `loadHelpForm`: for a host
// that places `<astl-help-form>` itself; `loadRubricForm`: for a host that places `<astl-rubric-form>` itself, or whose
// own tool writes a question's rubric (`setRubric`, which it resolves with);
// `loadFormulaDialog`: for a host that places `<astl-formula-dialog>` or `<astl-formula-form>` itself;
// `loadFigureDialog`: the same for `<astl-figure-dialog>`, whose drawing `insertFigure` puts in.
// `EDITOR_NAMESPACE`: the namespace of the kit's messages, to reword them.
// `insertCheck`, `insertBadge`, `insertTask`, `insertDiagram`, `insertChart`, `insertFigure`, `insertMusic` and
// `insertScoreBands`: the insert menu's "Check button", "Badge", "Task", diagrams, charts, figures, music and advice by
// score, for a host's own menu.
// `TOOLBAR_ITEMS` and `DEFAULT_TOOLBAR_LAYOUT`: the names and the default of `toolbarLayout`, to extend or restrict;
// `PAGE_ACTIONS`: the default of `pageActions`. `AstlToolbar`: the type of `<astl-editor>`'s `toolbar`.
// The types of the kit elements a host may place itself (`<astl-inspector>`, `<astl-issues>`, the forms) come along;
// the kit's building blocks for editors and surfaces of one's own stay in `@astl/editor` (`editor-exports.test.ts`).
export {
  builtInDefinitions,
  builtInEditors,
  builtInElements,
  builtInStyleTemplates,
  createAuthoring,
  createTextareaAdapter,
  DEFAULT_FONTS,
  DEFAULT_STYLES,
  DEFAULT_TOOLBAR_LAYOUT,
  EDITOR_NAMESPACE,
  HELP_OPEN,
  insertBadge,
  insertChart,
  insertCheck,
  insertDiagram,
  insertFigure,
  insertMusic,
  insertScoreBands,
  insertTask,
  loadFigureDialog,
  loadFormulaDialog,
  loadHelpForm,
  loadRubricForm,
  loadStyleElements,
  PAGE_ACTIONS,
  STYLE_OPEN,
  TOOLBAR_ITEMS,
  tokensCss,
  UploadRefused,
};

/**
 * The toolbar's default featured inserts: none, every component and starter is under "Elements" and "Templates".
 * `featured` replaces it.
 */
export const DEFAULT_FEATURED: readonly string[] = [];

/**
 * The built-ins' insert menu descriptions (each type's and each starter's one line), imported on first use:
 * `<astl-editor>` loads them when a menu first opens. A host that lists the types or the starters itself (a page of
 * templates beside the editor) adds them to `createAuthoring`'s `catalogs`, or its texts show as their keys.
 */
export const loadMenuMessages = async (): Promise<readonly MessageCatalog[]> =>
  (await import('@astl/components/menu-messages')).builtInMenuMessages;

/** Whether a call has set the defaults that hold one value each: a later call leaves them, as every option it leaves out. */
let defaultsSet = false;

/**
 * Defines `<astl-editor>` with `components: builtInDefinitions`, `styleTemplates: builtInStyleTemplates`, the light
 * theme's `groundColors` (what an author sees while writing),
 * the built-ins' `menuMessages` and `featured: DEFAULT_FEATURED`, a LaTeX converter that loads with the first formula
 * (`latex`), and as `editors` and `elements` the built-in entries of the `components` tags (so a
 * subset of components brings its own editors and elements). An option replaces its default (extend with
 * `[...builtInDefinitions, mine]`); a second call adds, and keeps what the first one set.
 */
export function defineEditor(options: Partial<DefineEditorOptions> = {}): void {
  const components = options.components ?? builtInDefinitions;
  const tags = new Set(components.map((definition) => definition.manifest.tag));
  const { surface, ink } = tokens.themes.light;
  defineBaseEditor({
    styleTemplates: builtInStyleTemplates,
    ...(defaultsSet
      ? {}
      : {
          groundColors: { surface, ink },
          featured: DEFAULT_FEATURED,
          menuMessages: loadMenuMessages,
          latex: lazyLatexConverter(),
        }),
    ...options,
    components,
    editors: options.editors ?? builtInEditors.filter((editor) => tags.has(editor.manifest.tag)),
    elements: options.elements ?? builtInElements.filter((element) => tags.has(element.tag)),
  });
  defaultsSet = true;
}
