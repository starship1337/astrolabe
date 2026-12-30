/**
 * Margin notes (`<astl-note>`): the label of a note's kind, in the language of the content, what ties a note to what it
 * is about for assistive technology (`aria-details`, read where the note stands: right after it), and where a note
 * stands.
 *
 * On a narrow player, in two pages side by side and beside a scratchpad a note is a block of the text. Where there is
 * room beside a page's text the card grows by a margin (`data-margin` on the player's root) and a note stands in it: its
 * first line level with the first line of what it is about, or of the block before it. Notes that would meet move down,
 * and the page grows to hold the last one. The card is as wide on every page of the view, so nothing but the text moves
 * as the pages turn: a page without a note in the margin has its text in the middle. An arrow runs from a note to what it
 * is about, across the gap and what is empty of the text's column: to the end of the line there, never over anything
 * else, so a note whose arrow something stands in the way of has none. A note in a column with another one after it, or
 * in steps in a row, stays in the text (`data-in`): in the margin it would be beside the wrong thing.
 *
 * All of it is worked out in the next frame whenever the page, a note or what stands in a column changes size, and when
 * the page's faces finish loading, and set through the CSSOM and attributes, which a strict Content Security Policy
 * allows. On paper notes are in the text. A module of its own, with its strings and its look: it comes with the views
 * that have notes.
 */
import {
  CHART_TAG,
  CHECK_TAG,
  COLUMN_TAG,
  createI18n,
  DRAWN_FIGURE_TAG,
  type MessageCatalog,
  NOTE_FOR_ATTRIBUTE,
  NOTE_TAG,
  PAGE_TAG,
  STEPS_TAG,
  type Translate,
} from '@astl/core';
import { BOX_ICON_PATHS, NOTE_ICONS, noteCss } from '@astl/tokens';
import { css, unsafeCSS } from 'lit';
import en from '../messages/notes/en.json' with { type: 'json' };
import pl from '../messages/notes/pl.json' with { type: 'json' };
import { PLAYER_NAMESPACE, playerMessages } from '../messages.js';
import { runtime } from '../runtime.js';

/** The strings of notes in the player namespace: in this module, so a player without notes never loads them. */
const notesMessages: readonly MessageCatalog[] = [
  { namespace: PLAYER_NAMESPACE, locale: 'en', messages: en },
  { namespace: PLAYER_NAMESPACE, locale: 'pl', messages: pl },
];

const translatorOf = (locale: string): Translate =>
  createI18n({ catalogs: [...playerMessages, ...notesMessages, ...runtime.catalogs] }).translator(
    locale,
    PLAYER_NAMESPACE,
  );

/** In rem: the width of a note in the margin, the gap its arrow crosses, and the least the text keeps beside them. */
const NOTE = 19.25;
const GAP = 6;
const TEXT = 32.75;
/** Between two notes in the margin, in rem. */
const APART = 1;
/** How far down something tall (a picture, a table) an arrow points at most, in rem. */
const TALL = 4.5;
/** In px: between an arrow and what it runs from and to, how far its curve rises, and the strokes of its head. */
const CLEAR = 10;
const LEAVE = 6;
const RISE = 22;
const HEAD = 15;
/** An arrow that ends further than this inside the text's column, in px, runs straight along the line there. */
const INSIDE = 24;

const px = (value: string): number => Number.parseFloat(value) || 0;

