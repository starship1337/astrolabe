/**
 * Authors' styles and layouts in the player, in a module of its own: a view that has neither never loads it. Without it
 * (or when its chunk fails) `cleanView` removes every `style`, and the exercise plays unstyled.
 *
 * A view is engine output, and is still read as hostile here: each `style` goes through `cleanStyle` again. Declarations
 * are written with `el.style.setProperty`, on the mounted copy of the view: a strict CSP (`style-src 'self'`) blocks a
 * `style` attribute, and allows the CSSOM.
 *
 * What an author writes for a light page is changed in four ways, which is why nothing here is a plain copy:
 * - a colour becomes `light-dark(as written, lightness inverted)`, so it follows the player's `color-scheme`; text keeps
 *   the nearest lightness that can be read on its ground, because inverting a colour of middle lightness changes nothing,
 *   and so does a rule's line (its border), which is all a rule shows;
 * - in `hc` a colour resolves to `--astl-author-ink` or `--astl-author-ground`, set only there. A custom property, not
 *   `!important` in the sheet, because it also reaches the copies components keep of their content in shadow roots;
 * - a font size is clamped: relative sizes compound through nesting;
 * - a width stays within its box: an inline `max-width` would beat any cap in a sheet. A picture keeps its width as
 *   written and gets a cap beside it: while a browser works out how wide the content of a box is, it counts a picture
 *   whose width holds a percentage as wide as its file, so a card around a small picture was as wide as a large one;
 * - a padding at the sides is at most what a narrow player leaves it, `--astl-author-padding`, set only there. With the
 *   author's value, not in the sheet, which cannot see it and would widen a smaller one; and a length, not a
 *   percentage, which counts as nothing while a browser works out how wide the content of a box is: the words of a
 *   column or a card would not fit it.
 */
import {
  BOX_LABEL_TAG,
  BOX_TAG,
  BOX_TITLE_TAG,
  INERT_STYLE,
  INSTRUCTION_TAG,
  type MessageParams,
  PAGE_TAG,
  PAPER_ATTRIBUTE,
  PICTURE_TAGS,
  REFERENCE_TAG,
  RULE_TAG,
  SUBTASK_TAG,
  TABLE_CAPTION_TAG,
  TABLE_TAG,
  TASK_LABEL_TAG,
  TASK_TAG,
} from '@astl/core';
import {
  cleanStyle,
  overStyleColor,
  parseStyleColor,
  type StyleColor,
  type StyleDeclaration,
  styleContrast,
} from '@astl/core/declarations';
import {
  BOX_ICON_PATHS,
  badgeCss,
  boxCss,
  paperCss,
  TASK_ICON_PATHS,
  TASK_MARK_PATH,
  tableCss,
  taskCss,
  tokens,
} from '@astl/tokens';
import { css, unsafeCSS } from 'lit';

/**
 * The contrast text keeps on its ground in the dark: the one the engine asks of the light page (WCAG AA), and a little
 * more, because this module knows the theme's surfaces and not those of the looks, a shade lighter (a test holds the
 * built-in ones to 4.5).
 */
const MIN_CONTRAST = 4.6;
/** The same for a rule's line: what WCAG asks of graphics that carry meaning (3:1), a shade more. */
const LINE_CONTRAST = 3.1;
const RAW_COLOR = /#[0-9a-f]+|rgba?\([^()]*\)/g;
const LENGTH = /^[\d.]/;
const MEASURES: ReadonlySet<string> = new Set(['width', 'max-width', 'inline-size', 'max-inline-size']);
/** A picture's cap. It comes first, so an author's own wins, and inline, so the copies components keep have it too. */
const PICTURE_CAP: StyleDeclaration = ['max-inline-size', '100%'];

/** The paddings with a part at the sides: all four in one, or the ones of the sides alone. */
const SIDE_PADDING = /^padding(?:-left|-right|-inline|-inline-start|-inline-end)?$/;

/** Off in `hc`: what is drawn on (a fill, a shadow) goes; what is drawn with (text, lines) takes the text colour. */
const offWith = (name: string): string =>
  name === 'background-color' || name === 'box-shadow' ? '--astl-author-ground' : '--astl-author-ink';

