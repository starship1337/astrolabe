/**
 * What the first load of the kit reads: the declarations of a style as a map, the host's fonts, the ready styles, the
 * layouts and a new table's source. A layout's source goes through the format's rules like any other.
 */
import {
  type EditorLayoutShape,
  type EditorStyleState,
  type EditorStyleTarget,
  MAX_TABLE_COLUMNS,
  MAX_TABLE_ROWS,
} from '@astl/core';

/** The declarations of a `style` value as a map, read as they are written (they come from the allow-list). */
export const styleMapOf = (style: string): ReadonlyMap<string, string> =>
  new Map(
    style.split(';').flatMap((part): [string, string][] => {
      const at = part.indexOf(':');
      return at < 0
        ? []
        : [
            [
              part.slice(0, at).trim().toLowerCase(),
              part
                .slice(at + 1)
                .trim()
                .toLowerCase(),
            ],
          ];
    }),
  );

/** The text block at the cursor, for what sets its alignment and spacing: a speech bubble is the block of its words. */
export const blockTarget = ({ targets }: EditorStyleState): EditorStyleTarget | undefined =>
  targets.find(({ kind }) => kind === 'block' || kind === 'bubble');

/**
 * A font a host offers (`defineEditor({ fonts })`): its name in the menus, and its CSS stack. The kit shows its message
 * `style.font.<name>` in place of the name where its catalogs have one, as for the default list's Handwriting.
 */
export interface EditorFont {
  readonly name: string;
  readonly stack: string;
}

/**
 * The default list: stacks every system has, nothing to download or license, then the handwriting face, whatever the
 * host sets `--astl-font-hand` to (by default the systems' own handwriting faces, else cursive).
 */
export const DEFAULT_FONTS: readonly EditorFont[] = [
  { name: 'Arial', stack: 'Arial, Helvetica, sans-serif' },
  { name: 'Verdana', stack: 'Verdana, Geneva, sans-serif' },
  { name: 'Georgia', stack: 'Georgia, serif' },
  { name: 'Times New Roman', stack: '"Times New Roman", Times, serif' },
  { name: 'Courier New', stack: '"Courier New", Courier, monospace' },
  { name: 'Handwriting', stack: 'var(--astl-font-hand)' },
];

/**
 * A ready style a host offers (`defineEditor({ styles })`), as a word processor has its built-in ones. Picked, it is
 * written into the document as a named style (`<astl-style>`), which the exercise then owns like any other.
 */
export interface EditorStylePreset {
  /** The name it is applied by (`class`): what `isStyleName` takes. */
  readonly name: string;
  /** Its declarations, every one of which the style allow-list must keep. */
  readonly style: string;
  /** Its name in the menus and in the rule. Default: the kit's message `style.preset.<name>`, else the name. */
  readonly label?: string;
  /**
   * A style of words: it goes on the selected text, and with only a cursor on what the cursor is in. Without it, a
   * style of boxes: on what the cursor is in (a block, a component), words selected or not.
   */
  readonly text?: true;
}

/**
 * The default ready styles: boxes for a note, a tip, a warning, a definition, an example and a quote, then two for
 * words. Their text reads at 4.5:1 on what is behind it, in the light theme and as the player paints them in the dark
 * one (`styled.browser.test.ts`). A style of words holds no padding and no margin: on a phone the player gives
 * whatever has a padding its own (`styled.ts`), which would pad a word inside its sentence.
 */
export const DEFAULT_STYLES: readonly EditorStylePreset[] = [
  {
    name: 'note',
    style:
      'background-color: #fff4d6; border-inline-start: 4px solid #b7791f; padding: 12px 16px; border-radius: 6px',
  },
  {
    name: 'tip',
    style:
      'background-color: #e7f6ec; border-inline-start: 4px solid #2f855a; padding: 12px 16px; border-radius: 6px',
  },
  {
    name: 'important',
    style:
      'background-color: #fdecec; border-inline-start: 4px solid #c53030; padding: 12px 16px; border-radius: 6px',
  },
  {
    name: 'definition',
    style: 'background-color: #eef1fe; border: 1px solid #5a67d8; padding: 12px 16px; border-radius: 6px',
  },
  { name: 'example', style: 'border: 2px dashed #718096; padding: 12px 16px; border-radius: 6px' },
  {
    name: 'quote',
    style:
      'border-inline-start: 3px solid #a0aec0; padding-inline-start: 16px; font-style: italic; color: #4a5568',
  },
  { name: 'highlight', style: 'background-color: #fff3a3', text: true },
  { name: 'small-print', style: 'font-size: 14px; color: #4a5568', text: true },
];

