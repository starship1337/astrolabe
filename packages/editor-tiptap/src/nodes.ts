/**
 * TipTap nodes derived from component manifests: the editor learns every registered component without any
 * type-specific code. The manifest says how to map an element:
 *
 * - `display: 'inline'` (a gap, a select): an inline atom. Its attributes and its children (accepted alternatives,
 *   options, with their own attributes) are kept as data; the inspector edits them.
 * - `display: 'block'` with rich (`content: 'inline'`) children (a closed question): a block whose rich children
 *   (prompt, options) are editable. Child attributes (an option's `correct`) are kept on the child nodes; text
 *   children are kept as data in small atoms, like the children of an inline atom.
 * - `display: 'block'` without rich children: a block atom, kept as data like an inline atom.
 * - `content: 'flow'` (a callout, a passage to select words in): a block whose rich content (paragraphs, lists,
 *   figures) is editable, and whose inline children (the words) are marks over its text; children that lead it
 *   (`place: 'lead'`, a prompt, the colours of words) are editable rich children before that content. Removing the
 *   block keeps its text; the `astlWrap` command marks words (`EditorDescriptor.wrap`).
 * - `<astl-page>`: a top-level node with an editable label; `<astl-doc lang style-template>` are document attributes.
 *   Mod-Enter breaks the page at the cursor; Backspace at the very start of a page, Delete at the very end of the page
 *   before, or the page's join button join it to the page before (`splitPageIn`, `addPageIn`, `mergePageIn`).
 * - `<astl-reference>`: a top-level node after the pages, or after the content of a document without them, with a head as
 *   a page's (`addReferenceIn`, `removeReferenceIn`). The page commands and keys stop at the first.
 *
 * `renderHTML` writes the real `<astl-*>` tags (that is what `getSource()` serialises). The editing surface uses node
 * views instead, so no `<astl-*>` custom element is ever created inside the editor (the preview defines them), but for
 * the figures authors draw (`<astl-figure>`) and their music (`<astl-music>`), which the player's own elements draw there
 * too.
 */
import {
  BADGE_ATTRIBUTES,
  BADGE_TAG,
  BOX_LABEL_TAG,
  BOX_TAG,
  BOX_TITLE_TAG,
  BUBBLE_TAG,
  CAPTION_TAG,
  CHART_TAG,
  CHECK_FOR_ATTRIBUTE,
  CHECK_LABEL_ATTRIBUTE,
  CHECK_TAG,
  type CheckTree,
  type ChildSpec,
  CLASS_ATTRIBUTE,
  COLUMN_TAG,
  COLUMNS_TAG,
  CONTENT_ATTRIBUTES,
  type ComponentManifest,
  checkFor,
  checkNodes,
  checkParts,
  childTagConflict,
  DIAGRAM_NODE_TAG,
  DIAGRAM_TAG,
  directionOf,
  EDITOR_CHART_ATTRIBUTES,
  type EditorDescriptor,
  type EditorDiagramEdit,
  type EditorWrap,
  ENGINE_NAMESPACE,
  EngineIssue,
  EXPLANATION_TAG,
  FEEDBACK_TAG,
  FEEDBACK_VARIANTS,
  FIGURE_TAG,
  HELP_TAGS,
  HINT_IMPORTANCES,
  HINT_TAG,
  INERT_STYLE,
  INK_TAG,
  INSTRUCTION_TAG,
  inertStyles,
  isGradedQuestion,
  isSourceId,
  isUngradedElement,
  MATERIALS_TAG,
  MAX_COLUMNS,
  MAX_TASK_LABELS,
  MAX_TASK_LEVEL,
  type MessageParams,
  MIN_COLUMNS,
  MUSIC_TAG,
  NOTE_FOR_ATTRIBUTE,
  NOTE_TAG,
  PAGE_CHECK_ATTRIBUTE,
  PAPER_ATTRIBUTE,
  PAPERS,
  type Paper,
  PICTURE_TAGS,
  planChecks,
  REFERENCE_TAG,
  RUBRIC_TAG,
  RULE_TAG,
  SCORE_BAND_TAG,
  SCORE_BANDS_SCOPES,
  SCORE_BANDS_TAG,
  type ScoreBand,
  type Severity,
  STEP_TAG,
  STEP_TITLE_TAG,
  STEPS_TAG,
  SUBTASK_TAG,
  scoreBandFaults,
  TABLE_BODY_TAG,
  TABLE_CAPTION_TAG,
  TABLE_CELL_TAG,
  TABLE_HEAD_TAG,
  TABLE_HEADER_CELL_TAG,
  TABLE_ROW_TAG,
  TABLE_TAG,
  TAG_ATTRIBUTES,
  TASK_LABEL_TAG,
  TASK_TAG,
} from '@astl/core';
import { cleanClass, cleanStyle, isStyleName } from '@astl/core/declarations';
import { readDrawing } from '@astl/core/drawing';
import { readMusic } from '@astl/core/music';
import {
  type Authoring,
  EDITOR_NAMESPACE,
  type FigureRequest,
  type FormulaRequest,
  type HelpPart,
  holdsWhen,
  type PictureFields,
  type PictureRequest,
  type Placement,
  pictureHtml,
  pictureSize,
  positionOf,
  splitPlacement,
  widthChanges,
  widthPercent,
} from '@astl/editor';
import { BOX_ICON_PATHS, TASK_ICON_PATHS, TASK_MARK_PATH } from '@astl/tokens';
import { type Editor, Extension, type Extensions, Mark, Node, type NodeConfig } from '@tiptap/core';
import { closeHistory } from '@tiptap/pm/history';
import {
  type DOMOutputSpec,
  DOMSerializer,
  Fragment,
  type MarkType,
  type Mark as PMMark,
  type Node as PMNode,
  Slice,
} from '@tiptap/pm/model';
import {
  type EditorState,
  NodeSelection,
  Plugin,
  PluginKey,
  Selection,
  TextSelection,
  type Transaction,
} from '@tiptap/pm/state';
import { canJoin } from '@tiptap/pm/transform';
import { Decoration, DecorationSet, type EditorView } from '@tiptap/pm/view';
import { StarterKit } from '@tiptap/starter-kit';
import {
  BADGE,
  BOX,
  BOX_LABEL,
  BOX_TITLE,
  BUBBLE,
  blocksExtension,
  CHECK_NODE,
  contentCount,
  contentEnd,
  cursorFrom,
  deleteBlockIn,
  HELP,
  headCount,
  historyKey,
  INK,
  INSTRUCTION,
  isHead,
  LAYOUT,
  LAYOUT_COLUMN,
  MATERIALS,
  NOTE,
  noteDom,
  pastedRanges,
  placeLabel,
  RULE,
  SHEET,
  STEP,
  STEP_LIST,
  STEP_TITLE,
  STEPS,
  SUBTASK,
  type SurfaceChange,
  selectBlock,
  TASK,
  TASK_LABEL,
} from './blocks.js';
import {
  breakBubbleIn,
  breakLineIn,
  bubbleAt,
  bubbleStyle,
  bubblesExtension,
  joinBubbleIn,
} from './bubbles.js';
import { CHART, chartsExtension } from './charts.js';
import {
  arrowFromNode,
  DIAGRAM,
  DIAGRAM_BLOCK_NODE,
  DIAGRAM_NODE,
  diagramAt,
  diagramsExtension,
  editDiagramIn,
  emptyNodeAt,
  takesTab,
} from './diagrams.js';
import { drawAnswer, formulaEditing, formulaNodes } from './formulas.js';
import { BOX_EMPTY, BOX_ICON, framesExtension, isEmptyFrame, specIn } from './frames.js';
import { currentLayoutExtension, isEmptyLayout, layoutAt } from './layouts.js';
import {
  ANCHORED,
  anchorMark,
  type ComponentWords,
  idsOf,
  NOTE_ABOUT,
  noteAt,
  notesExtension,
} from './notes.js';
import { PAGE_ACTIONS, type PageAction, pageActionsOf } from './page-actions.js';
import {
  DRAWN,
  type Drawn,
  drawnAlt,
  drawnIdIn,
  drawnIn,
  drawnOf,
  drawnTag,
  FIGURE,
  languageAt,
  PICTURE,
  type PictureAt,
  pictureAt,
  pictureLine,
  picturesExtension,
  pictureText,
} from './pictures.js';
import { addBandIn, bandsOf, removeBandIn, SCORE_BAND, SCORE_BANDS, setRangeIn } from './score-bands.js';
import {
  BORROWED_ID,
  BUBBLE_WORDS_CLASS,
  borrowedId,
  faceFirstIn,
  firstIn,
  inert,
  STEP_LIST_CLASS,
} from './source.js';
import { keepBoxesWhole, lineAtEnd, SPANS } from './spans.js';
import { isBlank, stepsExtension } from './steps.js';
import { setPlacedStyle } from './style.js';
import {
  QUESTION,
  TABLE,
  TABLE_BLOCK_CELL,
  TABLE_BODY,
  TABLE_CAPTION,
  TABLE_CELL,
  TABLE_HEAD,
  TABLE_HEADER,
  TABLE_ROW,
  tablesExtension,
} from './tables.js';
import { SUBTASK_LETTER, TASK_NUMBER, tasksExtension } from './tasks.js';

type Attributes = Record<string, string>;

/** A child kept as data: its text, or an element with its attributes and children. */
type Kept =
  | string
  | { readonly tag: string; readonly attributes: Attributes; readonly children: readonly Kept[] };

/** `astl-choice` becomes `astlChoice`: ProseMirror content expressions only take word characters. */
export const nodeName = (tag: string): string =>
  tag.replace(/-([a-z0-9])/g, (_, c: string) => c.toUpperCase());

/** Names `setAttribute` takes: the HTML parser accepts more (`@click`), and serialising those would throw. */
const ATTRIBUTE_NAME = /^[A-Za-z_:][\w.:-]*$/;

/** ProseMirror marks the first element it copies with this attribute: clipboard data, never content. */
const CLIPBOARD_MARK = 'data-pm-slice';

/**
 * An element's attributes as written, in order, for every node and mark: only what the allow-list keeps of a `style`
 * (read under its parsing name too: `inertStyles`), and only the classes that can name a style; an id under the
 * surface's name for it (`BORROWED_ID`) too. Nothing else ever reaches the editing DOM or the source.
 */
export const attributesOf = (el: Element): Attributes =>
  Object.fromEntries(
    [...el.attributes].flatMap(({ name, value }): [string, string][] => {
      if (!ATTRIBUTE_NAME.test(name) || name === CLIPBOARD_MARK) return [];
      if (name !== 'style' && name !== INERT_STYLE && name !== CLASS_ATTRIBUTE)
        return [[name === BORROWED_ID ? 'id' : name, value]];
      const kept = name === CLASS_ATTRIBUTE ? cleanClass(value) : cleanStyle(value).style;
      return kept === '' ? [] : [[name === INERT_STYLE ? 'style' : name, kept]];
    }),
  );

/**
 * Draws an element's own `style` and classes on what shows it, and names its tag there for the document's rules (a node
 * view's dom is rarely that tag). Through the CSSOM, which a strict CSP allows. ProseMirror and decorations put classes
 * on the same dom, so an author's come and go one by one.
 */
function painter(dom: HTMLElement, tag: string): (attributes: Attributes) => void {
  dom.dataset.astlTag = tag;
  let shown = '';
  let classes: readonly string[] = [];
  return (attributes) => {
    const style = attributes.style ?? '';
    if (style !== shown) dom.style.cssText = style;
    shown = style;
    const next = (attributes.class ?? '').split(' ').filter(Boolean);
    dom.classList.remove(...classes);
    dom.classList.add(...next);
    classes = next;
  };
}

const keep = (node: ChildNode): Kept[] => {
  if (node.nodeType === globalThis.Node.TEXT_NODE) return [node.textContent ?? ''];
  if (node.nodeType !== globalThis.Node.ELEMENT_NODE) return [];
  const el = node as Element;
  return [{ tag: el.localName, attributes: attributesOf(el), children: [...el.childNodes].flatMap(keep) }];
};

/** A text (a string) or an element, as new arrays: ProseMirror refuses to render arrays taken from node attributes. */
const spec = (kept: Kept): string | DOMOutputSpec =>
  typeof kept === 'string' ? kept : [kept.tag, { ...kept.attributes }, ...kept.children.map(spec)];

const textOf = (kept: Kept): string => (typeof kept === 'string' ? kept : kept.children.map(textOf).join(''));

/** Every source attribute in one record, so attributes the editor does not know (lang, dir) survive too. */
const sourceAttributes = { attributes: { default: {}, rendered: false, parseHTML: attributesOf } };
/**
 * The same, of a node only an author adds: ProseMirror makes no node with an attribute that has no default by itself
 * (after a prompt, where Enter makes a paragraph, or around loose text).
 */
const authoredAttributes = { attributes: { isRequired: true, rendered: false, parseHTML: attributesOf } };

/** An atom's attributes and all its children, as data. */
const keptAttributes = {
  ...sourceAttributes,
  children: {
    default: [],
    rendered: false,
    parseHTML: (el: HTMLElement): Kept[] => [...el.childNodes].flatMap(keep),
  },
};

interface NodeLike {
  readonly type: { readonly name: string };
  readonly attrs: Record<string, unknown>;
}

/**
 * A picture field of a type (its descriptor's `picture-regions` or `picture-points`): the zones or pins (children of
 * `tag`) on the picture of the element's `src` attribute, and the child flag (`flag`, a hotspot's right places) that
 * draws a zone solid rather than dashed.
 */
export interface PictureLayer {
  readonly kind: 'picture-regions' | 'picture-points';
  readonly tag: string;
  readonly src: string;
  readonly flag: string | null;
  /** Drawn only while the element's attribute has one of these values: a type that draws shapes of its own too. */
  readonly when: { readonly attribute: string; readonly values: readonly string[] } | null;
}

/** A child of a block with its attributes, as the picture view reads it (a child node, or a child kept as data). */
interface Placed {
  readonly tag: string;
  readonly attributes: Attributes;
}

/** How the surface shows the picture of a block with picture fields: the layers of a tag, and a view to draw them. */
export interface PictureView {
  layers(tag: string): readonly PictureLayer[];
  create(tag: string): {
    readonly dom: HTMLElement;
    /** Draws what the element has; whether it shows a picture (false: nothing drawn). */
    render(attributes: Attributes, children: readonly Placed[]): boolean;
  };
}

const SVG_NS = 'http://www.w3.org/2000/svg';
/** A coordinate in percent of the picture: 0 to 100, anything else 0. */
const percent = (value: string | undefined): number => {
  const n = Number.parseFloat(value ?? '');
  return Number.isFinite(n) ? Math.min(100, Math.max(0, n)) : 0;
};

/**
 * The picture of a block with its zones and pins numbered on it, in the palette colour of their number (a flag's
 * zones solid, the others dashed), as the inspector's picture field draws them: the surface shows a picture type as the
 * picture it is, not as empty lines. The picture shows only when the URL policy allows its address (else its alt text
 * and why stand under its box); its box keeps the picture's shape (as loaded, else its `width` and `height`, else 4:3).
 * Nothing is drawn while the fields that hold it do not show (`when`).
 */
export function zonesView(authoring: Authoring): PictureView {
  const layers = (tag: string): PictureLayer[] => {
    const fields = authoring.descriptor(tag)?.fields ?? [];
    return fields.flatMap((field): PictureLayer[] => {
      if (field.kind !== 'picture-regions' && field.kind !== 'picture-points') return [];
      const flag = fields.find((f) => f.kind === 'child-flag' && f.tag === field.tag);
      return [
        {
          kind: field.kind,
          tag: field.tag,
          src: field.src,
          flag: flag?.kind === 'child-flag' ? flag.attribute : null,
          when: field.when ?? null,
        },
      ];
    });
  };
  return {
    layers,
    create(tag) {
      const all = layers(tag);
      const manifest = authoring.descriptor(tag)?.manifest;
      const dom = document.createElement('div');
      dom.className = 'astl-zones';
      dom.contentEditable = 'false';
      const frame = dom.appendChild(document.createElement('div'));
      frame.className = 'astl-zones-frame';
      const img = document.createElement('img');
      img.draggable = false;
      img.referrerPolicy = 'no-referrer';
      const blocked = document.createElement('span');
      blocked.className = 'astl-picture-alt';
      let loaded: number | null = null;
      let last: { attributes: Attributes; children: readonly Placed[] } = { attributes: {}, children: [] };
      const draw = () => {
        const { attributes, children } = last;
        const own = all.filter(
          ({ when }) => when === null || manifest === undefined || holdsWhen(when, attributes, manifest),
        );
        dom.hidden = own.length === 0;
        if (dom.hidden) return;
        const name = own[0]?.src ?? 'src';
        const src = attributes[name] ?? '';
        const shown = src.trim() !== '' && authoring.urlPolicy(src, { tag, attribute: name });
        const width = pictureSize(attributes.width);
        const height = pictureSize(attributes.height);
        const aspect = loaded ?? (width !== undefined && height !== undefined ? width / height : 4 / 3);
        frame.style.setProperty('aspect-ratio', String(aspect));
        if (shown && img.getAttribute('src') !== src) {
          loaded = null;
          img.src = src;
        }
        const svg = document.createElementNS(SVG_NS, 'svg');
        svg.setAttribute('viewBox', '0 0 100 100');
        svg.setAttribute('preserveAspectRatio', 'none');
        svg.setAttribute('aria-hidden', 'true');
        const badges: HTMLElement[] = [];
        const badge = (n: number, x: number, y: number, pin: boolean) => {
          const span = document.createElement('span');
          span.className = `astl-zone-badge${pin ? ' astl-zone-pin' : ''} c${((n - 1) % 8) + 1}`;
          span.setAttribute('aria-hidden', 'true');
          span.style.setProperty('--x', `${x}%`);
          span.style.setProperty('--y', `${y}%`);
          span.textContent = String(n);
          badges.push(span);
        };
        for (const layer of own) {
          children
            .filter((c) => c.tag === layer.tag)
            .forEach((child, i) => {
              const a = child.attributes;
              if (layer.kind === 'picture-points') {
                badge(i + 1, percent(a.x), percent(a.y), true);
                return;
              }
              const shape = a.shape === 'circle' || a.shape === 'polygon' ? a.shape : 'rect';
              let el: SVGElement;
              let centre: [number, number];
              if (shape === 'circle') {
                const [x, y, r] = [percent(a.x), percent(a.y), percent(a.r)];
                el = document.createElementNS(SVG_NS, 'ellipse');
                for (const [k, v] of [
                  ['cx', x],
                  ['cy', y],
                  ['rx', r],
                  ['ry', r * aspect],
                ] as const)
                  el.setAttribute(k, String(v));
                centre = [x, y];
              } else if (shape === 'polygon') {
                const points = (a.points ?? '')
                  .trim()
                  .split(/\s+/)
                  .filter(Boolean)
                  .map((pair) => pair.split(',').map((n) => percent(n)) as [number, number]);
                el = document.createElementNS(SVG_NS, 'polygon');
                el.setAttribute('points', points.map((p) => p.join(',')).join(' '));
                // A loop, not Math.min(...xs): a polygon of any size stays off the call stack.
                const box = { left: 100, top: 100, right: 0, bottom: 0 };
                for (const [x, y] of points) {
                  box.left = Math.min(box.left, x);
                  box.top = Math.min(box.top, y);
                  box.right = Math.max(box.right, x);
                  box.bottom = Math.max(box.bottom, y);
                }
                centre = [(box.left + box.right) / 2, (box.top + box.bottom) / 2];
              } else {
                const [x, y, w, h] = [percent(a.x), percent(a.y), percent(a.width), percent(a.height)];
                el = document.createElementNS(SVG_NS, 'rect');
                for (const [k, v] of [
                  ['x', x],
                  ['y', y],
                  ['width', w],
                  ['height', h],
                ] as const)
                  el.setAttribute(k, String(v));
                centre = [x + w / 2, y + h / 2];
              }
              const dashed = layer.flag !== null && !Object.hasOwn(a, layer.flag);
              el.setAttribute('class', `astl-zone c${(i % 8) + 1}${dashed ? ' astl-zone-dashed' : ''}`);
              svg.append(el);
              badge(i + 1, ...centre, false);
            });
        }
        frame.replaceChildren(...(shown ? [img] : []), svg, ...badges);
        frame.classList.toggle('astl-zones-blank', !shown);
        const alt = attributes.alt?.trim() || undefined;
        const text = pictureText(authoring, alt);
        img.alt = alt ?? text;
        blocked.textContent = `${text} ${authoring.t(EDITOR_NAMESPACE, 'surface.picture.blocked')}`;
        if (shown || src.trim() === '') blocked.remove();
        else dom.append(blocked);
      };
      img.addEventListener('load', () => {
        if (img.naturalHeight === 0) return;
        loaded = img.naturalWidth / img.naturalHeight;
        draw();
      });
      return {
        dom,
        render(attributes, children) {
          last = { attributes, children };
          draw();
          return !dom.hidden;
        },
      };
    },
  };
}

/** Node views must say whether they took an update; this one re-renders for the same node type. */
const updater =
  (type: string, render: (attrs: Record<string, unknown>) => void) =>
  (next: NodeLike): boolean => {
    if (next.type.name !== type) return false;
    render(next.attrs);
    return true;
  };

/**
 * The text an atom shows: its first string attribute (a gap's `answer`), else the text of each child element (a
 * select's options), else its own text (an accepted alternative).
 */
function summary(manifest: ComponentManifest | null, attrs: Record<string, unknown>): string {
  const main = manifest?.attributes.find((a) => a.type === 'string')?.name;
  if (main !== undefined) return (attrs.attributes as Attributes)[main] ?? '';
  // Its help for students is not what it holds: the frame's tags say it, the card edits it. Nor is a rubric.
  const children = (attrs.children as readonly Kept[]).filter(
    (c) => typeof c === 'string' || !(HELP_TAGS.has(c.tag) || c.tag === RUBRIC_TAG),
  );
  const elements = children.filter((c) => typeof c !== 'string');
  return elements.length > 0
    ? elements.map((c) => textOf(c).trim()).join(' | ')
    : children.map(textOf).join('').trim();
}

/** The element children kept as data, as the picture view reads them. */
const placedOf = (children: readonly Kept[]): Placed[] =>
  children.flatMap((c) => (typeof c === 'string' ? [] : [{ tag: c.tag, attributes: c.attributes }]));

/**
 * What a margin note says of the components of `manifests`: the tag of one, and its question (the first text in it) or,
 * for one kept as data, what its chip or its frame shows.
 */
export function componentWords(manifests: readonly ComponentManifest[]): ComponentWords {
  const types = new Map(manifests.map((m) => [nodeName(m.tag), m]));
  return {
    tag: (node) => types.get(node.type.name)?.tag ?? null,
    text(node) {
      if (node.isAtom) return summary(types.get(node.type.name) ?? null, node.attrs);
      const first = node.children.find((child) => child.textContent.trim() !== '');
      return first?.textBetween(0, first.content.size, ' ', '…') ?? '';
    },
  };
}

/** What an inline component's chip says: its answer (`''`: none yet) and how many other answers count too. */
export interface ChipText {
  readonly answer: string;
  readonly more: number;
}

/**
 * A chip's text from its type's editor fields: the text its reference names (`reference`, a drop's word from its
 * bank), else its flagged children (a select's correct options), else its first string attribute (a gap's answer) with
 * its `text-list` children as the others (accepted alternatives).
 */
/**
 * What kind of formula the chip's answer is, as its type's field says (`formula`: a gap's answer by its `type`):
 * `fraction`, `maths` or `chemistry`; null for text.
 */
function formulaKind(
  descriptor: EditorDescriptor | null,
  attributes: Attributes,
  answer: string,
): 'fraction' | 'maths' | 'chemistry' | null {
  for (const field of descriptor?.fields ?? []) {
    if (field.kind !== 'attribute' || field.formula === undefined) continue;
    if ((attributes[field.name] ?? '').trim() !== answer) continue;
    return field.formula.values[attributes[field.formula.by] ?? ''] ?? null;
  }
  return null;
}

export function chipText(
  manifest: ComponentManifest | null,
  descriptor: EditorDescriptor | null,
  attrs: Record<string, unknown>,
  reference: string | null,
): ChipText {
  const fields = descriptor?.fields ?? [];
  const children = (attrs.children as readonly Kept[]).filter((c) => typeof c !== 'string');
  if (reference !== null) return { answer: reference, more: 0 };
  const flag = fields.find((f) => f.kind === 'child-flag');
  if (flag?.kind === 'child-flag') {
    const flagged = children.filter((c) => c.tag === flag.tag && Object.hasOwn(c.attributes, flag.attribute));
    return {
      answer: flagged[0] === undefined ? '' : textOf(flagged[0]).trim(),
      more: Math.max(0, flagged.length - 1),
    };
  }
  const lists = new Set(fields.flatMap((f) => (f.kind === 'text-list' ? [f.tag] : [])));
  return {
    answer: summary(manifest, attrs).trim(),
    more: children.filter((c) => lists.has(c.tag) && textOf(c).trim() !== '').length,
  };
}

const SVG_ICONS = {
  check: 'M4 10.5l4 4 8-9',
  pencil: 'M13.5 3.5l3 3-9 9H4.5v-3zM11.5 5.5l3 3',
  warning: 'M10 3l8 14H2zM10 8v4M10 14.5v.5',
  arrow: 'M3.5 16c.5-6.5 4.5-10 12.5-10M12 2l4 4-4 4',
  add: 'M10 4v12M4 10h12',
  remove: 'M5 5l10 10M15 5L5 15',
};

/** A 20 by 20 line icon, hidden from assistive technology. */
function lineIcon(name: keyof typeof SVG_ICONS, className: string): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 20 20');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  svg.setAttribute('class', className);
  const path = svg.appendChild(document.createElementNS(SVG_NS, 'path'));
  path.setAttribute('d', SVG_ICONS[name]);
  return svg;
}

/** A child of a component that is not drawn as a node of its own: a picture's zone or pin, a rubric. */
const isUnseen = (node: PMNode): boolean => node.isAtom && !NodeSelection.isSelectable(node);

/** Whether an unseen child is next to the cursor, at the end (1) or the start (-1) of the text it is in. */
function unseenBeside({ selection }: EditorState, side: 1 | -1): boolean {
  const { $from } = selection;
  if (!selection.empty || $from.depth < 2) return false;
  if ($from.parentOffset !== (side === 1 ? $from.parent.content.size : 0)) return false;
  const beside = $from.node(-1).maybeChild($from.index(-1) + side);
  return beside !== null && isUnseen(beside);
}

/** The decoration spec key a chip reads the text of its reference from (`referencesExtension`). */
const REFERENCE = 'astlReference';

/** A chip's reference text among a node view's decorations, or null. */
const referenceIn = (decorations: readonly { spec: Record<string, unknown> }[]): string | null => {
  for (const decoration of decorations) {
    const text = decoration.spec[REFERENCE];
    if (typeof text === 'string') return text;
  }
  return null;
};

/** The rubric of an open answer (`<astl-rubric>`), in the block of its question. */
const RUBRIC = nodeName(RUBRIC_TAG);

/**
 * An element kept whole as data: a component (inline, shown as a chip such as "[grey]"; or a block, framed and
 * labelled, with its picture when it has picture fields) or a text child of a rich block (a chip on its own line,
 * allowed only where its block allows it). A zone or a pin, which its block's picture shows, and a rubric, which the
 * card shows, are not drawn (`isUnseen`): nothing on the surface selects them, and no key takes them away. `called` is
 * the name of a child that has no text, by its attributes.
 */
function atomNode(
  tag: string,
  manifest: ComponentManifest | null,
  label: string,
  place: 'inline' | 'block' | 'child' | 'zone' | 'rubric',
  pictures?: PictureView,
  authoring?: Authoring,
  called?: (attributes: Attributes) => string,
): Node {
  const name = nodeName(tag);
  const inline = place !== 'block';
  const descriptor = authoring?.descriptor(tag) ?? null;
  const t = (key: string, params?: MessageParams) => authoring?.t(EDITOR_NAMESPACE, key, params) ?? key;
  return Node.create({
    name,
    ...(place === 'inline' ? { group: place } : place === 'block' ? { group: `block ${QUESTION}` } : {}),
    inline: place === 'inline',
    atom: true,
    selectable: place !== 'zone' && place !== 'rubric',
    // Only an author writes a rubric: ProseMirror never makes one to fill a question.
    addAttributes: () => (place === 'rubric' ? { ...keptAttributes, ...authoredAttributes } : keptAttributes),
    parseHTML: () => [{ tag }],
    renderHTML: ({ node }) => [
      tag,
      { ...node.attrs.attributes },
      ...(node.attrs.children as readonly Kept[]).map(spec),
    ],
    addNodeView:
      () =>
      ({ node, decorations, getPos, editor }) => {
        if (place === 'zone' || place === 'rubric') {
          const dom = document.createElement('div');
          dom.hidden = true;
          return { dom, update: (next: NodeLike) => next.type.name === name };
        }
        if (place === 'inline') {
          // A component in text: a chip with an icon, its answer and how many others count, or "no answer" (dashed);
          // one never graded (a scratch field) says so, with no answer to miss.
          const dom = document.createElement('span');
          dom.className = 'astl-chip';
          const paint = painter(dom, tag);
          const render = (attrs: Record<string, unknown>, reference: string | null) => {
            paint(attrs.attributes as Attributes);
            const ungraded = manifest !== null && isUngradedElement(manifest, attrs.attributes as Attributes);
            const { answer, more } = ungraded
              ? { answer: '', more: 0 }
              : chipText(manifest, descriptor, attrs, reference);
            const empty = answer === '' && !ungraded;
            dom.replaceChildren(
              lineIcon(ungraded ? 'pencil' : empty ? 'warning' : 'check', 'astl-chip-icon'),
            );
            const text = dom.appendChild(document.createElement('span'));
            text.className = 'astl-chip-answer';
            text.textContent = ungraded
              ? t('surface.chip.ungraded')
              : empty
                ? t('surface.chip.empty')
                : answer;
            // A fraction or a formula as students see it, where the answer reads as one.
            const kind =
              answer === '' ? null : formulaKind(descriptor, attrs.attributes as Attributes, answer);
            if (kind !== null) {
              const comma = editor.view.dom.getAttribute('lang')?.split('-')[0]?.toLowerCase() === 'pl';
              const drawn = drawAnswer(answer, kind === 'chemistry' ? 'chemistry' : 'maths', comma);
              if (drawn !== null) {
                text.replaceChildren(drawn);
                text.dataset.formula = kind;
              }
            }
            if (more > 0) {
              const badge = dom.appendChild(document.createElement('span'));
              badge.className = 'astl-chip-more';
              badge.textContent = t('surface.chip.more', { n: more });
            }
            dom.toggleAttribute('data-empty', empty);
            dom.toggleAttribute('data-ungraded', ungraded);
            dom.title = t('label.text', { label, text: text.textContent });
          };
          render(node.attrs, referenceIn(decorations));
          return {
            dom,
            update: (next: NodeLike, nextDecorations: readonly { spec: Record<string, unknown> }[]) => {
              if (next.type.name !== name) return false;
              render(next.attrs, referenceIn(nextDecorations));
              return true;
            },
          };
        }
        if (inline) {
          // A text child of a block sits on its own line.
          const dom = document.createElement('div');
          dom.className = 'astl-chip';
          const paint = painter(dom, tag);
          const render = (attrs: Record<string, unknown>) => {
            const attributes = attrs.attributes as Attributes;
            paint(attributes);
            dom.textContent = `[${summary(manifest, attrs) || called?.(attributes) || '?'}]`;
          };
          render(node.attrs);
          return { dom, update: updater(name, render) };
        }
        // A block component kept as data: its picture, or a summary of what it holds; the frame's tab names it.
        const dom = document.createElement('div');
        dom.className = 'astl-block astl-atom';
        const picture = pictures?.layers(tag).length ? pictures.create(tag) : null;
        if (picture !== null) dom.append(picture.dom);
        const body = dom.appendChild(document.createElement('div'));
        body.className = 'astl-atom-summary';
        // Its help for students is not drawn: the frame's tags say what it has, the card edits it.
        // Inside the frame, not on it: an author's border must not hide what the frame says.
        const paint = placedPainter(body, tag);
        const showPlace = authoring === undefined ? null : componentPlacing(authoring, dom, editor, getPos);
        const render = (attrs: Record<string, unknown>) => {
          paint(attrs.attributes as Attributes);
          showPlace?.((attrs.attributes as Attributes).style);
          // The picture shows the zones and pins; a summary of them would only repeat them.
          body.hidden =
            picture?.render(attrs.attributes as Attributes, placedOf(attrs.children as readonly Kept[])) ??
            false;
          body.textContent = body.hidden ? '' : summary(manifest, attrs);
        };
        render(node.attrs);
        return {
          dom,
          update: updater(name, render),
          stopEvent: (event) => (event.target as Element).closest?.('.astl-picture-handle') != null,
          ignoreMutation: () => true,
        };
      },
  });
}