const hex = (value: string): StyleColor => parseStyleColor(value) as StyleColor;
/** The lighter of the theme's surfaces: text sits on both. */
const DARK_SURFACE = hex(tokens.themes.dark['surface-raised']);
const DARK_INK = hex(tokens.themes.dark.ink);

/** Hue (0 to 6), saturation and lightness (0 to 1). */
type Hsl = readonly [hue: number, saturation: number, lightness: number];

function toHsl([red, green, blue]: StyleColor): Hsl {
  const [r, g, b] = [red / 255, green / 255, blue / 255];
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const lightness = (max + min) / 2;
  const chroma = max - min;
  if (chroma === 0) return [0, 0, lightness];
  const hue =
    max === r ? ((g - b) / chroma + 6) % 6 : max === g ? (b - r) / chroma + 2 : (r - g) / chroma + 4;
  return [hue, chroma / (1 - Math.abs(2 * lightness - 1)), lightness];
}

function fromHsl([hue, saturation, lightness]: Hsl, alpha: number): StyleColor {
  const a = saturation * Math.min(lightness, 1 - lightness);
  const channel = (at: number): number => {
    const k = (at + hue * 2) % 12;
    return Math.round((lightness - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))) * 255);
  };
  return [channel(0), channel(8), channel(4), alpha];
}

/** The author's lightness inverted, with hue and saturation kept. */
function inverted(color: StyleColor): StyleColor {
  const [hue, saturation, lightness] = toHsl(color);
  return fromHsl([hue, saturation, 1 - lightness], color[3]);
}

const contrastOn = (ink: StyleColor, ground: StyleColor): number =>
  styleContrast(overStyleColor(ink, ground), ground);

/** `color` with the lightness nearest its own that can be read on `ground`, hue and saturation kept. */
function legible(color: StyleColor, ground: StyleColor, min = MIN_CONTRAST): StyleColor {
  if (contrastOn(color, ground) >= min) return color;
  const [hue, saturation, lightness] = toHsl(color);
  const at = (l: number) => fromHsl([hue, saturation, l], color[3]);
  let reads = contrastOn(at(1), ground) >= contrastOn(at(0), ground) ? 1 : 0;
  let fails = lightness;
  for (let step = 0; step < 8; step++) {
    const middle = (reads + fails) / 2;
    if (contrastOn(at(middle), ground) >= min) reads = middle;
    else fails = middle;
  }
  return at(reads);
}

const written = ([red, green, blue, alpha]: StyleColor): string => {
  const channels = [red, green, blue].map(Math.round).join(', ');
  return alpha === 1 ? `rgb(${channels})` : `rgba(${channels}, ${alpha})`;
};

/** What is known of the dark theme at an element: the ground, and whether an author's colour is the text colour. */
interface DarkContext {
  readonly ground: StyleColor;
  readonly inked: boolean;
}

const declared = (declarations: readonly StyleDeclaration[], name: string): StyleColor | null => {
  const value = declarations.find(([property]) => property === name)?.[1];
  return value === undefined ? null : parseStyleColor(value);
};

/** The dark theme at an element with these declarations, inside `around`. */
function darkContext(declarations: readonly StyleDeclaration[], around: DarkContext): DarkContext {
  const inked = around.inked || declared(declarations, 'color') !== null;
  const fill = declared(declarations, 'background-color');
  if (fill === null) return { ground: around.ground, inked };
  const dark = overStyleColor(inverted(fill), around.ground);
  // Without an author's colour, the text is the theme's: the fill is what has to give way.
  return { ground: inked ? dark : legible(dark, DARK_INK), inked };
}

/** A padding at a side: as written, and on a narrow player at most its limit. A bare 0 is no length for `min()`. */
const sidePadding = (value: string): string =>
  value === '0' ? value : `min(${value}, var(--astl-author-padding, ${value}))`;

