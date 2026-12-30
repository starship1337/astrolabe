import {
  CHART_TYPES,
  type ChartType,
  DIAGRAM_SHAPES,
  type DiagramShape,
  type EditorAdapter,
  type EditorDescriptor,
  type EditorTemplate,
  fitsReference,
  type MusicKind,
  RULE_TAG,
} from '@astl/core';
import {
  type CSSResultGroup,
  css,
  html,
  nothing,
  type PropertyDeclarations,
  type PropertyValues,
  type SVGTemplateResult,
  svg,
  type TemplateResult,
} from 'lit';
import {
  type Authoring,
  insertBadge,
  insertChart,
  insertCheck,
  insertDiagram,
  insertFigure,
  insertMusic,
  insertScoreBands,
  insertTask,
  type PictureFields,
  pictureHtml,
} from '../authoring.js';
import { scanElements } from '../scan.js';
import {
  BUBBLE_SOURCE,
  FRAME_SOURCE,
  LAYOUTS,
  type LayoutName,
  layoutHtml,
  NOTE_SOURCE,
  STEPS_SOURCE,
  type TableShape,
  tableHtml,
} from '../style-model.js';
import { AuthoringElement } from './base.js';
import type { AstlFigureDialog } from './figure-dialog.js';
import type { AstlFormulaDialog } from './formula-dialog.js';
import type { HelpKind } from './help-form.js';
import type { AstlPictureDialog } from './picture-dialog.js';
import { loadFigureDialog, loadFormulaDialog, loadHelpForm } from './style-load.js';
import { inheritTokens, kitStyles } from './styles.js';

/**
 * Generic glyphs by display, for pictures and for a page break: shapes only, stroked by the `.icon` rule of the element
 * showing them (hosts restyle `::part(icon)`; `data-icon` carries the icon name).
 */
export const GLYPHS: Readonly<
  Record<'inline' | 'block' | 'picture' | 'page' | 'columns', SVGTemplateResult>
> = {
  inline: svg`<rect x="2.5" y="6.5" width="15" height="7" rx="1.5"/><path d="M6 10h5"/>`,
  block: svg`<path d="M3.5 5h13M3.5 10h13M3.5 15h8"/>`,
  picture: svg`<rect x="2.5" y="3.5" width="15" height="13" rx="1.5"/><path d="M4.5 14l4-4.5 3 3 2-2 2.5 3.5"/><circle cx="13.5" cy="7" r="1.5"/>`,
  page: svg`<path d="M4.5 2.5v4h11v-4M4.5 17.5v-4h11v4M2.5 10h2.5M8.75 10h2.5M15 10h2.5"/>`,
  columns: svg`<rect x="2.5" y="3.5" width="15" height="13" rx="1.5"/><path d="M10 3.5v13"/>`,
};

export type Glyph = keyof typeof GLYPHS;

/**
 * Glyphs of their own for the block types that toolbars feature by default (a choice, an ordering task, sorting into
 * groups), by their descriptor's `icon` name, so featured buttons side by side differ; other types get their display's.
 */