/** The rich blocks a data cell may hold around its question. */
const CELL_BLOCKS = `(paragraph | heading | bulletList | orderedList | blockquote | ${RULE})`;
const CELL_BLOCK_TAGS: ReadonlySet<string> = new Set([
  'p',
  'h2',
  'h3',
  'h4',
  'ul',
  'ol',
  'blockquote',
  RULE_TAG,
]);

/**
 * Whether a table's cell or a diagram's box holds a block (one of `blockTags`, or of rich text), in what another page
 * wraps it in or in a margin note out of place too: its loose text then goes in a paragraph.
 */
const holdsBlocks = (el: Element, blockTags: ReadonlySet<string>): boolean =>
  [...el.children].some(
    (child) =>
      blockTags.has(child.localName) ||
      CELL_BLOCK_TAGS.has(child.localName) ||
      ((child.localName === NOTE_TAG || !child.localName.includes('-')) && holdsBlocks(child, blockTags)),
  );

/**
 * What the surface shows of the attributes of an element of the page it draws under its own tag: an id, there for a
 * margin note (`notes.ts`), is no id of the host's page.
 */
const shownAttributes = ({ attrs }: PMNode): Attributes => {
  const { id, ...attributes } = attrs.attributes as Attributes;
  return id === undefined ? attributes : { ...attributes, [BORROWED_ID]: id };
};

/** What a rich block (`content: 'flow'`) holds: the blocks of the content format, never a component. */
const FLOW_NODES: readonly string[] = [
  'paragraph',
  'heading',
  'bulletList',
  'orderedList',
  'blockquote',
  RULE,
  'astlFigure',
  TABLE,
];
const FLOW = `(${FLOW_NODES.join(' | ')})+`;

/** Costs a question's hint offers, as written in `cost` ('0': free, no attribute); a cost besides them stays. */
const COSTS: readonly string[] = ['0', '0.1', '0.25', '0.5'];

/** Fills a select of a help box with `values`, each named by `label`, and picks `value`. */
function choose(
  select: HTMLSelectElement,
  values: readonly string[],
  value: string,
  label: (value: string) => string,
): void {
  select.replaceChildren(
    ...values.map((v) => {
      const option = document.createElement('option');
      option.value = v;
      option.textContent = label(v);
      return option;
    }),
  );
  select.value = value;
}

/**
 * Whether help in `parent` is the page's or a task's, not a question's: directly on a page or a reference sheet, in a
 * column, in a task, or in a document without pages.
 */
const pageLevel = (parent: PMNode, doc: PMNode): boolean =>
  parent === doc ||
  parent.type.name === PAGE ||
  parent.type.name === SHEET ||
  parent.type.name === LAYOUT_COLUMN ||
  parent.type.name === TASK;

/**
 * The graded questions of the task that holds `pos`, else of its page (or of the document without pages): position,
 * node, tag.
 */
function pageQuestions(
  doc: PMNode,
  pos: number,
  graded: ReadonlyMap<string, string>,
): { readonly pos: number; readonly node: PMNode; readonly tag: string }[] {
  const $pos = doc.resolve(pos);
  let depth = 0;
  for (let d = $pos.depth; d > 0; d--) {
    const name = $pos.node(d).type.name;
    if (name === TASK || ((name === PAGE || name === SHEET) && depth === 0)) {
      depth = d;
      if (name === TASK) break;
    }
  }
  const page = $pos.node(depth);
  const base = depth === 0 ? 0 : $pos.before(depth) + 1;
  const found: { pos: number; node: PMNode; tag: string }[] = [];
  page.descendants((node, offset) => {
    const tag = graded.get(node.type.name);
    if (tag === undefined) return true;
    found.push({ pos: base + offset, node, tag });
    return false;
  });
  return found;
}

/** Whether a question has an explanation already: a child box of a block, kept data of an atom. */
const explained = (node: PMNode): boolean =>
  node.isAtom
    ? ((node.attrs.children as readonly Kept[] | undefined) ?? []).some(
        (c) => typeof c !== 'string' && c.tag === EXPLANATION_TAG,
      )
    : node.children.some((c) => c.type.name === nodeName(EXPLANATION_TAG));

/**
 * Moves the help box at `pos` (on the page) into the question at `target`, after its other help, in one undo step. A
 * block takes the box as it is; an atom (a field in a line of text) keeps it as data, its paragraphs joined by line
 * breaks, as an inline component's help holds them. A page or a column the box leaves empty keeps an empty paragraph.
 */
function moveHelpIn(editor: Editor, pos: number, target: number, change: SurfaceChange): boolean {
  const { state } = editor;
  const box = state.doc.nodeAt(pos);
  const owner = state.doc.nodeAt(target);
  const paragraph = state.schema.nodes.paragraph;
  if (box === null || owner === null || paragraph === undefined) return false;
  const tr = closeHistory(state.tr);
  if (owner.isAtom) {
    const dom = DOMSerializer.fromSchema(state.schema).serializeNode(box, { document: inert }) as Element;
    const inline = inert.createElement(dom.localName);
    for (const attribute of [...dom.attributes]) inline.setAttribute(attribute.name, attribute.value);
    [...dom.children].forEach((block, i) => {
      if (i > 0) inline.append(inert.createElement('br'));
      if (block.localName === 'p') inline.append(...block.childNodes);
      // A figure is its picture and its caption's words: what a drawn one holds is its drawing, or its notes.
      else if (block.localName === FIGURE_TAG) {
        [...block.children].forEach((part, j) => {
          if (j > 0) inline.append(' ');
          inline.append(...(part.localName === CAPTION_TAG ? part.childNodes : [part]));
        });
      } else inline.append(block.textContent ?? '');
    });
    tr.setNodeAttribute(target, 'children', [
      ...((owner.attrs.children as readonly Kept[] | undefined) ?? []),
      ...keep(inline),
    ]);
  } else {
    if (!owner.canReplace(owner.childCount, owner.childCount, Fragment.from(box))) return false;
    tr.insert(target + owner.nodeSize - 1, box);
  }
  const from = tr.mapping.map(pos);
  if (contentCount(tr.doc.resolve(from).parent) === 1)
    tr.replaceWith(from, from + box.nodeSize, paragraph.create());
  else tr.delete(from, from + box.nodeSize);
  editor.view.dispatch(tr.setMeta(PAGE_CHANGE, change).scrollIntoView());
  return true;
}

/**
 * Takes the help box at `pos` away in one undo step; a page or a column it leaves empty keeps an empty paragraph, with
 * the cursor when the box had it.
 */
function removeHelp(editor: Editor, pos: number): void {
  const { state } = editor;
  const box = state.doc.nodeAt(pos);
  const paragraph = state.schema.nodes.paragraph;
  if (box === null || paragraph === undefined) return;
  const end = pos + box.nodeSize;
  const { selection } = state;
  const tr = closeHistory(state.tr);
  if (contentCount(state.doc.resolve(pos).parent) === 1) {
    tr.replaceWith(pos, end, paragraph.create());
    if (selection.from > pos && selection.to < end) tr.setSelection(TextSelection.create(tr.doc, pos + 1));
  } else tr.delete(pos, end);
  editor.view.dispatch(tr.scrollIntoView());
}

/** "Remove" at the end of a box's head: a cross, named by what it takes away. */
function removeButton(editor: Editor, name: string, press: () => void): HTMLButtonElement {
  const remove = document.createElement('button');
  remove.type = 'button';
  remove.className = 'astl-help-remove';
  remove.append(lineIcon('remove', 'astl-icon'));
  remove.setAttribute('aria-label', name);
  remove.title = name;
  remove.addEventListener('click', press);
  remove.addEventListener('keydown', (event) => historyKey(editor.view, event));
  return remove;
}

function helpNode(tag: string, authoring?: Authoring): Node {
  const name = nodeName(tag);
  const t = (key: string, params?: MessageParams) => authoring?.t(EDITOR_NAMESPACE, key, params) ?? key;
  /** Node names of the graded component types, to their tags: the questions page help can move into. */
  const manifests = new Map((authoring?.engine.manifests ?? []).map((m) => [m.tag, m]));
  /** An element of a graded type that is never graded (an opinion, a scratch field) takes no help. */
  const asked = (question: { readonly node: PMNode; readonly tag: string }): boolean => {
    const manifest = manifests.get(question.tag);
    return (
      manifest === undefined || !isUngradedElement(manifest, question.node.attrs.attributes as Attributes)
    );
  };
  const graded = new Map(
    (authoring?.engine.manifests ?? []).flatMap((m) => (m.graded ? [[nodeName(m.tag), m.tag] as const] : [])),
  );
  const nameOf = (question: { readonly node: PMNode; readonly tag: string }) => {
    const descriptor = authoring?.descriptor(question.tag);
    const label = descriptor ? authoring?.t(descriptor.manifest.messages, descriptor.label) : undefined;
    const id = (question.node.attrs.attributes as Attributes).id ?? '';
    return t('surface.moveTarget', { name: label && label !== descriptor?.label ? label : question.tag, id });
  };
  return Node.create({
    name,
    group: HELP,
    content: FLOW,
    defining: true,
    isolating: true,
    selectable: false,
    addAttributes: () => sourceAttributes,
    parseHTML: () => [{ tag }],
    renderHTML: ({ node }) => [tag, { ...node.attrs.attributes }, 0],
    addKeyboardShortcuts() {
      // Isolating keeps Backspace and Delete in the box; in an empty box (one empty line) they take it away.
      const removeEmpty = ({ editor }: { editor: Editor }) => {
        const { selection } = editor.state;
        const { $from } = selection;
        if (!selection.empty || $from.depth < 2) return false;
        const box = $from.node(-1);
        const line = box.firstChild;
        if (box.type.name !== name || box.childCount !== 1 || !line?.isTextblock || line.content.size > 0)
          return false;
        removeHelp(editor, $from.before(-1));
        return true;
      };
      return { Backspace: removeEmpty, Delete: removeEmpty };
    },
    addNodeView:
      () =>
      ({ node, editor, getPos }) => {
        const dom = document.createElement('div');
        dom.className = 'astl-help-box';
        dom.dataset.help = tag;
        const head = dom.appendChild(document.createElement('div'));
        head.className = 'astl-help-head';
        head.contentEditable = 'false';
        if (authoring !== undefined) {
          head.lang = authoring.locale;
          head.dir = directionOf(authoring.locale);
        }
        // What the box is; its select says the cost or the verdict (a kept box, without one, says them in its label).
        const label = head.appendChild(document.createElement('span'));
        label.textContent = t(
          tag === HINT_TAG
            ? 'insert.hint'
            : tag === EXPLANATION_TAG
              ? 'insert.explanation'
              : 'insert.feedback',
        );
        const select = tag === EXPLANATION_TAG ? null : head.appendChild(document.createElement('select'));
        const values = tag === HINT_TAG ? COSTS : FEEDBACK_VARIANTS;
        select?.setAttribute('aria-label', t(tag === HINT_TAG ? 'help.costLabel' : 'help.whenLabel'));
        // How much a hint matters, on a page too, where its cost is none.
        const importance = tag === HINT_TAG ? head.appendChild(document.createElement('select')) : null;
        importance?.classList.add('astl-help-importance');
        importance?.setAttribute('aria-label', t('help.importanceLabel'));
        // A page's hint is free: no cost to pick. One with a cost (an older source) says so, with "Make it free".
        const notice = tag === HINT_TAG ? head.appendChild(document.createElement('span')) : null;
        const free = tag === HINT_TAG ? head.appendChild(document.createElement('button')) : null;
        if (notice !== null && free !== null) {
          notice.className = 'astl-help-notice';
          free.type = 'button';
          free.className = 'astl-help-free';
          free.textContent = t('surface.hintMakeFree');
          free.addEventListener('click', () => {
            const pos = getPos();
            const current = typeof pos === 'number' ? editor.state.doc.nodeAt(pos) : null;
            if (current === null || typeof pos !== 'number') return;
            const { cost: _, ...rest } = current.attrs.attributes as Attributes;
            editor.view.dispatch(editor.state.tr.setNodeAttribute(pos, 'attributes', rest));
            editor.view.focus();
          });
        }
        // A hint or the explanation on the page can go into one of its questions.
        const move = tag === FEEDBACK_TAG ? null : head.appendChild(document.createElement('select'));
        move?.classList.add('astl-help-move');
        const questions = () => {
          const pos = getPos();
          return typeof pos === 'number' ? pageQuestions(editor.state.doc, pos, graded).filter(asked) : [];
        };
        // Filled with the box, and again when it is about to be used: the page's questions change while the box stays.
        const fill = () => {
          if (move === null) return;
          const first = Object.assign(document.createElement('option'), {
            value: '',
            textContent: t('surface.moveTo'),
          });
          const found = questions();
          const none = Object.assign(document.createElement('option'), {
            value: '',
            disabled: true,
            textContent: t('surface.moveNone'),
          });
          move.replaceChildren(
            first,
            ...(found.length === 0 ? [none] : []),
            ...found.map((q) => {
              const option = document.createElement('option');
              option.value = String(q.pos);
              // A question has one explanation at most: one that has it already is not a place for another.
              const full = tag === EXPLANATION_TAG && explained(q.node);
              option.textContent = full ? t('surface.moveTargetFull', { name: nameOf(q) }) : nameOf(q);
              option.disabled = full;
              return option;
            }),
          );
          move.value = '';
        };
        move?.setAttribute('aria-label', t('surface.moveLabel', { kind: tag.replace(/^astl-/, '') }));
        move?.addEventListener('focus', fill);
        move?.addEventListener('pointerdown', fill);
        move?.addEventListener('change', () => {
          const pos = getPos();
          const target = move.value === '' ? null : Number(move.value);
          const owner = target === null ? null : editor.state.doc.nodeAt(target);
          const question = owner === null ? undefined : graded.get(owner.type.name);
          if (typeof pos !== 'number' || target === null || owner === null || question === undefined) return;
          const change = { key: 'surface.moved', params: { name: nameOf({ node: owner, tag: question }) } };
          if (moveHelpIn(editor, pos, target, change)) editor.view.focus();
        });
        /** Writes an attribute of the box, or takes it away where the value is what it means without one. */
        const write = (name: string, value: string, none: string | null) => {
          const pos = getPos();
          const current = typeof pos === 'number' ? editor.state.doc.nodeAt(pos) : null;
          if (current === null || typeof pos !== 'number') return;
          const attributes: Attributes = { ...(current.attrs.attributes as Attributes) };
          if (value === none) delete attributes[name];
          else attributes[name] = value;
          editor.view.dispatch(editor.state.tr.setNodeAttribute(pos, 'attributes', attributes));
        };
        select?.addEventListener('change', () =>
          tag === HINT_TAG ? write('cost', select.value, '0') : write('when', select.value, null),
        );
        importance?.addEventListener('change', () =>
          write('importance', importance.value, HINT_IMPORTANCES[0]),
        );
        // A box the menu added empty has no other way out.
        head.append(
          removeButton(editor, t('surface.helpRemove', { kind: tag.replace(/^astl-/, '') }), () => {
            const pos = getPos();
            if (typeof pos !== 'number') return;
            removeHelp(editor, pos);
            editor.view.focus();
          }),
        );
        const content = dom.appendChild(document.createElement('div'));
        content.className = 'astl-help-content';
        let shown = node.attrs;
        const render = (attrs: Record<string, unknown>) => {
          shown = attrs;
          const attributes = attrs.attributes as Attributes;
          // Where the box is: unknown while the view that creates it is still being built (then said again below).
          let onPage = false;
          try {
            const pos = getPos();
            const parent = typeof pos === 'number' ? editor.state.doc.resolve(pos).parent : null;
            onPage = parent !== null && pageLevel(parent, editor.state.doc);
          } catch {
            onPage = false;
          }
          if (move !== null) {
            move.hidden = !onPage;
            if (onPage) fill();
          }
          const cost = attributes.cost ?? '0';
          if (notice !== null && free !== null) {
            const costly = onPage && Number(cost) !== 0;
            notice.hidden = !costly;
            free.hidden = !costly;
            notice.textContent = costly
              ? t('surface.hintPageCost', { percent: Math.round(Number(cost) * 100) })
              : '';
          }
          if (importance !== null) {
            const level = attributes.importance ?? HINT_IMPORTANCES[0];
            const known: readonly string[] = HINT_IMPORTANCES;
            choose(importance, known.includes(level) ? known : [...known, level], level, (v) =>
              known.includes(v) ? t(`help.importance.${v}`) : v,
            );
          }
          if (select === null) return;
          select.hidden = tag === HINT_TAG && onPage;
          const value =
            (tag === HINT_TAG ? attributes.cost : attributes.when) ?? (tag === HINT_TAG ? '0' : '');
          const options = values.includes(value)
            ? values
            : tag === HINT_TAG
              ? [...values, value].sort((a, b) => Number(a) - Number(b))
              : [...values, value];
          choose(select, options, value, (v) => {
            if (tag !== HINT_TAG) return t(`help.when.${v}`);
            if (v === '0') return t('help.costFree');
            return Number.isFinite(Number(v)) ? `-${Math.round(Number(v) * 100)}%` : v;
          });
        };
        render(node.attrs);
        // Once the view that creates the box is built, its place is known.
        queueMicrotask(() => render(shown));
        return {
          dom,
          contentDOM: content,
          update: (next: NodeLike) => {
            if (next.type.name !== name) return false;
            render(next.attrs);
            return true;
          },
          stopEvent: (event) => head.contains(event.target as globalThis.Node),
          ignoreMutation: (mutation) => head.contains(mutation.target),
        };
      },
  });
}

/** The nodes of the help for students. */
export function helpNodes(authoring?: Authoring): Node[] {
  return [HINT_TAG, EXPLANATION_TAG, FEEDBACK_TAG].map((tag) => helpNode(tag, authoring));
}

/**
 * Advice by score: a box where a page's help stands (`HELP`), of bands of scores. Its head says whose points they are;
 * under it a bar shows the bands from 0 to 100%, in the colours beside their texts; then comes each band, with where it
 * begins and ends, its text to write in place and "Remove"; last "Add a band", and the scores that are in two bands or in
 * none, said as soon as they are, in the words of the issues.
 */
export function scoreBandsNodes(authoring?: Authoring): Node[] {
  const t = (key: string, params?: MessageParams) => authoring?.t(EDITOR_NAMESPACE, key, params) ?? key;
  /** A part of a box that is the editor's, not the document's: in its language, never written in. */
  const chrome = (parent: HTMLElement, className: string): HTMLElement => {
    const dom = parent.appendChild(document.createElement('div'));
    dom.className = className;
    dom.contentEditable = 'false';
    if (authoring !== undefined) {
      dom.lang = authoring.locale;
      dom.dir = directionOf(authoring.locale);
    }
    return dom;
  };
  const bands = Node.create({
    name: SCORE_BANDS,
    group: HELP,
    content: `${SCORE_BAND}+`,
    defining: true,
    isolating: true,
    selectable: false,
    addAttributes: () => sourceAttributes,
    parseHTML: () => [{ tag: SCORE_BANDS_TAG }],
    renderHTML: ({ node }) => [SCORE_BANDS_TAG, { ...node.attrs.attributes }, 0],
    addNodeView:
      () =>
      ({ node, editor, getPos }) => {
        /** The box as the document has it now, for a command: null once it is gone. */
        const current = (): { readonly pos: number; readonly node: PMNode } | null => {
          const pos = getPos();
          const found = typeof pos === 'number' ? editor.state.doc.nodeAt(pos) : null;
          return typeof pos === 'number' && found?.type.name === SCORE_BANDS ? { pos, node: found } : null;
        };
        const dom = document.createElement('div');
        dom.className = 'astl-help-box astl-bands';
        dom.dataset.help = SCORE_BANDS_TAG;
        const head = chrome(dom, 'astl-help-head');
        head.appendChild(document.createElement('span')).textContent = t('insert.scoreBands');
        const score = head.appendChild(document.createElement('select'));
        score.setAttribute('aria-label', t('surface.bands.score'));
        score.addEventListener('change', () => {
          const at = current();
          if (at === null) return;
          const { score: _, ...rest } = at.node.attrs.attributes as Attributes;
          const attributes = score.value === SCORE_BANDS_SCOPES[0] ? rest : { ...rest, score: score.value };
          editor.view.dispatch(editor.state.tr.setNodeAttribute(at.pos, 'attributes', attributes));
        });
        head.append(
          removeButton(editor, t('surface.helpRemove', { kind: 'advice' }), () => {
            const at = current();
            if (at === null) return;
            removeHelp(editor, at.pos);
            editor.view.focus();
          }),
        );
        // What the fields under it say, for the eye alone.
        const scale = chrome(dom, 'astl-bands-scale');
        scale.setAttribute('aria-hidden', 'true');
        const bar = scale.appendChild(document.createElement('div'));
        bar.className = 'astl-bands-bar';
        const marks = scale.appendChild(document.createElement('div'));
        marks.className = 'astl-bands-marks';
        const content = dom.appendChild(document.createElement('div'));
        const foot = chrome(dom, 'astl-block-add');
        const add = foot.appendChild(document.createElement('button'));
        add.type = 'button';
        add.append(lineIcon('add', 'astl-icon'), t('surface.bands.add'));
        add.addEventListener('click', () => {
          const at = current();
          const tr = closeHistory(editor.state.tr);
          if (at === null || !addBandIn(tr, at.node, at.pos)) return;
          editor.view.dispatch(tr.scrollIntoView());
          editor.view.focus();
        });
        add.addEventListener('keydown', (event) => historyKey(editor.view, event));
        const notes = chrome(dom, 'astl-bands-notes');
        notes.setAttribute('role', 'status');
        /** Something on the scale from `min` to `end` percent of its width (through the CSSOM, for a strict CSP). */
        const placed = (parent: HTMLElement, min: number, end: number): HTMLElement => {
          const part = parent.appendChild(document.createElement('span'));
          part.style.setProperty('inset-inline-start', `${min}%`);
          part.style.setProperty('inline-size', `${end - min}%`);
          return part;
        };
        let said = '';
        const render = (box: PMNode) => {
          const written = (box.attrs.attributes as Attributes).score ?? SCORE_BANDS_SCOPES[0];
          const known: readonly string[] = SCORE_BANDS_SCOPES;
          choose(score, known.includes(written) ? known : [...known, written], written, (v) =>
            known.includes(v) ? t(`surface.bands.score.${v}`) : v,
          );
          bar.replaceChildren();
          marks.replaceChildren();
          const ranges: ScoreBand[] = [];
          for (const { range, color } of bandsOf(box, 0)) {
            if (range === null) continue;
            ranges.push(range);
            placed(bar, range.min, range.max === 100 ? 100 : range.max + 1).dataset.band = String(color);
          }
          // A mark at each end and where a band begins, but for one that would stand on another: the fields say every
          // number. One with room for it on a wide surface alone is `data-near`, for the style.
          const mark = (at: number, near = false) => {
            const dom = placed(marks, at, at);
            dom.textContent = `${at}%`;
            dom.toggleAttribute('data-near', near);
          };
          mark(0);
          let last = 0;
          for (const at of ranges.map(({ min }) => min).sort((a, b) => a - b)) {
            if (at - last < 9 || at > 88) continue;
            mark(at, at - last < 16 || at > 78);
            last = at;
          }
          mark(100);
          const { overlaps, gaps } = scoreBandFaults(ranges);
          const fault = (severity: Severity, code: string) => (range: ScoreBand) => {
            const params = { ...range, one: range.min === range.max ? 'yes' : 'no' };
            const at = { page: null, element: null, tag: SCORE_BANDS_TAG, path: '' };
            const issue = { namespace: ENGINE_NAMESPACE, code, severity, params, at };
            return [severity, authoring?.describe(issue) ?? code] as const;
          };
          const faults = [
            ...overlaps.map(fault('error', EngineIssue.SCORE_BANDS_OVERLAP)),
            // Not while the scores of a band are not known: they may be the ones that lack.
            ...(ranges.length < box.childCount ? [] : gaps).map(
              fault('warning', EngineIssue.SCORE_BANDS_GAP),
            ),
          ];
          // Said again only when it changes: the status is read out.
          if (JSON.stringify(faults) === said) return;
          said = JSON.stringify(faults);
          notes.replaceChildren(
            ...faults.map(([severity, text]) => noteDom(severity, t(`severity.${severity}`), text)),
          );
        };
        render(node);
        const own = (target: EventTarget | globalThis.Node | null) =>
          [head, scale, foot, notes].some((part) => part.contains(target as globalThis.Node | null));
        return {
          dom,
          contentDOM: content,
          update: (next) => {
            if (next.type.name !== SCORE_BANDS) return false;
            render(next);
            return true;
          },
          stopEvent: (event) => own(event.target),
          ignoreMutation: (mutation) => own(mutation.target),
        };
      },
  });
  const band = Node.create({
    name: SCORE_BAND,
    content: FLOW,
    defining: true,
    isolating: true,
    selectable: false,
    addAttributes: () => sourceAttributes,
    parseHTML: () => [{ tag: SCORE_BAND_TAG }],
    renderHTML: ({ node }) => [SCORE_BAND_TAG, { ...node.attrs.attributes }, 0],
    addKeyboardShortcuts() {
      // As in an empty help box: Backspace and Delete take an empty band away, the only one with its box.
      const removeEmpty =
        (back: boolean) =>
        ({ editor }: { editor: Editor }) => {
          const { empty, $from } = editor.state.selection;
          if (!empty || $from.depth < 3 || $from.node(-1).type.name !== SCORE_BAND) return false;
          const node = $from.node(-1);
          if (node.childCount !== 1 || !$from.parent.isTextblock || $from.parent.content.size > 0)
            return false;
          const tr = closeHistory(editor.state.tr);
          if (removeBandIn(tr, $from.node(-2), { pos: $from.before(-1), node }, back))
            editor.view.dispatch(tr.scrollIntoView());
          else removeHelp(editor, $from.before(-2));
          return true;
        };
      return { Backspace: removeEmpty(true), Delete: removeEmpty(false) };
    },
    addNodeView:
      () =>
      ({ node, editor, getPos }) => {
        const dom = document.createElement('div');
        dom.className = 'astl-band';
        const head = chrome(dom, 'astl-help-head');
        const field = (name: 'min' | 'max') => {
          const label = head.appendChild(document.createElement('label'));
          label.append(t(`surface.bands.${name}`));
          const input = label.appendChild(document.createElement('input'));
          Object.assign(input, { type: 'number', min: '0', max: '100', step: '1' });
          input.setAttribute('aria-label', t(`surface.bands.${name}Label`));
          // Written once it is whole, as the card's number fields: the 5 of a 50 is a band of its own.
          input.addEventListener('change', () => {
            const pos = getPos();
            const current = typeof pos === 'number' ? editor.state.doc.nodeAt(pos) : null;
            if (current === null || typeof pos !== 'number') return;
            const percent = Math.min(100, Math.max(0, Math.round(input.valueAsNumber)));
            const tr = closeHistory(editor.state.tr);
            setRangeIn(tr, { pos, node: current }, { [name]: Number.isNaN(percent) ? '' : String(percent) });
            editor.view.dispatch(tr);
            // The number as the document has it, where it did not change with this: 120 is 100 already.
            render(editor.state.doc.nodeAt(pos)?.attrs ?? current.attrs);
          });
          // A number half typed has the field's own undo; with none, undo is the document's.
          input.addEventListener('keydown', (event) => {
            if (input.value === input.defaultValue) historyKey(editor.view, event);
          });
          return input;
        };
        const min = field('min');
        const max = field('max');
        (max.parentElement as HTMLElement).append('%');
        head.append(
          removeButton(editor, t('surface.bands.remove'), () => {
            const pos = getPos();
            if (typeof pos !== 'number') return;
            const $pos = editor.state.doc.resolve(pos);
            const tr = closeHistory(editor.state.tr);
            if ($pos.nodeAfter === null || !removeBandIn(tr, $pos.parent, { pos, node: $pos.nodeAfter }))
              return;
            editor.view.dispatch(tr);
            editor.view.focus();
          }),
        );
        const content = dom.appendChild(document.createElement('div'));
        content.className = 'astl-help-content';
        head.setAttribute('role', 'group');
        const render = (attrs: Record<string, unknown>) => {
          const written = { min: '0', max: '100', ...(attrs.attributes as Attributes) };
          for (const [input, value] of [[min, written.min] as const, [max, written.max] as const]) {
            input.value = value;
            input.defaultValue = input.value;
          }
          // Which of the bands its controls are of, for a screen reader.
          head.setAttribute('aria-label', t('surface.bands.band', { min: written.min, max: written.max }));
        };
        render(node.attrs);
        return {
          dom,
          contentDOM: content,
          update: (next: NodeLike) => {
            if (next.type.name !== SCORE_BAND) return false;
            render(next.attrs);
            return true;
          },
          stopEvent: (event) => head.contains(event.target as globalThis.Node),
          ignoreMutation: (mutation) => head.contains(mutation.target),
        };
      },
  });
  return [bands, band];
}

/** Each band's colour, for the stripe beside its text (`data-band`), and whether it is the only one (`data-only`). */
const scoreBandsExtension: Extension = (() => {
  const decorate = (doc: PMNode): DecorationSet => {
    const decorations: Decoration[] = [];
    doc.descendants((box, pos) => {
      if (box.type.name !== SCORE_BANDS) return !box.isTextblock && !box.isAtom;
      for (const { pos: at, node, color } of bandsOf(box, pos)) {
        const only: Record<string, string> = box.childCount === 1 ? { 'data-only': '' } : {};
        decorations.push(Decoration.node(at, at + node.nodeSize, { 'data-band': String(color), ...only }));
      }
      return false;
    });
    return DecorationSet.create(doc, decorations);
  };
  const key = new PluginKey<DecorationSet>('astlScoreBands');
  return Extension.create({
    name: 'astlScoreBandsMarks',
    addProseMirrorPlugins: () => [
      new Plugin<DecorationSet>({
        key,
        state: {
          init: (_, state) => decorate(state.doc),
          apply: (tr, previous) => (tr.docChanged ? decorate(tr.doc) : previous),
        },
        props: { decorations: (state) => key.getState(state) },
      }),
    ],
  });
})();

/**
 * An empty help box's line says what to write there ("Write the hint..."), and so does an empty band's: the box keeps
 * one empty paragraph to type in, and a decoration marks it (`astl-help-empty`, the text in `data-placeholder`, which
 * the surface's style shows).
 */
function helpPlaceholderExtension(authoring: Authoring): Extension {
  const kinds = new Map([
    ...[HINT_TAG, EXPLANATION_TAG, FEEDBACK_TAG].map(
      (tag) => [nodeName(tag), tag.replace(/^astl-/, '')] as const,
    ),
    [SCORE_BAND, 'advice'] as const,
  ]);
  const decorate = (doc: PMNode): DecorationSet => {
    const decorations: Decoration[] = [];
    doc.descendants((node, pos) => {
      const kind = kinds.get(node.type.name);
      if (kind === undefined) return !node.isTextblock;
      const line = node.firstChild;
      if (node.childCount === 1 && line !== null && line.isTextblock && line.content.size === 0) {
        decorations.push(
          Decoration.node(pos + 1, pos + 1 + line.nodeSize, {
            class: 'astl-help-empty',
            'data-placeholder': authoring.t(EDITOR_NAMESPACE, 'surface.helpPlaceholder', { kind }),
          }),
        );
      }
      return false;
    });
    return DecorationSet.create(doc, decorations);
  };
  const key = new PluginKey<DecorationSet>('astlHelpPlaceholder');
  return Extension.create({
    name: 'astlHelpPlaceholder',
    addProseMirrorPlugins: () => [
      new Plugin<DecorationSet>({
        key,
        state: {
          init: (_, state) => decorate(state.doc),
          apply: (tr, previous) => (tr.docChanged ? decorate(tr.doc) : previous),
        },
        props: { decorations: (state) => key.getState(state) },
      }),
    ],
  });
}

/** The group of `<astl-check>`: directly on a page or in a column, never in text or in a component. */
const CHECK = 'check';

/** The decoration spec key a Check element's view reads how many questions it checks from (`checksExtension`). */
const CHECK_COUNT = 'astlCheckCount';

/** The class of the questions the selected Check element checks. */
const CHECK_TARGET = 'astl-check-target';

/** A Check element's count among its view's decorations, or null before the plugin has given it. */
const countIn = (decorations: readonly { spec: Record<string, unknown> }[]): number | null => {
  for (const decoration of decorations) {
    const count = decoration.spec[CHECK_COUNT];
    if (typeof count === 'number') return count;
  }
  return null;
};