/** What the margin adds to a card, and a page in one that has it; twice, to win over a page on paper (styled.ts). */
const MARGIN = unsafeCSS(`${NOTE + GAP}rem`);
const PAGE = unsafeCSS('.root[data-margin][data-margin] > .canvas astl-page');
/** The notes that stand in the margin where there is one. */
const IN_MARGIN = `${NOTE_TAG}:not([data-in])`;
const OUT = unsafeCSS(IN_MARGIN);
/** What else a note may stand in, whose last block has no space under it; a note in the margin is not that block. */
const HOLDER = unsafeCSS('astl-column, astl-box, astl-task, .astl-subtask-body, astl-step');
const notesSheet = css`
  ${unsafeCSS(noteCss('.canvas', ":host([data-theme='hc']) .canvas"))}
  .astl-note-arrow {
    display: none;
  }
  @media screen {
    .root[data-margin] > * {
      max-inline-size: calc(760px + ${MARGIN});
    }
    .root[data-contents='side'][data-margin] {
      grid-template-columns: var(--astl-contents-size, 20rem) minmax(0, calc(760px + ${MARGIN}));
    }
    ${PAGE} {
      --astl-aside-pad: 0px;
      position: relative;
      box-sizing: border-box;
      max-inline-size: none;
      min-block-size: var(--astl-aside-end, 0px);
      padding-inline: calc(${MARGIN} / 2 + var(--astl-aside-pad));
    }
    ${PAGE}:is([paper='lines'], [paper='squares'], [paper='dots']) {
      --astl-aside-pad: var(--astl-paper-pad-inline);
    }
    ${PAGE}[data-notes] {
      padding-inline: var(--astl-aside-pad) calc(${MARGIN} + var(--astl-aside-pad));
    }
    ${PAGE} ${OUT} {
      position: absolute;
      inset-block-start: var(--astl-aside-top, 0px);
      inset-inline-end: calc(-1 * var(--astl-aside-out, 0px));
      inline-size: ${unsafeCSS(NOTE)}rem !important;
      max-inline-size: none !important;
      margin: 0 !important;
      float: none !important;
    }
    ${PAGE} astl-box:has(${OUT}) {
      rotate: none;
    }
    ${PAGE} > :nth-child(1 of :not(${OUT})) {
      margin-block-start: 0;
    }
    ${PAGE} > :nth-last-child(1 of :not(${OUT})),
    ${PAGE} :is(${HOLDER}) > :nth-last-child(1 of :not(${OUT})) {
      margin-block-end: 0;
    }
    ${PAGE} .astl-note-arrow {
      display: block;
      position: absolute;
      inset: 0;
      inline-size: 100%;
      block-size: 100%;
      overflow: visible;
      pointer-events: none;
      fill: none;
      stroke: var(--astl-ink-muted);
      stroke-width: 2.5;
      stroke-linecap: round;
      stroke-linejoin: round;
    }
  }
`.styleSheet;

/** Adopts the notes' stylesheet in a player's root, once. */
export function adoptNotesSheet(root: Node): void {
  if (
    notesSheet !== undefined &&
    root instanceof ShadowRoot &&
    !root.adoptedStyleSheets.includes(notesSheet)
  ) {
    root.adoptedStyleSheets = [...root.adoptedStyleSheets, notesSheet];
  }
}

/** A note's label, in the language of its content where there are strings in it, else in `locale`; null for no kind. */
export function noteLabel(
  kind: string | null,
  content: string | null | undefined,
  locale: string,
): { text: string; lang: string } | null {
  if (kind === null || !Object.hasOwn(NOTE_ICONS, kind)) return null;
  const primary = (tag: string) => tag.toLowerCase().split('-')[0] ?? '';
  const known = notesMessages.some((catalog) => catalog.locale === primary(content ?? ''));
  const lang = known ? (content as string) : locale;
  return { text: translatorOf(lang)(`note.${kind}`), lang };
}

const SVG_NS = 'http://www.w3.org/2000/svg';

function drawing(name: string): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('class', name);
  svg.setAttribute('aria-hidden', 'true');
  svg.append(document.createElementNS(SVG_NS, 'path'));
  return svg;
}