export const TYPE_GLYPHS: ReadonlyMap<string, SVGTemplateResult> = new Map([
  // A figure: a triangle with the arc of an angle.
  ['figure', svg`<path d="M2.5 16.5h15L12 3.5z"/><path d="M7.5 16.5a5 5 0 0 0-1.6-3.7"/>`],
  // Music: two notes under a beam; in the line of text: one note, words on both sides of it. Heads, not dots: they say
  // themselves that they are filled.
  [
    'music',
    svg`<path d="M7.2 14.8V5.2l8.6-1.9v9.6M7.2 8.4l8.6-1.9"/><ellipse cx="5.4" cy="14.8" rx="2.6" ry="2" fill="currentColor" stroke="none"/><ellipse cx="14" cy="12.9" rx="2.6" ry="2" fill="currentColor" stroke="none"/>`,
  ],
  [
    'music-inline',
    svg`<path d="M12.3 13.6V3.4"/><ellipse cx="10.3" cy="13.6" rx="2.8" ry="2.2" fill="currentColor" stroke="none"/><path d="M1.8 15.8h4M15 15.8h3.2"/>`,
  ],
  ['formula', svg`<path d="M2.5 11h2.5l2.5 5L11 4h6.5M12 9.5l4 5m0-5l-4 5"/>`],
  [
    'list-checks',
    svg`<path d="M3 6a2 2 0 1 0 4 0 2 2 0 1 0-4 0m0 8a2 2 0 1 0 4 0 2 2 0 1 0-4 0M10 6h7m-7 8h7"/><circle cx="5" cy="6" r="1"/>`,
  ],
  ['list-numbers', svg`<path d="M6.5 16V4M3.5 7l3-3 3 3m4 9V4m-3 9l3 3 3-3"/>`],
  ['kanban', svg`<path d="M3.5 3.5h5v5h-5zm8 0h5v5h-5zm-8 8h5v5h-5zm8 0h5v5h-5z"/>`],
  // A drawing board: a sheet with a line drawn over it.
  [
    'chalkboard',
    svg`<rect x="2.5" y="3.5" width="15" height="13" rx="2"/><path d="M6 13l3.3-5 2.2 3L14 6.8"/>`,
  ],
  // A photo or a file of the student's: a camera, its lens a path, as the menus fill a <circle>.
  [
    'camera',
    svg`<path d="M2.5 6.5h3.4L7.4 4h5.2l1.5 2.5h3.4v9.5h-15z"/><path d="M10 8a3.1 3.1 0 1 0 0 6.2a3.1 3.1 0 1 0 0-6.2z"/>`,
  ],
  // A recording of the student's: a microphone.
  [
    'microphone',
    svg`<path d="M10 2.8a2.6 2.6 0 0 1 2.6 2.6v4.4a2.6 2.6 0 0 1-5.2 0V5.4A2.6 2.6 0 0 1 10 2.8zM4.8 9.6a5.2 5.2 0 0 0 10.4 0M10 14.8v2.6M7.2 17.4h5.6"/>`,
  ],
  // Help for students: a bulb, an "i" in a circle, a speech bubble.
  [
    'help-hint',
    svg`<path d="M7.5 15.5h5M8.5 18h3M10 2.5a5 5 0 0 0-3 9c.6.5 1 1.2 1 2v.5h4v-.5c0-.8.4-1.5 1-2a5 5 0 0 0-3-9z"/>`,
  ],
  // A ring as a path: the menus fill a glyph's <circle> (the dots of list-checks), which drew a black disc here.
  ['help-explanation', svg`<path d="M10 2.5a7.5 7.5 0 1 1 0 15a7.5 7.5 0 1 1 0-15zM10 9v5m0-7.5v.5"/>`],
  ['help-feedback', svg`<path d="M3.5 4.5h13v9h-7l-4 3v-3h-2z"/>`],
  // Advice by score: a star over a bar cut into bands.
  [
    'score-bands',
    svg`<path d="M10 1.8l1.18 2.98 3.19.2-2.47 2.04.8 3.1L10 8.4l-2.7 1.72.8-3.1-2.47-2.04 3.19-.2z"/><path d="M2.5 13h15v4.5h-15zM7.5 13v4.5M12.5 13v4.5"/>`,
  ],
  // A reference sheet: a sheet of paper with a folded corner and two lines of text.
  [
    'reference',
    svg`<path d="M5 2.5h6.5L15 6v11.5H5z"/><path d="M11.5 2.5V6H15"/><path d="M7.75 10h4.5M7.75 13.5h4.5" opacity="0.45"/>`,
  ],
  // A Check element: a button with a tick.
  ['check', svg`<rect x="2.5" y="5" width="15" height="10" rx="2"/><path d="M7 10.2l2 2 4-4.2"/>`],
  // A horizontal rule: a line across, between two lines of text.
  ['rule', svg`<path d="M2.5 10h15"/><path d="M4.5 5.5h11M4.5 14.5h7" opacity="0.45"/>`],
  // A badge: a pill holding a one.
  ['badge', svg`<rect x="2.5" y="5.5" width="15" height="9" rx="4.5"/><path d="M9 8.5l1.5-1v5"/>`],
  // A task: its number in a ring (a path, as the menus fill a <circle>), its instruction, lines of text under it.
  [
    'task',
    svg`<path d="M5 3a2.5 2.5 0 1 1 0 5a2.5 2.5 0 1 1 0-5z"/><path d="M10 5.5h7.5"/><path d="M10 10.5h7.5M10 14.5h5" opacity="0.45"/>`,
  ],
  // Steps: two numbers in rings (paths, as the menus fill a <circle>) joined by a line, each with its text.
  [
    'steps',
    svg`<path d="M5 2.5a2.25 2.25 0 1 1 0 4.5a2.25 2.25 0 1 1 0-4.5zM5 13a2.25 2.25 0 1 1 0 4.5a2.25 2.25 0 1 1 0-4.5zM5 7v6"/><path d="M10 4.75h7.5M10 15.25h7.5"/><path d="M10 8.5h5" opacity="0.45"/>`,
  ],
  // A speech bubble: who speaks (a head over shoulders), and the box of what they say, its tail to them.
  [
    'bubble',
    svg`<path d="M4 9.5a1.75 1.75 0 1 1 0 3.5a1.75 1.75 0 1 1 0-3.5zM1 17.5a3 3 0 0 1 6 0"/><path d="M9 3.5h7a1.5 1.5 0 0 1 1.5 1.5v5a1.5 1.5 0 0 1-1.5 1.5h-5L8 13.5V5A1.5 1.5 0 0 1 9 3.5z"/><path d="M10.75 6.5h4M10.75 8.75h2.5" opacity="0.45"/>`,
  ],
  // A margin note: the page's text, the card beside it and the arrow from the card to a line.
  [
    'note',
    svg`<path d="M11.5 2.5h5a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1h-5a1 1 0 0 1-1-1v-6a1 1 0 0 1 1-1z"/><path d="M13 5.25h2.5M13 7.75h1.5"/><path d="M2.5 4.5h5M2.5 8.5h5M2.5 13.5h3.5M2.5 17.5h11" opacity="0.45"/><path d="M14 10.5c0 2.4-1.6 3.3-5 3M11 11.5l-2.25 2 2.25 2"/>`,
  ],
  // A table: a box of rows and columns, its header row apart.
  [
    'table',
    svg`<rect x="2.5" y="3.5" width="15" height="13" rx="1.5"/><path d="M2.5 7.5h15M2.5 12h15M7.5 3.5v13M12.5 3.5v13"/>`,
  ],
  // The diagrams: boxes joined by arrows, round a circle, a tree, a T, spokes round a box, a map's branches.
  ['diagram-chain', svg`<path d="M1.5 7.5h4v5h-4zM14.5 7.5h4v5h-4zM8 7.5h4v5H8zM5.5 10H8m4 0h2.5"/>`],
  ['diagram-cycle', svg`<path d="M10 3a7 7 0 1 1-6.6 4.6M3.4 3.6v4h4"/>`],
  [
    'diagram-tree',
    svg`<path d="M7.5 2.5h5v4h-5zM2.5 13.5h5v4h-5zM12.5 13.5h5v4h-5zM10 6.5v3.5M5 10h10M5 10v3.5M15 10v3.5"/>`,
  ],
  ['diagram-tchart', svg`<path d="M2.5 5.5h15M10 5.5v12M4.5 9h3.5M4.5 12.5h3.5M12 9h3.5M12 12.5h3.5"/>`],
  ['diagram-radial', svg`<path d="M7.5 8h5v4h-5zM10 2.5V8m0 4v5.5M2.5 10h5m5 0h5"/>`],
  [
    'diagram-mindmap',
    svg`<path d="M7.5 10a2.5 1.75 0 1 0 5 0a2.5 1.75 0 1 0-5 0M12.5 10c2 0 2-5 5-5m-5 5c2 0 2 5 5 5M7.5 10c-2 0-2-5-5-5m5 5c-2 0-2 5-5 5"/>`,
  ],
  // The charts: bars on an axis, a line through points, a pie cut in slices, rows of icons.
  ['chart-bar', svg`<path d="M2.5 17.5h15M2.5 2.5v15M5.5 17.5v-6h3v6M10 17.5V6h3v11.5M14.5 17.5v-8h2.5v8"/>`],
  ['chart-line', svg`<path d="M2.5 17.5h15M2.5 2.5v15M4.5 14l4-5 3.5 3 5-7"/>`],
  ['chart-pie', svg`<path d="M10 2.5a7.5 7.5 0 1 0 7.5 7.5H10zM12 1v7h7a7 7 0 0 0-7-7z"/>`],
  [
    'chart-pictogram',
    svg`<path d="M2 5h3M2 10h3M2 15h3M7.5 5h.01M11 5h.01M14.5 5h.01M7.5 10h.01M11 10h.01M7.5 15h.01M11 15h.01M14.5 15h.01M18 15h.01" stroke-width="3"/>`,
  ],
  // A frame: a box with its title on the top border, lines of text in it.
  [
    'frame',
    svg`<path d="M6 4.5H4A1.5 1.5 0 0 0 2.5 6v9A1.5 1.5 0 0 0 4 16.5h12a1.5 1.5 0 0 0 1.5-1.5V6A1.5 1.5 0 0 0 16 4.5h-2"/><path d="M8 4.5h4"/><path d="M5.5 10h9M5.5 13h6" opacity="0.45"/>`,
  ],
]);