/**
 * `<astl-check>`, a Check for several questions: a block atom kept as data, drawn as the compact button it puts in the
 * player (`astl-check-button`: its `label`, else "Check") with a tag saying how many questions it checks
 * (`astl-check-tag`: "3 questions"; without any, "No questions" and `data-empty` on `astl-check`). Its card ticks them.
 */
function checkNode(authoring: Authoring): Node {
  const t = (key: string, params?: MessageParams) => authoring.t(EDITOR_NAMESPACE, key, params);
  const ui = { lang: authoring.locale, dir: directionOf(authoring.locale) };
  return Node.create({
    name: CHECK_NODE,
    group: CHECK,
    atom: true,
    selectable: true,
    addAttributes: () => sourceAttributes,
    parseHTML: () => [{ tag: CHECK_TAG }],
    renderHTML: ({ node }) => [CHECK_TAG, { ...node.attrs.attributes }],
    addNodeView:
      () =>
      ({ node, decorations }) => {
        const dom = document.createElement('div');
        dom.className = 'astl-check';
        const button = dom.appendChild(document.createElement('span'));
        button.className = 'astl-check-button';
        button.append(lineIcon('check', 'astl-icon'));
        const label = button.appendChild(document.createElement('span'));
        const tag = dom.appendChild(Object.assign(document.createElement('span'), ui));
        tag.className = 'astl-check-tag';
        const render = (attrs: Record<string, unknown>, count: number | null) => {
          const own = ((attrs.attributes as Attributes)[CHECK_LABEL_ATTRIBUTE] ?? '').trim();
          label.textContent = own === '' ? t('check.button') : own;
          // The default words are the editor's, the author's the exercise's.
          if (own === '') Object.assign(label, ui);
          else {
            label.removeAttribute('lang');
            label.removeAttribute('dir');
          }
          tag.textContent =
            count === null ? '' : count === 0 ? t('check.none') : t('check.count', { n: count });
          dom.toggleAttribute('data-empty', count === 0);
        };
        render(node.attrs, countIn(decorations));
        return {
          dom,
          update: (next: NodeLike, nextDecorations: readonly { spec: Record<string, unknown> }[]) => {
            if (next.type.name !== CHECK_NODE) return false;
            render(next.attrs, countIn(nextDecorations));
            return true;
          },
          ignoreMutation: () => true,
        };
      },
  });
}

/**
 * Each Check element's questions, by the rule the engine and the player use (`planChecks`) over the editor's nodes: its
 * view says how many (a node decoration's spec), and while it is selected its questions are marked (`astl-check-target`
 * on each), inline ones and blocks alike. Where two or more questions of a run of text have none, the automatic Check
 * the player puts there shows after the block of the last of them (`astl-check astl-check-auto`: "automatic · 3
 * questions"), with "Make it a button" (`astl-check-make`), which writes a Check element for them in its place.
 */
function checksExtension(authoring: Authoring, manifests: readonly ComponentManifest[]): Extension {
  const t = (key: string, params?: MessageParams) => authoring.t(EDITOR_NAMESPACE, key, params);
  const ui = { lang: authoring.locale, dir: directionOf(authoring.locale) };
  const types = new Map(manifests.map((m) => [nodeName(m.tag), m]));
  const idOf = (node: PMNode): string | null => (node.attrs.attributes as Attributes | undefined)?.id || null;
  /** The children as the source has them: steps' own, without the list the surface has around them. */
  const childrenOf = (node: PMNode): PMNode[] =>
    node.children.flatMap((child) => (child.type.name === STEP_LIST ? child.children : [child]));
  /**
   * The positions of the Check elements directly in `node`, in its layouts' columns, in its frames, in its tasks and in
   * its steps, as `checkNodes` meets them: those in margin notes last.
   */
  const checkPositions = (node: PMNode, start: number): number[] => {
    const out: number[] = [];
    const notes: [PMNode, number][] = [];
    const walk = (parent: PMNode, from: number): void => {
      parent.forEach((child, offset) => {
        const pos = from + offset;
        const { name } = child.type;
        if (name === CHECK_NODE) out.push(pos);
        else if (name === NOTE) notes.push([child, pos + 1]);
        else if ([BOX, SUBTASK, STEPS, STEP_LIST, STEP, LAYOUT, LAYOUT_COLUMN].includes(name))
          walk(child, pos + 1);
        else if (name === TASK) {
          // Its own Check comes after what it holds, as `checkNodes` meets it.
          walk(child, pos + 1);
          if (Object.hasOwn(child.attrs.attributes as Attributes, 'check')) out.push(pos);
        }
      });
    };
    walk(node, start);
    for (const [note, from] of notes) walk(note, from);
    return out;
  };
  /** A Check element for `run` at `pos` (after the block of its last question), selected, as one undo step. */
  const make = (view: EditorView, pos: number, run: readonly string[]): void => {
    const type = view.state.schema.nodes[CHECK_NODE];
    if (type === undefined) return;
    const used = idsIn(view.state.doc);
    let n = 1;
    while (used.has(`check-${n}`)) n++;
    const node = type.create({ attributes: { id: `check-${n}`, [CHECK_FOR_ATTRIBUTE]: run.join(' ') } });
    const tr = closeHistory(view.state.tr).insert(pos, node);
    view.dispatch(tr.setSelection(NodeSelection.create(tr.doc, pos)).scrollIntoView());
    view.focus();
  };
  /** The automatic Check of `run`: the button it is, its tag, and "Make it a button". */
  const automaticDom = (view: EditorView, run: readonly string[], getPos: () => number | undefined) => {
    const dom = Object.assign(document.createElement('div'), ui);
    dom.className = 'astl-check astl-check-auto';
    dom.contentEditable = 'false';
    const button = dom.appendChild(document.createElement('span'));
    button.className = 'astl-check-button';
    button.append(lineIcon('check', 'astl-icon'));
    button.appendChild(document.createElement('span')).textContent = t('check.button');
    const tag = dom.appendChild(document.createElement('span'));
    tag.className = 'astl-check-tag';
    tag.textContent = t('check.auto', { n: run.length });
    const press = dom.appendChild(document.createElement('button'));
    Object.assign(press, { type: 'button', tabIndex: -1, title: t('check.makeHelp') });
    press.className = 'astl-check-make';
    press.textContent = t('check.make');
    press.addEventListener('click', (event) => {
      event.preventDefault();
      const pos = getPos();
      if (pos !== undefined) make(view, pos, run);
    });
    return dom;
  };
  const decorate = (state: EditorState): DecorationSet => {
    const { doc, selection } = state;
    const selected =
      selection instanceof NodeSelection && selection.node.type.name === CHECK_NODE ? selection.from : null;
    const decorations: Decoration[] = [];
    // The pages, or the content of a document without pages: nothing in a reference sheet is checked.
    const containers: { node: PMNode; start: number }[] = [];
    if (doc.firstChild?.type.name === PAGE) {
      doc.forEach((page, offset) => {
        if (page.type.name === PAGE) containers.push({ node: page, start: offset + 1 });
      });
    } else containers.push({ node: doc, start: 0 });
    for (const container of containers) {
      // The page's graded questions by id, where they are.
      const questions = new Map<string, { readonly pos: number; readonly node: PMNode }>();
      container.node.descendants((node, offset) => {
        const manifest = types.get(node.type.name);
        if (manifest === undefined) return node.type.name !== SHEET;
        const id = idOf(node);
        if (isGradedQuestion(manifest, node.attrs.attributes as Attributes) && id !== null)
          questions.set(id, { pos: container.start + offset, node });
        return false;
      });
      const tree: CheckTree<PMNode> = {
        tag: (node) => {
          const name = node.type.name;
          if (node.isText) return null;
          if (name === CHECK_NODE) return CHECK_TAG;
          if (name === LAYOUT) return COLUMNS_TAG;
          if (name === LAYOUT_COLUMN) return COLUMN_TAG;
          if (name === BOX) return BOX_TAG;
          if (name === BOX_TITLE) return BOX_TITLE_TAG;
          if (name === BOX_LABEL) return BOX_LABEL_TAG;
          if (name === TASK) return TASK_TAG;
          if (name === INSTRUCTION) return INSTRUCTION_TAG;
          if (name === TASK_LABEL) return TASK_LABEL_TAG;
          if (name === SUBTASK) return SUBTASK_TAG;
          if (name === STEPS) return STEPS_TAG;
          if (name === MATERIALS) return MATERIALS_TAG;
          if (name === STEP) return STEP_TAG;
          if (name === STEP_TITLE) return STEP_TITLE_TAG;
          if (name === NOTE) return NOTE_TAG;
          return name === 'heading' ? `h${node.attrs.level as number}` : name;
        },
        children: childrenOf,
        taskCheck: (node) =>
          node.type.name === TASK && Object.hasOwn(node.attrs.attributes as Attributes, 'check'),
        component: (node) => {
          const manifest = types.get(node.type.name);
          if (manifest === undefined) return null;
          const graded = isGradedQuestion(manifest, node.attrs.attributes as Attributes);
          return { id: idOf(node), graded, block: manifest.display === 'block' };
        },
        checkFor: (node) => {
          const attributes = node.attrs.attributes as Attributes;
          return Object.hasOwn(attributes, CHECK_FOR_ATTRIBUTE)
            ? checkFor(attributes[CHECK_FOR_ATTRIBUTE]).filter((id) => questions.has(id))
            : null;
        },
      };
      const content = childrenOf(container.node).slice(0, contentCount(container.node));
      const { targets, uncovered } = planChecks(checkParts(content, tree));
      const positions = checkPositions(container.node, container.start);
      checkNodes(content, tree).forEach((check, k) => {
        const pos = positions[k];
        if (pos === undefined) return;
        const own = targets[k] ?? [];
        decorations.push(Decoration.node(pos, pos + check.nodeSize, {}, { [CHECK_COUNT]: own.length }));
        if (pos !== selected) return;
        for (const id of own) {
          const question = questions.get(id);
          if (question !== undefined)
            decorations.push(
              Decoration.node(question.pos, question.pos + question.node.nodeSize, { class: CHECK_TARGET }),
            );
        }
      });
      // After the block, directly in the page, its column, its frame or its step, that holds the last question of the run.
      for (const run of uncovered) {
        const last = questions.get(run.at(-1) ?? '');
        if (run.length < 2 || last === undefined) continue;
        const $last = doc.resolve(last.pos);
        let depth = $last.depth;
        while (depth > 0 && !HOLDERS.has($last.node(depth).type.name)) depth--;
        const at = $last.after(depth + 1);
        decorations.push(
          // Before the tab and the notes of a block framed right there (sides -2 and -1): it ends the run above.
          Decoration.widget(at, (view, getPos) => automaticDom(view, run, getPos), {
            key: `auto\n${run.join(' ')}`,
            side: -3,
            stopEvent: () => true,
            ignoreSelection: true,
          }),
        );
      }
    }
    return DecorationSet.create(doc, decorations);
  };
  const key = new PluginKey<DecorationSet>('astlChecks');
  return Extension.create({
    name: 'astlChecks',
    addProseMirrorPlugins: () => [
      new Plugin<DecorationSet>({
        key,
        state: {
          init: (_, state) => decorate(state),
          apply: (tr, previous, _, state) => (tr.docChanged || tr.selectionSet ? decorate(state) : previous),
        },
        props: { decorations: (state) => key.getState(state) },
      }),
    ],
  });
}

/** Whether a block may have more than one child of this kind. */
const repeats = (child: ChildSpec): boolean => child.max === null || child.max > 1;

/**
 * A block with rich children, or with rich content (`content: 'flow'`), framed and labelled in the editor, with its
 * picture when it has picture fields.
 */
function blockNode(manifest: ComponentManifest, pictures?: PictureView, authoring?: Authoring): Node {
  const name = nodeName(manifest.tag);
  const tags = new Map(manifest.children.map((c) => [nodeName(c.tag), c.tag]));
  const placed = (node: PMNode): Placed[] => {
    const out: Placed[] = [];
    node.forEach((child) => {
      const tag = tags.get(child.type.name);
      if (tag !== undefined) out.push({ tag, attributes: child.attrs.attributes as Attributes });
    });
    return out;
  };
  // The child an author adds more of with a button: a repeatable rich child that carries a flag (an option).
  const flags = authoring
    ?.descriptor(manifest.tag)
    ?.fields?.flatMap((f) => (f.kind === 'child-flag' ? [f.tag] : []));
  const repeated = manifest.children.find(
    (c) => c.content === 'inline' && repeats(c) && flags?.includes(c.tag) === true,
  );
  // The rich child a block has once (a prompt): a block without one gets it from a button too.
  const single = manifest.children.find((c) => c.content === 'inline' && c.max === 1);
  const drawn = [...manifest.children.map((c) => nodeName(c.tag)), HELP];
  return Node.create({
    name,
    group: `block ${QUESTION}`,
    // A block holds help for students among its children, and a rubric (one that takes none too: the engine says so).
    content:
      manifest.content === 'flow'
        ? `${manifest.children
            .filter((c) => c.place === 'lead')
            .map((c) => `${nodeName(c.tag)}${repeats(c) ? '*' : '?'}`)
            .join(' ')} (${[...FLOW_NODES, HELP, RUBRIC].join(' | ')})+`.trimStart()
        : // One child at least that is drawn: a question whose prompt is missing gets an empty one, beside a rubric too.
          `${RUBRIC}* (${drawn.join(' | ')}) (${[...drawn, RUBRIC].join(' | ')})*`,
    defining: true,
    isolating: true,
    // Beside a child that is not drawn the cursor would be nowhere, and typing there would add a second prompt.
    ...(manifest.content === 'flow' ? {} : { allowGapCursor: false }),
    addAttributes: () => sourceAttributes,
    parseHTML: () => [{ tag: manifest.tag }],
    renderHTML: ({ node }) => [manifest.tag, { ...node.attrs.attributes }, 0],
    addNodeView:
      () =>
      ({ node, getPos, editor }) => {
        const dom = document.createElement('div');
        dom.className = 'astl-block';
        const picture = pictures?.layers(manifest.tag).length ? pictures.create(manifest.tag) : null;
        const contentDOM = document.createElement('div');
        // Inside the frame, not on it: an author's border must not hide what the frame says.
        const paint = placedPainter(contentDOM, manifest.tag);
        // The picture under the task (and an image drop's labels), as the student sees them.
        dom.append(contentDOM, ...(picture === null ? [] : [picture.dom]));
        // What only its attributes say (the numbers of a calculation), as its type's `summary` puts it.
        const summaryKey = authoring?.descriptor(manifest.tag)?.summary;
        const says = summaryKey === undefined ? null : dom.appendChild(document.createElement('div'));
        if (says !== null && authoring !== undefined) {
          says.className = 'astl-block-summary';
          says.contentEditable = 'false';
          // It is written in the card, so a press on it opens that.
          says.addEventListener('click', () => selectBlock(editor.view, getPos()));
          Object.assign(says, { lang: authoring.locale, dir: directionOf(authoring.locale) });
        }
        let add: HTMLButtonElement | null = null;
        let addSingle: HTMLButtonElement | null = null;
        const row =
          (repeated !== undefined || single !== undefined) && authoring !== undefined
            ? dom.appendChild(document.createElement('div'))
            : null;
        if (row !== null && authoring !== undefined) {
          row.className = 'astl-block-add';
          row.contentEditable = 'false';
          Object.assign(row, { lang: authoring.locale, dir: directionOf(authoring.locale) });
        }
        if (row !== null && single !== undefined && authoring !== undefined) {
          // "Add prompt": at the block's start, the cursor in it; the button hides while the block has one.
          const singleType = nodeName(single.tag);
          addSingle = Object.assign(document.createElement('button'), { type: 'button' });
          addSingle.append(lineIcon('add', 'astl-icon'), authoring.t(EDITOR_NAMESPACE, 'surface.addPrompt'));
          addSingle.addEventListener('click', () => {
            const pos = getPos();
            const type = editor.schema.nodes[singleType];
            if (typeof pos !== 'number' || type === undefined) return;
            const tr = closeHistory(editor.state.tr).insert(pos + 1, type.create());
            tr.setSelection(TextSelection.create(tr.doc, pos + 2)).scrollIntoView();
            editor.view.dispatch(tr);
            editor.view.focus();
          });
          addSingle.addEventListener('keydown', (event) => historyKey(editor.view, event));
        }
        if (row !== null && repeated !== undefined && authoring !== undefined) {
          const childType = nodeName(repeated.tag);
          add = row.appendChild(Object.assign(document.createElement('button'), { type: 'button' }));
          add.append(lineIcon('add', 'astl-icon'), authoring.t(EDITOR_NAMESPACE, 'surface.addOption'));
          add.addEventListener('click', () => {
            const pos = getPos();
            const block = typeof pos === 'number' ? editor.state.doc.nodeAt(pos) : null;
            if (typeof pos !== 'number' || block === null) return;
            // In a rich block the child is a mark in its text (Select words' word): a new word ends its last line.
            const markType = editor.schema.marks[childType];
            if (markType !== undefined) {
              const word = authoring.t(EDITOR_NAMESPACE, 'surface.newWord');
              const tr = addMarkedWord(editor.state, pos, block, markType, repeated.tag, word);
              if (tr === null) return;
              editor.view.dispatch(tr.scrollIntoView());
              editor.view.focus();
              return;
            }
            const type = editor.schema.nodes[childType];
            if (type === undefined) return;
            // After the last child of that tag (an option goes after the options, before anything after them).
            let at = pos + block.nodeSize - 1;
            block.forEach((child, offset) => {
              if (child.type === type) at = pos + 1 + offset + child.nodeSize;
            });
            const tr = closeHistory(editor.state.tr).insert(at, type.create());
            tr.setSelection(TextSelection.create(tr.doc, at + 1)).scrollIntoView();
            editor.view.dispatch(tr);
            editor.view.focus();
          });
          add.addEventListener('keydown', (event) => historyKey(editor.view, event));
        }
        if (row !== null && addSingle !== null) row.append(addSingle);
        const showPlace = authoring === undefined ? null : componentPlacing(authoring, dom, editor, getPos);
        // The picture draws the block's children too: every change of the block reaches it.
        const render = (next: PMNode) => {
          const attributes = next.attrs.attributes as Attributes;
          // A graded one's help for students is not drawn (its frame's tags say it, the card edits it); an ungraded
          // one, an opinion too, shows help it should not hold, which the engine warns of, so it can be taken away.
          dom.toggleAttribute(
            'data-astl-graded',
            manifest.graded && !isUngradedElement(manifest, attributes),
          );
          paint(attributes);
          showPlace?.(attributes.style);
          picture?.render(attributes, placed(next));
          if (says !== null && summaryKey !== undefined && authoring !== undefined) {
            const written = manifest.attributes.map(({ name: key }) => [key, attributes[key] ?? '?']);
            says.textContent = authoring.t(manifest.messages, summaryKey, Object.fromEntries(written));
          }
          if (add !== null && repeated !== undefined) {
            let count = 0;
            next.forEach((child) => {
              if (child.type.name === nodeName(repeated.tag)) count++;
            });
            add.disabled = repeated.max !== null && count >= repeated.max;
          }
          if (addSingle !== null && single !== undefined) {
            let has = false;
            next.forEach((child) => {
              if (child.type.name === nodeName(single.tag)) has = true;
            });
            addSingle.hidden = has;
          }
        };
        render(node);
        const tools = (target: globalThis.Node | null) =>
          (target as Element | null)?.closest?.('.astl-picture-handle') != null;
        const own = (target: globalThis.Node) =>
          (picture?.dom.contains(target) ?? false) ||
          (says?.contains(target) ?? false) ||
          (row?.contains(target) ?? false) ||
          tools(target instanceof Element ? target : target.parentElement);
        return {
          dom,
          contentDOM,
          update: (next: PMNode) => {
            if (next.type.name !== name) return false;
            render(next);
            return true;
          },
          stopEvent: (event) =>
            (row?.contains(event.target as globalThis.Node) ?? false) ||
            tools(event.target as globalThis.Node),
          // A drag of the handle writes the frame's width as it goes.
          ignoreMutation: (m) => own(m.target) || (m.target === dom && m.type === 'attributes'),
        };
      },
  });
}

/**
 * A new child of a rich block that is a mark in its text (Select words' word, `markType`): `text` at the end of the
 * block's last line (after a space), with a fresh id, selected so that typing replaces it and keeps the mark; one undo
 * step. A block without a line of text gets one.
 */
function addMarkedWord(
  state: EditorState,
  pos: number,
  block: PMNode,
  markType: MarkType,
  tag: string,
  text: string,
): Transaction | null {
  const tr = closeHistory(state.tr);
  let end: number | null = null;
  block.descendants((node, offset) => {
    if (node.type.name === 'paragraph' || node.type.name === 'heading')
      end = pos + 2 + offset + node.content.size;
    return !node.isTextblock;
  });
  if (end === null) {
    const paragraph = state.schema.nodes.paragraph;
    if (paragraph === undefined) return null;
    const at = pos + block.nodeSize - 1;
    tr.insert(at, paragraph.create());
    end = at + 1;
  }
  let at: number = end;
  const $end = tr.doc.resolve(at);
  const before = $end.parent.textBetween(0, $end.parentOffset, undefined, '\ufffc');
  // A plain space before it: inserted text would take the mark of a word that ends the line.
  if (before !== '' && !/\s$/u.test(before)) {
    tr.insert(at, state.schema.text(' '));
    at += 1;
  }
  const taken = idsIn(tr.doc);
  tr.doc.descendants((node) => {
    for (const mark of node.marks) if (mark.type === markType) taken.add(markId(mark));
    return true;
  });
  const id = freshId(tag.replace(/^astl-/, ''), taken);
  tr.insert(at, state.schema.text(text, [markType.create({ attributes: { id } })]));
  // The word grows as the author types over it or at its end (`growingWordExtension`).
  return tr
    .setSelection(TextSelection.create(tr.doc, at, at + text.length))
    .setMeta(GROWING, { id, type: markType });
}

/** The word "Add option" just added in a rich block: its id and mark type, until the cursor leaves it. */
interface Growing {
  readonly id: string;
  readonly type: MarkType;
}
const GROWING = new PluginKey<Growing | null>('astlGrowingWord');

/** Where the run of text marked `growing` is (one word), with its mark, or null. */
function growingRun(doc: PMNode, growing: Growing): { from: number; to: number; mark: PMMark } | null {
  let run: { from: number; to: number; mark: PMMark } | null = null;
  doc.descendants((node, pos) => {
    if (!node.isText) return run === null;
    const mark = node.marks.find((m) => m.type === growing.type && markId(m) === growing.id);
    if (mark === undefined) return false;
    run = run === null ? { from: pos, to: pos + node.nodeSize, mark } : { ...run, to: pos + node.nodeSize };
    return false;
  });
  return run;
}

/**
 * A word "Add option" added keeps growing while the author types it: text typed over it (it comes selected) or at its
 * end joins it, though the words' marks end with them, until a space or the cursor leaves it. Other words keep their
 * marks as they are.
 */
const growingWordExtension = Extension.create({
  name: 'astlGrowingWord',
  addProseMirrorPlugins: () => [
    new Plugin<Growing | null>({
      key: GROWING,
      state: {
        init: () => null,
        apply: (tr, value, _, state) => {
          const set = tr.getMeta(GROWING) as Growing | null | undefined;
          const growing = set === undefined ? value : set;
          if (growing === null) return null;
          const run = growingRun(state.doc, growing);
          const { from, to } = state.selection;
          return run !== null && from >= run.from && to <= run.to ? growing : null;
        },
      },
      props: {
        handleTextInput: (view, from, to, text) => {
          const growing = GROWING.getState(view.state);
          if (growing === null || growing === undefined || !/^[\p{L}\p{N}\p{M}'’-]+$/u.test(text))
            return false;
          const run = growingRun(view.state.doc, growing);
          if (run === null) return false;
          const over = from === run.from && to === run.to;
          if (!over && !(from === to && from === run.to)) return false;
          const tr = view.state.tr.insertText(text, from, to);
          view.dispatch(tr.addMark(from, from + text.length, run.mark));
          return true;
        },
      },
    }),
  ],
});

/**
 * A rich child of a block (prompt, option): one line of rich text, in a plain element so no custom element claims
 * it, and never selected without its block. A child the manifest allows once (a prompt) is marked `single`.
 */
function childNode(
  child: ChildSpec,
  flag?: { readonly attribute: string; readonly label: string },
  authoring?: Authoring,
): Node {
  const name = nodeName(child.tag);
  return Node.create({
    name,
    content: 'inline*',
    selectable: false,
    addAttributes: () => (child.place === 'lead' && repeats(child) ? authoredAttributes : sourceAttributes),
    parseHTML: () => [{ tag: child.tag }],
    renderHTML: ({ node }) => [child.tag, { ...node.attrs.attributes }, 0],
    addNodeView:
      () =>
      ({ node, getPos, editor }) => {
        const dom = document.createElement('div');
        dom.className = child.max === 1 ? 'astl-child astl-single' : 'astl-child';
        const paint = painter(dom, child.tag);
        paint(node.attrs.attributes as Attributes);
        if (flag === undefined || authoring === undefined)
          return {
            dom,
            contentDOM: dom,
            update: updater(name, (attrs) => paint(attrs.attributes as Attributes)),
          };
        // A marker before the text sets the child's flag (an option's `correct`): a toggle button named by the flag's
        // label and the child's text.
        dom.classList.add('astl-flaggable');
        const marker = Object.assign(document.createElement('button'), {
          type: 'button',
          className: 'astl-flag',
        });
        marker.contentEditable = 'false';
        Object.assign(marker, { lang: authoring.locale, dir: directionOf(authoring.locale) });
        marker.append(lineIcon('check', 'astl-icon'));
        const contentDOM = document.createElement('div');
        contentDOM.className = 'astl-child-text';
        dom.append(marker, contentDOM);
        let current = node;
        const render = (next: PMNode) => {
          current = next;
          paint(next.attrs.attributes as Attributes);
          const on = Object.hasOwn(next.attrs.attributes as Attributes, flag.attribute);
          marker.setAttribute('aria-pressed', String(on));
          dom.toggleAttribute('data-flagged', on);
          const pos = getPos();
          const index = typeof pos === 'number' ? editor.state.doc.resolve(pos).index() + 1 : 1;
          const item =
            next.textContent.trim() || authoring.t(EDITOR_NAMESPACE, 'inspector.untitled', { n: index });
          marker.setAttribute(
            'aria-label',
            authoring.t(EDITOR_NAMESPACE, 'label.text', { label: flag.label, text: item }),
          );
        };
        render(node);
        marker.addEventListener('click', () => {
          const pos = getPos();
          if (typeof pos !== 'number') return;
          const attributes = current.attrs.attributes as Attributes;
          const { [flag.attribute]: _, ...rest } = attributes;
          const next = Object.hasOwn(attributes, flag.attribute)
            ? rest
            : { ...attributes, [flag.attribute]: '' };
          editor.view.dispatch(closeHistory(editor.state.tr.setNodeAttribute(pos, 'attributes', next)));
        });
        marker.addEventListener('keydown', (event) => historyKey(editor.view, event));
        return {
          dom,
          contentDOM,
          update: (next: PMNode) => {
            if (next.type.name !== name) return false;
            render(next);
            return true;
          },
          stopEvent: (event) => marker.contains(event.target as globalThis.Node),
          ignoreMutation: (m) => marker.contains(m.target),
        };
      },
  });
}

/**
 * An inline child of a rich block (a word to select): a mark over its text, written as its tag in the source and kept
 * outside formatting (one element for a word in bold). The surface shows it as a plain span (no custom element, no
 * source attributes), `data-flagged` while one of its boolean attributes or of `choices` is set (a correct word, a word
 * in a colour).
 */
function childMark(child: ChildSpec, choices: readonly string[]): Mark {
  const flags = [...child.attributes.filter((a) => a.type === 'boolean').map((a) => a.name), ...choices];
  return Mark.create({
    name: nodeName(child.tag),
    priority: 200,
    // Text typed right after a word is not part of it.
    inclusive: false,
    addAttributes: () => sourceAttributes,
    parseHTML: () => [{ tag: child.tag }],
    renderHTML: ({ mark }) => [child.tag, { ...mark.attrs.attributes }, 0],
    addMarkView:
      () =>
      ({ mark }) => {
        const dom = document.createElement('span');
        dom.className = 'astl-mark';
        painter(dom, child.tag)(mark.attrs.attributes as Attributes);
        if (flags.some((flag) => Object.hasOwn(mark.attrs.attributes, flag))) dom.dataset.flagged = '';
        return { dom, contentDOM: dom };
      },
  });
}

/**
 * Nodes for every manifest, and marks for the inline children of rich blocks; `label` names a type in the UI,
 * `pictures` shows the picture of a type with picture fields. A child tag several blocks share (`astl-prompt`) becomes
 * one node (or mark): TipTap needs unique names. It is built from the first block's spec, so it throws for a tag two
 * manifests declare differently (see `childTagConflict`) and for one two blocks give different content (or one keeps
 * as a node, another as a mark).
 */
export function componentNodes(
  manifests: readonly ComponentManifest[],
  label: (tag: string) => string,
  pictures?: PictureView,
  authoring?: Authoring,
): (Node | Mark)[] {
  const clash = (first: string, second: string, tag: string): never => {
    throw new TypeError(
      `Component manifests ${first} and ${second} declare the child ${tag} differently: one editor node cannot hold both`,
    );
  };
  const conflict = childTagConflict(manifests);
  if (conflict !== null) clash(...conflict.components, conflict.tag);
  /** Child nodes and marks by tag: the block that made each one, and its content (`mark` for an inline child). */
  const children = new Map<string, { readonly block: string; readonly content: string }>();
  return manifests.flatMap((m) => {
    const flow = m.content === 'flow';
    const rich = flow || m.children.some((c) => c.content === 'inline');
    if (m.display === 'inline') return [atomNode(m.tag, m, label(m.tag), 'inline', undefined, authoring)];
    if (!rich) return [atomNode(m.tag, m, label(m.tag), 'block', pictures, authoring)];
    // In a rich block a child that leads it (a prompt) is a node before the content; the others are marks in its text.
    const asMark = (c: ChildSpec) => flow && c.place !== 'lead';
    for (const c of m.children) {
      const content = asMark(c) ? 'mark' : c.content;
      const made = children.get(c.tag);
      if (made === undefined) children.set(c.tag, { block: m.tag, content });
      else if (made.content !== content) clash(made.block, m.tag, c.tag);
    }
    const fresh = m.children.filter((c) => children.get(c.tag)?.block === m.tag);
    const zones = new Set(pictures?.layers(m.tag).map((layer) => layer.tag));
    const descriptor = authoring?.descriptor(m.tag) ?? null;
    /** The flag field of a child tag (an option's `correct`), with its label in the UI language. */
    const flagOf = (tag: string) => {
      const field = descriptor?.fields?.find((f) => f.kind === 'child-flag' && f.tag === tag);
      if (field?.kind !== 'child-flag' || descriptor === null || authoring === undefined) return undefined;
      return { attribute: field.attribute, label: authoring.t(descriptor.manifest.messages, field.label) };
    };
    /** The attributes of a child tag that name another child (a word's colour). */
    const choicesOf = (tag: string) =>
      (descriptor?.fields ?? []).flatMap((f) =>
        f.kind === 'child-choice' && f.tag === tag && f.options !== undefined ? [f.attribute] : [],
      );
    /**
     * What a child tag without text is called: as the inspector's table of those children names it (a field of a
     * timeline by its place, a colour by its name), but for its number, as a view of one child knows no other. The
     * `label` that students read in place of that name comes after it: "Brown: mammals".
     */
    const nameOf = (tag: string) => {
      const [item] = (descriptor?.fields ?? []).flatMap((f) =>
        f.kind === 'child-table' && f.tag === tag && f.item !== undefined ? [f.item] : [],
      );
      if (item === undefined || authoring === undefined) return undefined;
      return (attributes: Attributes) => {
        const name = authoring.t(m.messages, item, { ...attributes, n: '' }).trim();
        const text = attributes.label?.trim() ?? '';
        return text === '' ? name : authoring.t(EDITOR_NAMESPACE, 'label.text', { label: name, text });
      };
    };
    return [
      blockNode(m, pictures, authoring),
      ...fresh.map((c) =>
        asMark(c)
          ? childMark(c, choicesOf(c.tag))
          : c.content === 'inline'
            ? childNode(c, flagOf(c.tag), authoring)
            : atomNode(
                c.tag,
                null,
                '',
                zones.has(c.tag) ? 'zone' : 'child',
                undefined,
                undefined,
                nameOf(c.tag),
              ),
      ),
    ];
  });
}

/**
 * What a picture keeps: the attributes the content format allows on `img`, as written, and the id a margin note points
 * at it by; nothing else is data.
 */
const PICTURE_ATTRIBUTES: ReadonlySet<string> = new Set([
  'id',
  ...(TAG_ATTRIBUTES.img ?? []),
  ...CONTENT_ATTRIBUTES,
  CLASS_ATTRIBUTE,
]);

/** What a picture that the player draws keeps besides its content: its id, and what the format allows on it. */
const DRAWN_ATTRIBUTES: ReadonlyMap<string, ReadonlySet<string>> = new Map(
  DRAWN.map(({ tag, name }) => {
    // The attribute a view has the content in is no part of a source.
    const own = (TAG_ATTRIBUTES[tag] ?? []).filter((one) => one !== name);
    return [tag, new Set(['id', ...own, ...CONTENT_ATTRIBUTES, CLASS_ATTRIBUTE])];
  }),
);

const only =
  (names: ReadonlySet<string>) =>
  (el: Element | null): Attributes =>
    el === null
      ? {}
      : Object.fromEntries(Object.entries(attributesOf(el)).filter(([name]) => names.has(name)));

const pictureAttributesOf = (el: Element | null): Attributes =>
  only(DRAWN_ATTRIBUTES.get(el?.localName ?? '') ?? PICTURE_ATTRIBUTES)(el);
/** What a figure, its caption and a rule keep: what the format allows on all of rich text, and an id for a note. */
const plainOf = only(new Set(['id', ...CONTENT_ATTRIBUTES, CLASS_ATTRIBUTE]));

/** A picture, a figure or a component whose width a handle changes. */
interface Placing {
  readonly editor: Editor;
  readonly getPos: () => number | undefined;
  /** The element that sits on the page: the picture's view, its figure, or the component's frame. */
  readonly box: HTMLElement;
  /** The line that says where it sits and how wide it is, drawn elsewhere; null while it is not there. */
  line(): HTMLElement | null;
}

/** What a pointer can make of a box: never so small that its handle is out of reach, never wider than its column. */
const MIN_DRAGGED_WIDTH = 5;

/**
 * The handle on a placed box's corner: a drag sizes `box` in percent of what holds it, shown as it goes, and one commit
 * at the end, one undo step. On the corner away from the edge the box is anchored to; a centred box grows both ways.
 * Dragging has a single-pointer alternative, the width field of the style form (WCAG 2.5.7), so the handle is for the
 * pointer alone.
 */
function placeHandle(
  placing: Placing,
  position: () => Placement,
  preview: (percent: number | null) => void,
): HTMLElement {
  const handle = document.createElement('span');
  handle.className = 'astl-picture-handle';
  handle.setAttribute('aria-hidden', 'true');
  // No place for the caret: an arrow key at the end of a block's text stopped in it, where what is typed is lost and
  // Backspace takes away the block's last child, a rubric too.
  handle.contentEditable = 'false';
  // No drag of the picture itself, whose node is draggable, from its handle.
  handle.addEventListener('mousedown', (event) => event.preventDefault());
  // Nor a scroll of the browser's from a quick finger, which the next tap would stop (Chromium on a touch screen).
  handle.addEventListener('touchmove', (event) => event.preventDefault(), { passive: false });
  handle.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    // Back from a form beside the page: what says the width is there while the text has the focus.
    placing.editor.view.focus();
    const { box } = placing;
    const holder = box.parentElement;
    if (holder === null) return;
    const style = getComputedStyle(holder);
    const room =
      holder.clientWidth -
      Number.parseFloat(style.paddingInlineStart) -
      Number.parseFloat(style.paddingInlineEnd);
    if (room <= 0) return;
    const start = box.getBoundingClientRect().width;
    const startX = event.clientX;
    const rtl = getComputedStyle(box).direction === 'rtl';
    const where = position();
    const pull = (where === 'end' ? -1 : 1) * (where === 'center' ? 2 : 1) * (rtl ? -1 : 1);
    const written = box.style.cssText;
    let percent: number | null = null;
    handle.setPointerCapture(event.pointerId);
    const move = (moved: PointerEvent) => {
      const width = start + pull * (moved.clientX - startX);
      percent = Math.round(Math.min(100, Math.max(MIN_DRAGGED_WIDTH, (width / room) * 100)));
      box.style.setProperty('width', `${percent}%`);
      preview(percent);
    };
    const end = (ended: PointerEvent) => {
      handle.removeEventListener('pointermove', move);
      handle.removeEventListener('pointerup', end);
      handle.removeEventListener('pointercancel', end);
      // What the document says draws it again; a press without a move changes nothing.
      box.style.cssText = written;
      preview(null);
      if (ended.type === 'pointerup' && percent !== null)
        commitWidth(placing.editor, placing.getPos(), percent);
    };
    handle.addEventListener('pointermove', move);
    handle.addEventListener('pointerup', end);
    handle.addEventListener('pointercancel', end);
  });
  return handle;
}