/** A declaration as it is written on the mounted element, whose tag is `tag`. */
function painted(name: string, value: string, context: DarkContext, tag: string): string {
  if (name === 'font-family') return value;
  if (name === 'font-size') return LENGTH.test(value) ? `clamp(0.625rem, ${value}, 6rem)` : value;
  if (MEASURES.has(name)) {
    // A picture's width stays within its cap, so its cap may not be lifted.
    if (PICTURE_TAGS.has(tag) && !name.startsWith('max')) return value;
    if (PICTURE_TAGS.has(tag) && value === 'none') return '100%';
    return LENGTH.test(value) && !value.endsWith('%') ? `min(${value}, 100%)` : value;
  }
  if (SIDE_PADDING.test(name)) {
    const parts = value.split(' ');
    if (name !== 'padding') return parts.map(sidePadding).join(' ');
    const [top = '', right = top, bottom = top, left = right] = parts;
    return `${top} ${sidePadding(right)} ${bottom} ${sidePadding(left)}`;
  }
  return value.replace(RAW_COLOR, (raw) => {
    const color = hex(raw);
    const dark =
      name === 'color'
        ? legible(inverted(color), context.ground)
        : name === 'background-color'
          ? context.ground
          : tag === RULE_TAG && name.startsWith('border')
            ? legible(inverted(color), context.ground, LINE_CONTRAST)
            : inverted(color);
    return `var(${offWith(name)}, light-dark(${raw}, ${written(dark)}))`;
  });
}

/** Styles taken from a view, by element of the fragment, as they will be written. */
export type TakenStyles = ReadonlyMap<Element, readonly StyleDeclaration[]>;

/** Takes every `style` (read under its parsing name) out of a read view, before `cleanView` removes what is left. */
export function takeStyles(fragment: DocumentFragment): TakenStyles {
  const taken = new Map<Element, readonly StyleDeclaration[]>();
  const contexts = new Map<Element, DarkContext>();
  const page: DarkContext = { ground: DARK_SURFACE, inked: false };
  // In document order, so what is around an element has been read before it.
  for (const el of Array.from(fragment.querySelectorAll(`[${INERT_STYLE}]`))) {
    const { declarations } = cleanStyle(el.getAttribute(INERT_STYLE) ?? '');
    el.removeAttribute(INERT_STYLE);
    let around = page;
    for (let up = el.parentElement; up !== null; up = up.parentElement) {
      const known = contexts.get(up);
      if (known !== undefined) {
        around = known;
        break;
      }
    }
    const context = darkContext(declarations, around);
    contexts.set(el, context);
    const styles = declarations.map(
      ([name, value]): StyleDeclaration => [name, painted(name, value, context, el.localName)],
    );
    taken.set(el, PICTURE_TAGS.has(el.localName) && styles.length > 0 ? [PICTURE_CAP, ...styles] : styles);
  }
  return taken;
}

/** Writes taken styles on `content`, the copy of the cleaned `fragment` that gets mounted: same shape, same order. */
export function applyStyles(taken: TakenStyles, fragment: DocumentFragment, content: DocumentFragment): void {
  const copies = content.querySelectorAll<HTMLElement>('*');
  fragment.querySelectorAll('*').forEach((el, index) => {
    for (const [name, value] of taken.get(el) ?? []) copies[index]?.style.setProperty(name, value);
  });
}

/**
 * The frames of mounted content: one with a title becomes a region named by its words (a picture there names it by
 * its alt; the tag is not in the name); without one, or with an empty one, a frame is no landmark. Its icon goes first
 * in the title, its words in one span (`astl-box-text`), its tag at the end of the title's row. Done on
 * the copy that gets mounted, after its styles, so nothing in the view changes.
 */
export function markBoxes(content: ParentNode): void {
  let n = 0;
  for (const box of content.querySelectorAll<HTMLElement>(BOX_TAG)) {
    const title = box.querySelector<HTMLElement>(`:scope > ${BOX_TITLE_TAG}`);
    if (title === null) continue;
    // Its words in one box of the row, so a word in bold or a badge flows with the rest; they alone name the frame.
    const text = document.createElement('span');
    text.className = 'astl-box-text';
    text.append(...title.childNodes);
    title.append(text);
    // An empty title names nothing: no landmark then.
    const named = [...PICTURE_TAGS].map((tag) => `${tag}[alt]:not([alt=""])`).join();
    if ((text.textContent ?? '').trim() !== '' || text.querySelector(named) !== null) {
      text.id = `astl-box-title-${++n}`;
      box.setAttribute('role', 'region');
      box.setAttribute('aria-labelledby', text.id);
    }
    const path = BOX_ICON_PATHS[box.getAttribute('icon') ?? ''];
    if (path !== undefined) {
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('viewBox', '0 0 20 20');
      svg.setAttribute('aria-hidden', 'true');
      svg.classList.add('astl-box-icon');
      const shape = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      shape.setAttribute('d', path);
      svg.append(shape);
      title.prepend(svg);
    }
    const tag = box.querySelector<HTMLElement>(`:scope > ${BOX_LABEL_TAG}`);
    if (tag !== null) title.append(tag);
  }
}