/** What "Hint", "Explanation" and "Feedback" add (`addHelp`). */
const HELP_KINDS: readonly HelpKind[] = ['hint', 'explanation', 'feedback'];

/** Whether the cursor is in a reference sheet: nothing to answer may stand there, and no page breaks. */
export const inReference = (adapter: EditorAdapter | null): boolean =>
  adapter?.getCursor?.()?.reference === true;

/** The groups of `<astl-insert-menu>`, in the order it shows them. */
export type InsertGroup = 'components' | 'exercises' | 'content' | 'layouts';

const GROUPS: readonly InsertGroup[] = ['components', 'exercises', 'content', 'layouts'];

/** The table picker's grid: at least this many columns and rows, one more than the size as it grows, up to the limit. */
const PICKER_COLUMNS = 8;
const PICKER_ROWS = 6;
/**
 * The most columns and body rows the picker gives, fewer than a table may have, so its grid fits the menu: more are
 * added in the table (its card; Tab in the last cell adds a row).
 */
const PICKER_MAX_COLUMNS = 12;
const PICKER_MAX_ROWS = 10;

/** The event `<astl-insert-menu>` fires after it inserted something; `detail.html` is what it inserted. */
export const INSERTED = 'astl-inserted';

/** Text compared by a search: lower case, without accents. */
export const searchable = (text: string): string =>
  text.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase();

/**
 * The attribute with the picture that `source`, what an entry inserts, needs first: the one of the picture field that
 * its `tag` element shows, for a type whose zones or pins sit on a picture. Null for any other, and for a starter of
 * such a type that shows no picture (a circle to paint).
 */
function pictureAttribute(authoring: Authoring, source: string, tag: string): string | null {
  const found = scanElements(source).find((e) => e.tag === tag);
  if (found === undefined) return null;
  for (const field of authoring.inspect(source.slice(found.start, found.end))?.fields ?? []) {
    if (field.kind === 'picture-regions' || field.kind === 'picture-points') return field.srcAttribute;
  }
  return null;
}

/**
 * `source` with `picture` on its first element of `tag`: the address in `attribute`, and the alt text and size where
 * the type takes `alt`, `width` and `height`. The rest stays as written.
 */
function withPicture(
  authoring: Authoring,
  source: string,
  tag: string,
  attribute: string,
  picture: PictureFields,
): string {
  const found = scanElements(source).find((e) => e.tag === tag);
  const manifest = authoring.descriptor(tag)?.manifest;
  if (found === undefined || manifest === undefined) return source;
  const takes = (name: string) => manifest.attributes.some((a) => a.name === name);
  const values: [string, string | undefined][] = [
    [attribute, picture.src],
    ['alt', takes('alt') ? picture.alt : undefined],
    ['width', takes('width') ? picture.width?.toString() : undefined],
    ['height', takes('height') ? picture.height?.toString() : undefined],
  ];
  let element = source.slice(found.start, found.end);
  for (const [name, value] of values) {
    if (value !== undefined) element = authoring.update(element, { kind: 'attribute', name, value });
  }
  return source.slice(0, found.start) + element + source.slice(found.end);
}

/**
 * `<astl-insert-menu>`: what authors can add, in named groups (`groups`): "Components" (each type with its default
 * template), "Exercises" (the types' named starters, when any) and "Content" ("Picture", which asks for the picture in a
 * dialog, the help for students, "Check button", one Check for the questions above it, "Page break" when the editor
 * can split pages, `EditorAdapter.splitPage`, and "Reference sheet" when it can add one, `EditorAdapter.addReference`).
 * Each entry shows its icon, its name and a one-line description, which together name its button; a press inserts at the
 * cursor. With the cursor in a reference sheet it offers only what may stand there (`fitsReference`), and says so. The
 * descriptions of types with `menuMessages` load when the menu is first shown (inside a popover: when that opens).
 */
export class AstlInsertMenu extends AuthoringElement {
  static override properties: PropertyDeclarations = {
    ...AuthoringElement.properties,
    filter: {},
    groups: { attribute: false },
    dialog: { attribute: false },
    formulaDialog: { attribute: false },
    figureDialog: { attribute: false },
    picking: { type: Boolean, reflect: true },
  };

  /**
   * Shows only the entries whose label or description holds this text (any case, accents ignored), and a note when
   * none does. Default `''`: every entry.
   */
  declare filter: string;
  /**
   * The groups shown, in their own order. Default: all of them. A lone group's title is for screen readers only: the
   * place that shows the menu names it (the toolbar's "Templates").
   */
  declare groups: readonly InsertGroup[];
  /** The picture dialog to ask with; null (default): this element's own. */
  declare dialog: AstlPictureDialog | null;
  /** The formula dialog to ask with ("Formula"); null (default): this element's own, drawn on first use. */
  declare formulaDialog: AstlFormulaDialog | null;
  /** The figure dialog to ask with ("Figure or graph"); null (default): this element's own, drawn on first use. */
  declare figureDialog: AstlFigureDialog | null;
  /**
   * Whether the table picker shows, after "Table" was pressed: beside the list, or in its place in a toolbar narrower
   * than 30rem (a phone). Reflected as the `picking` attribute; a search or the popover the menu is in closing ends it.
   */
  declare picking: boolean;

  constructor() {
    super();
    this.filter = '';
    this.groups = GROUPS;
    this.dialog = null;
    this.formulaDialog = null;
    this.figureDialog = null;
    this.picking = false;
  }

  /** The authoring whose menu messages were asked for. */
  #menus: Authoring | null = null;
  /** The popover the menu is in, once its closing is listened to. */
  #popover: Element | null = null;
  /** The shape of the table the picker inserts. */
  #table: TableShape = { columns: 3, rows: 2, headerRow: true, headerColumn: false };
  /** Whether the entries shown are those for a reference sheet. */
  #inReference = false;

  protected override willUpdate(changed: PropertyValues<this>): void {
    super.willUpdate(changed);
    if (changed.has('filter') && changed.get('filter') !== undefined) this.picking = false;
  }