/** The label of a note with its icon, for the head of the note. */
export function drawLabel(
  kind: string,
  label: { readonly text: string; readonly lang: string },
): HTMLElement {
  const el = document.createElement('div');
  el.className = 'astl-note-label';
  el.lang = label.lang;
  const icon = drawing('astl-note-icon');
  icon.setAttribute('viewBox', '0 0 20 20');
  icon.firstElementChild?.setAttribute('d', BOX_ICON_PATHS[NOTE_ICONS[kind] ?? ''] ?? '');
  const words = document.createElement('span');
  words.textContent = label.text;
  el.append(icon, words);
  return el;
}

/** Where something stands on its page, in px from the page's top and from the side its text starts at. */
interface Place {
  readonly start: number;
  readonly end: number;
  readonly top: number;
  readonly bottom: number;
}

/** What an arrow may point at, or must not cross: a line of text, a picture, a question, a box around some of them. */
interface Thing {
  readonly el: Element;
  readonly at: Place;
  readonly box: boolean;
}

/** Looked at as one, not at what is in them. A component has its format version in every view, `v`. */
const WHOLE = `[v],img,hr,math,${DRAWN_FIGURE_TAG},${CHART_TAG},.astl-table`;
/** Not there for the eyes, or no part of what a note stands beside. */
const ASIDE = `${IN_MARGIN},.astl-vh`;

/** Whether a block is a box to the eyes: a frame, a speech bubble, a coloured paragraph, a part of a diagram. */
function boxed(el: Element): boolean {
  const style = getComputedStyle(el);
  return (
    style.display !== 'inline' &&
    (px(style.borderInlineEndWidth) > 0 ||
      !/^(?:transparent|rgba\(0, 0, 0, 0\))$/.test(style.backgroundColor))
  );
}

/** What stands on a page, in the order it is read. */
function read(page: HTMLElement, place: (rect: DOMRect) => Place): Thing[] {
  const things: Thing[] = [];
  const range = page.ownerDocument.createRange();
  const take = (el: Element, rects: DOMRectList, box = false) => {
    for (const rect of rects)
      if (rect.width > 0 && rect.height > 0) things.push({ el, at: place(rect), box });
  };
  const walk = (parent: Element) => {
    for (const node of parent.childNodes) {
      if (node.nodeType === Node.TEXT_NODE) {
        if (!/\S/.test(node.textContent ?? '')) continue;
        range.selectNodeContents(node);
        take(parent, range.getClientRects());
      } else if (node instanceof Element && !node.matches(ASIDE)) {
        const whole = node.matches(WHOLE);
        const box = !whole && boxed(node);
        if (whole || box) take(node, node.getClientRects(), box);
        if (!whole) walk(node);
      }
    }
  };
  walk(page);
  return things;
}

/** What a note stands beside without a `for`: the block before it, else the one after it. */
function neighbour(note: HTMLElement): Element | null {
  for (const side of ['previousElementSibling', 'nextElementSibling'] as const) {
    let el = note[side];
    while (
      el !== null &&
      (el.localName === NOTE_TAG || el.localName === CHECK_TAG || el.matches('.astl-help, .astl-rubric'))
    )
      el = el[side];
    if (el !== null) return el;
  }
  return null;
}

/** The block of `el` that a note after it stands beside: the child of the note's parent that is `el` or holds it. */
function blockOf(el: Element, note: HTMLElement): Element {
  let block = el;
  while (block.parentElement !== null && block.parentElement !== note.parentElement)
    block = block.parentElement;
  return block;
}

/** The end of the line an arrow at `y` points at, or null where something else stands between it and the margin. */
function endAt(
  y: number,
  target: Element,
  block: Element,
  things: readonly Thing[],
  own: Place,
): number | null {
  const there = things.filter(({ at }) => at.top <= y && at.bottom >= y);
  // The rest of its line, and the boxes it stands in: an arrow stops at a box's edge.
  const line = there.filter(({ el, box }) => block.contains(el) || (box && el.contains(target)));
  const end = Math.max(own.end, ...line.map(({ at }) => at.end));
  return there.some((thing) => !line.includes(thing) && thing.at.end > end + 1) ? null : end;
}