/** The theme's colours an author can pick, by number: `var(--astl-palette-<n>)`. */
export const PALETTE_SIZE = 8;

/** The layouts of the insert menu's "Layout" group. */
export type LayoutName = EditorLayoutShape | 'picture-text';

export const LAYOUTS: readonly LayoutName[] = ['two', 'three', 'wide-narrow', 'narrow-wide', 'picture-text'];

/** The shapes a layout can be changed to (`EditorStyles.editLayout`), in the menu's order. */
export const LAYOUT_SHAPES: readonly EditorLayoutShape[] = ['two', 'three', 'wide-narrow', 'narrow-wide'];

/** Each shape's columns by their `flex-grow`: null for an equal share. */
export const LAYOUT_COLUMNS: Readonly<Record<EditorLayoutShape, readonly (number | null)[]>> = {
  two: [null, null],
  three: [null, null, null],
  'wide-narrow': [2, null],
  'narrow-wide': [null, 2],
};

const column = (content = '<p></p>', grow: number | null = null) =>
  `<astl-column${grow === null ? '' : ` style="flex-grow: ${grow}"`}>${content}</astl-column>`;

/**
 * The source of a new frame (`astl-box`, the insert menu's "Frame"): its look by default, an empty title for the author
 * to write and an empty paragraph under it.
 */
export const FRAME_SOURCE = '<astl-box><astl-box-title></astl-box-title><p></p></astl-box>';

/** The source of new steps (`astl-steps`, the insert menu's "Steps"): three, each an empty title over an empty line. */
export const STEPS_SOURCE: string = `<astl-steps>${'<astl-step><astl-step-title></astl-step-title><p></p></astl-step>'.repeat(3)}</astl-steps>`;

/** The source of a new speech bubble (`astl-bubble`, the insert menu's "Speech bubble"): nobody in it speaks yet. */
export const BUBBLE_SOURCE = '<astl-bubble></astl-bubble>';

/** The source of a new margin note (`astl-note`, the insert menu's "Margin note"): of no kind, about nothing yet. */
export const NOTE_SOURCE = '<astl-note><p></p></astl-note>';

/** The source of a layout; `picture-text` takes the source of its picture. */
export function layoutHtml(name: LayoutName, picture = ''): string {
  const columns =
    name === 'picture-text'
      ? column(picture.startsWith('<figure') ? picture : `<p>${picture}</p>`) + column()
      : LAYOUT_COLUMNS[name].map((grow) => column('<p></p>', grow)).join('');
  const shape = name === 'picture-text' ? ' style="align-items: start"' : '';
  return `<astl-columns${shape}>${columns}</astl-columns>`;
}

/** The shape of a new table (the insert menu's "Table"): its columns, its body rows, and its headers. */
export interface TableShape {
  readonly columns: number;
  /** The rows of its body; a header row comes on top of them. */
  readonly rows: number;
  readonly headerRow: boolean;
  readonly headerColumn: boolean;
}

/**
 * The source of a new, empty table: a head of header cells (`scope="col"`) with a header row, then a body whose rows
 * start with a row header (`scope="row"`) with a header column. Columns and rows within the format's limits.
 */
export function tableHtml(shape: TableShape): string {
  const columns = Math.min(Math.max(1, Math.trunc(shape.columns)), MAX_TABLE_COLUMNS);
  const rows = Math.min(Math.max(1, Math.trunc(shape.rows)), MAX_TABLE_ROWS - (shape.headerRow ? 1 : 0));
  const cells = (first: string, rest: string) =>
    Array.from({ length: columns }, (_, i) => (i === 0 ? first : rest)).join('');
  const head = shape.headerRow
    ? `<thead><tr>${cells('<th scope="col"></th>', '<th scope="col"></th>')}</tr></thead>`
    : '';
  const row = `<tr>${cells(shape.headerColumn ? '<th scope="row"></th>' : '<td></td>', '<td></td>')}</tr>`;
  return `<table>${head}<tbody>${row.repeat(rows)}</tbody></table>`;
}