/**
 * Draws a component's own style inside its frame, all but what places it (its position and width): the frame takes
 * those (`blocksExtension`), so the frame, its tab and its notes sit where the author put the component.
 */
function placedPainter(dom: HTMLElement, tag: string): (attributes: Attributes) => void {
  const paint = painter(dom, tag);
  return (attributes) => paint({ ...attributes, style: splitPlacement(attributes.style ?? '').rest });
}

/**
 * Puts the handle of a placed box in `dom`; a drag says the width as it goes in the box's position line. Returns what
 * takes a `style` value: the handle's place follows its position.
 */
function placeTools(
  authoring: Authoring,
  dom: HTMLElement,
  placing: Placing,
): (style: string | undefined) => void {
  const t = (key: string, params?: MessageParams) => authoring.t(EDITOR_NAMESPACE, key, params);
  let position: Placement = 'inline';
  let width: number | null = null;
  const preview = (percent: number | null) => {
    const line = placing.line();
    if (line === null) return;
    const said = placeLabel(t, position, percent ?? width);
    line.textContent = said.text;
    line.setAttribute('aria-label', said.label);
  };
  dom.append(placeHandle(placing, () => position, preview));
  return (style) => {
    position = positionOf(style ?? '');
    width = widthPercent(style ?? '');
    dom.dataset.astlPosition = position;
  };
}

/**
 * A component's handle, on the edge of its frame away from the side it floats to, half in the frame's padding and half
 * out: never over its content or its tab. Its position line is in the row of its tab (`blocksExtension`), which a drag
 * keeps up to date. Shown while the cursor is in the frame or the frame is selected.
 */
function componentPlacing(
  authoring: Authoring,
  dom: HTMLElement,
  editor: Editor,
  getPos: () => number | undefined,
): (style: string | undefined) => void {
  /** The line in the row over this frame: the widgets before it are its notes and that row. */
  const line = () => {
    let at = dom.previousElementSibling;
    for (let step = 0; at !== null && step < 2; step++, at = at.previousElementSibling) {
      const found = at.querySelector<HTMLElement>(':scope > .astl-frame-line');
      if (found !== null) return found;
    }
    return null;
  };
  return placeTools(authoring, dom, { editor, getPos, box: dom, line });
}

/**
 * A picture as the surface shows it: the image alone, as the page has it, with its alt text for screen readers (what a
 * decorative picture or one without is, too, which a student never hears). Only when the URL policy allows its address:
 * a picture that cannot show says its alt text and why in its place. Its buttons are in a bar of their own
 * (`picturesExtension`).
 */
function pictureView(authoring: Authoring, tag: 'span' | 'div') {
  const dom = document.createElement(tag);
  dom.className = 'astl-picture';
  dom.contentEditable = 'false';
  const img = document.createElement('img');
  img.draggable = false;
  // As in the player: the picture's host learns nothing of the page.
  img.referrerPolicy = 'no-referrer';
  const label = document.createElement('span');
  label.className = 'astl-picture-alt';
  const paint = painter(dom, 'img');
  const render = (attributes: Attributes) => {
    paint(attributes);
    const { src = '', alt } = attributes;
    const shown = src.trim() !== '' && authoring.urlPolicy(src, { tag: 'img', attribute: 'src' });
    const text = pictureText(authoring, alt);
    if (!shown) {
      label.textContent = `${text} ${authoring.t(EDITOR_NAMESPACE, 'surface.picture.blocked')}`;
      img.remove();
      dom.prepend(label);
      return;
    }
    img.src = src;
    img.alt = alt || text;
    for (const name of ['width', 'height']) {
      const value = pictureSize(attributes[name]);
      if (value === undefined) img.removeAttribute(name);
      else img.setAttribute(name, String(value));
    }
    label.remove();
    dom.prepend(img);
  };
  return { dom, render };
}

/** What a picture is drawn from, as written in it, by the attribute a node keeps it in; none for an image. */
const contentOf = (el: Element | null): Attributes =>
  Object.fromEntries(
    DRAWN.filter(({ tag }) => tag === el?.localName).map(({ name }) => [name, el?.textContent ?? '']),
  );

/** The attributes a node keeps that in, of the picture that `pictureIn` finds in its element. */
const drawnAttributes = (pictureIn: (el: HTMLElement) => Element | null) =>
  Object.fromEntries(
    DRAWN.map(({ name }) => [
      name,
      {
        default: null,
        rendered: false,
        parseHTML: (el: HTMLElement) => contentOf(pictureIn(el))[name] ?? null,
      },
    ]),
  );

/** The source of what a picture's node shows: an image, or what the player draws, with its content. */
const pictureSpec = (attributes: Attributes, drawn: Drawn | null): DOMOutputSpec =>
  drawn === null ? ['img', { ...attributes }] : [drawn.tag, { ...attributes }, drawn.content];

/** Whether there is something to draw in it. */
const canDraw = ({ tag, content }: Drawn): boolean =>
  tag === MUSIC_TAG ? readMusic(content).music !== null : readDrawing(content) !== null;

/** What an author reads in the place of one with nothing to draw. */
const brokenText = (authoring: Authoring, { tag }: Drawn): string =>
  authoring.t(EDITOR_NAMESPACE, tag === MUSIC_TAG ? 'surface.music.broken' : 'surface.figure.broken');

/**
 * Draws in `picture`, the player's element in `place`, which loads the first time one shows, named by what students
 * hear of it. In a moment: the view is on the page then, in the language of its place.
 */
function draw(
  authoring: Authoring,
  picture: Element,
  place: Element,
  attributes: Attributes,
  drawn: Drawn,
): void {
  mirror(picture, attributes, [PAPER_ATTRIBUTE, 'kind', 'lang']);
  queueMicrotask(() => {
    picture.setAttribute('alt', drawnAlt(authoring, attributes, drawn, languageAt(place)));
    picture.setAttribute(drawn.name, drawn.content);
    if (drawn.tag === MUSIC_TAG) void import('@astl/player/music').then(({ loadMusic }) => loadMusic(place));
    else void import('@astl/player/figure').then(({ loadFigures }) => loadFigures(place));
  });
}

/**
 * A picture that the player draws, as the page has it (`draw`). One with nothing to draw says so in its place, as an
 * image that cannot show does.
 */
function drawnView(authoring: Authoring, element: 'span' | 'div', tag: Drawn['tag']) {
  const dom = document.createElement(element);
  dom.className = 'astl-picture';
  dom.contentEditable = 'false';
  const picture = document.createElement(tag);
  const label = document.createElement('span');
  label.className = 'astl-picture-alt';
  const paint = painter(dom, tag);
  const render = (attributes: Attributes, drawn: Drawn) => {
    paint(attributes);
    if (!canDraw(drawn)) {
      label.textContent = brokenText(authoring, drawn);
      picture.remove();
      dom.prepend(label);
      return;
    }
    label.remove();
    dom.prepend(picture);
    draw(authoring, picture, dom, attributes, drawn);
  };
  return { dom, render };
}

/** The view of a picture's node: of the image, or of what the player draws, in it. */
function shownIn(authoring: Authoring, element: 'span' | 'div', drawn: Drawn | null) {
  if (drawn === null) return pictureView(authoring, element);
  const { dom, render } = drawnView(authoring, element, drawn.tag);
  return { dom, render: (attributes: Attributes, now: Drawn | null) => render(attributes, now ?? drawn) };
}

/**
 * How the surface asks the author about pictures (`<astl-editor>` answers with its picture dialog). Without it,
 * picture files that are pasted or dropped are left to the browser's default and Enter on a picture does nothing new.
 */
export interface PictureHooks {
  /** Asks for a picture: a new one from `file` (uploaded first), or `current` to edit. Null: the author cancelled. */
  ask(request: PictureRequest): Promise<PictureFields | null>;
  /** A picture file was pasted or dropped, but there is no upload: say why nothing was inserted. */
  refuse(): void;
  /**
   * Opens the style form of the selected picture, figure or component, or of the speech bubble or the margin note with
   * the cursor (`<astl-editor>`: as its toolbar's style menu does).
   */
  style?(kind: 'picture' | 'figure' | 'component' | 'bubble' | 'note'): void;
  /**
   * Opens the help for students of the component at the cursor at a part, from a tag on its frame (`<astl-editor>`:
   * `astl-help-open`, else its inspector).
   */
  help?(part: HelpPart): void;
  /**
   * Asks for a formula in the formula dialog, to change the one at the cursor (a double-click on it, Enter while it is
   * selected): its new source, or null when the author cancels (`<astl-editor>`: its formula dialog).
   */
  formula?(request: FormulaRequest): Promise<string | null>;
  /**
   * Opens the board on the figure its author drew at the cursor (a double-click on it, Enter while it is selected, its
   * "Edit"): the new drawing, or null when it is to stay as it is (`<astl-editor>`: its figure dialog).
   */
  figure?(request: FigureRequest): Promise<string | null>;
}

/** A width from the corner handle on the node at `pos`, one undo step; a figure's picture follows. */
function commitWidth(editor: Editor, pos: unknown, percent: number): void {
  if (typeof pos !== 'number') return;
  const node = editor.state.doc.nodeAt(pos);
  if (node === null) return;
  const tr = editor.state.tr;
  closeHistory(tr);
  setPlacedStyle(tr, pos, node, widthChanges((node.attrs.attributes as Attributes).style ?? '', percent));
  if (tr.docChanged) editor.view.dispatch(tr);
}

/**
 * Asks for the address and alt text of the picture at the cursor again and writes them on its node, one undo step. The
 * cursor is then where it was, whatever the author chose: a dialog closed with Escape can give the surface the focus
 * with the browser's cursor at its start.
 */
async function editPicture(editor: Editor, hooks: PictureHooks, { pos, node, holder }: PictureAt) {
  const attrs = node.attrs[holder] as Attributes;
  const size = (name: 'width' | 'height') => {
    const value = pictureSize(attrs[name]);
    return value === undefined ? {} : { [name]: value };
  };
  const current: PictureFields = {
    src: attrs.src ?? '',
    alt: attrs.alt ?? '',
    ...size('width'),
    ...size('height'),
  };
  const cursor = editor.state.selection.getBookmark();
  const fields = await hooks.ask({ current, caption: false, decorative: attrs.alt === '' });
  // The same node still there (nodes are immutable: anything else changed it, or moved it).
  if (editor.isDestroyed || editor.state.doc.nodeAt(pos) !== node) return;
  const { tr } = editor.state;
  if (fields !== null) {
    const changed: Attributes = { src: fields.src, alt: fields.alt };
    if (fields.width !== undefined) changed.width = String(fields.width);
    if (fields.height !== undefined) changed.height = String(fields.height);
    // In the order written: new values in place, the language, the look and an id kept, a size the dialog dropped left
    // out.
    const next: Attributes = {};
    for (const [name, value] of Object.entries(attrs)) {
      if (Object.hasOwn(changed, name)) next[name] = changed[name] as string;
      else if (CONTENT_ATTRIBUTES.has(name) || name === CLASS_ATTRIBUTE || name === 'id') next[name] = value;
    }
    tr.setNodeAttribute(pos, holder, { ...next, ...changed });
  }
  editor.view.dispatch(tr.setSelection(cursor.resolve(tr.doc)));
  editor.view.focus();
}

/**
 * Opens the board on the drawn figure at the cursor and writes what is on it then, one undo step; the cursor stays. The
 * work of a while: it goes into the figure with that id, wherever a host has moved it meanwhile.
 */
async function editFigure(editor: Editor, hooks: PictureHooks, { pos, node, holder }: PictureAt) {
  const { id, lang } = node.attrs[holder] as Attributes;
  const dom = editor.view.nodeDOM(pos);
  const cursor = editor.state.selection.getBookmark();
  const drawing = await hooks.figure?.({
    current: node.attrs.drawing as string,
    lang: lang ?? languageAt(dom instanceof Element ? dom : editor.view.dom),
  });
  if (editor.isDestroyed) return;
  const { doc, tr } = editor.state;
  let at = doc.nodeAt(pos) === node ? pos : -1;
  doc.descendants((one, place) => {
    const held = drawnIn(one);
    if (at === -1 && held !== null && id !== undefined && (one.attrs[held] as Attributes).id === id)
      at = place;
    return at === -1;
  });
  if (at === -1) return;
  if (typeof drawing === 'string') closeHistory(tr.setNodeAttribute(at, 'drawing', drawing));
  if (at === pos) tr.setSelection(cursor.resolve(tr.doc));
  editor.view.dispatch(tr);
  editor.view.focus();
}

/**
 * What changes the picture at `at`: its dialog, or the board for a drawn figure. Null where there is none: music is
 * written in its card.
 */
function editing(editor: Editor, hooks: PictureHooks | undefined, at: PictureAt): (() => void) | null {
  if (hooks === undefined) return null;
  const tag = drawnTag(at.node);
  if (tag === null) return () => void editPicture(editor, hooks, at);
  if (tag === MUSIC_TAG || hooks.figure === undefined) return null;
  return () => void editFigure(editor, hooks, at);
}

/** A new line of text after the figure at `at`, the cursor in it. */
function lineAfter(editor: Editor, { pos, node }: PictureAt): boolean {
  const paragraph = editor.schema.nodes.paragraph;
  if (paragraph === undefined) return false;
  const after = pos + node.nodeSize;
  const tr = editor.state.tr.insert(after, paragraph.create());
  editor.view.dispatch(tr.setSelection(TextSelection.create(tr.doc, after + 1)).scrollIntoView());
  return true;
}

/**
 * A picture in text, a prompt or an option, a figure its author drew there or music: an inline atom keeping the
 * attributes, and what it is drawn from, as data.
 */
function pictureNode(authoring: Authoring): Node {
  return Node.create({
    name: PICTURE,
    group: 'inline',
    inline: true,
    atom: true,
    selectable: true,
    draggable: true,
    addAttributes: () => ({
      attributes: { default: {}, rendered: false, parseHTML: pictureAttributesOf },
      ...drawnAttributes((el) => el),
    }),
    parseHTML: () => [...PICTURE_TAGS].map((tag) => ({ tag })),
    renderHTML: ({ node }) => pictureSpec(node.attrs.attributes, drawnOf(node.attrs)),
    addNodeView:
      () =>
      ({ node, getPos, editor }) => {
        const view = shownIn(authoring, 'span', drawnOf(node.attrs));
        const line = () => pictureLine(editor);
        const place = placeTools(authoring, view.dom, { editor, getPos, box: view.dom, line });
        const render = (attrs: Record<string, unknown>) => {
          const attributes = attrs.attributes as Attributes;
          view.render(attributes, drawnOf(attrs));
          place(attributes.style);
        };
        render(node.attrs);
        return {
          dom: view.dom,
          update: sameKind(node, (next) => render(next.attrs)),
          stopEvent: (event) => (event.target as Element).closest?.('.astl-picture-handle') !== null,
        };
      },
  });
}

/** The update of a picture's view, which keeps to what it was made for: an image, a drawn figure or music. */
const sameKind =
  (made: PMNode, render: (next: PMNode) => void) =>
  (next: PMNode): boolean => {
    if (next.type !== made.type || drawnTag(next) !== drawnTag(made)) return false;
    render(next);
    return true;
  };

/**
 * A figure: a block whose editable content is its caption, with its picture's attributes as data (`picture`; and what it
 * is drawn from, for one the player draws), the attributes of the figure and of the caption as written, and whether the
 * caption comes first. An empty caption is left out of the source.
 */
function figureNode(authoring: Authoring): Node {
  const caption = (el: HTMLElement) => el.querySelector<HTMLElement>(`:scope > ${CAPTION_TAG}`);
  const pictureIn = (el: HTMLElement) =>
    [...el.children].find((one) => PICTURE_TAGS.has(one.localName)) ?? null;
  return Node.create({
    name: FIGURE,
    group: 'block',
    content: 'inline*',
    defining: true,
    isolating: true,
    addAttributes: () => ({
      attributes: { default: {}, rendered: false, parseHTML: plainOf },
      picture: {
        default: {},
        rendered: false,
        parseHTML: (el: HTMLElement) => pictureAttributesOf(pictureIn(el)),
      },
      ...drawnAttributes(pictureIn),
      caption: { default: {}, rendered: false, parseHTML: (el: HTMLElement) => plainOf(caption(el)) },
      captionFirst: {
        default: false,
        rendered: false,
        parseHTML: (el: HTMLElement) => el.firstElementChild?.localName === CAPTION_TAG,
      },
    }),
    parseHTML: () => [
      {
        tag: FIGURE_TAG,
        contentElement: (el) => caption(el) ?? el.ownerDocument.createElement(CAPTION_TAG),
      },
    ],
    renderHTML: ({ node }) => {
      const picture = pictureSpec(node.attrs.picture, drawnOf(node.attrs));
      if (node.content.size === 0) return [FIGURE_TAG, { ...node.attrs.attributes }, picture];
      const text: DOMOutputSpec = [CAPTION_TAG, { ...node.attrs.caption }, 0];
      return [
        FIGURE_TAG,
        { ...node.attrs.attributes },
        ...(node.attrs.captionFirst ? [text, picture] : [picture, text]),
      ];
    },
    addNodeView:
      () =>
      ({ node, getPos, editor }) => {
        const dom = document.createElement(FIGURE_TAG);
        dom.className = 'astl-figure';
        const picture = shownIn(authoring, 'div', drawnOf(node.attrs));
        const line = () => pictureLine(editor);
        const place = placeTools(authoring, picture.dom, { editor, getPos, box: dom, line });
        const contentDOM = document.createElement(CAPTION_TAG);
        dom.append(...(node.attrs.captionFirst ? [contentDOM, picture.dom] : [picture.dom, contentDOM]));
        const [paintFigure, paintCaption] = [painter(dom, FIGURE_TAG), painter(contentDOM, CAPTION_TAG)];
        const render = (attrs: Record<string, unknown>) => {
          picture.render(attrs.picture as Attributes, drawnOf(attrs));
          place((attrs.attributes as Attributes).style);
          paintFigure(attrs.attributes as Attributes);
          paintCaption(attrs.caption as Attributes);
        };
        // An empty caption says what goes there.
        contentDOM.dataset.placeholder = authoring.t(EDITOR_NAMESPACE, 'surface.caption');
        const show = (next: PMNode) => {
          render(next.attrs);
          contentDOM.toggleAttribute('data-empty', next.content.size === 0);
        };
        show(node);
        return {
          dom,
          contentDOM,
          update: sameKind(node, show),
          stopEvent: (event) => (event.target as Element).closest?.('.astl-picture-handle') !== null,
          // A drag of the handle writes the figure's width as it goes.
          ignoreMutation: (m) =>
            picture.dom.contains(m.target) || (m.target === dom && m.type === 'attributes'),
        };
      },
  });
}

/**
 * One part of a table: its tag, what it holds, its attributes as written (a cell's scope and spans among them). `only`
 * takes an element of that tag only when it says so (with priority over the part that takes the rest).
 */
const tablePart = (
  name: string,
  tag: string,
  content: string,
  more: Partial<NodeConfig> = {},
  only?: (el: HTMLElement) => boolean,
) =>
  Node.create({
    name,
    content,
    ...more,
    addAttributes: () => sourceAttributes,
    parseHTML: () => [
      only === undefined ? { tag } : { tag, priority: 60, getAttrs: (el) => (only(el) ? null : false) },
    ],
    renderHTML: ({ node }) => [tag, shownAttributes(node), 0],
  });

/**
 * A table's view: the table in a box that scrolls sideways, as the player has it, so a wide one never widens the page;
 * the table shows its own style and classes, and its language.
 */
const tableView: NonNullable<NodeConfig['addNodeView']> =
  () =>
  ({ node }) => {
    const dom = document.createElement('div');
    dom.className = 'astl-table';
    const scroller = document.createElement('div');
    scroller.className = 'astl-table-scroll';
    // Written as what it is (the editing it inherits): the caret reaches every cell, so the box needs no stop of its own.
    scroller.setAttribute('contenteditable', 'inherit');
    const table = document.createElement(TABLE_TAG);
    scroller.append(table);
    dom.append(scroller);
    const paint = painter(table, TABLE_TAG);
    const render = (attrs: Record<string, unknown>) => {
      const attributes = attrs.attributes as Attributes;
      paint(attributes);
      for (const name of ['lang', 'dir']) {
        const value = attributes[name];
        if (value === undefined) table.removeAttribute(name);
        else table.setAttribute(name, value);
      }
    };
    render(node.attrs);
    return { dom, contentDOM: table, update: updater(TABLE, render) };
  };

/**
 * A table, a block wherever a figure may be: its parts as nodes, so a cell's inline content, inline components among
 * it, is written where it stands, as in a paragraph; its caption likewise. Its shape (rows, columns, spans) is as the
 * source has it: the HTML view changes it (the browser gives rows written directly in a table a body).
 */
function tableNodes(blockTags: ReadonlySet<string>): Node[] {
  // No gap cursor between two cells or two rows: an arrow at a cell's end goes on to the next one, and typing never
  // makes a cell.
  const joined = { allowGapCursor: false };
  return [
    tablePart(TABLE, TABLE_TAG, `${TABLE_CAPTION}? ${TABLE_HEAD}? ${TABLE_BODY}+`, {
      ...joined,
      group: 'block',
      isolating: true,
      addNodeView: tableView,
    }),
    tablePart(TABLE_CAPTION, TABLE_CAPTION_TAG, 'inline*', { isolating: true }),
    tablePart(TABLE_HEAD, TABLE_HEAD_TAG, `${TABLE_ROW}+`, joined),
    tablePart(TABLE_BODY, TABLE_BODY_TAG, `${TABLE_ROW}+`, joined),
    tablePart(TABLE_ROW, TABLE_ROW_TAG, `(${TABLE_HEADER} | ${TABLE_CELL} | ${TABLE_BLOCK_CELL})+`, joined),
    tablePart(TABLE_HEADER, TABLE_HEADER_CELL_TAG, 'inline*', { isolating: true }),
    tablePart(TABLE_CELL, TABLE_CELL_TAG, 'inline*', { isolating: true }),
    // One question at most, the engine's rule; none where no block type is registered (no node is in the group then).
    tablePart(
      TABLE_BLOCK_CELL,
      TABLE_CELL_TAG,
      blockTags.size > 0 ? `${CELL_BLOCKS}* ${QUESTION}? ${CELL_BLOCKS}*` : `${CELL_BLOCKS}*`,
      { isolating: true },
      (el) => holdsBlocks(el, blockTags),
    ),
  ];
}

/**
 * A diagram's view: the diagram as the player draws it, with the player's own layout and lines (`@astl/player/diagram`,
 * imported with the first diagram shown), its nodes where the author writes in them. The lines' SVG and the mark the
 * layout watches the width by stand beside the diagram, outside what ProseMirror owns; the layout's own writes (the
 * nodes' places and sizes, the diagram's height and form) are no edit, so the views ignore them.
 */
const diagramView: NonNullable<NodeConfig['addNodeView']> =
  () =>
  ({ node }) => {
    const dom = document.createElement('div');
    dom.className = 'astl-diagram-host';
    const width = document.createElement('span');
    width.className = 'astl-diagram-width';
    width.contentEditable = 'false';
    const lines = document.createElementNS(SVG_NS, 'svg');
    lines.setAttribute('class', 'astl-diagram-lines');
    lines.setAttribute('aria-hidden', 'true');
    const diagram = document.createElement(DIAGRAM_TAG);
    dom.append(width, lines, diagram);
    const paint = painter(diagram, DIAGRAM_TAG);
    const render = (attrs: Record<string, unknown>) => {
      const attributes = attrs.attributes as Attributes;
      paint(attributes);
      for (const name of ['shape', 'variant', 'lang', 'dir']) {
        const value = attributes[name];
        if (value === undefined) diagram.removeAttribute(name);
        else diagram.setAttribute(name, value);
      }
    };
    render(node.attrs);
    let unwatch: (() => void) | null = null;
    let gone = false;
    // Watched again after each change, once ProseMirror has put the nodes in: a new node is watched too.
    const watch = () =>
      void import('@astl/player/diagram').then(({ watchDiagram }) => {
        if (gone) return;
        unwatch?.();
        unwatch = watchDiagram(diagram, lines, width);
      });
    queueMicrotask(watch);
    return {
      dom,
      contentDOM: diagram,
      update(next) {
        if (next.type.name !== DIAGRAM) return false;
        render(next.attrs);
        queueMicrotask(watch);
        return true;
      },
      ignoreMutation(mutation) {
        if (mutation.type === 'selection') return false;
        if (mutation.target === width || lines.contains(mutation.target)) return true;
        return (
          mutation.type === 'attributes' &&
          mutation.target === diagram &&
          (mutation.attributeName === 'style' || (mutation.attributeName ?? '').startsWith('data-'))
        );
      },
      destroy() {
        gone = true;
        unwatch?.();
      },
    };
  };

/**
 * A diagram's node: its look and its place, the id it is named by and the parent it hangs on (as data, for the layout,
 * never as the page's ids); the layout's places and sizes on it are no edit.
 */
const diagramNodeView =
  (type: string): NonNullable<NodeConfig['addNodeView']> =>
  () =>
  ({ node }) => {
    const dom = document.createElement(DIAGRAM_NODE_TAG);
    const paint = painter(dom, DIAGRAM_NODE_TAG);
    const render = (attrs: Record<string, unknown>) => {
      const attributes = attrs.attributes as Attributes;
      paint(attributes);
      for (const [name, target] of [
        ['palette', 'palette'],
        ['lang', 'lang'],
        ['dir', 'dir'],
        ['id', 'data-id'],
        ['parent', 'data-parent'],
      ] as const) {
        const value = attributes[name];
        if (value === undefined) dom.removeAttribute(target);
        else dom.setAttribute(target, value);
      }
    };
    render(node.attrs);
    return {
      dom,
      contentDOM: dom,
      update: updater(type, render),
      ignoreMutation: (mutation) =>
        mutation.type === 'attributes' &&
        mutation.target === dom &&
        (mutation.attributeName === 'style' ||
          ((mutation.attributeName ?? '').startsWith('data-') &&
            mutation.attributeName !== 'data-id' &&
            mutation.attributeName !== 'data-parent')),
    };
  };

/** Runs a command on the diagram at the cursor as one undo step; false where there is none or it cannot. */
function editDiagramAt(editor: Editor, edit: EditorDiagramEdit): boolean {
  const at = diagramAt(editor.state);
  if (at === null) return false;
  const tr = closeHistory(editor.state.tr);
  if (!editDiagramIn(tr, at, edit)) return false;
  editor.view.dispatch(tr.scrollIntoView());
  return true;
}

/**
 * An arrow key at the edge of a diagram's node moves the caret in reading order (`arrowFromNode`): down and the arrow
 * the node's text runs to go onwards, up and the other back.
 */
const diagramArrow =
  (key: 'left' | 'right' | 'up' | 'down') =>
  ({ editor }: { editor: Editor }): boolean => {
    const { view } = editor;
    if (diagramAt(view.state)?.item == null) return false;
    const rtl = () => {
      const at = view.domAtPos(view.state.selection.head).node;
      return (
        getComputedStyle(at instanceof Element ? at : (at.parentElement ?? view.dom)).direction === 'rtl'
      );
    };
    const onwards = key === 'down' ? true : key === 'up' ? false : (key === 'right') !== rtl();
    const next = arrowFromNode(view.state, onwards ? 1 : -1, () => view.endOfTextblock(key));
    if (next === null) return false;
    view.dispatch(view.state.tr.setSelection(next).scrollIntoView());
    return true;
  };

/**
 * A diagram (`<astl-diagram>`), where a frame may stand, and its nodes (`<astl-node>`): drawn as the player draws it
 * (`diagramView`), each node holding a line of inline content, or blocks with one question at most, as a table's data
 * cell does. Enter adds a node after the one with the cursor; in a tree or a map Tab hangs it on the node before it and
 * Shift+Tab lifts it a level; Backspace at the start of an empty node takes it away; an arrow key at a node's edge goes
 * to the next node or the one before in reading order.
 */