/** The two strokes of an arrow's head at `(x, y)`, for a line that arrives along `(dx, dy)`. */
function headAt(x: number, y: number, dx: number, dy: number): string {
  const back = Math.atan2(-dy, -dx);
  const [a, b] = [-0.58, 0.58].map((turn) => [
    x + HEAD * Math.cos(back + turn),
    y + HEAD * Math.sin(back + turn),
  ]) as [[number, number], [number, number]];
  return `M${a.map(round).join(' ')}L${round(x)} ${round(y)}L${b.map(round).join(' ')}`;
}

const round = (n: number): number => Math.round(n * 10) / 10;

/**
 * An arrow from `(sx, sy)` to `(ex, ey)`, both on the side the text ends at, `edge` being where the text's column ends:
 * one curve, or, to something short of that edge, a curve to the edge and a line along the row it ends in.
 */
export function arrowPath(sx: number, sy: number, ex: number, ey: number, edge: number): string {
  const to = `${round(ex)} ${round(ey)}`;
  const start = `M${round(sx)} ${round(sy)}`;
  if (edge - ex > INSIDE) {
    const reach = 0.45 * (sx - edge);
    const rise = Math.max(0, RISE - Math.abs(ey - sy)) * 0.6;
    return (
      `${start}C${round(sx - reach)} ${round(sy - rise)} ${round(edge + reach)} ${round(ey)} ${round(edge)} ${round(ey)}` +
      `L${to}${headAt(ex, ey, -1, 0)}`
    );
  }
  const x = ex + 0.35 * (sx - ex);
  const y = Math.min(sy, ey) - Math.max(LEAVE, RISE - Math.abs(ey - sy) / 2);
  return `${start}Q${round(x)} ${round(y)} ${to}${headAt(ex, ey, ex - x, ey - y)}`;
}

/** Takes back styles set here, and the attribute with the last of them: `[style]` means an author's to the content. */
function unstyle(el: HTMLElement, ...names: string[]): void {
  for (const name of names) el.style.removeProperty(name);
  if (el.getAttribute('style') === '') el.removeAttribute('style');
}

const notesOf = (page: ParentNode): HTMLElement[] => [...page.querySelectorAll<HTMLElement>(IN_MARGIN)];

const remOf = (el: Element): number => px(getComputedStyle(el.ownerDocument.documentElement).fontSize) || 16;