const SVG_NS = 'http://www.w3.org/2000/svg';

/** A 20 by 20 icon of one path, hidden from screen readers. */
function icon(path: string): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 20 20');
  svg.setAttribute('aria-hidden', 'true');
  svg.appendChild(document.createElementNS(SVG_NS, 'path')).setAttribute('d', path);
  return svg;
}

const part = (tag: 'span' | 'div', name: string, text?: string): HTMLElement => {
  const el = document.createElement(tag);
  el.className = name;
  if (text !== undefined) el.textContent = text;
  return el;
};

/**
 * The tasks of mounted content: each a region named by its number ("Task 3", `task.name`; `task.unnumbered` without
 * one), its instruction its description. Its number and its difficulty marks go in a gutter at its start, hidden from
 * screen readers, which hear the number in the name and the difficulty in words (`task.level`); its instruction and
 * its tags (each with its icon) share a row; each sub-task gets its letter, a), b), c), and its level in a pill
 * (`subtask.level` for screen readers), before its content. Done on the copy that gets mounted, after its styles, so
 * nothing in the view changes.
 */
export function markTasks(content: ParentNode, t: (key: string, params?: MessageParams) => string): void {
  let n = 0;
  for (const task of content.querySelectorAll<HTMLElement>(TASK_TAG)) {
    const number = task.getAttribute('number');
    const level = Number.parseInt(task.getAttribute('level') ?? '0', 10) || 0;
    task.setAttribute('role', 'region');
    task.setAttribute('aria-label', number === null ? t('task.unnumbered') : t('task.name', { n: number }));
    const instruction = task.querySelector<HTMLElement>(`:scope > ${INSTRUCTION_TAG}`);
    if (instruction !== null) {
      instruction.id = `astl-task-instruction-${++n}`;
      task.setAttribute('aria-describedby', instruction.id);
    }
    const tags = Array.from(task.querySelectorAll<HTMLElement>(`:scope > ${TASK_LABEL_TAG}`));
    for (const tag of tags) {
      const path = TASK_ICON_PATHS[tag.getAttribute('icon') ?? ''];
      if (path !== undefined) tag.prepend(icon(path));
    }
    const lead = instruction ?? tags[0];
    if (lead !== undefined) {
      const head = part('div', 'astl-task-head');
      lead.before(head);
      if (instruction !== null) head.append(instruction);
      if (tags.length > 0) {
        const row = part('div', 'astl-task-tags');
        row.append(...tags);
        head.append(row);
      }
    }
    if (number !== null || level > 0) {
      const gutter = part('span', 'astl-task-gutter');
      if (number !== null) {
        const badge = part('span', 'astl-task-number', number);
        badge.setAttribute('aria-hidden', 'true');
        gutter.append(badge);
      }
      if (level > 0) {
        const marks = part('span', 'astl-task-marks');
        marks.setAttribute('aria-hidden', 'true');
        for (let i = 0; i < level; i++) marks.append(icon(TASK_MARK_PATH));
        gutter.append(marks, part('span', 'astl-vh', t('task.level', { level: String(level) })));
      }
      task.prepend(gutter);
    }
    let letter = 0;
    for (const subtask of task.querySelectorAll<HTMLElement>(`:scope > ${SUBTASK_TAG}`)) {
      const marker = part('span', 'astl-subtask-marker', `${String.fromCharCode(97 + (letter++ % 26))})`);
      const value = subtask.getAttribute('level');
      if (value !== null) {
        const pill = part('span', 'astl-subtask-level', value);
        pill.setAttribute('aria-hidden', 'true');
        marker.append(pill, part('span', 'astl-vh', t('subtask.level', { level: value })));
      }
      const body = part('div', 'astl-subtask-body');
      body.append(...subtask.childNodes);
      subtask.append(marker, body);
    }
  }
}