function diagramNodes(blockTags: ReadonlySet<string>): Node[] {
  const nodeOf = (name: string, content: string, blocks: boolean) =>
    Node.create({
      name,
      content,
      isolating: true,
      selectable: false,
      addAttributes: () => sourceAttributes,
      parseHTML: () => [
        {
          tag: DIAGRAM_NODE_TAG,
          context: `${DIAGRAM}/`,
          priority: 60,
          getAttrs: (el) => (holdsBlocks(el, blockTags) === blocks ? null : false),
        },
        // Out of place, its content stays where it is.
        { tag: DIAGRAM_NODE_TAG, skip: true, priority: 50 },
      ],
      renderHTML: ({ node }) => [DIAGRAM_NODE_TAG, { ...node.attrs.attributes }, 0],
      addNodeView: diagramNodeView(name),
    });
  return [
    Node.create({
      name: DIAGRAM,
      content: `(${DIAGRAM_NODE} | ${DIAGRAM_BLOCK_NODE})+`,
      isolating: true,
      // No gap cursor between its nodes: an arrow key at a node's end goes on to the next node in reading order, and
      // typing never makes a node of its own (Enter does).
      allowGapCursor: false,
      addAttributes: () => sourceAttributes,
      parseHTML: () => [{ tag: DIAGRAM_TAG }],
      renderHTML: ({ node }) => [DIAGRAM_TAG, { ...node.attrs.attributes }, 0],
      addNodeView: diagramView,
      addKeyboardShortcuts() {
        return {
          Enter: ({ editor }) => diagramAt(editor.state)?.item != null && editDiagramAt(editor, 'add'),
          Tab: ({ editor }) => {
            const at = diagramAt(editor.state);
            if (at === null || !takesTab(at)) return false;
            editDiagramAt(editor, 'branch');
            return true;
          },
          'Shift-Tab': ({ editor }) => {
            const at = diagramAt(editor.state);
            if (at === null || !takesTab(at)) return false;
            editDiagramAt(editor, 'lift');
            return true;
          },
          Backspace: ({ editor }) => {
            const at = diagramAt(editor.state);
            return at !== null && emptyNodeAt(editor.state, at) && editDiagramAt(editor, 'remove');
          },
          ArrowLeft: diagramArrow('left'),
          ArrowRight: diagramArrow('right'),
          ArrowUp: diagramArrow('up'),
          ArrowDown: diagramArrow('down'),
        };
      },
    }),
    nodeOf(DIAGRAM_NODE, 'inline*', false),
    nodeOf(
      DIAGRAM_BLOCK_NODE,
      blockTags.size > 0 ? `${CELL_BLOCKS}* ${QUESTION}? ${CELL_BLOCKS}*` : `${CELL_BLOCKS}*`,
      true,
    ),
  ];
}

/** The attributes a chart's drawing reads, set on the chart and its host; `data` stays off: the author edits its table. */
const CHART_LOOK: readonly string[] = [
  ...EDITOR_CHART_ATTRIBUTES.filter((name) => name !== 'data'),
  'lang',
  'dir',
];

/**
 * A chart's view: the drawing as the player draws it (`@astl/player/chart`, imported with the first chart shown) above
 * its table, which the author edits as any table; each change to the chart or its table draws it again, a field in a
 * cell standing as the student's question mark. The drawing stands beside the chart, outside what ProseMirror owns, in
 * a host that carries the chart's type and look for its stylesheet; its own writes are no edit.
 */
const chartView: NonNullable<NodeConfig['addNodeView']> =
  () =>
  ({ node }) => {
    const dom = document.createElement('div');
    dom.className = 'astl-chart-host';
    const figure = document.createElement('div');
    figure.className = 'astl-chart-figure';
    figure.contentEditable = 'false';
    figure.setAttribute('aria-hidden', 'true');
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('class', 'astl-chart-svg');
    svg.setAttribute('focusable', 'false');
    const legend = document.createElement('ul');
    legend.className = 'astl-chart-legend';
    legend.hidden = true;
    figure.append(svg, legend);
    const chart = document.createElement(CHART_TAG);
    dom.append(figure, chart);
    const paint = painter(chart, CHART_TAG);
    const render = (attrs: Record<string, unknown>) => {
      const attributes = attrs.attributes as Attributes;
      paint(attributes);
      for (const name of CHART_LOOK) {
        const value = attributes[name];
        for (const target of [chart, dom]) {
          if (value === undefined) target.removeAttribute(name);
          else target.setAttribute(name, value);
        }
      }
    };
    render(node.attrs);
    let unwatch: (() => void) | null = null;
    let gone = false;
    const draw = () =>
      void import('@astl/player/chart').then(({ redrawChart, watchChart }) => {
        if (gone) return;
        unwatch ??= watchChart(chart, figure);
        redrawChart(chart);
      });
    queueMicrotask(draw);
    return {
      dom,
      contentDOM: chart,
      update(next) {
        if (next.type.name !== CHART) return false;
        render(next.attrs);
        queueMicrotask(draw);
        return true;
      },
      ignoreMutation(mutation) {
        if (mutation.type === 'selection') return false;
        if (figure.contains(mutation.target)) return true;
        return (
          mutation.type === 'attributes' &&
          (mutation.target === chart || mutation.target === dom) &&
          (mutation.attributeName === 'style' || (mutation.attributeName ?? '').startsWith('data-'))
        );
      },
      destroy() {
        gone = true;
        unwatch?.();
      },
    };
  };

/**
 * A chart (`<astl-chart>`), where a frame may stand: one table, its data, which the author edits as any table, drawn
 * above it as the player draws it (`chartView`). No gap cursor in it: its table is all it holds.
 */
const chartNode = Node.create({
  name: CHART,
  group: 'block',
  content: TABLE,
  isolating: true,
  allowGapCursor: false,
  addAttributes: () => sourceAttributes,
  parseHTML: () => [{ tag: CHART_TAG }],
  renderHTML: ({ node }) => [CHART_TAG, { ...node.attrs.attributes }, 0],
  addNodeView: chartView,
});

/**
 * A horizontal rule: an atom, selected whole, with its attributes as written. Its view holds the rule in a box with room
 * above and below it, so a pointer can take a line one pixel high; the rule itself shows the author's style and classes,
 * and the tag's rules reach it.
 */
const ruleNode: Node = Node.create({
  name: RULE,
  group: 'block',
  atom: true,
  selectable: true,
  addAttributes: () => ({ attributes: { default: {}, rendered: false, parseHTML: plainOf } }),
  parseHTML: () => [{ tag: RULE_TAG }],
  renderHTML: ({ node }) => [RULE_TAG, { ...node.attrs.attributes }],
  addNodeView:
    () =>
    ({ node }) => {
      const dom = document.createElement('div');
      dom.className = 'astl-rule';
      dom.contentEditable = 'false';
      const rule = document.createElement(RULE_TAG);
      dom.append(rule);
      const paint = painter(rule, RULE_TAG);
      const render = (attrs: Record<string, unknown>) => {
        const attributes = attrs.attributes as Attributes;
        paint(attributes);
        for (const name of ['lang', 'dir']) {
          const value = attributes[name];
          if (value === undefined) rule.removeAttribute(name);
          else rule.setAttribute(name, value);
        }
      };
      render(node.attrs);
      return { dom, update: updater(RULE, render), ignoreMutation: () => true };
    },
});

/**
 * A badge: an atom in text, its attributes and its text as data; the card edits them. Its view holds a badge as the
 * player draws it (the same tag and look), so the author sees the shape the student will; the selection ring goes on
 * the box around it, since a shield's or a tag's clip would cut a ring of its own.
 */
const badgeNode: Node = Node.create({
  name: BADGE,
  group: 'inline',
  inline: true,
  atom: true,
  selectable: true,
  addAttributes: () => ({
    ...sourceAttributes,
    text: { default: '', rendered: false, parseHTML: (el: HTMLElement) => el.textContent ?? '' },
  }),
  parseHTML: () => [{ tag: BADGE_TAG }],
  renderHTML: ({ node }) => [BADGE_TAG, { ...node.attrs.attributes }, node.attrs.text as string],
  addNodeView:
    () =>
    ({ node }) => {
      const dom = document.createElement('span');
      dom.className = 'astl-badge-box';
      dom.contentEditable = 'false';
      const badge = document.createElement(BADGE_TAG);
      dom.append(badge);
      const paint = painter(badge, BADGE_TAG);
      const render = (attrs: Record<string, unknown>) => {
        const attributes = attrs.attributes as Attributes;
        paint(attributes);
        for (const name of [...BADGE_ATTRIBUTES, 'lang', 'dir']) {
          const value = attributes[name];
          if (value === undefined) badge.removeAttribute(name);
          else badge.setAttribute(name, value);
        }
        badge.textContent = attrs.text as string;
      };
      render(node.attrs);
      return { dom, update: updater(BADGE, render), ignoreMutation: () => true };
    },
});

/** The node name of `<astl-page>`. */
const PAGE = 'astlPage';

/** What holds blocks on a page, besides a document without pages. */
const HOLDERS: ReadonlySet<string> = new Set([
  PAGE,
  LAYOUT_COLUMN,
  BOX,
  TASK,
  SUBTASK,
  MATERIALS,
  STEP,
  NOTE,
]);

/**
 * What a page or a document without pages holds: blocks, layouts, frames, steps, speech bubbles, margin notes, help for
 * students and Check elements. A reference sheet too: what may not stand there is kept as written, for the issues to
 * name it.
 */
const PAGE_CONTENT = `(block | ${LAYOUT} | ${BOX} | ${STEPS} | ${TASK} | ${DIAGRAM} | ${BUBBLE} | ${NOTE} | ${HELP} | ${CHECK})+`;

/**
 * A layout: `<astl-columns>` with its `<astl-column>`s, under their real tags (nothing in them asks for a node view).
 * Outside the `block` group, so one holds no other, nor does a list or a rich block. Isolating: Backspace at the start
 * of a column or Delete at its end stays in it. `astl-match` has a child `astl-column` too, kept apart by the parse
 * rules' context: only a layout's direct child is a layout's column, and there these rules go first.
 */
const layoutNodes: readonly Node[] = [
  Node.create({
    name: LAYOUT,
    content: `${LAYOUT_COLUMN}{${MIN_COLUMNS},${MAX_COLUMNS}}`,
    isolating: true,
    addAttributes: () => sourceAttributes,
    addKeyboardShortcuts() {
      return {
        // Isolating keeps Backspace in a column; at the start of an empty layout, it takes the layout away.
        Backspace: ({ editor }) => {
          const { selection } = editor.state;
          const at = layoutAt(editor.state);
          const { $from } = selection;
          if (at === null || !selection.empty || $from.parentOffset > 0 || !isEmptyLayout(at.node))
            return false;
          if ($from.pos !== at.pos + 3) return false;
          const tr = closeHistory(editor.state.tr);
          deleteBlockIn(tr, at, true);
          editor.view.dispatch(tr.scrollIntoView());
          return true;
        },
      };
    },
    parseHTML: () => [{ tag: COLUMNS_TAG }],
    renderHTML: ({ node }) => [COLUMNS_TAG, shownAttributes(node), 0],
  }),
  Node.create({
    name: LAYOUT_COLUMN,
    content: `(block | ${BOX} | ${STEPS} | ${TASK} | ${DIAGRAM} | ${BUBBLE} | ${NOTE} | ${CHECK})+`,
    isolating: true,
    selectable: false,
    addAttributes: () => sourceAttributes,
    parseHTML: () => [
      { tag: COLUMN_TAG, context: `${LAYOUT}/`, priority: 60 },
      // Out of place, its content stays where it is: no match made up to hold it.
      { tag: COLUMN_TAG, context: `doc/|${PAGE}/|${SHEET}/|${LAYOUT_COLUMN}/`, skip: true, priority: 60 },
    ],
    renderHTML: ({ node }) => [COLUMN_TAG, shownAttributes(node), 0],
  }),
];

/** The icon of a frame's title, as the player draws it (`BOX_ICON_PATHS`), or null for none or one it does not know. */
function boxIcon(name: string | undefined): SVGSVGElement | null {
  const path = name === undefined ? undefined : BOX_ICON_PATHS[name];
  if (path === undefined) return null;
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 20 20');
  svg.setAttribute('aria-hidden', 'true');
  svg.classList.add('astl-box-icon');
  svg.appendChild(document.createElementNS(SVG_NS, 'path')).setAttribute('d', path);
  return svg;
}

/**
 * The element whose children a frame, a task or a step is parsed from: itself, with an empty `head` (its title or
 * instruction) put first when it does not start with one. The source leaves an empty head out, and a frame's title is
 * optional in the format, but the node needs it first; ProseMirror's parser fills nothing in before content that does
 * not fit, so the content would go after the frame and the frame would keep an empty line. The element is the parser's
 * own copy (the source's, a snippet's or the clipboard's): an element of the surface comes with its head drawn.
 */
function withHead(head: string): (dom: globalThis.Node) => HTMLElement {
  return (dom) => {
    const element = dom as HTMLElement;
    const first = firstIn(element);
    if ((first as Element | null)?.localName !== head)
      element.insertBefore(element.ownerDocument.createElement(head), first);
    return element;
  };
}

/**
 * Takes away the empty step at `depth` around the cursor in `tr`, the cursor at the end of what is before it. The only
 * step takes the steps with it when they hold nothing else; false, changing nothing, when they do.
 */
function removeEmptyStep(editor: Editor, tr: Transaction, depth: number): boolean {
  const { $from } = editor.state.selection;
  const steps = $from.node(depth - 2);
  if ($from.node(depth - 1).childCount > 1) {
    const pos = $from.before(depth);
    tr.delete(pos, $from.after(depth));
    cursorFrom(tr, pos, -1);
  } else if (isBlank(steps)) deleteBlockIn(tr, { pos: $from.before(depth - 2), node: steps }, true);
  else return false;
  editor.view.dispatch(tr.scrollIntoView());
  return true;
}

/** Where a frame's blocks start: after its title and tag. */
const frameStart = (box: PMNode, pos: number): number => {
  let start = pos + 1;
  for (let i = 0; i < headCount(box); i++) start += box.child(i).nodeSize;
  return start;
};

/**
 * The view of a title (a frame's, a step's), whose words stand in one span: there an empty one shows what to write
 * (`BOX_EMPTY`), and a frame's icon goes before it (`BOX_ICON`). Both come with the decorations, as the title's own
 * attributes stay as they are when they change.
 */
const titleView =
  (name: string, tag: string): NonNullable<NodeConfig['addNodeView']> =>
  () =>
  ({ node, decorations }) => {
    const dom = document.createElement(tag);
    const paint = painter(dom, tag);
    const text = dom.appendChild(document.createElement('span'));
    text.className = 'astl-box-text';
    let shown: string | null = null;
    const render = (attrs: Record<string, unknown>, decorated: readonly Decoration[]) => {
      const attributes = attrs.attributes as Attributes;
      paint(attributes);
      mirror(dom, attributes, ['lang', 'dir']);
      const specs = decorated as unknown as readonly { spec: Record<string, unknown> }[];
      const empty = specIn(specs, BOX_EMPTY);
      text.classList.toggle('astl-box-empty', empty !== null);
      if (empty === null) delete text.dataset.placeholder;
      else text.dataset.placeholder = empty;
      const icon = specIn(specs, BOX_ICON);
      if (icon === shown) return;
      shown = icon;
      dom.querySelector(':scope > .astl-box-icon')?.remove();
      const svg = boxIcon(icon ?? undefined);
      if (svg !== null) dom.prepend(svg);
    };
    render(node.attrs, decorations);
    return {
      dom,
      contentDOM: text,
      update: (next, decorated) => {
        if (next.type.name !== name) return false;
        render(next.attrs, decorated);
        return true;
      },
      // The icon is the view's own, and a step's title is placed by its layout: their changes are no edits.
      ignoreMutation: (mutation) => !text.contains(mutation.target) && mutation.type !== 'selection',
    };
  };

/**
 * A frame: `<astl-box>` with its title (`<astl-box-title>`, always there in the editor: empty, it is not written) and
 * its tag (`<astl-box-tag>`), then blocks, layouts and Check elements, under their real tags; the title's view puts the
 * frame's icon before its text, as the player draws it. Outside the `block` group, so a list or a rich block holds
 * none; isolating, so Backspace at the start of its title or Delete at the end of its last block stays in it. Enter in
 * its title goes on in its tag or its first block; Backspace at the start of its tag or first block goes back to the
 * end of the title or tag before it, never joining them (an empty tag goes, and an empty paragraph with blocks after
 * it), and at the start of an empty frame takes the frame away; Delete at the end of its title or tag stays there. A
 * frame in a frame, out of place, leaves its content where it is.
 */
const boxNodes: readonly Node[] = [
  Node.create({
    name: BOX,
    content: `${BOX_TITLE} ${BOX_LABEL}? (block | ${LAYOUT} | ${STEPS} | ${TASK} | ${DIAGRAM} | ${BUBBLE} | ${NOTE} | ${CHECK})+`,
    isolating: true,
    addAttributes: () => sourceAttributes,
    addKeyboardShortcuts() {
      return {
        Enter: ({ editor }) => {
          const { $from } = editor.state.selection;
          if (!isHead($from.parent) || $from.depth < 2) return false;
          const tr = editor.state.tr.deleteSelection();
          // By the frame's own place, which stays: what goes with the selection can be all from the title on.
          const pos = $from.before($from.depth - 1);
          const box = tr.doc.nodeAt(pos);
          const index = $from.index($from.depth - 1);
          const next = box?.maybeChild(index + 1);
          if (!box || !next) return false;
          let at = tr.doc.resolve(pos + 1).posAtIndex(index + 1);
          if (!next.isTextblock) {
            const paragraph = tr.doc.type.schema.nodes.paragraph;
            if (paragraph === undefined) return false;
            at = frameStart(box, pos);
            tr.insert(at, paragraph.create());
          }
          editor.view.dispatch(tr.setSelection(TextSelection.create(tr.doc, at + 1)).scrollIntoView());
          return true;
        },
        Backspace: ({ editor }) => {
          const { selection } = editor.state;
          const { $from } = selection;
          if (!selection.empty || $from.parentOffset > 0 || $from.depth < 2) return false;
          const box = $from.node($from.depth - 1);
          if (![BOX, TASK, STEP, NOTE].includes(box.type.name)) return false;
          const pos = $from.before($from.depth - 1);
          const index = $from.index($from.depth - 1);
          const tr = closeHistory(editor.state.tr);
          if (index === 0) {
            if (!isEmptyFrame(box)) return false;
            if (box.type.name === STEP) return removeEmptyStep(editor, tr, $from.depth - 1);
            deleteBlockIn(tr, { pos, node: box }, true);
            editor.view.dispatch(tr.scrollIntoView());
            return true;
          }
          if (!isHead(box.child(index - 1))) return false;
          const here = $from.parent;
          const blocks = box.childCount - headCount(box);
          // A tag of a frame or a task, after its title or instruction.
          const emptyTag = isHead(here) && here.content.size === 0;
          const emptyLine = here.type.name === 'paragraph' && here.content.size === 0 && blocks > 1;
          if (emptyTag || emptyLine) tr.delete($from.before(), $from.after());
          // The end of the title or tag before: what precedes it in the frame did not move.
          tr.setSelection(TextSelection.create(tr.doc, $from.before() - 1));
          editor.view.dispatch(tr.scrollIntoView());
          return true;
        },
        Delete: ({ editor }) => {
          const { selection } = editor.state;
          const { $from } = selection;
          return selection.empty && isHead($from.parent) && $from.parentOffset === $from.parent.content.size;
        },
      };
    },
    parseHTML: () => [
      // A frame in a frame is out of place: its content stays where it is.
      { tag: BOX_TAG, context: `${BOX}/`, skip: true, priority: 60 },
      // Its title first, an empty one where the source has none.
      { tag: BOX_TAG, contentElement: withHead(BOX_TITLE_TAG) },
    ],
    renderHTML: ({ node }) => [BOX_TAG, shownAttributes(node), 0],
  }),
  Node.create({
    name: BOX_TITLE,
    content: 'inline*',
    defining: true,
    selectable: false,
    addAttributes: () => sourceAttributes,
    parseHTML: () => [
      { tag: BOX_TITLE_TAG, context: `${BOX}/`, priority: 60 },
      // Out of place, its content stays where it is.
      { tag: BOX_TITLE_TAG, skip: true, priority: 59 },
    ],
    // An empty title is not written (`sourceOf`): a frame has none until the author writes one.
    renderHTML: ({ node }) => [BOX_TITLE_TAG, { ...node.attrs.attributes }, 0],
    addNodeView: titleView(BOX_TITLE, BOX_TITLE_TAG),
  }),
  Node.create({
    name: BOX_LABEL,
    content: 'inline*',
    defining: true,
    selectable: false,
    addAttributes: () => sourceAttributes,
    parseHTML: () => [
      { tag: BOX_LABEL_TAG, context: `${BOX}/`, priority: 60 },
      { tag: BOX_LABEL_TAG, skip: true, priority: 59 },
    ],
    renderHTML: ({ node }) => [BOX_LABEL_TAG, shownAttributes(node), 0],
  }),
];

/**
 * The element steps are parsed from: itself, with what to get ready first and every step in one list, as the surface has
 * them (the clipboard has that list too, a source has not). What stands loose between them goes in a step of its own, and
 * a second list of what to get ready into the first, so nothing written is lost.
 */
function stepsElement(dom: globalThis.Node): HTMLElement {
  const element = dom as HTMLElement;
  const { ownerDocument } = element;
  const list = ownerDocument.createElement('div');
  list.className = STEP_LIST_CLASS;
  let materials: Element | null = null;
  let loose: Element | null = null;
  const parts = [...element.childNodes].flatMap((child) =>
    (child as Element).classList?.contains(STEP_LIST_CLASS) ? [...child.childNodes] : [child],
  );
  for (const part of parts) {
    const tag = (part as Element).localName;
    if (tag === MATERIALS_TAG) {
      if (materials === null) materials = part as Element;
      else materials.append(...part.childNodes);
    } else if (tag === STEP_TAG) {
      list.append(part);
      loose = null;
    } else if (tag !== undefined || (part.textContent ?? '').trim() !== '') {
      loose ??= list.appendChild(ownerDocument.createElement(STEP_TAG));
      loose.append(part);
    }
  }
  if (list.children.length === 0) list.append(ownerDocument.createElement(STEP_TAG));
  element.replaceChildren(...(materials === null ? [] : [materials]), list);
  return element;
}

/**
 * The view of steps: their own tag and attributes, which the stylesheet reads, with the player's own watch of the room
 * they have (`@astl/player/steps`, imported with the first steps shown). What it writes on them and on their parts is no
 * edit, so their views ignore it. The heading of what to get ready is on it as data (`data-head`), drawn by the
 * stylesheet: it is no text of the author's.
 */
const stepsView =
  (authoring: Authoring): NonNullable<NodeConfig['addNodeView']> =>
  () =>
  ({ node, editor }) => {
    const dom = document.createElement(STEPS_TAG);
    const paint = painter(dom, STEPS_TAG);
    const render = (attrs: Record<string, unknown>) => {
      const attributes = attrs.attributes as Attributes;
      paint(attributes);
      mirror(dom, attributes, ['variant', 'lang', 'dir']);
    };
    render(node.attrs);
    let unwatch: (() => void) | null = null;
    let gone = false;
    // Watched again after each change, once ProseMirror has put the steps in: a new one is watched too.
    const watch = () =>
      void import('@astl/player/steps').then(({ materialsHead, watchSteps }) => {
        if (gone) return;
        const materials = dom.querySelector<HTMLElement>(`:scope > ${MATERIALS_TAG}`);
        if (materials !== null) {
          const document = editor.state.doc.attrs.attributes as Attributes;
          const own = materials.closest('[lang]');
          const lang =
            own !== null && editor.view.dom.contains(own) ? own.getAttribute('lang') : document.lang;
          materials.dataset.head = materialsHead(lang, authoring.locale).text;
        }
        unwatch?.();
        unwatch = watchSteps(dom);
      });
    queueMicrotask(watch);
    return {
      dom,
      contentDOM: dom,
      update(next) {
        if (next.type.name !== STEPS) return false;
        render(next.attrs);
        queueMicrotask(watch);
        return true;
      },
      ignoreMutation: (mutation) => mutation.type === 'attributes' && mutation.target === dom,
      destroy() {
        gone = true;
        unwatch?.();
      },
    };
  };

/** The view of a part of steps: its own tag and the attributes the stylesheet reads. What the layout writes is no edit. */
const stepsPartView =
  (name: string, tag: string, names: readonly string[]): NonNullable<NodeConfig['addNodeView']> =>
  () =>
  ({ node }) => {
    const dom = document.createElement(tag);
    if (name === STEP_LIST) dom.className = STEP_LIST_CLASS;
    const paint = painter(dom, tag);
    const render = (attrs: Record<string, unknown>) => {
      const attributes = (attrs.attributes ?? {}) as Attributes;
      paint(attributes);
      mirror(dom, attributes, names);
    };
    render(node.attrs);
    return {
      dom,
      contentDOM: dom,
      update: updater(name, render),
      ignoreMutation: (mutation) => mutation.type === 'attributes' && mutation.target === dom,
    };
  };

/**
 * Steps: `<astl-steps>` with what to get ready (`<astl-materials>`, when there is something), then a list with its steps,
 * which only the surface has, as the player draws it (a source has the steps alone: `sourceOf`). A step
 * (`<astl-step>`) has its title first (`<astl-step-title>`, always there in the editor: empty, it is not written), then
 * blocks, diagrams, margin notes and Check elements: no layout, frame or task, nor steps; what to get ready holds the
 * format's rich blocks, and fields in its text. The look is the player's (`stepsView`). The keys are a frame's: Enter in
 * a title goes on in the step's first block, Backspace never joins that block to the title nor a step to the one before
 * it, and takes an empty step away. Steps in steps, out of place, leave their content where it is.
 */
const stepsNodes = (authoring: Authoring): readonly Node[] => [
  Node.create({
    name: STEPS,
    content: `${MATERIALS}? ${STEP_LIST}`,
    isolating: true,
    addAttributes: () => sourceAttributes,
    parseHTML: () => [
      { tag: STEPS_TAG, context: `${STEP}/|${MATERIALS}/`, skip: true, priority: 60 },
      { tag: STEPS_TAG, contentElement: stepsElement },
    ],
    renderHTML: ({ node }) => [STEPS_TAG, { ...node.attrs.attributes }, 0],
    addNodeView: stepsView(authoring),
  }),
  Node.create({
    name: MATERIALS,
    content: FLOW,
    isolating: true,
    selectable: false,
    addAttributes: () => sourceAttributes,
    parseHTML: () => [
      { tag: MATERIALS_TAG, context: `${STEPS}/`, priority: 60 },
      { tag: MATERIALS_TAG, skip: true, priority: 59 },
    ],
    renderHTML: ({ node }) => [MATERIALS_TAG, { ...node.attrs.attributes }, 0],
    addNodeView: stepsPartView(MATERIALS, MATERIALS_TAG, ['lang', 'dir']),
  }),
  Node.create({
    name: STEP_LIST,
    content: `${STEP}+`,
    selectable: false,
    parseHTML: () => [{ tag: `div.${STEP_LIST_CLASS}`, context: `${STEPS}/`, priority: 60 }],
    renderHTML: () => ['div', { class: STEP_LIST_CLASS }, 0],
    addNodeView: stepsPartView(STEP_LIST, 'div', []),
  }),
  Node.create({
    name: STEP,
    content: `${STEP_TITLE} (block | ${DIAGRAM} | ${BUBBLE} | ${NOTE} | ${CHECK})+`,
    isolating: true,
    selectable: false,
    addAttributes: () => sourceAttributes,
    parseHTML: () => [
      // Its title first, an empty one where the source has none.
      {
        tag: STEP_TAG,
        context: `${STEP_LIST}/`,
        contentElement: withHead(STEP_TITLE_TAG),
        priority: 60,
      },
      { tag: STEP_TAG, skip: true, priority: 59 },
    ],
    renderHTML: ({ node }) => [STEP_TAG, { ...node.attrs.attributes }, 0],
    addNodeView: stepsPartView(STEP, STEP_TAG, ['palette', 'lang', 'dir']),
  }),
  Node.create({
    name: STEP_TITLE,
    content: 'inline*',
    defining: true,
    selectable: false,
    addAttributes: () => sourceAttributes,
    parseHTML: () => [
      { tag: STEP_TITLE_TAG, context: `${STEP}/`, priority: 60 },
      { tag: STEP_TITLE_TAG, skip: true, priority: 59 },
    ],
    // An empty title is not written (`sourceOf`).
    renderHTML: ({ node }) => [STEP_TITLE_TAG, { ...node.attrs.attributes }, 0],
    addNodeView: titleView(STEP_TITLE, STEP_TITLE_TAG),
  }),
];

/** Sets or takes away each of `names` on `dom`, as `attributes` has it. */
function mirror(dom: Element, attributes: Attributes, names: readonly string[]): void {
  for (const name of names) {
    const value = attributes[name];
    if (value === undefined) dom.removeAttribute(name);
    else dom.setAttribute(name, value);
  }
}

/**
 * An element of the page where the format lets one stand, a speech bubble or a margin note, or in one of `more`; a
 * snippet, or what is pasted, is in a `div` or a `body`.
 */
const inPlace = (tag: string, ...more: readonly string[]): string =>
  `:is(${[
    'astl-doc',
    'astl-page',
    REFERENCE_TAG,
    `${COLUMNS_TAG} > ${COLUMN_TAG}`,
    BOX_TAG,
    TASK_TAG,
    SUBTASK_TAG,
    STEP_TAG,
    'div',
    'body',
    ...more,
  ].join()}) > ${tag}`;

/**
 * The view of a speech bubble: the player's parts, drawn by the same stylesheet: who speaks, and the box of the words,
 * which an author's style dresses, all but where the bubble stands (`bubbleStyle`). Who speaks is no text of the page: a
 * press there puts the cursor in the bubble and opens its form (`edit`), which sets it. The box draws its tail with both
 * of its pseudo-elements, so the words are in an element of their own, with their placeholder.
 */
const bubbleView =
  (authoring: Authoring, edit?: () => void): NonNullable<NodeConfig['addNodeView']> =>
  () =>
  ({ node, getPos, editor }) => {
    const t = (key: string) => authoring.t(EDITOR_NAMESPACE, key);
    const part = (tag: 'span' | 'div', name: string, parent: HTMLElement): HTMLElement => {
      const el = parent.appendChild(document.createElement(tag));
      el.className = `astl-bubble-${name}`;
      return el;
    };
    const dom = document.createElement(BUBBLE_TAG);
    const who = part('span', 'who', dom);
    who.contentEditable = 'false';
    who.title = t('style.target.bubble');
    const box = part('div', 'words', part('div', 'say', dom));
    box.setAttribute('role', 'blockquote');
    const contentDOM = box.appendChild(document.createElement('div'));
    contentDOM.dataset.placeholder = t('surface.bubbleWords');
    const paint = painter(box, BUBBLE_TAG);
    /** The speaker's picture, an empty round in its place when it cannot show, and their name, or what to write. */
    const showSpeaker = (name: string, face: Attributes | null) => {
      who.replaceChildren();
      if (face !== null) {
        const { src = '', alt = '' } = face;
        const drawn = drawnOf(face);
        const tag = drawn?.tag ?? 'img';
        const shown =
          drawn === null
            ? src.trim() !== '' && authoring.urlPolicy(src, { tag: 'img', attribute: 'src' })
            : canDraw(drawn);
        const picture = document.createElement(shown ? tag : 'span');
        painter(picture, tag)(face);
        picture.classList.add('astl-bubble-face');
        who.append(picture);
        if (picture instanceof HTMLImageElement)
          Object.assign(picture, { draggable: false, referrerPolicy: 'no-referrer', alt, src });
        else if (drawn === null)
          picture.title = `${pictureText(authoring, alt)} ${t('surface.picture.blocked')}`;
        else if (shown) draw(authoring, picture, who, face, drawn);
        else picture.title = brokenText(authoring, drawn);
      }
      if (name === '' && face !== null) return;
      const label = part('span', 'name', who);
      label.textContent = name === '' ? t('surface.bubbleSpeaker') : name;
      if (name === '') Object.assign(label, { lang: authoring.locale, dir: directionOf(authoring.locale) });
      label.toggleAttribute('data-empty', name === '');
    };
    let shown: PMNode['attrs'] | null = null;
    const render = (next: PMNode) => {
      contentDOM.toggleAttribute('data-empty', next.content.size === 0);
      // Only what is said changed: the picture is not loaded again at every key.
      if (next.attrs === shown) return;
      shown = next.attrs;
      const attributes = next.attrs.attributes as Attributes;
      const { place, box: dress } = bubbleStyle(attributes.style ?? '');
      dom.style.cssText = place;
      paint({ ...attributes, style: dress });
      mirror(dom, attributes, ['side', 'palette', 'lang', 'dir']);
      showSpeaker(attributes.speaker ?? '', next.attrs.face as Attributes | null);
    };
    render(node);
    // The press keeps the focus and the cursor of the text; the click moves the cursor in, when it is elsewhere.
    who.addEventListener('mousedown', (event) => event.preventDefault());
    who.addEventListener('click', () => {
      const pos = getPos();
      if (typeof pos !== 'number') return;
      editor.view.focus();
      if (bubbleAt(editor.state)?.pos !== pos) {
        const { doc, tr } = editor.state;
        const end = pos + 1 + (doc.nodeAt(pos)?.content.size ?? 0);
        editor.view.dispatch(tr.setSelection(TextSelection.create(doc, end)));
      }
      edit?.();
    });
    return {
      dom,
      contentDOM,
      update(next) {
        if (next.type.name !== BUBBLE) return false;
        render(next);
        return true;
      },
      stopEvent: (event) => who.contains(event.target as globalThis.Node),
      ignoreMutation: (mutation) => mutation.type !== 'selection' && !contentDOM.contains(mutation.target),
    };
  };