/** Finds the place of a page's notes and draws their arrows: the work of one frame. */
function layoutNotes(page: HTMLElement): void {
  if (!page.isConnected || page.offsetWidth === 0) return;
  const notes = notesOf(page);
  if (page.closest('.root[data-margin]') === null) {
    unstyle(page, '--astl-aside-end');
    for (const note of notes) unstyle(note, '--astl-aside-top', '--astl-aside-out');
    return;
  }
  const style = getComputedStyle(page);
  const rem = remOf(page);

  // Everything is read before anything is written. A page drawn smaller (a preview) is measured as it is laid out.
  const box = page.getBoundingClientRect();
  const scale = box.width / page.offsetWidth || 1;
  const ltr = style.direction !== 'rtl';
  const place = (rect: DOMRect): Place => ({
    start: (ltr ? rect.left - box.left : box.right - rect.right) / scale,
    end: (ltr ? rect.right - box.left : box.right - rect.left) / scale,
    top: (rect.top - box.top) / scale,
    bottom: (rect.bottom - box.top) / scale,
  });
  const things = read(page, place);
  const side = page.offsetWidth - px(style.paddingInlineStart);
  const edge = side - (NOTE + GAP) * rem;
  const ceiling = px(style.paddingBlockStart);
  const placed = notes.map((note) => {
    const own = getComputedStyle(note);
    const name = note.getAttribute(NOTE_FOR_ATTRIBUTE);
    const target = name === null ? null : page.querySelector<HTMLElement>(`[id="${CSS.escape(name)}"]`);
    const level = target ?? neighbour(note);
    const now = place(note.getBoundingClientRect());
    // The middle of the note's first line, its label's where it has one, from its top.
    const label = note.querySelector<HTMLElement>(':scope > .astl-note-head > .astl-note-label');
    const first =
      label === null
        ? px(own.paddingBlockStart) + px(own.lineHeight) / 2
        : label.offsetTop + label.offsetHeight / 2;
    const line = note.clientTop + first;
    const at =
      level === null
        ? null
        : (things.find(({ el }) => level.contains(el))?.at ?? place(level.getBoundingClientRect()));
    const half = at === null ? 0 : (at.bottom - at.top) / 2;
    const y = at === null ? 0 : at.top + Math.min(half, TALL * rem);
    const wanted = at === null ? ceiling : Math.max(ceiling, at.top + Math.min(0, half - line));
    const end = target === null || at === null ? null : endAt(y, target, blockOf(target, note), things, at);
    return { note, now, line, y, end, wanted, block: px(own.blockSize) };
  });
  placed.sort((a, b) => a.wanted - b.wanted);

  let floor = ceiling;
  for (const { note, now, line, y, end, wanted, block } of placed) {
    const top = Math.max(floor, wanted);
    floor = top + block + APART * rem;
    const move = (name: string, by: number) => {
      const at = px(note.style.getPropertyValue(name));
      if (Math.abs(by) >= 0.5) note.style.setProperty(name, `${round(at + by)}px`);
    };
    move('--astl-aside-top', top - now.top);
    move('--astl-aside-out', side - now.end);
    const path = note.querySelector('.astl-note-arrow > path');
    if (end === null) {
      path?.removeAttribute('d');
      continue;
    }
    // In the note's own box, whose start is on the left of a page read from the left.
    const start = side - NOTE * rem;
    const x = (at: number) =>
      ltr ? at - start - note.clientLeft : NOTE * rem - (at - start) - note.clientLeft;
    const down = (at: number) => at - top - note.clientTop;
    const drawn = arrowPath(start - LEAVE, top + line, Math.min(end, edge) + CLEAR, y, edge + CLEAR);
    path?.setAttribute('d', mapPath(drawn, x, down));
  }
  page.style.setProperty('--astl-aside-end', `${round(floor - APART * rem + px(style.paddingBlockEnd))}px`);
}

/** A path of `M`, `L`, `C` and `Q` with every point moved as given. */
function mapPath(path: string, x: (at: number) => number, y: (at: number) => number): string {
  let across = true;
  return path.replace(/-?\d+(?:\.\d+)?/g, (n) => {
    const moved = round(across ? x(Number(n)) : y(Number(n)));
    across = !across;
    return String(moved);
  });
}

const pending = new Set<HTMLElement>();
const shown = new Set<HTMLElement>();
let frame = 0;
let sizes: ResizeObserver | null = null;
let fontsWatched = false;

/** Lays a page's notes out in the next frame (once, however often asked): never inside the observer's callback. */
function later(page: HTMLElement): void {
  pending.add(page);
  if (frame !== 0) return;
  frame = requestAnimationFrame(() => {
    frame = 0;
    const due = [...pending];
    pending.clear();
    for (const one of due) layoutNotes(one);
  });
}

/**
 * Watches a page with notes in the margin. What moves something down the page changes the height of the page, or in a
 * layout with a taller column beside it that of a block in its column.
 */
