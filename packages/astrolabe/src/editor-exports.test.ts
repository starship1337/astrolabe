/**
 * `@astl/astrolabe/editor` keeps in step with `@astl/editor`: every name the kit exports is the umbrella's too, unless
 * it is one of the kit's building blocks below, for editors and surfaces of one's own, which install `@astl/editor`
 * itself. A new export of the kit has to be one or the other.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';

const root = join(import.meta.dirname, '../../..');

/** The names a module exports in `export { … }` and `export type { … }` lists (`a as b` gives `b`). */
function exported(path: string): Set<string> {
  const source = readFileSync(join(root, path), 'utf8');
  const names = new Set<string>();
  for (const [, list] of source.matchAll(/export\s+(?:type\s+)?\{([^}]*)\}/g)) {
    for (const entry of (list ?? '').split(',')) {
      const name = entry
        .trim()
        .replace(/^type\s+/, '')
        .split(/\s+as\s+/)
        .at(-1)
        ?.trim();
      if (name) names.add(name);
    }
  }
  return names;
}

/** The kit's building blocks the umbrella leaves out, by what they are for. */
const BUILDING_BLOCKS: Readonly<Record<string, string>> = {
  defineAuthoringElements: 'defines the kit without <astl-editor>, for an editor of one own',
  AstlInsertMenu: 'kit element inside the toolbar',
  AstlPictureDialog: 'kit element inside the insert menu',
  AstlPictureField: 'kit element inside the inspector',
  AstlPreview: 'kit element inside <astl-editor>',
  InsertGroup: 'insert menu option',
  InsertMenu: 'toolbar option',
  ToolbarView: 'toolbar option',
  HelpKind: 'insert menu argument',
  InspectorChange: 'inspector event detail, inside the kit',
  FieldChange: 'picture field event detail, inside the kit',
  FIELD_CHANGE: 'picture field event, inside the kit',
  INSERTED: 'insert menu event, for a menu placed alone',
  VIEW_PICKED: 'toolbar event, handled by <astl-editor>',
  FEATURED_ITEMS: 'toolbar default, which defineEditor replaces with DEFAULT_FEATURED',
  toolbarButtonParts: 'the part names of the toolbar, which <astl-editor> exports',
  GLYPHS: 'icons for a menu of one own',
  TYPE_GLYPHS: 'icons for a menu of one own',
  issueStyles: 'issue list rendering, for a panel of one own',
  renderIssues: 'issue list rendering, for a panel of one own',
  editorMessages: 'the kit catalogs, which <astl-editor> loads',
  PictureFields: 'picture dialog result, inside the kit',
  PictureRequest: 'picture dialog argument, inside the kit',
  pictureHtml: 'picture markup, for a surface of one own',
  pictureSize: 'picture size, for a surface of one own',
  scanElements: 'source scanning, for a surface of one own',
  ScannedElement: 'source scanning, for a surface of one own',
  holdsWhen: 'which fields an element shows, for a surface of one own',
  LayoutName: 'layout insertion, for a surface of one own',
  LAYOUTS: 'layout insertion, for a surface of one own',
  LAYOUT_COLUMNS: 'layout insertion, for a surface of one own',
  LAYOUT_SHAPES: 'layout insertion, for a surface of one own',
  layoutHtml: 'layout insertion, for a surface of one own',
  FRAME_SOURCE: 'frame insertion, for a surface of one own',
  STEPS_SOURCE: 'steps insertion, for a surface of one own',
  BUBBLE_SOURCE: 'speech bubble insertion, for a surface of one own',
  NOTE_SOURCE: 'margin note insertion, for a surface of one own',
  noteTargetName: 'names of what a margin note points at, for a surface or a form of one own',
  taskHtml: 'task insertion, for a surface of one own',
  diagramHtml: 'diagram insertion, for a surface of one own',
  chartHtml: 'chart insertion, for a surface of one own',
  TableShape: 'table insertion, for a surface of one own',
  tableHtml: 'table insertion, for a surface of one own',
  Placement: 'placing pictures and components, for a surface of one own',
  PicturePosition: 'placing pictures and components, for a surface of one own',
  PICTURE_POSITIONS: 'placing pictures and components, for a surface of one own',
  PLACEMENTS: 'placing pictures and components, for a surface of one own',
  positionChanges: 'placing pictures and components, for a surface of one own',
  positionOf: 'placing pictures and components, for a surface of one own',
  splitPlacement: 'placing pictures and components, for a surface of one own',
  styleNameFrom: 'placing pictures and components, for a surface of one own',
  widthChanges: 'placing pictures and components, for a surface of one own',
  widthPercent: 'placing pictures and components, for a surface of one own',
  CheckboxesFieldModel: 'inspector model, inside the kit',
  CheckboxFieldModel: 'inspector model, inside the kit',
  CheckedOption: 'inspector model, inside the kit',
  CheckTargetModel: 'inspector model, inside the kit',
  CheckTargetsFieldModel: 'inspector model, inside the kit',
  ChildChoiceFieldModel: 'inspector model, inside the kit',
  ChildChoiceModel: 'inspector model, inside the kit',
  ChildFlagFieldModel: 'inspector model, inside the kit',
  ChildFlagModel: 'inspector model, inside the kit',
  ChildTextFieldModel: 'inspector model, inside the kit',
  ChildTextModel: 'inspector model, inside the kit',
  ContentTextFieldModel: 'inspector model, inside the kit',
  DrawingFieldModel: 'inspector model, inside the kit',
  InspectorFieldModel: 'inspector model, inside the kit',
  InspectorModel: 'inspector model, inside the kit',
  InspectorOption: 'inspector model, inside the kit',
  MusicFieldModel: 'inspector model, inside the kit',
  NumberFieldModel: 'inspector model, inside the kit',
  PicturePointModel: 'inspector model, inside the kit',
  PicturePointsFieldModel: 'inspector model, inside the kit',
  PictureRegionModel: 'inspector model, inside the kit',
  PictureRegionsFieldModel: 'inspector model, inside the kit',
  PictureShape: 'inspector model, inside the kit',
  SelectFieldModel: 'inspector model, inside the kit',
  TextFieldModel: 'inspector model, inside the kit',
  TextListFieldModel: 'inspector model, inside the kit',
};

it('exports every public name of @astl/editor but the kit building blocks, which the list names exactly', () => {
  const kit = exported('packages/editor/src/index.ts');
  const umbrella = exported('packages/astrolabe/src/editor.ts');
  expect([...kit].filter((name) => !umbrella.has(name) && !(name in BUILDING_BLOCKS)).sort()).toEqual([]);
  // The list names only what the kit exports and the umbrella leaves out.
  expect(Object.keys(BUILDING_BLOCKS).filter((name) => !kit.has(name) || umbrella.has(name))).toEqual([]);
  // The help for students' event and loader, for a host's own inspector (asked for by a host, 2026-12-03).
  for (const name of ['HELP_OPEN', 'HelpOpen', 'HelpPart', 'loadHelpForm', 'AstlInspector']) {
    expect(umbrella.has(name), name).toBe(true);
  }
  // The toolbar's layout and the type of `<astl-editor>`'s `toolbar`, for a host's own layout of the bar.
  for (const name of [
    'TOOLBAR_ITEMS',
    'DEFAULT_TOOLBAR_LAYOUT',
    'ToolbarItem',
    'ToolbarLayout',
    'AstlToolbar',
  ]) {
    expect(umbrella.has(name), name).toBe(true);
  }
});