/**
 * A speech bubble (`<astl-bubble>`): text, as a paragraph holds it, with the speaker's picture, which it opens with in a
 * source, as data (`face`, with what it is drawn from for one the player draws). Isolating, outside the `block` group: it
 * goes where the format lets one stand, and no list, quote or heading is made of it. The keys make a dialogue of bubbles:
 * Enter goes on in the answer, the next bubble, on the other side, and in an empty one ends the dialogue; Backspace takes
 * an empty bubble away and joins one to the bubble right before it, as Delete does with the one after it (`bubbles.ts`).
 */
const bubbleNode = (authoring: Authoring, edit?: () => void): Node =>
  Node.create({
    name: BUBBLE,
    content: 'inline*',
    isolating: true,
    addAttributes: () => ({
      ...sourceAttributes,
      face: {
        default: null,
        rendered: false,
        parseHTML: (el: HTMLElement) => {
          const picture = faceFirstIn(el);
          return picture === null ? null : { ...pictureAttributesOf(picture), ...contentOf(picture) };
        },
      },
    }),
    addKeyboardShortcuts() {
      const run = (editor: Editor, build: (tr: Transaction) => boolean): boolean => {
        const tr = closeHistory(editor.state.tr);
        if (!build(tr)) return false;
        editor.view.dispatch(tr.scrollIntoView());
        return true;
      };
      return {
        Enter: ({ editor }) => run(editor, breakBubbleIn),
        'Shift-Enter': ({ editor }) => run(editor, breakLineIn),
        Backspace: ({ editor }) => run(editor, (tr) => joinBubbleIn(tr, -1)),
        Delete: ({ editor }) => run(editor, (tr) => joinBubbleIn(tr, 1)),
      };
    },
    parseHTML: () => [
      {
        tag: inPlace(BUBBLE_TAG, NOTE_TAG),
        // The words: in the clipboard they are in an element of their own; in a source, all but the speaker's picture,
        // read by now (the element is the parser's own copy).
        contentElement: (dom) => {
          const bubble = dom as HTMLElement;
          faceFirstIn(bubble)?.remove();
          return bubble.querySelector<HTMLElement>(`:scope > .${BUBBLE_WORDS_CLASS}`) ?? bubble;
        },
      },
      // Out of place (in a paragraph, a list, a cell), its words stay where they are.
      { tag: BUBBLE_TAG, skip: true, priority: 40 },
    ],
    renderHTML: ({ node }) => {
      const face = (node.attrs.face ?? {}) as Attributes;
      const drawn = drawnOf(face);
      const own = Object.fromEntries(Object.entries(face).filter(([name]) => name !== drawn?.name));
      return [
        BUBBLE_TAG,
        { ...node.attrs.attributes },
        ...(node.attrs.face === null ? [] : [pictureSpec(own, drawn)]),
        ['span', { class: BUBBLE_WORDS_CLASS }, 0],
      ];
    },
    addNodeView: bubbleView(authoring, edit),
  });

/**
 * The view of a margin note: its card, drawn by the player's stylesheet, in the text where it is written; the preview has
 * the margin. Over what it holds, a head that is no text of the page: the label of its kind, as the player draws it
 * (`@astl/player/notes`, imported with the first note shown), and what it points at (`NOTE_ABOUT`), or that this is not
 * on the page. A press there puts the cursor in the note and opens its form (`edit`), which sets both.
 */
const noteView =
  (authoring: Authoring, edit?: () => void): NonNullable<NodeConfig['addNodeView']> =>
  () =>
  ({ node, decorations, getPos, editor }) => {
    const t = (key: string) => authoring.t(EDITOR_NAMESPACE, key);
    const dom = document.createElement(NOTE_TAG);
    const part = (name: string): HTMLElement => {
      const el = dom.appendChild(document.createElement('div'));
      el.className = `astl-note-${name}`;
      return el;
    };
    const head = part('head');
    head.contentEditable = 'false';
    head.title = t('style.target.note');
    const about = head.appendChild(document.createElement('span'));
    about.className = 'astl-note-about';
    Object.assign(about, { lang: authoring.locale, dir: directionOf(authoring.locale) });
    const contentDOM = part('body');
    const paint = painter(dom, NOTE_TAG);
    let shown: Attributes | null = null;
    /** The label of its kind, in the language of its place: the view is on the page by then. */
    const showLabel = async () => {
      const { drawLabel, noteLabel } = await import('@astl/player/notes');
      const { kind } = shown ?? {};
      const label = kind === undefined ? null : noteLabel(kind, languageAt(dom), authoring.locale);
      head.querySelector('.astl-note-label')?.remove();
      if (kind !== undefined && label !== null) head.prepend(drawLabel(kind, label));
    };
    const showAbout = (attributes: Attributes, target: string | null) => {
      if (attributes[NOTE_FOR_ATTRIBUTE] === undefined) {
        about.textContent = t('insert.note');
        return;
      }
      const lost = target === null || target === '';
      const says = document.createElement('span');
      if (!lost) {
        const hidden = says.appendChild(document.createElement('span'));
        hidden.className = 'astl-vh';
        hidden.textContent = `${t('surface.note.about')} `;
      }
      says.append(lost ? t('surface.note.lost') : target);
      about.replaceChildren(lineIcon(lost ? 'warning' : 'arrow', 'astl-note-sign'), says);
    };
    const render = (next: NodeLike, now: Parameters<typeof specIn>[0]) => {
      const attributes = next.attrs.attributes as Attributes;
      paint(attributes);
      mirror(dom, attributes, ['kind', 'palette', 'lang', 'dir']);
      showAbout(attributes, specIn(now, NOTE_ABOUT));
      const same = attributes.kind === shown?.kind && attributes.lang === shown?.lang;
      shown = attributes;
      if (!same) queueMicrotask(() => void showLabel());
    };
    render(node, decorations);
    // The press keeps the focus and the cursor of the text; the click moves the cursor in, when it is elsewhere.
    head.addEventListener('mousedown', (event) => event.preventDefault());
    head.addEventListener('click', () => {
      const pos = getPos();
      if (typeof pos !== 'number') return;
      editor.view.focus();
      if (noteAt(editor.state)?.pos !== pos) {
        const { tr } = editor.state;
        cursorFrom(tr, pos + 1);
        editor.view.dispatch(tr);
      }
      edit?.();
    });
    return {
      dom,
      contentDOM,
      update(next, now) {
        if (next.type.name !== NOTE) return false;
        render(next, now);
        return true;
      },
      stopEvent: (event) => head.contains(event.target as globalThis.Node),
      ignoreMutation: (mutation) => mutation.type !== 'selection' && !contentDOM.contains(mutation.target),
    };
  };

/**
 * A margin note (`<astl-note>`): blocks, questions among them, diagrams, speech bubbles and Check elements, which stand
 * beside the page's text. Isolating, outside the `block` group, as a frame is: it goes where the format lets one stand,
 * never in a list, a cell or another note, and Backspace at its start takes it away when it is empty. What it points at
 * (`for`) is something on its page (`notes.ts`).
 */
const noteNode = (authoring: Authoring, edit?: () => void): Node =>
  Node.create({
    name: NOTE,
    content: `(block | ${DIAGRAM} | ${BUBBLE} | ${CHECK})+`,
    isolating: true,
    addAttributes: () => sourceAttributes,
    parseHTML: () => [
      { tag: inPlace(NOTE_TAG) },
      // Out of place, in another note too, its content stays where it is.
      { tag: NOTE_TAG, skip: true, priority: 40 },
    ],
    renderHTML: ({ node }) => [NOTE_TAG, { ...node.attrs.attributes }, 0],
    addNodeView: noteView(authoring, edit),
  });

/**
 * A task: `<astl-task>` with its instruction (`<astl-instruction>`, always there in the editor: empty, it is not
 * written), up to MAX_TASK_LABELS tags (`<astl-tag>`), then blocks, layouts, frames, Check elements and its sub-tasks
 * (`<astl-subtask>`), under their real tags. Its view draws the gutter the player draws, the number counted as the
 * engine counts it and the difficulty's stars, beside what it holds; a sub-task's view draws its letter and its level
 * before its content. The keys are a frame's: Enter in its instruction goes on in its tags or its first block,
 * Backspace never joins its first block to its instruction, and takes an empty task away. A task in a task, out of
 * place, leaves its content where it is.
 */
const taskNodes: readonly Node[] = [
  Node.create({
    name: TASK,
    content: `${INSTRUCTION} ${TASK_LABEL}{0,${MAX_TASK_LABELS}} (block | ${LAYOUT} | ${BOX} | ${STEPS} | ${DIAGRAM} | ${BUBBLE} | ${NOTE} | ${CHECK} | ${SUBTASK} | ${HELP})+`,
    isolating: true,
    addAttributes: () => sourceAttributes,
    parseHTML: () => [
      // A task in a task is out of place: its content stays where it is.
      { tag: TASK_TAG, context: `${TASK}/|${SUBTASK}/`, skip: true, priority: 60 },
      // Its instruction first, an empty one where the source has none.
      { tag: TASK_TAG, contentElement: withHead(INSTRUCTION_TAG) },
    ],
    renderHTML: ({ node }) => [TASK_TAG, { ...node.attrs.attributes }, 0],
    addNodeView:
      () =>
      ({ node, decorations }) => {
        const dom = document.createElement(TASK_TAG);
        const paint = painter(dom, TASK_TAG);
        const gutter = dom.appendChild(document.createElement('span'));
        gutter.className = 'astl-task-gutter';
        gutter.contentEditable = 'false';
        const body = dom.appendChild(document.createElement('div'));
        body.className = 'astl-task-body';
        let shown = '';
        const render = (attrs: Record<string, unknown>, decorated: readonly Decoration[]) => {
          const attributes = attrs.attributes as Attributes;
          paint(attributes);
          mirror(dom, attributes, ['lang', 'dir', 'level', 'palette']);
          const number = specIn(
            decorated as unknown as readonly { spec: Record<string, unknown> }[],
            TASK_NUMBER,
          );
          if (number === null) dom.removeAttribute('number');
          else dom.setAttribute('number', number);
          const level = Number.parseInt(attributes.level ?? '', 10);
          const marks = Number.isInteger(level) && level >= 1 && level <= MAX_TASK_LEVEL ? level : 0;
          if (`${number} ${marks}` === shown) return;
          shown = `${number} ${marks}`;
          gutter.replaceChildren();
          if (number !== null) {
            const badge = gutter.appendChild(document.createElement('span'));
            badge.className = 'astl-task-number';
            badge.textContent = number;
          }
          if (marks > 0) {
            const row = gutter.appendChild(document.createElement('span'));
            row.className = 'astl-task-marks';
            for (let i = 0; i < marks; i++) {
              const svg = row.appendChild(document.createElementNS(SVG_NS, 'svg'));
              svg.setAttribute('viewBox', '0 0 20 20');
              svg.setAttribute('aria-hidden', 'true');
              svg.appendChild(document.createElementNS(SVG_NS, 'path')).setAttribute('d', TASK_MARK_PATH);
            }
          }
          gutter.hidden = number === null && marks === 0;
        };
        render(node.attrs, decorations);
        return {
          dom,
          contentDOM: body,
          update: (next, decorated) => {
            if (next.type.name !== TASK) return false;
            render(next.attrs, decorated);
            return true;
          },
          // The gutter is the view's own: its changes are no edits.
          ignoreMutation: (mutation) => !body.contains(mutation.target) && mutation.type !== 'selection',
        };
      },
  }),
  Node.create({
    name: INSTRUCTION,
    content: 'inline*',
    defining: true,
    selectable: false,
    addAttributes: () => sourceAttributes,
    parseHTML: () => [
      { tag: INSTRUCTION_TAG, context: `${TASK}/`, priority: 60 },
      // Out of place, its content stays where it is.
      { tag: INSTRUCTION_TAG, skip: true, priority: 59 },
    ],
    // An empty instruction is not written (`sourceOf`).
    renderHTML: ({ node }) => [INSTRUCTION_TAG, { ...node.attrs.attributes }, 0],
  }),
  Node.create({
    name: TASK_LABEL,
    content: 'inline*',
    defining: true,
    selectable: false,
    addAttributes: () => sourceAttributes,
    parseHTML: () => [
      { tag: TASK_LABEL_TAG, context: `${TASK}/`, priority: 60 },
      { tag: TASK_LABEL_TAG, skip: true, priority: 59 },
    ],
    renderHTML: ({ node }) => [TASK_LABEL_TAG, { ...node.attrs.attributes }, 0],
    // Its icon before its text, as the player draws it.
    addNodeView:
      () =>
      ({ node }) => {
        const dom = document.createElement(TASK_LABEL_TAG);
        const paint = painter(dom, TASK_LABEL_TAG);
        const text = dom.appendChild(document.createElement('span'));
        let shown: string | undefined;
        const render = (attrs: Record<string, unknown>) => {
          const attributes = attrs.attributes as Attributes;
          paint(attributes);
          mirror(dom, attributes, ['lang', 'dir', 'icon']);
          if (attributes.icon === shown) return;
          shown = attributes.icon;
          dom.querySelector(':scope > svg')?.remove();
          const path = shown === undefined ? undefined : TASK_ICON_PATHS[shown];
          if (path === undefined) return;
          const svg = document.createElementNS(SVG_NS, 'svg');
          svg.setAttribute('viewBox', '0 0 20 20');
          svg.setAttribute('aria-hidden', 'true');
          svg.appendChild(document.createElementNS(SVG_NS, 'path')).setAttribute('d', path);
          dom.prepend(svg);
        };
        render(node.attrs);
        return {
          dom,
          contentDOM: text,
          update: updater(TASK_LABEL, render),
          ignoreMutation: (mutation) => !text.contains(mutation.target) && mutation.type !== 'selection',
        };
      },
  }),
  Node.create({
    name: SUBTASK,
    content: `(block | ${LAYOUT} | ${BOX} | ${STEPS} | ${DIAGRAM} | ${BUBBLE} | ${NOTE} | ${CHECK})+`,
    isolating: true,
    addAttributes: () => sourceAttributes,
    parseHTML: () => [
      { tag: SUBTASK_TAG, context: `${TASK}/`, priority: 60 },
      { tag: SUBTASK_TAG, skip: true, priority: 59 },
    ],
    renderHTML: ({ node }) => [SUBTASK_TAG, { ...node.attrs.attributes }, 0],
    addNodeView:
      () =>
      ({ node, decorations }) => {
        const dom = document.createElement(SUBTASK_TAG);
        const paint = painter(dom, SUBTASK_TAG);
        const marker = dom.appendChild(document.createElement('span'));
        marker.className = 'astl-subtask-marker';
        marker.contentEditable = 'false';
        const body = dom.appendChild(document.createElement('div'));
        body.className = 'astl-subtask-body';
        const render = (attrs: Record<string, unknown>, decorated: readonly Decoration[]) => {
          const attributes = attrs.attributes as Attributes;
          paint(attributes);
          mirror(dom, attributes, ['lang', 'dir', 'level']);
          const letter =
            specIn(decorated as unknown as readonly { spec: Record<string, unknown> }[], SUBTASK_LETTER) ??
            'a';
          marker.replaceChildren(`${letter})`);
          if (attributes.level !== undefined) {
            const pill = marker.appendChild(document.createElement('span'));
            pill.className = 'astl-subtask-level';
            pill.textContent = attributes.level;
          }
        };
        render(node.attrs, decorations);
        return {
          dom,
          contentDOM: body,
          update: (next, decorated) => {
            if (next.type.name !== SUBTASK) return false;
            render(next.attrs, decorated);
            return true;
          },
          ignoreMutation: (mutation) => !body.contains(mutation.target) && mutation.type !== 'selection',
        };
      },
  }),
];

/** Page heads made so far: each gets ids of its own for its title field's name. */
let pageHeads = 0;

/** What an editor's page heads draw (`pageActions`), and how each head draws itself again when that changes. */
interface PageHeads {
  actions: readonly PageAction[];
  readonly redraws: Set<() => void>;
}

/** The page heads of an editor, in its storage under the page node's name. */
const pageHeadsOf = (editor: Editor): PageHeads =>
  (editor.storage as unknown as Readonly<Record<string, PageHeads>>)[PAGE] as PageHeads;

/** The head of each page and each reference sheet, by its element: shows its number (from 1) of all of its kind. */
const headNumbers = new WeakMap<Element, (n: number, count: number) => void>();

/**
 * What the heads of a page and of a reference sheet have alike: the number, the title's field in a row of its own and
 * "Paper", a list of the page's own paper or its document's (no attribute), which does what `EditorAdapter.setPagePaper`
 * does. `named` makes a button named by its text and the number, so each head's has a name of its own; `draw` puts those
 * of `buttons` the host lists (`pageActions`) after the number, in its order. What is not listed is not drawn at all; its
 * adapter's method stays for the host's own controls. The number and the field stay put, so a title being typed keeps
 * the focus; `write` puts what is typed on the page or the sheet, and Enter goes on to the text under it.
 */
function pageHead(
  editor: Editor,
  getPos: () => number | undefined,
  t: (key: string, params?: MessageParams) => string,
  ui: { readonly lang: string; readonly dir: 'ltr' | 'rtl' },
) {
  const dom = document.createElement('div');
  dom.className = 'astl-page-head';
  dom.contentEditable = 'false';
  const id = `astl-page-head-${++pageHeads}`;
  const number = Object.assign(document.createElement('span'), {
    className: 'astl-page-number',
    id: `${id}-number`,
    ...ui,
  });
  const named = (suffix: string, text: string): HTMLButtonElement => {
    const button = Object.assign(document.createElement('button'), {
      type: 'button',
      className: `astl-page-${suffix}`,
      id: `${id}-${suffix}`,
      textContent: text,
      ...ui,
    });
    button.setAttribute('aria-labelledby', `${button.id} ${number.id}`);
    button.dataset.action = suffix;
    return button;
  };
  const field = Object.assign(document.createElement('div'), { className: 'astl-page-field' });
  const input = Object.assign(document.createElement('input'), { className: 'astl-page-label' });
  field.append(input);
  dom.append(number, field);
  let visits = 0;
  input.addEventListener('focus', () => {
    visits += 1;
  });
  input.addEventListener('keydown', (event) => {
    const pos = getPos();
    if (event.key !== 'Enter' || event.isComposing || typeof pos !== 'number') return;
    event.preventDefault();
    editor.view.focus();
    const { doc, tr } = editor.state;
    editor.view.dispatch(tr.setSelection(Selection.near(doc.resolve(pos + 1))).scrollIntoView());
  });
  const paper = Object.assign(document.createElement('label'), { className: 'astl-page-paper', ...ui });
  const paperName = Object.assign(document.createElement('span'), {
    id: `${id}-paper`,
    textContent: t('paper.label'),
  });
  const paperList = Object.assign(document.createElement('select'), { id: `${id}-paper-list` });
  paperList.setAttribute('aria-labelledby', `${paperName.id} ${number.id}`);
  paperList.dataset.action = 'paper';
  for (const value of ['', ...PAPERS]) {
    const option = Object.assign(document.createElement('option'), {
      value,
      textContent: t(value === '' ? 'paper.document' : `paper.${value}`),
    });
    paperList.append(option);
  }
  paper.append(paperName, paperList);
  // Found by its place: its id may be missing.
  paperList.addEventListener('change', () => {
    const pos = getPos();
    const value = PAPERS.find((one) => one === paperList.value) ?? null;
    const tr = editor.state.tr;
    if (typeof pos === 'number' && setPaperAt(tr, pos, value)) editor.view.dispatch(tr);
  });
  return {
    dom,
    number,
    named,
    field,
    input,
    paper,
    paperList,
    write(attributes: Attributes): void {
      const pos = getPos();
      if (typeof pos !== 'number') return;
      const tr = editor.state.tr.setNodeAttribute(pos, 'attributes', attributes);
      // What is typed in one visit to the field is one undo step. An attribute has no place in the text, by which the
      // history would see that a letter follows the one before: it takes what one composition writes together.
      editor.view.dispatch(tr.setMeta('composition', `${id} ${visits}`));
    },
    draw(buttons: Partial<Readonly<Record<PageAction, HTMLElement>>>): void {
      const shown = pageHeadsOf(editor).actions.flatMap((action) => buttons[action] ?? []);
      for (const button of Object.values(buttons)) if (!shown.includes(button)) button.remove();
      field.before(...shown);
    },
  };
}

/** Draws the page heads of `editor` with these buttons from now on (`<astl-editor>`'s `pageActions`). */
export function setPageActions(editor: Editor, actions: readonly string[]): void {
  const heads = pageHeadsOf(editor);
  const next = pageActionsOf(actions);
  if (next.join(' ') === heads.actions.join(' ')) return;
  heads.actions = next;
  for (const redraw of heads.redraws) redraw();
}

/**
 * `<astl-page>` with a head: the page's number of all (`surface.pageNumber`), "Add title" (`surface.pageAddTitle`: a
 * page has no title until it gets one), from the second page on a button that joins it to the page before
 * (`surface.pageJoin`) and, while there are other pages, one that deletes it (`surface.pageDelete`). A title shows under
 * the head in its field, named by the page's number (`surface.pageTitleOf`, placeholder `surface.pageTitle`), with
 * "Remove title". The field opens while the page has a label and while it has the focus, and closes when it loses the
 * focus empty, without touching the document. The buttons are named by their text and the number, the join button by
 * the page before, so each control has a name of its own, and each has `data-action` (`add-title`, `check`, `join`,
 * `delete`, `remove-title`). `actions` are the buttons drawn, in order: "Remove title" goes with "Add title". A node
 * view never learns its index: a plugin numbers the heads.
 */
export function pageNode(authoring: Authoring, actions: readonly string[] = PAGE_ACTIONS): Node {
  const t = (key: string, params?: MessageParams) => authoring.t(EDITOR_NAMESPACE, key, params);
  // UI texts in the content: in the UI language.
  const ui = { lang: authoring.locale, dir: directionOf(authoring.locale) };
  const numbering = new Plugin({
    view(view) {
      const number = () => {
        const { doc } = view.state;
        const pages = contentCount(doc);
        doc.forEach((_, offset, index) => {
          const dom = view.nodeDOM(offset);
          const show = dom instanceof Element ? headNumbers.get(dom) : undefined;
          if (index < pages) show?.(index + 1, pages);
          else show?.(index - pages + 1, doc.childCount - pages);
        });
      };
      number();
      // After every update, not only a change of the document: ProseMirror draws a page again when something else
      // touched its elements (a browser extension that styles the text), and a head just drawn has no number yet.
      return { update: number };
    },
  });
  return Node.create({
    name: PAGE,
    content: PAGE_CONTENT,
    defining: true,
    isolating: true,
    addAttributes: () => sourceAttributes,
    parseHTML: () => [{ tag: 'astl-page' }],
    renderHTML: ({ node }) => ['astl-page', { ...node.attrs.attributes }, 0],
    addProseMirrorPlugins: () => [numbering],
    addStorage: (): PageHeads => ({ actions: pageActionsOf(actions), redraws: new Set() }),
    addNodeView:
      () =>
      ({ node, getPos, editor }) => {
        const drawn = pageHeadsOf(editor);
        const dom = document.createElement('section');
        dom.className = 'astl-page';
        const head = pageHead(editor, getPos, t, ui);
        const { number, named, field, input, paper, paperList } = head;
        input.placeholder = t('surface.pageTitle');
        const addTitle = named('add-title', t('surface.pageAddTitle'));
        addTitle.prepend(lineIcon('add', 'astl-icon'));
        // "Check this page", pressed while the page has `check`: its own Check in practice, then its help.
        const check = named('check', t('surface.pageCheck'));
        // Hidden until numbered: the first page has no join button, the only page no delete button.
        const join = Object.assign(document.createElement('button'), {
          type: 'button',
          className: 'astl-page-join',
          hidden: true,
          ...ui,
        });
        join.dataset.action = 'join';
        const remove = named('delete', t('surface.pageDelete'));
        remove.hidden = true;
        const removeTitle = named('remove-title', t('surface.pageRemoveTitle'));
        const draw = () => {
          head.draw({ 'add-title': addTitle, check, paper, join, delete: remove });
          if (drawn.actions.includes('add-title')) field.append(removeTitle);
          else removeTitle.remove();
        };
        drawn.redraws.add(draw);
        let attributes = node.attrs.attributes as Attributes;
        // The author is in the field, or just asked for it: it stays while empty, till the focus leaves.
        let editing = false;
        const sync = () => {
          const titled = (attributes.label ?? '') !== '';
          field.hidden = !(titled || editing);
          addTitle.hidden = titled || editing;
          removeTitle.hidden = !titled;
        };
        let shown = '';
        headNumbers.set(dom, (page, pages) => {
          if (`${page}/${pages}` === shown) return;
          shown = `${page}/${pages}`;
          number.textContent = t('surface.pageNumber', { page, pages });
          input.setAttribute('aria-label', t('surface.pageTitleOf', { page }));
          join.textContent = t('surface.pageJoin', { previous: page - 1 });
          join.hidden = page === 1;
          remove.hidden = pages === 1;
        });
        addTitle.addEventListener('click', () => {
          editing = true;
          sync();
          input.focus();
        });
        input.addEventListener('focus', () => {
          editing = true;
        });
        input.addEventListener('blur', () => {
          editing = false;
          sync();
        });
        removeTitle.addEventListener('click', () => {
          const pos = getPos();
          if (typeof pos !== 'number') return;
          const { label: _, ...rest } = attributes;
          const page = editor.state.doc.resolve(pos).index(0) + 1;
          // One undo step of its own, said on the notice line; the cursor and the scroll stay where they are.
          const tr = closeHistory(editor.state.tr.setNodeAttribute(pos, 'attributes', rest)).setMeta(
            PAGE_CHANGE,
            {
              key: 'surface.pageTitleRemoved',
              params: { page },
            } satisfies SurfaceChange,
          );
          editor.view.dispatch(tr);
          // The button went with the field: the focus goes to "Add title".
          editing = false;
          sync();
          addTitle.focus();
        });
        // The same step as `EditorAdapter.setPageCheck` for this page, found by its place (its id may be missing).
        check.addEventListener('click', () => {
          const pos = getPos();
          if (typeof pos !== 'number') return;
          const on = !Object.hasOwn(attributes, PAGE_CHECK_ATTRIBUTE);
          const tr = editor.state.tr;
          if (!checkPageAt(tr, pos, on)) return;
          const page = editor.state.doc.resolve(pos).index(0) + 1;
          pageStep(tr, { key: on ? 'surface.pageCheckOn' : 'surface.pageCheckOff', params: { page } });
          editor.view.dispatch(tr);
        });
        join.addEventListener('click', () => {
          const pos = getPos();
          if (typeof pos !== 'number' || editor.state.doc.resolve(pos).index(0) === 0) return;
          const tr = editor.state.tr;
          joinPage(tr, pos, true);
          editor.view.dispatch(tr);
          // The button went with its page: the editor takes the focus, the cursor at the joined content.
          editor.view.focus();
        });
        remove.addEventListener('click', () => {
          const pos = getPos();
          const tr = editor.state.tr;
          if (typeof pos !== 'number' || !removePageAt(tr, pos)) return;
          editor.view.dispatch(tr);
          // As after a join: the editor takes the focus, the cursor at the start of the page it went to.
          editor.view.focus();
        });
        draw();
        const contentDOM = document.createElement('div');
        // The page's look is for its content, not for the controls in its head.
        const paint = painter(contentDOM, 'astl-page');
        paint(attributes);
        check.setAttribute('aria-pressed', String(Object.hasOwn(attributes, PAGE_CHECK_ATTRIBUTE)));
        paperList.value = paperOf(attributes);
        dom.append(head.dom, contentDOM);
        input.value = attributes.label ?? '';
        sync();
        input.addEventListener('input', () => {
          const { label: _, ...rest } = attributes;
          head.write(input.value === '' ? rest : { ...rest, label: input.value });
        });
        const render = (attrs: Record<string, unknown>) => {
          attributes = attrs.attributes as Attributes;
          paint(attributes);
          if (input.value !== (attributes.label ?? '')) input.value = attributes.label ?? '';
          check.setAttribute('aria-pressed', String(Object.hasOwn(attributes, PAGE_CHECK_ATTRIBUTE)));
          paperList.value = paperOf(attributes);
          sync();
        };
        return {
          dom,
          contentDOM,
          update: updater(PAGE, render),
          // The head (the number, the buttons, the title field) is not document content: ProseMirror must leave its
          // events and mutations alone.
          stopEvent: (event) => head.dom.contains(event.target as HTMLElement),
          ignoreMutation: (m) => head.dom.contains(m.target),
          destroy: () => drawn.redraws.delete(draw),
        };
      },
  });
}

/**
 * `<astl-reference>` with a head as a page's: its number among the sheets (`surface.referenceNumber`), "Paper" and
 * "Delete sheet" (`surface.referenceDelete`) where the host lists them (`pageActions`), and its title, named by its
 * number (`surface.referenceTitleOf`, placeholder `surface.referenceTitle`). A sheet needs a title: its field always
 * shows, and emptied it leaves an empty `label`, for the issues to ask for one. Never selected whole: Delete at the end
 * of the content before it selected the sheet, for a second one to delete.
 */
export function referenceNode(authoring: Authoring): Node {
  const t = (key: string, params?: MessageParams) => authoring.t(EDITOR_NAMESPACE, key, params);
  const ui = { lang: authoring.locale, dir: directionOf(authoring.locale) };
  return Node.create({
    name: SHEET,
    content: PAGE_CONTENT,
    defining: true,
    isolating: true,
    selectable: false,
    // Required, so ProseMirror takes a paragraph, not a sheet, for what comes by itself at the end of the content before
    // the sheets (the line typed at the gap cursor after a diagram).
    addAttributes: () => ({
      attributes: { isRequired: true, rendered: false, parseHTML: attributesOf },
    }),
    parseHTML: () => [{ tag: REFERENCE_TAG }],
    renderHTML: ({ node }) => [REFERENCE_TAG, { ...node.attrs.attributes }, 0],
    addNodeView:
      () =>
      ({ node, getPos, editor }) => {
        const { redraws } = pageHeadsOf(editor);
        const dom = document.createElement('section');
        dom.className = 'astl-reference';
        const head = pageHead(editor, getPos, t, ui);
        const { input } = head;
        input.placeholder = t('surface.referenceTitle');
        input.required = true;
        let shown = '';
        headNumbers.set(dom, (n, count) => {
          if (`${n}/${count}` === shown) return;
          shown = `${n}/${count}`;
          head.number.textContent = t('surface.referenceNumber', { n, count });
          input.setAttribute('aria-label', t('surface.referenceTitleOf', { n }));
        });
        const remove = head.named('delete', t('surface.referenceDelete'));
        remove.addEventListener('click', () => {
          const pos = getPos();
          if (typeof pos !== 'number') return;
          const tr = editor.state.tr;
          removeReferenceAt(tr, pos);
          editor.view.dispatch(tr);
          // The button went with its sheet: the editor takes the focus.
          editor.view.focus();
        });
        const draw = () => head.draw({ paper: head.paper, delete: remove });
        redraws.add(draw);
        draw();
        const contentDOM = document.createElement('div');
        // The sheet's look is for its content, not for the controls in its head.
        const paint = painter(contentDOM, REFERENCE_TAG);
        let attributes: Attributes = {};
        const render = (attrs: Record<string, unknown>) => {
          attributes = attrs.attributes as Attributes;
          paint(attributes);
          const label = attributes.label ?? '';
          if (input.value !== label) input.value = label;
          head.paperList.value = paperOf(attributes);
        };
        render(node.attrs);
        input.addEventListener('input', () => head.write({ ...attributes, label: input.value }));
        dom.append(head.dom, contentDOM);
        return {
          dom,
          contentDOM,
          update: updater(SHEET, render),
          // As in a page's head: nothing in it is document content.
          stopEvent: (event) => head.dom.contains(event.target as HTMLElement),
          ignoreMutation: (m) => head.dom.contains(m.target),
          destroy: () => redraws.delete(draw),
        };
      },
  });
}