// A page's paper reaches the edges of the card: the page takes the card's padding into its own (the same steps as the
// card's, player/styles.ts), but in a spread, where each page keeps its half. A reference sheet's is a leaf in its panel,
// its words in line with the sheet's name. On squares and dots the paper shows
// through a frame without paper of its own, an outlined one and a soft one's tint, as in a notebook; a card covers it.
// On lines a frame covers the rules (they would cross its text off its lines), with the surface or its tint, a sketch
// too; one with paper is drawn on the surface. Squares start half a square in from the edge, as dots do, so no line runs along a
// border. On lines the text of the page or frame runs a line apart, so it sits on the rules; a blank line between its
// blocks, and the margins the snapping writes (markPaper) take whatever comes after a block of another height to the
// next rule. High contrast and forced colours (which drop gradients) show no paper; print keeps it.
const paperLayout = css`
  .root > .canvas astl-page[paper] {
    --astl-paper-pad-block: var(--astl-space-5);
    --astl-paper-pad-inline: var(--astl-space-5);
  }
  .root[data-narrow] > .canvas astl-page[paper] {
    --astl-paper-pad-inline: var(--astl-space-3);
  }
  .root[data-narrow='2'] > .canvas astl-page[paper] {
    --astl-paper-pad-inline: var(--astl-space-1);
  }
  .root:not([data-spread]) > .canvas astl-page:is([paper='lines'], [paper='squares'], [paper='dots']) {
    margin: calc(-1 * var(--astl-paper-pad-block)) calc(-1 * var(--astl-paper-pad-inline));
    padding: var(--astl-paper-pad-block) var(--astl-paper-pad-inline);
    border-radius: calc(var(--astl-radius-l) - var(--astl-outline-width));
  }
  .canvas astl-reference:is([paper='lines'], [paper='squares'], [paper='dots']) {
    margin-inline: calc(-1 * var(--astl-space-3));
    padding: var(--astl-space-3);
    border-radius: var(--astl-radius-m);
  }
  .canvas :is(astl-page, astl-reference)[paper='lines']
    astl-box:is(:not([variant]), [variant='outline'], [variant='sketch']),
  .canvas astl-box[paper]:is(:not([variant]), [variant='outline'], [variant='sketch']) {
    background-color: var(--astl-surface);
  }
  .canvas :is(astl-page, astl-reference):is([paper='squares'], [paper='dots']) astl-box[variant='soft']:not([paper]) {
    background-color: color-mix(in srgb, var(--astl-box-soft) 70%, transparent);
  }
  .canvas :is(astl-page, astl-reference, astl-box)[paper='lines'] {
    background-origin: content-box;
  }
  .canvas :is(astl-page, astl-reference, astl-box)[paper='squares'] {
    background-position:
      0 calc(var(--astl-paper-rule) - var(--astl-paper-line) / 2),
      calc(var(--astl-paper-line) / 4) 0;
  }
  .canvas :is(astl-page, astl-reference, astl-box)[paper='lines'] > *,
  .canvas :is(astl-page, astl-reference)[paper='lines'] > astl-columns > astl-column > * {
    margin-block: 0;
  }
  .canvas :is(astl-page, astl-reference, astl-box)[paper='lines'] > :is(p, h1, h2, h3, h4, h5, h6, ul, ol, blockquote, astl-box-title),
  .canvas :is(astl-page, astl-reference, astl-box)[paper='lines'] > :is(ul, ol) > li,
  .canvas :is(astl-page, astl-reference)[paper='lines'] > astl-columns > astl-column > :is(p, h1, h2, h3, h4, h5, h6, ul, ol, blockquote),
  .canvas :is(astl-page, astl-reference)[paper='lines'] > astl-columns > astl-column > :is(ul, ol) > li {
    line-height: var(--astl-paper-line);
  }
  .canvas :is(astl-page, astl-reference)[paper='lines'] > astl-columns > astl-column > * + * {
    margin-block-start: var(--astl-paper-line);
  }
  :host([data-theme='hc']) .canvas [paper] {
    background-image: none;
  }
`;