  protected override updated(changed: PropertyValues<this>): void {
    super.updated(changed);
    const authoring = this.authoring;
    const popover = this.closest('[popover]');
    if (popover !== null && popover !== this.#popover) {
      this.#popover = popover;
      popover.addEventListener('toggle', (event) => {
        if ((event as ToggleEvent).newState === 'closed') this.picking = false;
      });
    }
    if (authoring === null || authoring === this.#menus || popover?.matches(':popover-open') === false)
      return;
    this.#menus = authoring;
    void authoring.loadMenuMessages().then(() => this.requestUpdate());
  }

  /** The cursor went into a reference sheet, or out of the sheets: other entries. */
  protected override cursorChanged(): void {
    if (inReference(this.adapter) !== this.#inReference) this.requestUpdate();
  }

  #dialog(): AstlPictureDialog | null {
    return this.dialog ?? this.renderRoot.querySelector<AstlPictureDialog>('astl-picture-dialog');
  }

  static override styles: CSSResultGroup = [
    kitStyles,
    // The dialogs redeclare the tokens on their :host: they take this element's (theme, host overrides).
    inheritTokens('astl-picture-dialog, astl-formula-dialog, astl-figure-dialog'),
    // The table picker goes beside the list; narrower than 30rem (the toolbar's phone layout, its container) it takes
    // the list's place, with counters for the grid and a button to insert.
    css`
      .group {
        display: flex;
        flex-direction: column;
        gap: var(--astl-space-2);
      }
      .group-title {
        margin: 0;
        color: var(--astl-ink-muted);
        font-size: var(--astl-size-small);
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.04em;
      }
      .insert {
        inline-size: 100%;
        align-items: flex-start;
      }
      .text {
        display: flex;
        flex-direction: column;
        gap: var(--astl-space-1);
        min-inline-size: 0;
      }
      .label {
        font-weight: 600;
      }
      .description {
        color: var(--astl-ink-muted);
        font-size: var(--astl-size-small);
      }
      button:disabled .description {
        color: inherit;
      }
      .icon {
        fill: none;
        stroke: currentColor;
        stroke-width: 1.6;
        stroke-linecap: round;
        stroke-linejoin: round;
      }
      .icon circle {
        fill: currentColor;
        stroke: none;
      }
      .frame {
        display: flex;
        flex-wrap: wrap;
        align-items: flex-start;
      }
      .frame > .kit {
        flex: 1 1 18rem;
      }
      .picker {
        box-sizing: border-box;
        flex: none;
        inline-size: min-content;
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        gap: var(--astl-space-2);
        min-inline-size: 0;
        padding: var(--astl-space-3) var(--astl-space-4);
        border-inline-start: var(--astl-outline-width) solid var(--astl-line);
        color: var(--astl-ink);
      }
      .picker .size {
        margin: 0;
        font-weight: 700;
      }
      .picker .grid {
        flex-direction: column;
        align-items: flex-start;
        gap: 0.25rem;
        padding: 0.25rem;
        border: 0;
        background: transparent;
        min-block-size: 0;
      }
      .picker .line {
        display: flex;
        gap: 0.25rem;
      }
      .picker .grid:hover:not(:disabled) {
        background: transparent;
      }
      .picker .cell {
        box-sizing: border-box;
        inline-size: 1.5rem;
        block-size: 1.5rem;
        border: var(--astl-outline-width) solid var(--astl-outline);
        border-radius: var(--astl-radius-s);
        background: var(--astl-surface);
      }
      .picker .cell[data-on] {
        border-color: var(--astl-accent);
        background: var(--astl-accent-soft);
      }
      .picker .cell[data-head] {
        background: var(--astl-accent);
      }
      .picker .check {
        display: flex;
        align-items: center;
        gap: var(--astl-space-2);
        min-block-size: var(--astl-target-min);
        cursor: pointer;
      }
      .picker .hint {
        margin: 0;
        color: var(--astl-ink-muted);
        font-size: var(--astl-size-small);
      }
      .picker .counters,
      .picker .place {
        display: none;
      }
      .picker .counter {
        display: grid;
        grid-template-columns: minmax(0, 1fr) auto 2.5rem auto;
        align-items: center;
        gap: var(--astl-space-2);
        inline-size: 100%;
      }
      .picker .counter output {
        font-weight: 700;
        text-align: center;
      }
      @container (inline-size < 30rem) {
        :host([picking]) .frame > .kit {
          display: none;
        }
        .picker {
          flex: 1 1 auto;
          inline-size: auto;
          border-inline-start: 0;
        }
        .picker .grid,
        .picker .hint {
          display: none;
        }
        .picker .counters {
          display: flex;
          flex-direction: column;
          gap: var(--astl-space-2);
          inline-size: 100%;
        }
        .picker .place {
          display: inline-flex;
        }
      }
      @media (forced-colors: active) {
        .picker .cell[data-on] {
          forced-color-adjust: none;
          border-color: Highlight;
          background: Highlight;
        }
        .picker .cell[data-head] {
          forced-color-adjust: none;
          background: HighlightText;
          outline: 2px solid Highlight;
          outline-offset: -4px;
        }
      }
    `,
  ];

  /**
   * Inserts a new element of `tag` at the cursor: its default template, or the named starter `template`; with
   * `picture`, the element takes it (a type whose zones or pins sit on a picture: its picture field's address, its
   * alt text and size). An element whose companion its page lacks brings it at the end of the page (the word bank of
   * a first gap there); the cursor stays on the new element. Returns its source HTML, or null without authoring or
   * adapter.
   */
  insert(tag: string, template?: string, picture?: PictureFields): string | null {
    const { authoring, adapter } = this;
    if (authoring === null || adapter === null) return null;
    // A template that takes the selected text (a gap's answer) puts the element in its place.
    const raw =
      template === undefined
        ? authoring.descriptor(tag)?.template
        : authoring.templates(tag).find((t) => t.id === template)?.template;
    const selected = raw?.includes('{{selection}}') === true ? (adapter.selectedText?.() ?? '') : '';
    const instantiated = authoring.instantiate(tag, adapter.getSource(), template, selected);
    const attribute = picture === undefined ? null : pictureAttribute(authoring, instantiated, tag);
    const source =
      picture === undefined || attribute === null
        ? instantiated
        : withPicture(authoring, instantiated, tag, attribute, picture);
    adapter.insert(source, selected === '' ? undefined : { replaceSelection: true });
    const id = scanElements(source)[0]?.id ?? undefined;
    const next = template === undefined ? authoring.withCompanion(tag, adapter.getSource(), id) : null;
    if (next !== null) {
      adapter.setSource(next);
      if (id) adapter.select(id);
    }
    this.#inserted(source);
    return source;
  }

  #inserted(html: string): void {
    this.dispatchEvent(new CustomEvent(INSERTED, { detail: { html }, bubbles: true, composed: true }));
  }