/**
 * The document: loose blocks and layouts (one implicit page; an empty document gets a paragraph), or pages, then its
 * reference sheets. `attributes` are those of `<astl-doc>` as written: its content language, direction and look (set in
 * the inspector). `rules` are its `<astl-style>` elements, as the attributes of each: on the node, so undo covers them.
 */
export const docNode: Node = Node.create({
  name: 'doc',
  topNode: true,
  content: `(${PAGE_CONTENT} | ${PAGE}+) ${SHEET}*`,
  addAttributes: () => ({
    attributes: { default: {}, rendered: false },
    rules: { default: [], rendered: false },
  }),
});

/** The transaction meta of a page transaction: its `SurfaceChange`, for the surface to announce. */
export const PAGE_CHANGE = 'astlPageChange';

/** Blocks directly on a page that break at the cursor; any other block breaks after itself. */
const BREAKING: ReadonlySet<string> = new Set(['paragraph', 'heading']);

/** A page transaction: one undo step of its own, announced, scrolled to. */
function pageStep(tr: Transaction, change: SurfaceChange): void {
  closeHistory(tr).setMeta(PAGE_CHANGE, change).scrollIntoView();
}

/** The first page, or the first reference sheet (`type`), with the id `id`: its position, node and index, or null. */
function findPage(
  doc: PMNode,
  id: string | undefined,
  type: string = PAGE,
): { pos: number; node: PMNode; index: number } | null {
  let found: { pos: number; node: PMNode; index: number } | null = null;
  doc.forEach((node, pos, index) => {
    const own = (node.attrs.attributes as Attributes | undefined)?.id;
    if (found === null && id !== undefined && node.type.name === type && own === id)
      found = { pos, node, index };
  });
  return found;
}

/** The number (from 1) of the sheet at `pos` among the sheets of `doc`. */
const sheetNumber = (doc: PMNode, pos: number): number => doc.resolve(pos).index(0) - contentCount(doc) + 1;

/**
 * A document without pages becomes one page in `tr`, with a fresh id from `taken`: its content moves one in, its sheets
 * stay after it.
 */
function intoPages(tr: Transaction, taken: Set<string>): void {
  const { doc } = tr;
  const type = doc.type.schema.nodes[PAGE];
  if (type === undefined || doc.firstChild?.type === type) return;
  const range = doc.resolve(0).blockRange(doc.resolve(contentEnd(doc)));
  if (range !== null) tr.wrap(range, [{ type, attrs: { attributes: { id: freshId('page', taken) } } }]);
}

/**
 * A page break at the cursor in `tr` (`EditorAdapter.splitPage`): the new page's id, or null, changing nothing, when
 * the cursor is in no page's content (in a reference sheet, too).
 */
export function splitPageIn(tr: Transaction): string | null {
  const { doc, selection } = tr;
  const { $from } = selection;
  const { nodes } = doc.type.schema;
  const [page, paragraph] = [nodes[PAGE], nodes.paragraph];
  const paged = doc.firstChild?.type === page;
  // The depth of the node whose blocks the cursor is among: its page, or a document without pages.
  const top = paged ? 1 : 0;
  if (page === undefined || paragraph === undefined || $from.depth < top) return null;
  if ($from.depth > 0 && $from.node(1).type.name === SHEET) return null;
  // In a paragraph or a heading directly on the page: at the cursor (at its start before it, at its end after it).
  // In any other block: after the block on the page. Between blocks (a selected one counts): there.
  let at = selection instanceof NodeSelection && $from.depth === top ? selection.to : $from.pos;
  let inside = false;
  if ($from.depth === top + 1 && BREAKING.has($from.parent.type.name)) {
    if ($from.parentOffset === 0) at = $from.before();
    else if ($from.parentOffset === $from.parent.content.size) at = $from.after();
    else inside = true;
  } else if ($from.depth > top) at = $from.after(top + 1);
  const taken = idsIn(doc);
  const language = Object.fromEntries(
    Object.entries(paged ? ($from.node(1).attrs.attributes as Attributes) : {}).filter(
      ([name]) => CONTENT_ATTRIBUTES.has(name) || name === CLASS_ATTRIBUTE,
    ),
  );
  intoPages(tr, taken);
  const id = freshId('page', taken);
  const after = { type: page, attrs: { attributes: { id, ...language } } };
  // Wrapped into a page, the content moved one position in.
  let pos = paged ? at : at + 1;
  let start: number;
  if (inside) {
    tr.split(pos, 2, [after]);
    start = pos + 2;
  } else {
    // A side left without blocks gets an empty paragraph: a page holds at least one block.
    const $pos = tr.doc.resolve(pos);
    if ($pos.index() === 0) {
      tr.insert(pos, paragraph.create());
      pos += 2;
    } else if ($pos.index() === $pos.parent.childCount) tr.insert(pos, paragraph.create());
    tr.split(pos, 1, [after]);
    start = pos + 1;
  }
  tr.setSelection(Selection.near(tr.doc.resolve(start + 1)));
  pageStep(tr, { key: 'surface.pageAdded', params: { page: tr.doc.resolve(start).index(0) + 1 } });
  return id;
}

/** An empty page after the page `after`, else after the last page, in `tr` (`EditorAdapter.addPage`): its id. */
export function addPageIn(tr: Transaction, after?: string): string {
  const { nodes } = tr.doc.type.schema;
  const [page, paragraph] = [nodes[PAGE], nodes.paragraph];
  if (page === undefined || paragraph === undefined) throw new Error('the schema has no pages');
  const taken = idsIn(tr.doc);
  intoPages(tr, taken);
  const target = findPage(tr.doc, after);
  const at = target === null ? contentEnd(tr.doc) : target.pos + target.node.nodeSize;
  const id = freshId('page', taken);
  tr.insert(at, page.create({ attributes: { id } }, paragraph.create()));
  tr.setSelection(TextSelection.create(tr.doc, at + 2));
  pageStep(tr, { key: 'surface.pageAdded', params: { page: tr.doc.resolve(at).index(0) + 1 } });
  return id;
}

/** Sets or clears `check` on the page at `pos` in `tr`: whether it changed. */
function checkPageAt(tr: Transaction, pos: number, check: boolean): boolean {
  const node = tr.doc.nodeAt(pos);
  if (node?.type.name !== PAGE) return false;
  const attributes = node.attrs.attributes as Attributes;
  if (Object.hasOwn(attributes, PAGE_CHECK_ATTRIBUTE) === check) return false;
  const { [PAGE_CHECK_ATTRIBUTE]: _, ...rest } = attributes;
  tr.setNodeAttribute(pos, 'attributes', check ? { ...rest, [PAGE_CHECK_ATTRIBUTE]: '' } : rest);
  return true;
}

/**
 * Sets or clears `check` on the page `id`, or on every page without one, in `tr` (`EditorAdapter.setPageCheck`, and the
 * page head's "Check this page" through `checkPageAt`): a document without pages becomes one page with a fresh id and
 * `check` first. One undo step, said on the notice line; false, changing nothing, when it was so already or for an id
 * that is not a page's.
 */
export function setPageCheckIn(tr: Transaction, check: boolean, id?: string): boolean {
  const type = tr.doc.type.schema.nodes[PAGE];
  if (type === undefined) return false;
  if (tr.doc.firstChild?.type !== type) {
    if (!check || id !== undefined) return false;
    intoPages(tr, idsIn(tr.doc));
  }
  const changed: number[] = [];
  tr.doc.forEach((node, pos, index) => {
    if (id !== undefined && (node.attrs.attributes as Attributes | undefined)?.id !== id) return;
    if (checkPageAt(tr, pos, check)) changed.push(index + 1);
  });
  if (changed.length === 0) return false;
  pageStep(
    tr,
    id !== undefined || contentCount(tr.doc) === 1
      ? { key: check ? 'surface.pageCheckOn' : 'surface.pageCheckOff', params: { page: changed[0] ?? 1 } }
      : { key: check ? 'surface.pagesCheckOn' : 'surface.pagesCheckOff', params: {} },
  );
  return true;
}

/** A page's paper as its head's list shows it: its own, or '' for its document's (also for a value it cannot have). */
function paperOf(attributes: Attributes): string {
  const own = attributes[PAPER_ATTRIBUTE] ?? '';
  return (PAPERS as readonly string[]).includes(own) ? own : '';
}

/**
 * Sets the paper of the page or the reference sheet at `pos` (null: none of its own) in `tr`: one undo step, said on the
 * notice line; false, changing nothing, when it has it already.
 */
function setPaperAt(tr: Transaction, pos: number, paper: Paper | null): boolean {
  const node = tr.doc.nodeAt(pos);
  if (node === null) return false;
  const attributes = node.attrs.attributes as Attributes;
  if ((attributes[PAPER_ATTRIBUTE] ?? null) === paper) return false;
  const { [PAPER_ATTRIBUTE]: _, ...rest } = attributes;
  tr.setNodeAttribute(pos, 'attributes', paper === null ? rest : { ...rest, [PAPER_ATTRIBUTE]: paper });
  const set = { paper: paper ?? 'document' };
  pageStep(
    tr,
    node.type.name === SHEET
      ? { key: 'surface.referencePaperSet', params: { n: sheetNumber(tr.doc, pos), ...set } }
      : { key: 'surface.pagePaperSet', params: { page: tr.doc.resolve(pos).index(0) + 1, ...set } },
  );
  return true;
}

/**
 * Sets the paper of the page or the reference sheet `id` in `tr` (`EditorAdapter.setPagePaper`, and "Paper" in its head
 * through `setPaperAt`); false, changing nothing, when it was so already or for an id that is neither's.
 */
export function setPagePaperIn(tr: Transaction, paper: Paper | null, id: string): boolean {
  const target = findPage(tr.doc, id) ?? findPage(tr.doc, id, SHEET);
  return target !== null && setPaperAt(tr, target.pos, paper);
}

/**
 * Joins the page `id` to the page before it in `tr` (`EditorAdapter.mergePage`), the cursor at the start of the joined
 * content: false, changing nothing, for the first page or an id that is not a page's.
 */
export function mergePageIn(tr: Transaction, id: string): boolean {
  const target = findPage(tr.doc, id);
  if (target === null || target.index === 0) return false;
  joinPage(tr, target.pos, true);
  return true;
}

/**
 * Deletes the page `id` with its content in `tr` (`EditorAdapter.removePage`): false, changing nothing, for the only
 * page or an id that is not a page's.
 */
export function removePageIn(tr: Transaction, id: string): boolean {
  const target = findPage(tr.doc, id);
  return target !== null && removePageAt(tr, target.pos);
}

/**
 * Deletes the page at `pos` with its content, the cursor at the start of the page before it, or of the next one for
 * the first page: false, changing nothing, for the only page.
 */
function removePageAt(tr: Transaction, pos: number): boolean {
  const { doc } = tr;
  const index = doc.resolve(pos).index(0);
  const page = doc.child(index);
  if (contentCount(doc) === 1) return false;
  // Before the page, nothing moves: the page before starts where it did, the next one where this one did.
  const start = index === 0 ? pos : pos - doc.child(index - 1).nodeSize;
  tr.delete(pos, pos + page.nodeSize);
  tr.setSelection(Selection.near(tr.doc.resolve(start + 1)));
  pageStep(tr, { key: 'surface.pageDeleted', params: { n: index + 1 } });
  return true;
}

/**
 * An empty reference sheet after the sheet `after`, else after the last one, so after the pages or the content of a
 * document without them, in `tr` (`EditorAdapter.addReference`), the cursor in its paragraph: its id.
 */
export function addReferenceIn(tr: Transaction, after?: string): string {
  const { nodes } = tr.doc.type.schema;
  const [sheet, paragraph] = [nodes[SHEET], nodes.paragraph];
  if (sheet === undefined || paragraph === undefined) throw new Error('the schema has no reference sheets');
  const target = findPage(tr.doc, after, SHEET);
  const at = target === null ? tr.doc.content.size : target.pos + target.node.nodeSize;
  const id = freshId('reference', idsIn(tr.doc));
  tr.insert(at, sheet.create({ attributes: { id, label: '' } }, paragraph.create()));
  tr.setSelection(TextSelection.create(tr.doc, at + 2));
  pageStep(tr, { key: 'surface.referenceAdded', params: { n: sheetNumber(tr.doc, at) } });
  return id;
}

/**
 * Deletes the reference sheet `id` with its content in `tr` (`EditorAdapter.removeReference`): false, changing nothing,
 * for an id that is not a sheet's.
 */
export function removeReferenceIn(tr: Transaction, id: string): boolean {
  const target = findPage(tr.doc, id, SHEET);
  if (target !== null) removeReferenceAt(tr, target.pos);
  return target !== null;
}

/**
 * Deletes the sheet at `pos` with its content, the cursor at the start of the sheet before it, or of the next one for
 * the first, or, when it was the only one, at the end of the content before it.
 */
function removeReferenceAt(tr: Transaction, pos: number): void {
  const { doc } = tr;
  const index = doc.resolve(pos).index(0);
  const n = sheetNumber(doc, pos);
  tr.delete(pos, pos + doc.child(index).nodeSize);
  const start = n === 1 ? pos : pos - doc.child(index - 1).nodeSize;
  tr.setSelection(
    start === tr.doc.content.size ? Selection.atEnd(tr.doc) : Selection.near(tr.doc.resolve(start + 1)),
  );
  pageStep(tr, { key: 'surface.referenceDeleted', params: { n } });
}

/** Joins the page at `pos` to the one before it, the cursor kept, or at the start of the joined content (`place`). */
function joinPage(tr: Transaction, pos: number, place: boolean): void {
  const joined = tr.doc.resolve(pos).index(0) + 1;
  tr.join(pos);
  if (place) tr.setSelection(Selection.near(tr.doc.resolve(pos - 1)));
  pageStep(tr, { key: 'surface.pageJoined', params: { page: joined, previous: joined - 1 } });
}

/**
 * Whether a position on a page is in a layout, a frame, a task, steps, a speech bubble or a margin note: a column's
 * edge, or a frame's, is not the page's, even at the very start of the page.
 */
const inLayout = ($pos: Selection['$from']): boolean =>
  $pos.depth > 1 && [LAYOUT, BOX, TASK, STEPS, BUBBLE, NOTE].includes($pos.node(2).type.name);

/** With the cursor at the very start of a page but the first, that page's position (where it joins the page before). */
function pageStartAt(selection: Selection): number | null {
  const { $from, empty } = selection;
  if (!(selection instanceof TextSelection) || !empty || $from.parentOffset !== 0 || inLayout($from))
    return null;
  if ($from.depth < 2 || $from.node(1).type.name !== PAGE || $from.index(0) === 0) return null;
  for (let depth = 1; depth < $from.depth; depth++) if ($from.index(depth) !== 0) return null;
  return $from.before(1);
}

/** With the cursor at the very end of a page but the last, the next page's position (where it joins this one). */
function nextPageAt(selection: Selection): number | null {
  const { $to, empty } = selection;
  if (
    !(selection instanceof TextSelection) ||
    !empty ||
    $to.parentOffset !== $to.parent.content.size ||
    inLayout($to)
  )
    return null;
  if ($to.depth < 2 || $to.node(1).type.name !== PAGE || $to.index(0) === contentCount($to.node(0)) - 1)
    return null;
  for (let depth = 1; depth < $to.depth; depth++) {
    if ($to.index(depth) !== $to.node(depth).childCount - 1) return null;
  }
  return $to.after(1);
}

/**
 * Pages from the keyboard: Mod-Enter breaks the page at the cursor (Shift-Enter stays a line break); Backspace at the
 * very start of a page joins it to the page before, Delete at the very end of a page joins the next page to it (pages
 * are isolating: ProseMirror's own joins stop at them).
 */
const pagesExtension: Extension = Extension.create({
  name: 'astlPages',
  priority: 1000,
  addKeyboardShortcuts: () => ({
    // The page break's key: where no page can break (between pages), nothing, never a line break.
    'Mod-Enter': ({ editor }) => {
      const tr = editor.state.tr;
      if (splitPageIn(tr) !== null) editor.view.dispatch(tr);
      return true;
    },
    Backspace: ({ editor }) => {
      const pos = pageStartAt(editor.state.selection);
      if (pos === null) return false;
      // Right after an input rule (a heading from "## "), Backspace undoes it first, as anywhere else.
      if (editor.commands.undoInputRule()) return true;
      const tr = editor.state.tr;
      joinPage(tr, pos, false);
      editor.view.dispatch(tr);
      return true;
    },
    Delete: ({ editor }) => {
      const pos = nextPageAt(editor.state.selection);
      if (pos === null) return false;
      const tr = editor.state.tr;
      joinPage(tr, pos, false);
      editor.view.dispatch(tr);
      return true;
    },
  }),
});

const specOf = (manifest: ComponentManifest, child: PMNode): ChildSpec | undefined =>
  manifest.children.find((c) => nodeName(c.tag) === child.type.name);

/**
 * Children of a rich block keep local ids of their own: a child without one (just added, or loaded from a source that
 * has none) or with one an earlier child has (a split or pasted copy) gets a fresh one, `<tag>-<n>`. Only a copy loses
 * its answer attributes (the child it copies keeps them): a loaded child without an id keeps its `correct`.
 */
function uniqueLocalIds(
  blocks: ReadonlyMap<string, ComponentManifest>,
  state: EditorState,
): Transaction | null {
  const tr = state.tr;
  state.doc.descendants((node, pos) => {
    const manifest = blocks.get(node.type.name);
    if (manifest === undefined) return true;
    const idsOf = (child: PMNode) =>
      (specOf(manifest, child)?.attributes ?? []).filter((a) => a.type === 'id');
    const taken = new Set<string>();
    node.forEach((child) => {
      for (const { name } of idsOf(child)) taken.add((child.attrs.attributes as Attributes)[name] ?? '');
    });
    const seen = new Set<string>();
    node.forEach((child, offset) => {
      const spec = specOf(manifest, child);
      const attributes = child.attrs.attributes as Attributes;
      let next: Attributes | null = null;
      for (const { name, required } of idsOf(child)) {
        const value = attributes[name] ?? '';
        if (value !== '' && !seen.has(value)) {
          seen.add(value);
          continue;
        }
        if (value === '' && !required) continue;
        next ??=
          value === ''
            ? { ...attributes }
            : Object.fromEntries(
                Object.entries(attributes).filter(
                  ([attr]) => spec?.attributes.find((a) => a.name === attr)?.visibility !== 'private',
                ),
              );
        const prefix = spec?.tag.replace(/^astl-/, '') ?? 'item';
        let n = 1;
        while (taken.has(`${prefix}-${n}`)) n++;
        next[name] = `${prefix}-${n}`;
        taken.add(next[name]);
        seen.add(next[name]);
      }
      if (next !== null) tr.setNodeAttribute(pos + 1 + offset, 'attributes', next);
    });
    return false;
  });
  return tr.docChanged ? tr : null;
}

/** Whether the selection is in one of `fields` (the rich children of components: a prompt, an option) or covers any. */
export function hasField(selection: Selection, fields: { has(name: string): boolean }): boolean {
  let found = false;
  selection.$from.doc.nodesBetween(selection.from, selection.to, (node) => {
    found ||= fields.has(node.type.name);
    return !found;
  });
  return found;
}

/** StarterKit's keys that make a paragraph a heading, a list or a quote, and back. */
const PARAGRAPH_KEYS = [
  ...[0, 2, 3, 4].map((level) => `Mod-Alt-${level}`),
  ...['7', '8', 'b'].map((key) => `Mod-Shift-${key}`),
];

/**
 * Enter in a rich child of a block adds a sibling after the cursor: the same type, or after a child the type allows
 * once (a prompt) its first repeated rich child (an option), with no attribute copied (the plugin gives it its local
 * id). TipTap's default would add the first child type of the block (a second prompt) with the attributes copied. At the
 * start of a child's text the new one goes before it: the text keeps its id, which others may name, and its key. In a
 * rich block only the children that lead it and repeat (the colours of words) do so; from the last it may have, and
 * from a prompt before them, Enter goes to the next line.
 */
function childrenExtension(manifests: readonly ComponentManifest[]): Extension {
  const leading = (c: ChildSpec) => c.place === 'lead' && repeats(c);
  const blocks = new Map(
    manifests
      .filter(
        (m) =>
          m.display === 'block' &&
          m.children.some((c) => c.content === 'inline' && (m.content !== 'flow' || leading(c))),
      )
      .map((m) => [nodeName(m.tag), m]),
  );
  // The rich children of blocks (a prompt, an option), and those a block has once (a prompt), a rich block's lead too.
  const fields = manifests
    .filter((m) => m.display === 'block')
    .flatMap((m) => m.children.filter((c) => c.content === 'inline'));
  const children = new Set(fields.map((c) => nodeName(c.tag)));
  const singles = new Set(fields.filter((c) => c.max === 1 || leading(c)).map((c) => nodeName(c.tag)));
  const components = new Set(manifests.map((m) => nodeName(m.tag)));
  // A speech bubble is a line of its own too: a heading or a list made of it would forget who speaks.
  const lines = new Set([...children, BUBBLE]);
  /** Whether the selection has a field in it, or is a whole component: no paragraphs to make headings or lists of. */
  const noParagraph = ({ selection }: EditorState): boolean =>
    hasField(selection, lines) ||
    (selection instanceof NodeSelection && components.has(selection.node.type.name));
  return Extension.create({
    name: 'astlChildren',
    priority: 1000,
    addKeyboardShortcuts() {
      /** What the last Ctrl/Cmd+A selected in a field: the next press, with nothing moved, selects everything. */
      let field: Selection | null = null;
      const none = ({ editor }: { editor: Editor }) => noParagraph(editor.state);
      /**
       * An empty prompt goes (the block is isolating, so StarterKit's Backspace kept it), and so does an empty colour,
       * when the block shows other children: the cursor goes to the start of the next one.
       */
      const dropEmpty = (editor: Editor): boolean => {
        const { selection } = editor.state;
        const { $from } = selection;
        if (!selection.empty || $from.depth < 2 || !singles.has($from.parent.type.name)) return false;
        const others = $from.node(-1).children.filter((child) => child.type.name !== RUBRIC).length - 1;
        if ($from.parent.content.size > 0 || others < 1) return false;
        const start = $from.before();
        const tr = editor.state.tr.delete(start, $from.after());
        tr.setSelection(Selection.near(tr.doc.resolve(start)));
        editor.view.dispatch(tr.scrollIntoView());
        return true;
      };
      return {
        // The keys do nothing there, as the buttons (`allowed` of the adapter).
        ...Object.fromEntries(PARAGRAPH_KEYS.map((key) => [key, none])),
        // Ctrl/Cmd+A in a prompt or an option selects its text, as in a form's field; a second press, the whole
        // exercise. Selecting it all at once, a Backspace emptied the exercise instead of the field.
        'Mod-a': ({ editor }) => {
          const { selection, doc } = editor.state;
          const { $from, $to } = selection;
          const again = field !== null && selection.eq(field);
          field = null;
          if (again || $from.depth < 2 || !$from.sameParent($to) || !children.has($from.parent.type.name))
            return false;
          const text = TextSelection.create(doc, $from.start(), $from.end());
          editor.view.dispatch(editor.state.tr.setSelection(text));
          field = editor.state.selection;
          return true;
        },
        // Next to a child that is not drawn, neither key takes it away.
        Backspace: ({ editor }) => dropEmpty(editor) || unseenBeside(editor.state, -1),
        Delete: ({ editor }) => dropEmpty(editor) || unseenBeside(editor.state, 1),
        Enter: ({ editor }) => {
          const { state } = editor;
          const { $from } = state.selection;
          if ($from.depth < 2 || !$from.parent.isTextblock) return false;
          const manifest = blocks.get($from.node(-1).type.name);
          const spec = manifest === undefined ? undefined : specOf(manifest, $from.parent);
          if (manifest === undefined || spec === undefined) return false;
          if (manifest.content === 'flow') {
            const block = $from.node(-1);
            const after = block.maybeChild($from.index(-1) + 1);
            const count = block.children.filter((child) => child.type === $from.parent.type).length;
            const full = spec.max !== null && count >= spec.max;
            // The rich content follows a prompt: a new paragraph, as anywhere.
            if (spec.max === 1 && (after === null || specOf(manifest, after) === undefined)) return false;
            if (full) {
              const tr = state.tr.setSelection(Selection.near(state.doc.resolve($from.after())));
              editor.view.dispatch(tr.scrollIntoView());
              return true;
            }
          }
          const next =
            spec.max === 1 ? manifest.children.find((c) => c.max !== 1 && c.content === 'inline') : spec;
          const type = next === undefined ? undefined : state.schema.nodes[nodeName(next.tag)];
          // Nothing repeats in this block: no new line.
          if (type === undefined) return true;
          const tr = state.tr.deleteSelection();
          const { $from: $at } = tr.selection;
          const attrs = { attributes: {} };
          if (type === $at.parent.type && $at.parentOffset === 0 && $at.parent.content.size > 0)
            tr.insert($at.before(), type.create(attrs));
          else tr.split($at.pos, 1, [{ type, attrs }]);
          editor.view.dispatch(tr.scrollIntoView());
          return true;
        },
      };
    },
    addProseMirrorPlugins: () => [
      new Plugin({
        appendTransaction: (transactions, _, state) =>
          transactions.some((tr) => tr.docChanged) ? uniqueLocalIds(blocks, state) : null,
        props: {
          // ">" and a space in an option are text: StarterKit would put the option in a quote, in a question in it.
          handleTextInput: (view, _from, _to, text, typed) => {
            if (!/\s$/.test(text) || !noParagraph(view.state)) return false;
            view.dispatch(typed());
            return true;
          },
        },
      }),
    ],
  });
}

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    astlWrap: {
      /** Runs the `wrap` command of the type `tag` (`EditorDescriptor.wrap`) on the selection. */
      astlWrap: (tag: string) => ReturnType;
    };
  }
}

/** One inline child in the text: the stretch of text one mark covers. */
interface Run {
  readonly from: number;
  to: number;
  readonly mark: PMMark;
}

/** The marks named `names` in the text of `node` (at `pos`), one run per child, in order; captions left out. */
function runsIn(node: PMNode, pos: number, names: ReadonlySet<string>): Run[] {
  const runs: Run[] = [];
  const last = new Map<string, Run>();
  node.descendants((child, offset) => {
    if (child.type.name === 'astlFigure') return false;
    if (!child.isText) return true;
    const from = pos + 1 + offset;
    for (const mark of child.marks) {
      if (!names.has(mark.type.name)) continue;
      const run = last.get(mark.type.name);
      if (run !== undefined && run.to === from && run.mark.eq(mark)) run.to = from + child.nodeSize;
      else {
        const next = { from, to: from + child.nodeSize, mark };
        runs.push(next);
        last.set(mark.type.name, next);
      }
    }
    return false;
  });
  return runs;
}

const markId = (mark: PMMark): string => (mark.attrs.attributes as Attributes).id ?? '';

/** `<prefix>-<n>` with the smallest n not in `taken`, which takes it. */
function freshId(prefix: string, taken: Set<string>): string {
  let n = 1;
  while (taken.has(`${prefix}-${n}`)) n++;
  taken.add(`${prefix}-${n}`);
  return `${prefix}-${n}`;
}

/**
 * The inline children of rich blocks after any change: only in a block whose type declares them, never in a caption
 * (removed elsewhere, so removing a block keeps its text and nothing else), each with an id of its own: one without
 * an id gets one, and a copy of another (pasted, or split by Enter) gets a fresh one and none of its private
 * attributes.
 */
function tidyInlineChildren(
  state: EditorState,
  blocks: ReadonlyMap<string, ComponentManifest>,
  marks: ReadonlySet<string>,
): Transaction | null {
  const tr = state.tr;
  /** Removes the inline-child marks of a text node at `pos` other than `own` ones (all of them in a caption). */
  const strays = (text: PMNode, pos: number, own: ReadonlySet<string>, parent: PMNode | null) => {
    for (const mark of text.marks) {
      const name = mark.type.name;
      if (marks.has(name) && (!own.has(name) || parent?.type.name === 'astlFigure')) {
        tr.removeMark(pos, pos + text.nodeSize, mark.type);
      }
    }
  };
  const none = new Set<string>();
  state.doc.descendants((node, pos, parent) => {
    const manifest = blocks.get(node.type.name);
    if (manifest === undefined) {
      if (node.isText) strays(node, pos, none, parent);
      return true;
    }
    const own = new Map(manifest.children.map((c) => [nodeName(c.tag), c]));
    const names = new Set(own.keys());
    node.descendants((child, offset, inner) => {
      if (child.isText) strays(child, pos + 1 + offset, names, inner);
      return true;
    });
    const runs = runsIn(node, pos, names);
    const taken = new Set(runs.map((run) => markId(run.mark)));
    const seen = new Set<string>();
    for (const run of runs) {
      const spec = own.get(run.mark.type.name);
      const id = markId(run.mark);
      if (spec === undefined || !spec.attributes.some((a) => a.name === 'id')) continue;
      if (id !== '' && !seen.has(id)) {
        seen.add(id);
        continue;
      }
      const attributes = run.mark.attrs.attributes as Attributes;
      const kept = Object.entries(attributes).filter(
        ([name]) =>
          name !== 'id' &&
          (id === '' || spec.attributes.find((a) => a.name === name)?.visibility !== 'private'),
      );
      const fresh = freshId(spec.tag.replace(/^astl-/, ''), taken);
      seen.add(fresh);
      const next = run.mark.type.create({ attributes: { id: fresh, ...Object.fromEntries(kept) } });
      tr.removeMark(run.from, run.to, run.mark).addMark(run.from, run.to, next);
    }
    return false;
  });
  return tr.docChanged ? tr : null;
}