// Pages hold their floats. `:not([hidden])` because `.canvas astl-page` would otherwise beat `astl-page[hidden]`.
// An author's `display` must not bring back what the player or a component hides.
// The card never scrolls sideways whatever is nested in it (the caps stop one element, not ten inside each other): it
// clips at its padding edge, so its padding is the room a focus ring takes past a page's edge. A clip on the page cut
// the ring of every control as wide as the page: Chromium honours `overflow-clip-margin` only when both axes clip, and
// the foot must not clip (a list of options opens below its field).
// On a narrow player only what an author set gives way, so a coloured word gets no padding; `auto` margins centre.
// Badges are drawn here too (`badgeCss`): in high contrast without a fill, a line and text in the text colour.
// A sticky note stands a little askew on the page, the next one among its siblings the other way, its corners in
// margins of its own, so it never covers a neighbour or runs off a phone. It stands straight with a component in it
// (every component of a view carries its format version, `v`), so its fields and focus rings stay straight, and in
// high contrast and in print.
const noteLayout = css`
  .canvas astl-box[variant='note'] {
    margin-inline: var(--astl-space-2);
    rotate: -1.5deg;
  }
  .canvas astl-box[variant='note']:nth-of-type(even) {
    rotate: 1.2deg;
  }
  .canvas astl-box[variant='note']:has([v]),
  :host([data-theme='hc']) .canvas astl-box[variant='note'] {
    rotate: none;
  }
  @media print {
    .canvas astl-box[variant='note'] {
      rotate: none;
    }
  }
`;

/**
 * The sheet of authors' styles. A box in a line of text (a speech bubble) or at a side is as wide as its content, and
 * the line of the fields in it: a percentage, which counts as nothing while a browser works out how wide that content
 * is, so the box was as wide as its words and squeezed the field into what they left. `--astl-line-room` is a page wide
 * while percentages are nothing, which gives the field its size, and exactly the box's line as soon as they are
 * something (a field with a "?" takes its room from it, `help.ts`). In a table's cell fields keep their size anyway
 * (`tableCss`).
 */
const styledSheet = css`
  .canvas {
    overflow-x: clip;
  }
  .canvas astl-doc,
  .canvas :is(astl-page, astl-reference):not([hidden]) {
    display: flow-root;
  }
  .canvas [style][hidden] {
    display: none !important;
  }
  .canvas [style] {
    box-sizing: border-box;
    max-inline-size: 100%;
  }
  .canvas :is([style*='inline-block'], [style*='float']):not(:is(td, th, caption) *) {
    --astl-line-room: max(100%, 100vw - 100000%);
    --astl-inline-line: var(--astl-line-room);
  }
  .canvas astl-columns {
    display: flex;
    flex-wrap: wrap;
    clear: both;
    gap: var(--astl-space-4);
    margin-block-end: var(--astl-space-4);
  }
  .canvas astl-columns > astl-column {
    flex: 1 1 0;
    min-inline-size: min(10rem, 100%);
  }
  .canvas astl-columns > astl-column > :first-child {
    margin-block-start: 0;
  }
  .canvas astl-columns > astl-column > :last-child {
    margin-block-end: 0;
  }
  :host([data-theme='hc']) {
    --astl-author-ink: currentcolor;
    --astl-author-ground: transparent;
    --astl-badge-off-line: currentcolor;
    --astl-badge-off-fill: transparent;
    --astl-badge-off-ink: currentcolor;
  }
  ${unsafeCSS(badgeCss('.canvas astl-badge'))}
  ${unsafeCSS(boxCss('.canvas', ":host([data-theme='hc']) .canvas"))}
  ${unsafeCSS(taskCss('.canvas', ":host([data-theme='hc']) .canvas", '.canvas[data-tight]'))}
  ${unsafeCSS(tableCss('.canvas', ":host([data-theme='hc']) .canvas"))}
  ${unsafeCSS(
    paperCss(
      {
        any: '.canvas :is(astl-page, astl-reference, astl-box)[paper]',
        lines: ".canvas :is(astl-page, astl-reference, astl-box)[paper='lines']",
        squares: ".canvas :is(astl-page, astl-reference, astl-box)[paper='squares']",
        dots: ".canvas :is(astl-page, astl-reference, astl-box)[paper='dots']",
      },
      'var(--astl-paper-step)',
      'grid',
    ),
  )}
  ${paperLayout}
  ${noteLayout}
  .canvas[data-tight] {
    --astl-author-padding: var(--astl-space-3);
  }
  .canvas[data-tight] [style*='float'] {
    float: none !important;
    inline-size: auto !important;
  }
  .canvas[data-tight] [style*='margin']:not([style*='auto']) {
    margin-inline: 0 !important;
  }
  .canvas[data-tight] :is(img, astl-figure, astl-music)[style*='float'] {
    display: block;
  }
`.styleSheet;