function watch(page: HTMLElement): void {
  shown.add(page);
  sizes ??= new ResizeObserver((entries) => {
    for (const { target } of entries) {
      const owner = target.closest<HTMLElement>(PAGE_TAG);
      if (owner !== null) later(owner);
    }
  });
  // A page that gets or loses its margin may keep the width of its text.
  sizes.observe(page, { box: 'border-box' });
  for (const el of [...page.children, ...notesOf(page), ...page.querySelectorAll(`${COLUMN_TAG} > *`)])
    sizes.observe(el);
  if (!fontsWatched) {
    fontsWatched = true;
    document.fonts?.addEventListener('loadingdone', () => {
      for (const one of shown) {
        if (one.isConnected) later(one);
        else shown.delete(one);
      }
    });
  }
}

/** In a layout's column before its last, or in steps in a row, a note stays in the text. */
const staysIn = (note: HTMLElement): boolean =>
  note.closest(`${COLUMN_TAG}:not(:last-child)`) !== null ||
  note.closest(`${STEPS_TAG}:is([variant='pictures'], [variant='strip'])`) !== null;

let count = 0;

/** The notes of a mounted view that may stand in the margin. */
export interface MarginNotes {
  /**
   * Puts them in the margin where there is room for one beside a page's text, else in the text, and says which. `root`
   * is the player's, as it was just rendered or changed its width; the notes are in their places when it is painted.
   */
  fit(root: HTMLElement): boolean;
}

/** Prepares a view's notes: their labels and what they are about. Null when none of them may stand in the margin. */
export function markNotes(content: ParentNode, locale: string): MarginNotes | null {
  // The pages of views that are gone.
  for (const page of shown) if (!page.isConnected) shown.delete(page);
  const pages = new Set<HTMLElement>();
  for (const note of content.querySelectorAll<HTMLElement>(NOTE_TAG)) {
    const id = `astl-note-${++count}`;
    note.id = id;
    note.setAttribute('role', 'note');
    const head = document.createElement('div');
    head.className = 'astl-note-head';
    const kind = note.getAttribute('kind');
    const label = noteLabel(kind, note.closest('[lang]')?.getAttribute('lang'), locale);
    if (kind !== null && label !== null) {
      const drawn = drawLabel(kind, label);
      drawn.id = `${id}-label`;
      note.setAttribute('aria-labelledby', drawn.id);
      head.append(drawn);
    }
    const name = note.getAttribute(NOTE_FOR_ATTRIBUTE);
    const target = name === null ? null : content.querySelector(`[id="${CSS.escape(name)}"]`);
    if (target !== null) {
      head.append(drawing('astl-note-arrow'));
      target.setAttribute('aria-details', `${target.getAttribute('aria-details') ?? ''} ${id}`.trim());
    }
    note.prepend(head);
    note.toggleAttribute('data-in', staysIn(note));
    // A reference sheet is narrow, and its notes are in its text.
    const page = note.closest<HTMLElement>(PAGE_TAG);
    if (page !== null && !note.hasAttribute('data-in')) pages.add(page);
  }
  if (pages.size === 0) return null;
  for (const page of pages) {
    page.setAttribute('data-notes', '');
    watch(page);
  }
  return {
    fit(root) {
      const margin = fits(root);
      root.toggleAttribute('data-margin', margin);
      for (const page of pages) later(page);
      return margin;
    },
  };
}

/** Whether a page has room for its text and a note beside it: what the player's root leaves its card, less its edges. */
function fits(root: HTMLElement): boolean {
  const card = root.querySelector(':scope > .canvas');
  if (card === null || root.matches("[data-spread], [data-scratchpad='side']")) return false;
  const [outer, inner] = [getComputedStyle(root), getComputedStyle(card)];
  // Beside the card, the first track of the player's grid: the table of contents.
  const contents = root.matches("[data-contents='side']")
    ? px(outer.gridTemplateColumns) + px(outer.columnGap)
    : 0;
  const room =
    root.clientWidth -
    px(outer.paddingInlineStart) -
    px(outer.paddingInlineEnd) -
    contents -
    2 * (px(inner.paddingInlineStart) + px(inner.borderInlineStartWidth));
  return room >= (NOTE + GAP + TEXT) * remOf(root);
}