/** A word: letters, digits and marks, with an apostrophe or a hyphen inside (`don't`, `biało-czerwony`). */
const WORD = /[\p{L}\p{N}\p{M}]+(?:['’-][\p{L}\p{N}\p{M}]+)*/gu;

/**
 * The `wrap` command (`EditorDescriptor.wrap`) of a rich block on the selection: the whole words it touches (the word at
 * the cursor when it is collapsed; an inline child counts as one word), or the part of a word it is inside (a letter).
 * When every one is already a child, it removes them, keeping the text; otherwise it makes each other word a child (a
 * fresh id and the command's attributes, those whose field the block rules out aside), first putting the blocks around
 * them in a block of the type (a fresh id, joined to one right before or after) unless they are in one. Nothing happens
 * in another component, or across a component or a page. Returns whether `tr` changed.
 */
function wrapWords(
  state: EditorState,
  tr: Transaction,
  descriptor: EditorDescriptor,
  wrap: EditorWrap,
  components: ReadonlySet<string>,
): boolean {
  const { manifest, idPrefix } = descriptor;
  const type = state.schema.nodes[nodeName(manifest.tag)];
  const markType = state.schema.marks[nodeName(wrap.child)];
  if (type === undefined || markType === undefined) return false;
  const { from, to, $from, $to } = state.selection;
  let inside: PMNode | null = null;
  for (let depth = $from.depth; depth > 0; depth--) {
    const node = $from.node(depth);
    if (node.type === type) {
      if (to <= $from.end(depth)) inside = node;
      break;
    }
    if (components.has(node.type.name)) return false;
  }
  const names = new Set([markType.name]);
  const words: { readonly from: number; readonly to: number; readonly marked: boolean }[] = [];
  state.doc.nodesBetween(from, to, (node, pos) => {
    if (!node.isTextblock || node.type.name === 'astlFigure') return !node.isTextblock;
    // Not in what leads the block: a prompt, the name of a colour.
    if (specOf(manifest, node) !== undefined) return false;
    const runs = runsIn(node, pos, names);
    const text = node.textBetween(0, node.content.size, undefined, '￼');
    for (const match of text.matchAll(WORD)) {
      const start = pos + 1 + match.index;
      const end = start + match[0].length;
      if (from === to ? start > from || end < from : start >= to || end <= from) continue;
      const part = from !== to && from >= start && to <= end;
      const word = part ? { from, to } : { from: start, to: end };
      const children = runs.filter((r) => r.from < word.to && r.to > word.from);
      if (children.length === 0) words.push({ ...word, marked: false });
      for (const run of children)
        if (!words.some((w) => w.from === run.from)) words.push({ from: run.from, to: run.to, marked: true });
    }
    return false;
  });
  if (words.length === 0) return false;
  if (words.every((w) => w.marked)) {
    for (const word of words) tr.removeMark(word.from, word.to, markType);
    return true;
  }
  if (inside === null) {
    const range = $from.blockRange($to, (node) => node.type.name === 'doc' || HOLDERS.has(node.type.name));
    if (range === null) return false;
    for (let i = range.startIndex; i < range.endIndex; i++) {
      if (!FLOW_NODES.includes(range.parent.child(i).type.name)) return false;
    }
    // What to get ready for steps holds no question.
    if (!range.parent.canReplaceWith(range.startIndex, range.endIndex, type)) return false;
    tr.wrap(range, [{ type, attrs: { attributes: { id: freshId(idPrefix, idsIn(state.doc)) } } }]);
    // Beside a block of the type, the words go into it, unless it starts with children of its own (a prompt).
    for (const at of [range.start + (tr.doc.nodeAt(range.start)?.nodeSize ?? 0), range.start]) {
      const { nodeBefore, nodeAfter } = tr.doc.resolve(at);
      if (nodeBefore?.type === type && nodeAfter?.type === type && canJoin(tr.doc, at)) tr.join(at);
    }
    const $word = tr.doc.resolve(tr.mapping.map(from));
    for (let depth = $word.depth; depth > 0 && inside === null; depth--)
      if ($word.node(depth).type === type) inside = $word.node(depth);
  }
  const taken = new Set<string>();
  state.doc.descendants((node) => {
    for (const mark of node.marks) if (mark.type === markType) taken.add(markId(mark));
    return true;
  });
  const prefix = wrap.child.replace(/^astl-/, '');
  /** Whether the block has the attribute or the child that hides the field of `attribute` (`unless`). */
  const ruledOut = (attribute: string) =>
    (descriptor.fields ?? []).some((field) => {
      if (field.kind !== 'child-flag' || field.tag !== wrap.child || field.attribute !== attribute)
        return false;
      const { unless } = field;
      if (inside === null || unless === undefined) return false;
      return (
        Object.hasOwn(inside.attrs.attributes, unless) ||
        inside.children.some((child) => child.type.name === nodeName(unless))
      );
    });
  const own = Object.entries(wrap.attributes ?? {}).filter(([name]) => !ruledOut(name));
  for (const word of words) {
    if (word.marked) continue;
    const attributes = { id: freshId(prefix, taken), ...Object.fromEntries(own) };
    tr.addMark(tr.mapping.map(word.from), tr.mapping.map(word.to), markType.create({ attributes }));
  }
  return true;
}

/**
 * The colours of rich blocks' children: each child that leads a block and has a `palette` (a kind of word) shows its slot
 * of the group palette (its own, else the next that none names, as the component gives them), and each inline child that
 * names one (`child-choice`) the same one: `data-astl-palette`, which the surface's styles draw.
 */
function paletteDecorations(
  doc: PMNode,
  blocks: ReadonlyMap<string, ComponentManifest>,
  authoring: Authoring,
): DecorationSet {
  const decorations: Decoration[] = [];
  doc.descendants((node, pos) => {
    const manifest = blocks.get(node.type.name);
    if (manifest === undefined) return !node.isTextblock;
    const coloured = manifest.children.find(
      (c) => c.place === 'lead' && c.attributes.some((a) => a.name === 'palette'),
    );
    if (coloured === undefined) return false;
    const children: { readonly at: number; readonly node: PMNode }[] = [];
    node.forEach((child, offset) => {
      if (child.type.name === nodeName(coloured.tag)) children.push({ at: pos + 1 + offset, node: child });
    });
    const named = children.map((c) => Number((c.node.attrs.attributes as Attributes).palette) || null);
    const free = [1, 2, 3, 4, 5, 6, 7, 8].filter((slot) => !named.includes(slot));
    const slots = new Map<string, string>();
    children.forEach((child, i) => {
      const slot = String(named[i] ?? free.shift() ?? 1);
      slots.set((child.node.attrs.attributes as Attributes).id ?? '', slot);
      decorations.push(
        Decoration.node(child.at, child.at + child.node.nodeSize, { 'data-astl-palette': slot }),
      );
    });
    for (const field of authoring.descriptor(manifest.tag)?.fields ?? []) {
      if (field.kind !== 'child-choice' || field.options !== coloured.tag) continue;
      for (const run of runsIn(node, pos, new Set([nodeName(field.tag)]))) {
        const slot = slots.get((run.mark.attrs.attributes as Attributes)[field.attribute] ?? '');
        if (slot !== undefined)
          decorations.push(Decoration.inline(run.from, run.to, { 'data-astl-palette': slot }));
      }
    }
    return false;
  });
  return DecorationSet.create(doc, decorations);
}

const PALETTE = new PluginKey<DecorationSet>('astlPalette');

/**
 * Rich blocks (`content: 'flow'`): their inline children stay where they may (`tidyInlineChildren`); Delete or
 * Backspace on a selected block removes the block and keeps its content, what leads it (a prompt) as paragraphs;
 * `astlWrap` runs a descriptor's `wrap`; children in colours show them (`paletteDecorations`).
 */
function richBlocksExtension(authoring: Authoring, manifests: readonly ComponentManifest[]): Extension {
  const blocks = new Map(manifests.filter((m) => m.content === 'flow').map((m) => [nodeName(m.tag), m]));
  const marks = new Set(
    [...blocks.values()].flatMap((m) =>
      m.children.filter((c) => c.place !== 'lead').map((c) => nodeName(c.tag)),
    ),
  );
  const components = new Set(manifests.map((m) => nodeName(m.tag)));
  const unwrap = ({ editor }: { editor: Editor }): boolean => {
    const { selection, schema } = editor.state;
    const { paragraph } = schema.nodes;
    if (!(selection instanceof NodeSelection) || paragraph === undefined) return false;
    const manifest = blocks.get(selection.node.type.name);
    if (manifest === undefined) return false;
    const content = selection.node.children.flatMap((child) => {
      if (child.type.name === RUBRIC) return [];
      if (specOf(manifest, child) === undefined) return [child];
      return child.content.size > 0 ? [paragraph.create(null, child.content)] : [];
    });
    editor.view.dispatch(editor.state.tr.replaceWith(selection.from, selection.to, content).scrollIntoView());
    return true;
  };
  return Extension.create({
    name: 'astlRichBlocks',
    priority: 1000,
    addKeyboardShortcuts: () => ({ Backspace: unwrap, Delete: unwrap }),
    addCommands: () => ({
      astlWrap:
        (tag: string) =>
        ({ state, tr }) => {
          const descriptor = authoring.descriptor(tag);
          const manifest = blocks.get(nodeName(tag));
          if (descriptor?.wrap === undefined || manifest === undefined) return false;
          return wrapWords(state, tr, descriptor, descriptor.wrap, components);
        },
    }),
    addProseMirrorPlugins: () => [
      new Plugin({
        appendTransaction: (transactions, _, state) =>
          marks.size > 0 && transactions.some((tr) => tr.docChanged)
            ? tidyInlineChildren(state, blocks, marks)
            : null,
      }),
      new Plugin<DecorationSet>({
        key: PALETTE,
        state: {
          init: (_, state) => paletteDecorations(state.doc, blocks, authoring),
          apply: (tr, set, _, state) =>
            tr.docChanged ? paletteDecorations(state.doc, blocks, authoring) : set,
        },
        props: { decorations: (state) => PALETTE.getState(state) },
      }),
    ],
  });
}

/** Every id the source of `doc` has: pages, components, their rich children and the children kept as data. */
function idsIn(doc: PMNode): Set<string> {
  const ids = idsOf(doc);
  const kept = (children: readonly Kept[]) => {
    for (const child of children) {
      if (typeof child === 'string') continue;
      if (child.attributes.id !== undefined) ids.add(child.attributes.id);
      kept(child.children);
    }
  };
  doc.descendants((node) => {
    if (Array.isArray(node.attrs.children)) kept(node.attrs.children as Kept[]);
    return true;
  });
  return ids;
}

/**
 * A pasted or dropped page, reference sheet, component or drawn figure (who speaks in a bubble too) whose id another one
 * has gets a fresh one, made as the insert menu makes them: `<idPrefix>-<n>` with the smallest n no id of the document
 * uses; so does what a command copied (`COPIES`). They all share one id namespace; the ids inside a component (option
 * ids) are local to it, so a copy keeps them. A move (cut and paste, a drag) keeps its id: the original is gone when it
 * lands. A page that a pasted page splits keeps its id in its first half.
 *
 * Picture files pasted or dropped go through the host's upload and the picture dialog (`hooks`), which asks for the
 * alt text; without an upload nothing is inserted and `hooks.refuse` says why. Pasted with text (a word processor's
 * copy), they paste as rich text. Enter on a picture, or in a figure's caption, edits the picture's address and alt
 * text; on a figure its author drew it opens the board. In the caption of what the player draws (a figure, music) it goes
 * on to a new line under it.
 */
function pastedIdsExtension(
  authoring: Authoring,
  manifests: readonly ComponentManifest[],
  hooks: PictureHooks | undefined,
): Extension {
  // Check elements share the namespace: a pasted one whose id is taken gets `check-<n>`.
  const tags = new Map([...manifests.map((m) => [nodeName(m.tag), m.tag] as const), [CHECK_NODE, CHECK_TAG]]);
  const tagOf = (node: PMNode) => drawnTag(node) ?? tags.get(node.type.name);
  const prefixOf = (node: PMNode): string => {
    const tag = tagOf(node);
    if (tag === undefined) return node.type.name === SHEET ? 'reference' : 'page';
    const prefix = authoring.descriptor(tag)?.idPrefix ?? tag.replace(/^astl-/, '');
    return isSourceId(`${prefix}-1`) ? prefix : 'item';
  };
  const fresh = (state: EditorState, ranges: readonly [number, number][]): Transaction | null => {
    const owners: { readonly node: PMNode; readonly pos: number; readonly pasted: boolean }[] = [];
    state.doc.descendants((node, pos) => {
      const page = node.type.name === PAGE || node.type.name === SHEET;
      if (!page && tagOf(node) === undefined) return true;
      // Starting in a pasted range: pasted, or the second half of a page the paste split (it has the page's id).
      const pasted = ranges.some(([from, to]) => pos >= from && pos < to);
      owners.push({ node, pos, pasted });
      // Components do not nest, but a prompt or an option holds figures and music.
      return true;
    });
    const idOf = (node: PMNode) =>
      (node.attrs[drawnIdIn(node) ?? 'attributes'] as Attributes | undefined)?.id ?? '';
    const taken = new Set(owners.filter((o) => !o.pasted).map((o) => idOf(o.node)));
    const used = idsIn(state.doc);
    const tr = state.tr;
    for (const { node, pos, pasted } of owners) {
      const id = idOf(node);
      if (!pasted || id === '') continue;
      if (!taken.has(id)) {
        taken.add(id);
        continue;
      }
      const prefix = prefixOf(node);
      let n = 1;
      while (used.has(`${prefix}-${n}`)) n++;
      const next = `${prefix}-${n}`;
      used.add(next);
      taken.add(next);
      const place = drawnIdIn(node) ?? 'attributes';
      tr.setNodeAttribute(pos, place, { ...node.attrs[place], id: next });
    }
    return tr.docChanged ? tr : null;
  };
  /** Handles picture files: true when there were some (inserted after the dialog, or refused). */
  const pictures = (editor: Editor, files: FileList | undefined, at: number | null): boolean => {
    const images = [...(files ?? [])].filter((file) => file.type.startsWith('image/'));
    if (images.length === 0 || hooks === undefined) return false;
    if (authoring.uploadAsset === null) {
      hooks.refuse();
      return true;
    }
    void (async () => {
      let next = at;
      for (const file of images) {
        const fields = await hooks.ask({ file });
        if (fields === null || editor.isDestroyed) return;
        const pos = Math.min(next ?? editor.state.selection.from, editor.state.doc.content.size);
        editor.chain().insertContentAt(pos, pictureHtml(fields)).run();
        // The next one after it: the insertion leaves the cursor there.
        next = editor.state.selection.to;
      }
    })();
    return true;
  };
  return Extension.create({
    name: 'astlPastedIds',
    addKeyboardShortcuts() {
      return {
        // A caption is one line: Enter in it edits its picture instead of splitting the figure.
        Enter: ({ editor }) => {
          const at = pictureAt(editor.state);
          if (at === null) return false;
          // That of what the player draws is written right after it went in, and then the text goes on.
          const whole = editor.state.selection instanceof NodeSelection;
          if (!whole && drawnIn(at.node) !== null) return lineAfter(editor, at);
          const change = editing(editor, hooks, at);
          change?.();
          return change !== null;
        },
      };
    },
    addProseMirrorPlugins() {
      const editor = this.editor;
      return [
        new Plugin({
          appendTransaction: (transactions, _, state) => {
            const ranges = pastedRanges(transactions);
            return ranges.length === 0 ? null : fresh(state, ranges);
          },
          props: {
            // Text with pictures (from a word processor) pastes as rich text; picture files alone are pictures.
            handlePaste: (_view, event) =>
              (event.clipboardData?.getData('text/plain') ?? '').trim() === '' &&
              pictures(editor, event.clipboardData?.files, null),
            handleDrop: (view, event) =>
              pictures(
                editor,
                event.dataTransfer?.files,
                view.posAtCoords({ left: event.clientX, top: event.clientY })?.pos ?? null,
              ),
          },
        }),
      ];
    },
  });
}

/**
 * The attributes the content format allows on all of rich text: `lang`, `dir`, `style`, and `class` for the surface to
 * keep. Marks have no node views, so ProseMirror renders their attributes into the live editing DOM (`style` through
 * the CSSOM); nothing else (an `onclick` in pasted HTML) may get there.
 */
const richAttribute = (name: string) => [
  name,
  {
    default: null,
    parseHTML: (el: HTMLElement) => attributesOf(el)[name] ?? null,
    renderHTML: (attrs: Record<string, unknown>) => (attrs[name] ? { [name]: attrs[name] } : {}),
  },
];
const languageAttributes = Object.fromEntries([...CONTENT_ATTRIBUTES].map(richAttribute));
const richAttributes = Object.fromEntries([...CONTENT_ATTRIBUTES, CLASS_ATTRIBUTE].map(richAttribute));

/** Inline formatting of the content format that StarterKit has no mark for. */
const formatMarks = ['sub', 'sup', 'mark'].map((tag) =>
  Mark.create({
    name: tag,
    addAttributes: () => richAttributes,
    parseHTML: () => [{ tag }],
    renderHTML: ({ HTMLAttributes }) => [tag, HTMLAttributes, 0],
  }),
);

/** The tags of the formatting whose marks come after `middleSpan`. */
const FORMATTING: readonly string[] = [
  'strong',
  'b',
  'em',
  'i',
  'u',
  's',
  'del',
  'strike',
  'code',
  'sub',
  'sup',
  'mark',
];

/**
 * `<span>`, as three marks (`spans.ts`): before links, `outer` tags and all, between those and formatting, and after it
 * all. One that holds some of it and is in none is read into the mark before it, or the source would come back in
 * pieces. Spans do not exclude each other: text in two of them, or in one that holds part of another, keeps both.
 */
const spanMarks = (outer: readonly string[]): readonly Mark[] => {
  /** There for its id alone, which a margin note points at (`anchorMark`). */
  const isAnchor = (el: HTMLElement) =>
    borrowedId(el) !== '' && [...el.attributes].every(({ name }) => name === 'id' || name === BORROWED_ID);
  const holds = (el: HTMLElement, tags: readonly string[]) => el.querySelector(tags.join()) !== null;
  const isIn = (el: HTMLElement, tags: readonly string[]) => el.parentElement?.closest(tags.join()) != null;
  const reads: readonly ((el: HTMLElement) => boolean)[] = [
    (el) => holds(el, outer) && !isIn(el, [...outer, ...FORMATTING]),
    (el) => holds(el, FORMATTING) && !isIn(el, FORMATTING),
    () => true,
  ];
  return SPANS.map((name, i) =>
    Mark.create({
      name,
      priority: [1100, 150, 100][i] as number,
      excludes: '',
      addAttributes: () => richAttributes,
      parseHTML: () => [{ tag: 'span', getAttrs: (el) => !isAnchor(el) && reads[i]?.(el) === true && null }],
      renderHTML: ({ HTMLAttributes }) => ['span', HTMLAttributes, 0],
    }),
  );
};

/** Keeps the boxes that spans draw whole, after any change. */
const boxesExtension = Extension.create({
  name: 'astlBoxes',
  addProseMirrorPlugins: () => [
    new Plugin({
      appendTransaction: (changes, _, state) => keepBoxesWhole(changes, state),
      props: { decorations: lineAtEnd },
    }),
  ],
});

/**
 * A hand-drawn mark (`<astl-ink>`): a mark over text, written as its tag with its attributes (its id, its shape and
 * colour), outside formatting. Text typed right after it is not in it. It and a link exclude each other, as in the
 * format: the command leaves linked text out, and a link does not go over it. The surface draws it with the shared
 * styles' stand-ins (`inkCss`), on the custom element itself. After any change each run of it has an id of its own:
 * one without an id gets one, and a copy of another (pasted, or split by Enter) gets a fresh one.
 */
const inkMark = Mark.create({
  name: INK,
  priority: 200,
  inclusive: false,
  excludes: `${INK} link`,
  addAttributes: () => sourceAttributes,
  parseHTML: () => [{ tag: INK_TAG }],
  renderHTML: ({ mark }) => [INK_TAG, { ...mark.attrs.attributes }, 0],
  addProseMirrorPlugins() {
    return [
      new Plugin({
        key: new PluginKey('astlInkIds'),
        appendTransaction: (transactions, _, state) =>
          transactions.some((tr) => tr.docChanged) ? tidyInks(state) : null,
      }),
    ];
  },
});

/** Every hand-drawn mark's run in the document with an id of its own; null when each has one already. */
function tidyInks(state: EditorState): Transaction | null {
  const type = state.schema.marks[INK];
  if (type === undefined) return null;
  const runs = runsIn(state.doc, -1, new Set([INK]));
  if (runs.length === 0) return null;
  const taken = new Set([...idsIn(state.doc), ...runs.map((run) => markId(run.mark))]);
  const seen = new Set<string>();
  const tr = state.tr;
  for (const run of runs) {
    const id = markId(run.mark);
    if (id !== '' && !seen.has(id)) {
      seen.add(id);
      continue;
    }
    const fresh = freshId('ink', taken);
    seen.add(fresh);
    const attributes = { ...(run.mark.attrs.attributes as Attributes), id: fresh };
    tr.removeMark(run.from, run.to, run.mark).addMark(run.from, run.to, type.create({ attributes }));
  }
  return tr.docChanged ? tr : null;
}

/** The blocks StarterKit adds. */
const TEXT_BLOCKS: string[] = ['paragraph', 'heading', 'blockquote', 'bulletList', 'orderedList', 'listItem'];

/**
 * The same on the formatting StarterKit adds. A link has a `class` of its own in StarterKit, which goes first. The blocks
 * have an id too, for a margin note to point at (`notes.ts`), never as an id of the host's page: a line that Enter
 * starts has none.
 */
const contentAttributes = Extension.create({
  name: 'astlContentAttributes',
  addGlobalAttributes: () => [
    {
      types: [...TEXT_BLOCKS, 'bold', 'italic', 'underline', 'strike', 'code'],
      attributes: richAttributes,
    },
    { types: ['link'], attributes: languageAttributes },
    {
      types: TEXT_BLOCKS,
      attributes: {
        id: {
          default: null,
          parseHTML: (el) => borrowedId(el) || null,
          renderHTML: ({ id }) => (id ? { [BORROWED_ID]: id } : {}),
        },
      },
    },
  ],
});

/** A record of attributes (or a list of them, a child kept as data), with only the classes in `known`. */
function withKnownClasses(value: unknown, known: ReadonlySet<string>): unknown {
  if (Array.isArray(value)) return value.map((inner) => withKnownClasses(inner, known));
  if (value === null || typeof value !== 'object') return value;
  return Object.fromEntries(
    Object.entries(value).flatMap(([name, inner]) => {
      if (name !== CLASS_ATTRIBUTE) return [[name, withKnownClasses(inner, known)]];
      const classes = String(inner ?? '').split(/\s+/);
      const kept = classes.filter((one) => known.has(one)).join(' ');
      return kept === '' ? [] : [[name, kept]];
    }),
  );
}

/** Nodes and marks of what was pasted, with only the classes in `known`. */
function pastedWith(content: Fragment, known: ReadonlySet<string>): Fragment {
  const nodes: PMNode[] = [];
  content.forEach((node) => {
    const marks = node.marks.map((mark) =>
      mark.type.create(withKnownClasses(mark.attrs, known) as Record<string, unknown>),
    );
    nodes.push(
      node.isText
        ? node.mark(marks)
        : node.type.create(
            withKnownClasses(node.attrs, known) as Record<string, unknown>,
            pastedWith(node.content, known),
            marks,
          ),
    );
  });
  return Fragment.fromArray(nodes);
}

const RULE_TARGET = /^[a-z][a-z0-9-]*$/;

/**
 * The document's rules as a stylesheet of its surface: the rules for a tag, then the named styles, as the engine applies
 * them. A rule the engine refuses draws nothing. Twice the attribute: the surface's own text styles are more specific
 * than one, and the rules must win. What a tag's rule reaches is the tag itself, or the node view that stands for it.
 */
function rulesCss(rules: readonly Attributes[], id: string): string {
  const scope = `[data-astl-rules='${id}']`.repeat(2);
  const named = (tag: string) => `[data-astl-tag='${tag}']`;
  const selector = ({ name, for: target }: Attributes): string | null => {
    if (name !== undefined) return isStyleName(name) ? `${scope} .${CSS.escape(name)}` : null;
    if (target === undefined || !RULE_TARGET.test(target)) return null;
    if (target === 'astl-doc') return scope;
    // A picture's node view holds the image: only the view takes the rule, or a width would count twice.
    if (PICTURE_TAGS.has(target)) return `${scope} ${named(target)}`;
    // A document without pages is its own page, as for the engine.
    const implicit = target === 'astl-page' ? `, ${scope}:not(:has(${named(target)}))` : '';
    return `${scope} :is(${target}, ${named(target)})${implicit}`;
  };
  const css = (target: string, style: string) => (style === '' ? [] : [`${target} { ${style}; }`]);
  const ordered = [...rules].sort((a, b) => Number(a.name !== undefined) - Number(b.name !== undefined));
  return ordered
    .flatMap((rule) => {
      const { style = '', name } = rule;
      const target = selector(rule);
      if (target === null) return [];
      // Where a speech bubble stands is its whole row's, the rest its words' (`bubbleStyle`).
      const { place, box } = bubbleStyle(style);
      const words = `.${BUBBLE_WORDS_CLASS}`;
      if (rule.for === BUBBLE_TAG)
        return [...css(`${scope} ${BUBBLE_TAG}`, place), ...css(`${scope} ${BUBBLE_TAG} ${words}`, box)];
      if (name === undefined || place === '') return css(target, cleanStyle(style).style);
      return [
        ...css(`${target}:not(${words})`, cleanStyle(style).style),
        ...css(`${target}${words}`, box),
        ...css(`${scope} ${BUBBLE_TAG}:has(.${CSS.escape(name)}${words})`, place),
      ];
    })
    .join('\n');
}

/** Editors made so far: each scopes its rules with a number of its own. */
let ruleSheets = 0;

/**
 * The document's rules on the surface (an adopted stylesheet, rebuilt when they change, undo included), and paste:
 * parsing cleans what is pasted like any source, and no class stays that the document does not define. Silently: the
 * author asked for the text, not for a report on another page's styles.
 */
const rulesExtension: Extension = Extension.create({
  name: 'astlRules',
  addProseMirrorPlugins: () => {
    const id = String(++ruleSheets);
    return [
      new Plugin({
        props: {
          // The document's own look, on the element that stands for it; the rules' scope.
          attributes: (state) => {
            const { style, class: classes } = state.doc.attrs.attributes as Attributes;
            return {
              'data-astl-rules': id,
              ...(style === undefined ? {} : { style }),
              ...(classes === undefined ? {} : { class: classes }),
            };
          },
          transformPastedHTML: (html) => inertStyles(html),
          transformPasted: (slice, view) => {
            const rules = view.state.doc.attrs.rules as readonly Attributes[];
            const known = new Set(rules.flatMap((rule) => rule.name ?? []));
            return new Slice(pastedWith(slice.content, known), slice.openStart, slice.openEnd);
          },
        },
        view: (view) => {
          const sheet = new CSSStyleSheet();
          let root: Partial<DocumentOrShadowRoot> | null = null;
          let shown: unknown = [];
          const leave = () => {
            if (root?.adoptedStyleSheets !== undefined)
              root.adoptedStyleSheets = root.adoptedStyleSheets.filter((one) => one !== sheet);
          };
          const show = () => {
            const rules = view.state.doc.attrs.rules as readonly Attributes[];
            if (rules !== shown) sheet.replaceSync(rulesCss(rules, id));
            shown = rules;
            // Only once there are rules, and again if the editor was moved to another root since.
            const next = view.dom.getRootNode() as Partial<DocumentOrShadowRoot>;
            if (rules.length === 0 || next === root || next.adoptedStyleSheets === undefined) return;
            leave();
            root = next;
            next.adoptedStyleSheets = [...next.adoptedStyleSheets, sheet];
          };
          show();
          return { update: show, destroy: leave };
        },
      }),
    ];
  },
});

/**
 * The TipTap extensions of the content format, for `new Editor({ extensions })`: StarterKit restricted to the rich
 * text the format allows (no code blocks or trailing paragraph, a rule of its own; headings 2 to 4; links with `href`
 * only), the
 * formatting it adds (`sub`, `sup`, `mark`, `span`, `lang` and `dir`), pictures and figures (shown only when the
 * authoring's URL policy allows their address), the document, pages (broken and joined from the keyboard and the
 * page's join button) and a node for every type of `manifests` (default: the authoring's), labelled in the authoring
 * locale, with the `astlWrap` command of rich blocks.
 */
/**
 * The text an inline component names in another element (a drop's word in its bank, `options: { from, tag }` on an
 * attribute field), for its chip: a node decoration whose spec carries it, so the chip follows edits of that text.
 */
function referencesExtension(authoring: Authoring, manifests: readonly ComponentManifest[]): Extension {
  const fields = new Map<string, { readonly name: string; readonly from: string; readonly tag: string }>();
  for (const m of manifests) {
    for (const field of authoring.descriptor(m.tag)?.fields ?? []) {
      // Another element's text only: the choices among a type's own children (`from` absent) are in its chip already.
      const from = field.kind === 'attribute' ? field.options?.from : undefined;
      if (
        field.kind === 'attribute' &&
        field.options !== undefined &&
        from !== undefined &&
        !fields.has(nodeName(m.tag))
      )
        fields.set(nodeName(m.tag), { name: field.name, from, tag: field.options.tag });
    }
  }
  const decorate = (doc: PMNode): DecorationSet => {
    if (fields.size === 0) return DecorationSet.empty;
    const owners = new Map<string, PMNode>();
    doc.descendants((node) => {
      const id = (node.attrs.attributes as Attributes | undefined)?.id;
      if (id !== undefined && !owners.has(id) && !node.isText) owners.set(id, node);
      return true;
    });
    const decorations: Decoration[] = [];
    doc.descendants((node, pos) => {
      const field = fields.get(node.type.name);
      if (field === undefined) return true;
      const attributes = node.attrs.attributes as Attributes;
      const owner = owners.get(attributes[field.from] ?? '');
      const value = attributes[field.name] ?? '';
      let text: string | null = null;
      owner?.descendants((child) => {
        if (text !== null) return false;
        if (child.type.name === nodeName(field.tag) && (child.attrs.attributes as Attributes).id === value)
          text = child.textContent.trim();
        return text === null;
      });
      if (owner !== undefined && text === null) {
        // A bank kept as data: its children as written.
        for (const kept of (owner.attrs.children as readonly Kept[] | undefined) ?? []) {
          if (typeof kept !== 'string' && kept.tag === field.tag && kept.attributes.id === value)
            text = textOf(kept).trim();
        }
      }
      decorations.push(Decoration.node(pos, pos + node.nodeSize, {}, { [REFERENCE]: text ?? value }));
      return false;
    });
    return DecorationSet.create(doc, decorations);
  };
  return Extension.create({
    name: 'astlReferences',
    addProseMirrorPlugins: () => [
      new Plugin<DecorationSet>({
        state: {
          init: (_, state) => decorate(state.doc),
          apply: (tr, previous) => (tr.docChanged ? decorate(tr.doc) : previous),
        },
        props: {
          decorations(state) {
            return this.getState(state) ?? DecorationSet.empty;
          },
        },
      }),
    ],
  });
}

/**
 * The TipTap extensions of the content format, labelled in `authoring`'s locale: the nodes of `manifests` (default: the
 * authoring's types), pages with their heads, pictures, layouts and help for students. `pictures` is how the surface
 * asks about pictures; `pageActions` are the buttons of each page's head, in order (default: `PAGE_ACTIONS`, all four),
 * read when the extensions are made.
 */
export function astrolabeExtensions(
  authoring: Authoring,
  manifests: readonly ComponentManifest[] = authoring.engine.manifests,
  options: { readonly pictures?: PictureHooks; readonly pageActions?: readonly PageAction[] } = {},
): Extensions {
  const hooks = options.pictures;
  const types = new Map(manifests.map((m) => [nodeName(m.tag), m]));
  const label = (tag: string) => {
    const descriptor = authoring.descriptor(tag);
    if (descriptor === null) return tag;
    const name = authoring.t(descriptor.manifest.messages, descriptor.label);
    return name === descriptor.label ? tag : name;
  };
  /** The words of rich blocks (`childMark`). */
  const words = manifests
    .filter((m) => m.content === 'flow')
    .flatMap((m) => m.children.filter((c) => c.place !== 'lead').map((c) => c.tag));
  return [
    // Code keeps the formatting and the spans it is in: the kit's takes every other mark off its text.
    StarterKit.extend({
      addExtensions() {
        return (this.parent?.() ?? []).map((one) =>
          one.name === 'code' ? (one as Mark).extend({ excludes: 'code' }) : one,
        );
      },
    }).configure({
      document: false,
      codeBlock: false,
      horizontalRule: false,
      trailingNode: false,
      heading: { levels: [2, 3, 4] },
      link: { openOnClick: false, HTMLAttributes: { target: null, rel: null, class: null } },
    }),
    ...formatMarks,
    ...spanMarks(['a', INK_TAG, ANCHORED, ...words]),
    boxesExtension,
    inkMark,
    anchorMark,
    contentAttributes,
    docNode,
    pageNode(authoring, options.pageActions),
    referenceNode(authoring),
    ...layoutNodes,
    currentLayoutExtension((node) => types.has(node.type.name)),
    ...boxNodes,
    framesExtension(authoring, (node) => types.has(node.type.name)),
    ...taskNodes,
    tasksExtension((node) => types.has(node.type.name)),
    ...stepsNodes(authoring),
    stepsExtension(authoring, (node) => types.has(node.type.name)),
    bubbleNode(authoring, hooks?.style && (() => hooks.style?.('bubble'))),
    bubblesExtension((node) => types.has(node.type.name)),
    noteNode(authoring, hooks?.style && (() => hooks.style?.('note'))),
    notesExtension(authoring, componentWords(manifests)),
    rulesExtension,
    pagesExtension,
    pictureNode(authoring),
    figureNode(authoring),
    picturesExtension(
      authoring,
      (editor, at) => editing(editor, hooks, at),
      hooks?.style && ((kind) => hooks.style?.(kind)),
    ),
    ruleNode,
    ...tableNodes(new Set(manifests.filter((m) => m.display === 'block').map((m) => m.tag))),
    ...diagramNodes(new Set(manifests.filter((m) => m.display === 'block').map((m) => m.tag))),
    tablesExtension((node) => types.has(node.type.name)),
    diagramsExtension((node) => types.has(node.type.name)),
    chartNode,
    chartsExtension((node) => types.has(node.type.name)),
    badgeNode,
    ...formulaNodes,
    formulaEditing(
      hooks?.formula === undefined
        ? undefined
        : (request) => hooks.formula?.(request) ?? Promise.resolve(null),
      authoring.t(EDITOR_NAMESPACE, 'surface.formula.edit'),
    ),
    ...componentNodes(manifests, label, zonesView(authoring), authoring),
    ...helpNodes(authoring),
    ...scoreBandsNodes(authoring),
    scoreBandsExtension,
    atomNode(RUBRIC_TAG, null, '', 'rubric'),
    checkNode(authoring),
    checksExtension(authoring, manifests),
    referencesExtension(authoring, manifests),
    childrenExtension(manifests),
    richBlocksExtension(authoring, manifests),
    growingWordExtension,
    pastedIdsExtension(authoring, manifests, hooks),
    blocksExtension(
      authoring,
      (node) => types.get(node.type.name) ?? null,
      nodeName,
      hooks?.style === undefined ? undefined : () => hooks.style?.('component'),
      hooks?.help === undefined ? undefined : (part) => hooks.help?.(part),
    ),
    helpPlaceholderExtension(authoring),
  ];
}