/**
 * The pages and frames on lines in mounted content: whatever follows a block starts on a rule, a blank line below it,
 * whatever that block's height (a frame, a question, a picture). Kept up to date as they change size (a narrower page,
 * an answer, a hint), through the CSSOM (which a strict CSP allows). Text blocks run on the rules by themselves.
 */
export function markPaper(content: ParentNode): void {
  const lined = [
    ...content.querySelectorAll<HTMLElement>(
      `:is(${PAGE_TAG}, ${REFERENCE_TAG}, ${BOX_TAG})[${PAPER_ATTRIBUTE}='lines']`,
    ),
  ];
  if (lined.length === 0 || typeof ResizeObserver !== 'function') return;
  const snap = (box: HTMLElement): void => {
    if (!box.isConnected) return;
    const blocks = [...box.children].filter((el): el is HTMLElement => el instanceof HTMLElement);
    for (const block of blocks) block.style.removeProperty('margin-block-start');
    // The line in px: what a block a line high measures here.
    const probe = box.ownerDocument.createElement('span');
    probe.style.setProperty('display', 'block');
    probe.style.setProperty('block-size', 'var(--astl-paper-line)');
    box.append(probe);
    const line = probe.getBoundingClientRect().height;
    probe.remove();
    if (!(line > 0)) return;
    const own = getComputedStyle(box);
    const top =
      box.getBoundingClientRect().top +
      Number.parseFloat(own.borderBlockStartWidth) +
      Number.parseFloat(own.paddingBlockStart);
    // Blocks in the flow only (not a hidden Check, not a heading hidden for screen readers); text beside a float starts
    // on the rule after the block before the float.
    let above: HTMLElement | null = null;
    for (const block of blocks) {
      const style = getComputedStyle(block);
      if (block.getClientRects().length === 0 || style.position === 'absolute') continue;
      if (above !== null) {
        const bottom = above.getBoundingClientRect().bottom - top;
        const at = (Math.ceil((bottom - 0.5) / line) + 1) * line;
        block.style.setProperty('margin-block-start', `${Math.max(0, at - bottom)}px`);
      }
      if (style.float === 'none') above = block;
    }
  };
  const due = new Set<HTMLElement>();
  // What is off the page stays followed: a reference sheet may wait there, its first report long past, for its module.
  const observer = new ResizeObserver((entries) => {
    for (const { target } of entries) {
      const box = lined.find((one) => one === target || one === target.parentElement);
      if (box === undefined) observer.unobserve(target);
      else due.add(box);
    }
    // A frame later: the margins written change the box's height, which an update inside the callback would report.
    requestAnimationFrame(() => {
      for (const box of due) snap(box);
      due.clear();
    });
  });
  for (const box of lined) {
    observer.observe(box);
    for (const block of box.children) observer.observe(block);
  }
}

/**
 * Puts each table in a box of its own (`.astl-table` around `.astl-table-scroll`) that scrolls sideways when the table
 * is wider than its column, so the page never does. A table that cannot fit even with its text wrapped as tight as it
 * goes gets more room, since it scrolls anyway (`data-wide`): as wide as its content wants (every cell on as few lines
 * as it can), up to a third more than that tightest layout, so a table of short cells unwraps while one of sentences
 * stays readable beside its questions; it goes back to its column's width once the column is as wide as the tightest
 * layout was. While it scrolls,
 * the box shows a fading edge on each side with more to see (`data-more-start`, `data-more-end`), and is a stop of the
 * keyboard, so the arrows scroll it: a region named by the caption, else "Table". Kept up to date as the box or the
 * table changes size (an answer, a solution, a narrower page) and as it scrolls. The caption shows above the part that
 * scrolls (`.astl-table-caption`, a copy for the eyes), so it neither scrolls away with the columns nor is cut by the
 * table's rounded corner; the caption itself stays the table's name, visually hidden.
 */
/** How much wider than its tightest layout a table that scrolls may get. */
const WIDE_ROOM = 4 / 3;