  /**
   * What a press on a component or exercise entry does: inserts it (`insert`), after asking for its picture when the
   * type needs one. Resolves with the inserted HTML, or null when cancelled.
   */
  add(tag: string, template?: string): Promise<string | null> {
    return this.#press(tag, template);
  }

  /**
   * A press on a component or exercise button. A type whose zones or pins sit on a picture asks for the picture first
   * (an upload or an address, and its alt text, which it needs): no template can name a picture that loads on every
   * host, so none ever shows a broken one. Cancelling inserts nothing.
   */
  async #press(tag: string, template?: string): Promise<string | null> {
    const { authoring, adapter } = this;
    if (authoring === null || adapter === null) return null;
    const source = authoring.instantiate(tag, adapter.getSource(), template);
    const attribute = pictureAttribute(authoring, source, tag);
    if (attribute === null) return this.insert(tag, template);
    const picture = await this.#dialog()?.ask({
      caption: false,
      altRequired: true,
      target: { tag, attribute },
    });
    return picture !== undefined && picture !== null ? this.insert(tag, template, picture) : null;
  }

  /** The dialogs drawn here, each once it was first asked for: its module loads then. */
  readonly #own = new Set<'formula' | 'figure'>();

  /** This element's own dialog of a kind, its module loaded. */
  async #ownDialog<D extends HTMLElement>(kind: 'formula' | 'figure'): Promise<D | null> {
    if (!this.#own.has(kind)) {
      this.#own.add(kind);
      this.requestUpdate();
      await this.updateComplete;
    }
    return this.renderRoot.querySelector<D>(`astl-${kind}-dialog`);
  }

  /** The content's language, as `<astl-doc lang>` says. */
  #contentLang(): string {
    return /<astl-doc\b[^>]*\slang="([^"]*)"/.exec(this.adapter?.getSource() ?? '')?.[1] ?? '';
  }

  /**
   * Asks for a formula in the formula dialog (its module loaded first, `loadFormulaDialog`) and inserts it at the
   * cursor, in the place of the selected words, which it starts from. Resolves with its source, or null when cancelled.
   */
  async insertFormula(): Promise<string | null> {
    const adapter = this.adapter;
    if (adapter === null) return null;
    const selected = adapter.selectedText?.() ?? '';
    await loadFormulaDialog();
    const dialog = this.formulaDialog ?? (await this.#ownDialog<AstlFormulaDialog>('formula'));
    if (dialog === null) return null;
    const source = await dialog.ask({ text: selected, lang: this.#contentLang() });
    if (source === null || this.adapter === null) return null;
    this.adapter.insert(source, { replaceSelection: true });
    this.#inserted(source);
    return source;
  }

  /**
   * Asks for a figure or a graph on the board, over the whole window (its module loaded first, `loadFigureDialog`), and
   * inserts it at the cursor (`insertFigure`). Resolves with its source, or null when nothing was drawn.
   */
  async insertFigure(): Promise<string | null> {
    if (this.adapter === null) return null;
    await loadFigureDialog();
    const dialog = this.figureDialog ?? (await this.#ownDialog<AstlFigureDialog>('figure'));
    const lang = this.#contentLang();
    const drawing = (await dialog?.ask(lang === '' ? {} : { lang })) ?? null;
    if (drawing === null || this.adapter === null) return null;
    const source = insertFigure(this.adapter, drawing);
    this.#inserted(source);
    return source;
  }

  /** Asks for a picture in the dialog and inserts it at the cursor. Resolves with its HTML, or null when cancelled. */
  async insertPicture(): Promise<string | null> {
    const dialog = this.#dialog();
    if (dialog === null || this.adapter === null) return null;
    const fields = await dialog.ask();
    const adapter = this.adapter;
    if (fields === null || adapter === null) return null;
    const source = pictureHtml(fields);
    adapter.insert(source);
    this.#inserted(source);
    return source;
  }

  /**
   * Inserts a layout at the cursor (`EditorStyles.insertLayout`), the cursor in its first empty block. Beside a picture
   * it asks for the picture first, as "Picture" does, and cancelling inserts nothing. Resolves with its HTML, or null.
   */
  async insertLayout(name: LayoutName): Promise<string | null> {
    let picture = '';
    if (name === 'picture-text') {
      const fields = await this.#dialog()?.ask();
      if (fields === null || fields === undefined) return null;
      picture = pictureHtml(fields);
    }
    const source = layoutHtml(name, picture);
    if (this.adapter?.style?.insertLayout(source) !== true) return null;
    this.#inserted(source);
    return source;
  }

  /**
   * Inserts a frame at the cursor (`EditorStyles.insertLayout`), the cursor in its title. Returns its HTML, or null
   * without an editor or one that cannot.
   */
  insertFrame(): string | null {
    if (this.adapter?.style?.insertLayout(FRAME_SOURCE) !== true) return null;
    this.#inserted(FRAME_SOURCE);
    return FRAME_SOURCE;
  }

  /**
   * Inserts steps at the cursor (`EditorStyles.insertLayout`), three empty ones, the cursor in the first one's title.
   * Returns their HTML, or null without an editor or one that cannot.
   */
  insertSteps(): string | null {
    if (this.adapter?.style?.insertLayout(STEPS_SOURCE) !== true) return null;
    this.#inserted(STEPS_SOURCE);
    return STEPS_SOURCE;
  }

  /**
   * Inserts a speech bubble at the cursor (`EditorStyles.insertLayout`), the cursor in its words; with the cursor in one,
   * the answer to it, after it on the other side (`EditorStyles.editBubble`). Returns the HTML of an empty bubble, or null
   * without an editor or one that cannot.
   */
  insertBubble(): string | null {
    const styles = this.adapter?.style;
    if (styles?.editBubble?.('add') !== true && styles?.insertLayout(BUBBLE_SOURCE) !== true) return null;
    this.#inserted(BUBBLE_SOURCE);
    return BUBBLE_SOURCE;
  }

  /**
   * Inserts a margin note at the cursor (`EditorStyles.insertLayout`), the cursor in it; with something selected, about
   * that. Returns the HTML of an empty note, or null without an editor or one that cannot.
   */
  insertNote(): string | null {
    if (this.adapter?.style?.insertLayout(NOTE_SOURCE) !== true) return null;
    this.#inserted(NOTE_SOURCE);
    return NOTE_SOURCE;
  }

  /**
   * Inserts a task at the cursor (`insertTask`), with a fresh id, the cursor in its instruction. Returns its HTML, or null
   * without an editor or one that cannot.
   */
  insertTask(): string | null {
    if (this.adapter === null) return null;
    const source = insertTask(this.adapter);
    if (source !== null) this.#inserted(source);
    return source;
  }

  /** Inserts a badge at the cursor (`insertBadge`), selected for its card. Returns its HTML, or null without an editor. */
  insertBadge(): string | null {
    if (this.adapter === null) return null;
    const source = insertBadge(this.adapter);
    this.#inserted(source);
    return source;
  }

  /**
   * Inserts music at the cursor (`insertMusic`), on a staff by default, selected for its card, where its notes are
   * written. Returns its HTML, or null without an editor.
   */
  insertMusic(kind: MusicKind = 'staff'): string | null {
    if (this.adapter === null) return null;
    const source = insertMusic(this.adapter, kind);
    this.#inserted(source);
    return source;
  }

  /**
   * Inserts a horizontal rule (`<hr>`) as `insert` puts a block: after the block the cursor is in, or in the place of an
   * empty line. Returns its HTML, or null without an editor.
   */
  insertRule(): string | null {
    if (this.adapter === null) return null;
    const source = `<${RULE_TAG}>`;
    this.adapter.insert(source);
    this.#inserted(source);
    return source;
  }

  /**
   * Inserts a diagram of `shape` at the cursor (`insertDiagram`), with a fresh id and its first words in the kit's
   * language, the cursor at the end of its first node. Returns its HTML, or null without an editor or one that cannot.
   */
  insertDiagram(shape: DiagramShape): string | null {
    if (this.adapter === null) return null;
    const source = insertDiagram(this.adapter, shape, this.t(`insert.diagram.words.${shape}`).split('|'));
    if (source !== null) this.#inserted(source);
    return source;
  }

  /**
   * Inserts a chart of `type` at the cursor (`insertChart`), with a fresh id and its words in the kit's language, the
   * cursor at the end of its title. Returns its HTML, or null without an editor or one that cannot.
   */
  insertChart(type: ChartType): string | null {
    if (this.adapter === null) return null;
    const source = insertChart(this.adapter, type, this.t('insert.chart.words').split('|'));
    if (source !== null) this.#inserted(source);
    return source;
  }

  /**
   * Shows the table picker (`picking`), its grid focused, or its first counter on a phone: a size, a header row (on by
   * default) and a header column, then Enter, a click on the grid or "Insert table" inserts it (`insertTable`).
   */
  async pickTable(): Promise<void> {
    this.picking = true;
    await this.updateComplete;
    const controls = this.renderRoot.querySelectorAll<HTMLButtonElement>(
      '.picker .grid, .picker .counter button',
    );
    [...controls].find((control) => !control.disabled && control.checkVisibility())?.focus();
  }

  /**
   * Inserts an empty table at the cursor (`EditorStyles.insertLayout`, `tableHtml`), the cursor in its first cell: the
   * picker's shape, or `shape`'s values in its place. Returns its HTML, or null without an editor or one that cannot.
   */
  insertTable(shape: Partial<TableShape> = {}): string | null {
    const source = tableHtml({ ...this.#table, ...shape });
    if (this.adapter?.style?.insertLayout(source) !== true) return null;
    this.picking = false;
    this.#inserted(source);
    return source;
  }

  /** The picker's shape with a size or a header changed, within its limits. */
  #setTable(change: Partial<TableShape>): void {
    const next = { ...this.#table, ...change };
    this.#table = {
      ...next,
      columns: Math.min(Math.max(1, next.columns), PICKER_MAX_COLUMNS),
      rows: Math.min(Math.max(1, next.rows), PICKER_MAX_ROWS),
    };
    this.requestUpdate();
  }

  /**
   * The table picker: the size it inserts, read out as it changes; a grid of squares to point at (arrow keys change the
   * size, Enter inserts) or, on a phone, a counter for the columns and one for the rows and a button; the headers.
   */
  #picker(): TemplateResult {
    const { columns, rows, headerRow, headerColumn } = this.#table;
    const size = this.t('insert.table.size', { columns, rows });
    const head = headerRow ? 1 : 0;
    const wide = Math.min(Math.max(PICKER_COLUMNS, columns + 1), PICKER_MAX_COLUMNS);
    const tall = Math.min(Math.max(PICKER_ROWS, rows + head + 1), PICKER_MAX_ROWS + head);
    const point = (event: PointerEvent) => {
      const cell = (event.target as Element).closest<HTMLElement>('[data-column]');
      if (cell === null) return;
      this.#setTable({
        columns: Number(cell.dataset.column) + 1,
        rows: Number(cell.dataset.row) + 1 - head,
      });
    };
    const keys: Readonly<Record<string, Partial<TableShape>>> = {
      ArrowRight: { columns: columns + 1 },
      ArrowLeft: { columns: columns - 1 },
      ArrowDown: { rows: rows + 1 },
      ArrowUp: { rows: rows - 1 },
    };
    const counter = (what: 'columns' | 'rows', value: number, max: number) => html`<div
      class="counter"
      role="group"
      aria-labelledby="count-${what}"
    >
      <span id="count-${what}">${this.t(`insert.table.${what}`)}</span>
      <button
        type="button"
        data-count=${what}
        data-step="-1"
        aria-label=${this.t(`insert.table.${what}Fewer`)}
        ?disabled=${value <= 1}
        @click=${() => this.#setTable({ [what]: value - 1 })}
      >
        −
      </button>
      <output aria-live="polite">${value}</output>
      <button
        type="button"
        data-count=${what}
        data-step="1"
        aria-label=${this.t(`insert.table.${what}More`)}
        ?disabled=${value >= max}
        @click=${() => this.#setTable({ [what]: value + 1 })}
      >
        +
      </button>
    </div>`;
    const check = (name: 'headerRow' | 'headerColumn', checked: boolean) => html`<label class="check">
      <input
        type="checkbox"
        data-header=${name}
        .checked=${checked}
        @change=${(event: Event) => this.#setTable({ [name]: (event.target as HTMLInputElement).checked })}
      />
      <span>${this.t(`insert.table.${name}`)}</span>
    </label>`;
    return html`<section class="picker" part="table-picker" aria-labelledby="table-size">
      <p class="size" id="table-size" aria-live="polite">${size}</p>
      <button
        type="button"
        class="grid"
        part="table-grid"
        aria-label=${this.t('insert.table.grid', { size })}
        aria-describedby="table-hint"
        @pointermove=${point}
        @keydown=${(event: KeyboardEvent) => {
          const change = keys[event.key];
          if (change === undefined) return;
          event.preventDefault();
          this.#setTable(change);
        }}
        @click=${() => {
          this.insertTable();
        }}
      >
        ${Array.from(
          { length: tall },
          (_, row) =>
            html`<span class="line" aria-hidden="true">${Array.from({ length: wide }, (_, column) => {
              const on = column < columns && row < rows + head;
              return html`<span
                class="cell"
                data-row=${row}
                data-column=${column}
                ?data-on=${on}
                ?data-head=${on && row < head}
              ></span>`;
            })}</span>`,
        )}
      </button>
      <div class="counters">
        ${counter('columns', columns, PICKER_MAX_COLUMNS)} ${counter('rows', rows, PICKER_MAX_ROWS)}
      </div>
      ${check('headerRow', headerRow)} ${check('headerColumn', headerColumn)}
      <p class="hint" id="table-hint">${this.t('insert.table.hint', { max: PICKER_MAX_COLUMNS })}</p>
      <button
        type="button"
        class="primary place"
        @click=${() => {
          this.insertTable();
        }}
      >
        ${this.t('insert.table.insert')}
      </button>
    </section>`;
  }

  /**
   * Adds a hint, the explanation or a feedback text to the graded element at the cursor (the inspector's help form
   * shows it, focused), or else to the page at the cursor. Resolves with the HTML put on the page, '' when the element
   * got it, or null without an editor.
   */
  async addHelp(kind: HelpKind): Promise<string | null> {
    const { authoring, adapter } = this;
    if (authoring === null || adapter === null) return null;
    const { addHelp } = await loadHelpForm();
    const added = addHelp(authoring, adapter, kind) ?? '';
    this.#inserted(added);
    return added;
  }

  /**
   * Inserts advice by score (`astl-score-bands`) on the page with the cursor (`insertScoreBands`), the cursor in its
   * first band. Returns its HTML, or null without an editor.
   */
  addScoreBands(): string | null {
    if (this.adapter === null) return null;
    const html = insertScoreBands(this.adapter);
    this.#inserted(html);
    return html;
  }

  /**
   * Inserts a Check element (`astl-check`) at the cursor (`insertCheck`): after the block the cursor is in, its `for`
   * the questions of the run of text right above it, selected; its card lists its page's questions to tick. Returns
   * its HTML, or null without an editor.
   */
  addCheck(): string | null {
    const { authoring, adapter } = this;
    if (authoring === null || adapter === null) return null;
    const html = insertCheck(authoring, adapter);
    this.#inserted(html);
    return html;
  }

  /** Inserts a page break at the cursor (`EditorAdapter.splitPage`): the new page's id, or null. */
  insertPageBreak(): string | null {
    const id = this.adapter?.splitPage?.() ?? null;
    if (id !== null) this.#inserted('');
    return id;
  }

  /**
   * Adds an empty reference sheet (`EditorAdapter.addReference`): after the one the cursor is in, else after the last.
   * Returns its id, or null without an editor or one that cannot.
   */
  insertReference(): string | null {
    const { adapter } = this;
    const id = adapter?.addReference?.(adapter.getCursor?.()?.page ?? undefined) ?? null;
    if (id !== null) this.#inserted('');
    return id;
  }

  #button(
    glyph: Glyph,
    icon: string,
    label: string,
    description: string | null,
    data: Readonly<Record<string, string>>,
    press: () => void,
    expanded?: boolean,
  ): TemplateResult | null {
    const query = searchable(this.filter.trim());
    if (query !== '' && !searchable(`${label} ${description ?? ''}`).includes(query)) return null;
    return html`<li>
      <button
        type="button"
        class="insert"
        part="button"
        data-tag=${data.tag ?? nothing}
        data-template=${data.template ?? nothing}
        data-content=${data.content ?? nothing}
        aria-label=${description === null ? nothing : this.t('label.text', { label, text: description })}
        aria-expanded=${expanded === undefined ? nothing : String(expanded)}
        ?disabled=${this.adapter === null}
        @click=${press}
      >
        <svg class="icon" part="icon icon-${icon}" data-icon=${icon} viewBox="0 0 20 20" aria-hidden="true" focusable="false">
          ${TYPE_GLYPHS.get(icon) ?? GLYPHS[glyph]}
        </svg>
        <span class="text">
          <span class="label">${label}</span>
          ${description === null ? nothing : html`<span class="description">${description}</span>`}
        </span>
      </button>
    </li>`;
  }

  #group(
    id: string,
    title: string,
    entries: readonly (TemplateResult | null)[],
  ): TemplateResult | typeof nothing {
    const items = entries.filter((item) => item !== null);
    if (items.length === 0) return nothing;
    return html`<div class="group" role="group" aria-labelledby=${id}>
      <h3 class="group-title ${this.groups.length === 1 ? 'astl-vh' : ''}" id=${id} part="group-title">${title}</h3>
      <ul role="list">
        ${items}
      </ul>
    </div>`;
  }

  protected override render(): TemplateResult | typeof nothing {
    const authoring = this.authoring;
    if (authoring === null) return nothing;
    const { lang, dir } = this.ui;
    const messages = (d: EditorDescriptor) => (key: string) => authoring.t(d.manifest.messages, key);
    // A description not loaded yet (`menuMessages`) is left out, never shown as its key.
    const line = (d: EditorDescriptor, key: string | undefined) => {
      const text = key === undefined ? key : messages(d)(key);
      return text === key ? null : (text ?? null);
    };
    const shows = (group: InsertGroup) => this.groups.includes(group);
    const sheet = inReference(this.adapter);
    this.#inReference = sheet;
    const descriptors = sheet
      ? authoring.descriptors.filter((d) => fitsReference(d.manifest))
      : authoring.descriptors;
    const components = shows('components')
      ? descriptors.map((d) =>
          this.#button(
            d.manifest.display,
            d.icon,
            messages(d)(d.label),
            line(d, d.description),
            { tag: d.manifest.tag },
            () => void this.#press(d.manifest.tag),
          ),
        )
      : [];
    const exercises = (shows('exercises') ? descriptors : []).flatMap((d) =>
      authoring.templates(d.manifest.tag).map((template: EditorTemplate) => {
        const t = messages(d);
        const description = line(d, template.description);
        return this.#button(
          d.manifest.display,
          template.icon ?? d.icon,
          t(template.label),
          description,
          { tag: d.manifest.tag, template: template.id },
          () => void this.#press(d.manifest.tag, template.id),
        );
      }),
    );
    const content: (TemplateResult | null)[] = [];
    if (shows('content')) {
      content.push(
        this.#button(
          'picture',
          'image',
          this.t('insert.picture'),
          this.t('insert.picture.description'),
          { content: 'picture' },
          () => {
            void this.insertPicture();
          },
        ),
      );
      content.push(
        this.#button(
          'picture',
          'figure',
          this.t('insert.figure'),
          this.t('insert.figure.description'),
          { content: 'figure' },
          () => {
            void this.insertFigure();
          },
        ),
      );
      content.push(
        this.#button(
          'inline',
          'formula',
          this.t('insert.formula'),
          this.t('insert.formula.description'),
          { content: 'formula' },
          () => {
            void this.insertFormula();
          },
        ),
      );
      for (const [kind, name] of [
        ['staff', 'music'],
        ['inline', 'music-inline'],
      ] as const) {
        content.push(
          this.#button(
            kind === 'inline' ? 'inline' : 'picture',
            name,
            this.t(`insert.${name}`),
            this.t(`insert.${name}.description`),
            { content: name },
            () => {
              this.insertMusic(kind);
            },
          ),
        );
      }
    }
    if (shows('content')) {
      content.push(
        this.#button(
          'inline',
          'badge',
          this.t('insert.badge'),
          this.t('insert.badge.description'),
          { content: 'badge' },
          () => {
            this.insertBadge();
          },
        ),
      );
    }
    if (shows('content') && !sheet) {
      for (const kind of HELP_KINDS) {
        content.push(
          this.#button(
            'block',
            `help-${kind}`,
            this.t(`insert.${kind}`),
            this.t(`insert.${kind}.description`),
            { content: kind },
            () => void this.addHelp(kind),
          ),
        );
      }
      content.push(
        this.#button(
          'block',
          'score-bands',
          this.t('insert.scoreBands'),
          this.t('insert.scoreBands.description'),
          { content: 'score-bands' },
          () => {
            this.addScoreBands();
          },
        ),
      );
    }
    if (shows('content') && !sheet) {
      content.push(
        this.#button(
          'block',
          'check',
          this.t('insert.check'),
          this.t('insert.check.description'),
          { content: 'check' },
          () => {
            this.addCheck();
          },
        ),
      );
    }
    if (shows('content') && !sheet && this.adapter?.splitPage !== undefined) {
      content.push(
        this.#button(
          'page',
          'files',
          this.t('insert.pageBreak'),
          this.t('insert.pageBreak.description'),
          { content: 'page-break' },
          () => {
            this.insertPageBreak();
          },
        ),
      );
    }
    if (shows('content') && this.adapter?.addReference !== undefined) {
      content.push(
        this.#button(
          'page',
          'reference',
          this.t('insert.reference'),
          this.t('insert.reference.description'),
          { content: 'reference' },
          () => {
            this.insertReference();
          },
        ),
      );
    }
    // Layouts are styles: a host without the style API has none to insert, nor a rule's line to style.
    const layouts: (TemplateResult | null)[] =
      shows('layouts') && this.adapter?.style !== undefined
        ? [
            ...LAYOUTS.map((name) =>
              this.#button(
                'columns',
                'columns',
                this.t(`insert.layout.${name}`),
                this.t(`insert.layout.${name}.description`),
                { content: `layout-${name}` },
                () => void this.insertLayout(name),
              ),
            ),
            this.#button(
              'block',
              'frame',
              this.t('insert.frame'),
              this.t('insert.frame.description'),
              { content: 'frame' },
              () => {
                this.insertFrame();
              },
            ),
            this.#button(
              'block',
              'steps',
              this.t('insert.steps'),
              this.t('insert.steps.description'),
              { content: 'steps' },
              () => {
                this.insertSteps();
              },
            ),
            this.#button(
              'block',
              'bubble',
              this.t('insert.bubble'),
              this.t('insert.bubble.description'),
              { content: 'bubble' },
              () => {
                this.insertBubble();
              },
            ),
            this.#button(
              'block',
              'note',
              this.t('insert.note'),
              this.t('insert.note.description'),
              { content: 'note' },
              () => {
                this.insertNote();
              },
            ),
            sheet
              ? null
              : this.#button(
                  'block',
                  'task',
                  this.t('insert.task'),
                  this.t('insert.task.description'),
                  { content: 'task' },
                  () => {
                    this.insertTask();
                  },
                ),
            this.#button(
              'block',
              'rule',
              this.t('insert.rule'),
              this.t('insert.rule.description'),
              { content: 'rule' },
              () => {
                this.insertRule();
              },
            ),
            this.#button(
              'block',
              'table',
              this.t('insert.table'),
              this.t('insert.table.description'),
              { content: 'table' },
              () => {
                if (this.picking) this.picking = false;
                else void this.pickTable();
              },
              this.picking,
            ),
            ...DIAGRAM_SHAPES.map((shape) =>
              this.#button(
                'block',
                `diagram-${shape}`,
                this.t(`insert.diagram.${shape}`),
                this.t(`insert.diagram.${shape}.description`),
                { content: `diagram-${shape}` },
                () => {
                  this.insertDiagram(shape);
                },
              ),
            ),
            ...CHART_TYPES.map((type) =>
              this.#button(
                'block',
                `chart-${type}`,
                this.t(`insert.chart.${type}`),
                this.t(`insert.chart.${type}.description`),
                { content: `chart-${type}` },
                () => {
                  this.insertChart(type);
                },
              ),
            ),
          ]
        : [];
    const none = [components, exercises, content, layouts].every((list) =>
      list.every((item) => item === null),
    );
    const picker = this.picking && shows('layouts') && this.adapter?.style !== undefined;
    return html`<div class="frame" lang=${lang} dir=${dir}>
        <section class="kit" part="root" aria-labelledby="title">
          <h2 class="title" id="title" part="title">${this.t('insert.title')}</h2>
          ${sheet ? html`<p class="note" part="reference-note">${this.t('insert.referenceOnly')}</p>` : nothing}
          ${this.#group('group-components', this.t('insert.components'), components)}
          ${this.#group('group-exercises', this.t('insert.exercises'), exercises)}
          ${this.#group('group-content', this.t('insert.content'), content)}
          ${this.#group('group-layouts', this.t('insert.layouts'), layouts)}
          ${none ? html`<p class="note" part="no-match">${this.t('insert.noMatch', { query: this.filter.trim() })}</p>` : nothing}
        </section>
        ${picker ? this.#picker() : nothing}
      </div>
      ${this.dialog === null ? html`<astl-picture-dialog .authoring=${authoring}></astl-picture-dialog>` : nothing}
      ${
        this.formulaDialog === null && this.#own.has('formula')
          ? html`<astl-formula-dialog .authoring=${authoring}></astl-formula-dialog>`
          : nothing
      }
      ${
        this.figureDialog === null && this.#own.has('figure')
          ? html`<astl-figure-dialog .authoring=${authoring}></astl-figure-dialog>`
          : nothing
      }`;
  }
}