export function markTables(content: ParentNode, t: (key: string, params?: MessageParams) => string): void {
  const tables = [...content.querySelectorAll(TABLE_TAG)];
  if (tables.length === 0) return;
  const update = (scroller: HTMLElement): void => {
    const box = scroller.parentElement as HTMLElement;
    const table = scroller.firstElementChild as HTMLElement;
    // Wide while the column is narrower than the tightest layout, measured as the table first overflowed in it.
    const tightest = Number(box.dataset.tightest ?? 0);
    if (!box.hasAttribute('data-wide') && scroller.scrollWidth > scroller.clientWidth + 1) {
      const tight = table.offsetWidth;
      box.dataset.tightest = String(tight);
      // On the box, through the CSSOM (which a strict CSP allows): the table keeps an author's own width.
      box.setAttribute('data-wide', '');
      box.style.setProperty('--astl-table-wide', 'max-content');
      const wanted = table.offsetWidth;
      box.style.setProperty('--astl-table-wide', `${Math.min(wanted, Math.round(tight * WIDE_ROOM))}px`);
    } else if (box.hasAttribute('data-wide') && scroller.clientWidth >= tightest) {
      box.style.removeProperty('--astl-table-wide');
      box.removeAttribute('data-wide');
      delete box.dataset.tightest;
    }
    const max = scroller.scrollWidth - scroller.clientWidth;
    // Negative to the left in a right-to-left box.
    const at = Math.abs(scroller.scrollLeft);
    const scrolls = max > 1;
    box.toggleAttribute('data-more-start', scrolls && at > 1);
    box.toggleAttribute('data-more-end', scrolls && at < max - 1);
    if (scrolls) {
      const caption = scroller.querySelector<HTMLElement>(`:scope > table > ${TABLE_CAPTION_TAG}`);
      const shown = box.querySelector<HTMLElement>(':scope > .astl-table-caption');
      // The edges fade beside the rows, under the caption (through the CSSOM, which a strict CSP allows).
      box.style.setProperty('--astl-table-caption', `${shown?.offsetHeight ?? 0}px`);
      scroller.tabIndex = 0;
      scroller.setAttribute('role', 'region');
      scroller.setAttribute('aria-label', caption?.textContent?.trim() || t('table.label'));
    } else {
      scroller.removeAttribute('tabindex');
      scroller.removeAttribute('role');
      scroller.removeAttribute('aria-label');
    }
  };
  // A frame later: a table laid out at its content width changes size, which an update inside the observer's callback
  // would report again. A table off the page stays followed: a reference sheet may wait there for its module.
  const observer =
    typeof ResizeObserver === 'function'
      ? new ResizeObserver((entries) => {
          for (const { target } of entries) {
            const scroller = (target.localName === TABLE_TAG ? target.parentElement : target) as HTMLElement;
            requestAnimationFrame(() => update(scroller));
          }
        })
      : null;
  for (const table of tables) {
    const box = document.createElement('div');
    box.className = 'astl-table';
    const scroller = document.createElement('div');
    scroller.className = 'astl-table-scroll';
    table.replaceWith(box);
    box.append(scroller);
    scroller.append(table);
    const caption = table.querySelector<HTMLElement>(`:scope > ${TABLE_CAPTION_TAG}`);
    if (caption !== null) {
      const shown = document.createElement('div');
      shown.className = 'astl-table-caption';
      shown.setAttribute('aria-hidden', 'true');
      // An author's own styles of the caption come along (through the CSSOM, which a strict CSP allows).
      shown.style.cssText = caption.style.cssText;
      for (const node of caption.childNodes) shown.append(node.cloneNode(true));
      for (const named of shown.querySelectorAll('[id]')) named.removeAttribute('id');
      box.prepend(shown);
      caption.classList.add('astl-vh');
    }
    scroller.addEventListener('scroll', () => update(scroller), { passive: true });
    observer?.observe(scroller);
    observer?.observe(table);
  }
}

/** Adopts the stylesheet of styles and layouts in a player's root, once. */
export function adoptStyledSheet(root: Node): void {
  if (
    styledSheet !== undefined &&
    root instanceof ShadowRoot &&
    !root.adoptedStyleSheets.includes(styledSheet)
  ) {
    root.adoptedStyleSheets = [...root.adoptedStyleSheets, styledSheet];
  }
}
