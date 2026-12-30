import {
  type AttributeSpec,
  allAttributes,
  BADGE_ATTRIBUTES,
  BADGE_TAG,
  BLOCK_TAGS,
  BOX_ATTRIBUTES,
  BOX_LABEL_TAG,
  BOX_TAG,
  BOX_TITLE_TAG,
  BUBBLE_ATTRIBUTES,
  BUBBLE_TAG,
  CAPTION_TAG,
  CHART_ATTRIBUTES,
  CHART_TAG,
  CHECK_ATTRIBUTES,
  CHECK_TAG,
  type ChildSpec,
  COLUMN_TAG,
  COLUMNS_TAG,
  CONTENT_ATTRIBUTES,
  type ComponentManifest,
  DIAGRAM_ATTRIBUTES,
  DIAGRAM_NODE_ATTRIBUTES,
  DIAGRAM_NODE_TAG,
  DIAGRAM_TAG,
  DOC_ATTRIBUTES,
  DOC_TAG,
  DRAWN_FIGURE_TAG,
  FIGURE_TAG,
  HELP_ATTRIBUTES,
  INERT_STYLE,
  INK_ATTRIBUTES,
  INK_TAG,
  INLINE_TAGS,
  INSTRUCTION_TAG,
  inertStyles,
  isOpaqueId,
  isSafeUrl,
  MATERIALS_TAG,
  MATH_TAG,
  MUSIC_TAG,
  NOTE_ATTRIBUTES,
  NOTE_TAG,
  PAGE_ATTRIBUTES,
  PAGE_TAG,
  PAPER_ATTRIBUTE,
  PICTURE_TAGS,
  REFERENCE_ATTRIBUTES,
  REFERENCE_TAG,
  REMOVED_WITH_CONTENT,
  RUBRIC_ATTRIBUTE,
  SCORE_BANDS_ATTRIBUTE,
  STEP_ATTRIBUTES,
  STEP_TAG,
  STEP_TITLE_TAG,
  STEPS_ATTRIBUTES,
  STEPS_TAG,
  SUBTASK_TAG,
  TABLE_BODY_TAG,
  TABLE_CAPTION_TAG,
  TABLE_CELL_TAG,
  TABLE_HEAD_TAG,
  TABLE_HEADER_CELL_TAG,
  TABLE_ROW_TAG,
  TABLE_SCOPES,
  TABLE_TAG,
  TAG_ATTRIBUTES,
  TASK_ATTRIBUTES,
  TASK_LABEL_TAG,
  TASK_TAG,
  URL_ATTRIBUTES,
  type UrlPolicy,
} from '@astl/core';

/** A load failure with a message code (`error.<code>` in the player catalog). */
export class LoadError extends Error {
  readonly code: string;

  constructor(code: string) {
    super(code);
    this.name = 'LoadError';
    this.code = code;
  }
}

/** Lowercase hex SHA-256 of the UTF-8 text; null where WebCrypto is unavailable (insecure contexts). */
export async function sha256Hex(text: string): Promise<string | null> {
  const subtle = globalThis.crypto?.subtle;
  if (subtle === undefined) return null;
  const digest = await subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

/** A light-DOM `<astl-doc>` is a compiled view when every id on a custom element in it is opaque. */
export function isView(doc: Element): boolean {
  return Array.from(doc.querySelectorAll('[id]'))
    .filter((el) => el.localName.includes('-'))
    .every((el) => isOpaqueId(el.id));
}

/** Attributes an unknown custom element keeps: enough for the "unsupported" notice. */
const UNKNOWN_ATTRIBUTES: readonly string[] = ['id', 'v', 'lang', 'dir'];

const NONE: ReadonlySet<string> = new Set();
const POSITIVE_INTEGER = /^[1-9]\d*$/;

/**
 * What a cleaning pass needs: the manifests of the registered elements and the URL policy, and the cleaning of
 * formulas from their module (`math.ts`, loaded with the views that hold them); without it, formulas go.
 */
export interface Cleaning {
  readonly manifests: ReadonlyMap<string, ComponentManifest>;
  readonly urlPolicy: UrlPolicy;
  readonly math?: (formula: Element) => void;
}

/**
 * Removes every attribute not in `allowed`, and URL attributes whose URL the policy blocks. An opaque `id` stays on any
 * element, as a margin note may be about it. `style` always goes: a strict CSP would block it. What can be kept of it
 * was taken before the cleaning, under its parsing name (`styled.ts`).
 */
function keepAttributes(
  el: Element,
  allowed: Iterable<string>,
  policy: UrlPolicy = isSafeUrl,
  urls: ReadonlySet<string> = NONE,
): void {
  const names = new Set(allowed);
  const tag = el.localName;
  for (const { name, value } of Array.from(el.attributes)) {
    const blocked = urls.has(name) && !policy(value, { tag, attribute: name });
    const kept = names.has(name) || (name === 'id' && isOpaqueId(value));
    if (name === 'style' || !kept || blocked) {
      el.removeAttribute(name);
    }
  }
}

/**
 * A picture keeps `src` (when the policy allows it), `alt`, and `width` and `height` when they are positive integers;
 * one without `src` or `alt` is removed. The player adds lazy loading, asynchronous decoding and no referrer (the
 * picture's host learns nothing of the page, an attempt id in its address say): they are never authored. A figure its
 * author drew and music they wrote keep what they are drawn from (first of their attributes), what it shows in words and
 * how it is drawn, and go without either of the first two.
 */
function cleanPicture(el: Element, policy: UrlPolicy): void {
  el.replaceChildren();
  const own = TAG_ATTRIBUTES[el.localName] ?? [];
  keepAttributes(el, [...CONTENT_ATTRIBUTES, ...own], policy, new Set(['src']));
  if (el.localName !== 'img') {
    if (!el.getAttribute(own[0] ?? '') || !el.getAttribute('alt')) el.remove();
    return;
  }
  for (const name of ['width', 'height']) {
    if (!POSITIVE_INTEGER.test(el.getAttribute(name) ?? '1')) el.removeAttribute(name);
  }
  if (!el.getAttribute('src') || !el.hasAttribute('alt')) {
    el.remove();
    return;
  }
  el.setAttribute('loading', 'lazy');
  el.setAttribute('decoding', 'async');
  el.setAttribute('referrerpolicy', 'no-referrer');
}

/**
 * A figure keeps its picture and its caption (rich inline text, and inline components unless it is inside one),
 * nothing else.
 */
function cleanFigure(el: Element, cleaning: Cleaning, components: boolean): void {
  keepAttributes(el, CONTENT_ATTRIBUTES);
  for (const node of Array.from(el.childNodes)) {
    if (node.nodeType === Node.TEXT_NODE) continue;
    const child = node as Element;
    if (node.nodeType !== Node.ELEMENT_NODE) node.remove();
    else if (PICTURE_TAGS.has(child.localName)) cleanPicture(child, cleaning.urlPolicy);
    else if (child.localName === CAPTION_TAG) {
      keepAttributes(child, CONTENT_ATTRIBUTES);
      cleanContent(child, cleaning, true, components);
    } else child.remove();
  }
}

/** Keeps the children of `parent` whose tag is one of `tags`, each as `keep` cleans it; text stays, the rest goes. */
function keepChildren(parent: Element, tags: readonly string[], keep: (child: Element) => void): void {
  for (const node of Array.from(parent.childNodes)) {
    if (node.nodeType === Node.TEXT_NODE) continue;
    if (node.nodeType === Node.ELEMENT_NODE && tags.includes((node as Element).localName))
      keep(node as Element);
    else node.remove();
  }
}

/**
 * A table keeps its caption, its head and bodies of rows and their cells, nothing else: a caption and a header cell
 * hold rich inline text, a data cell rich content as a page holds it (the engine lets one block component in), with
 * components unless the table is inside one; a header cell keeps its scope, both kinds their spans while they are whole
 * numbers.
 */
function cleanTable(el: Element, cleaning: Cleaning, components: boolean): void {
  keepAttributes(el, CONTENT_ATTRIBUTES);
  const cells = (row: Element) =>
    keepChildren(row, [TABLE_HEADER_CELL_TAG, TABLE_CELL_TAG], (cell) => {
      keepAttributes(cell, [...CONTENT_ATTRIBUTES, ...(TAG_ATTRIBUTES[cell.localName] ?? [])]);
      for (const name of ['colspan', 'rowspan']) {
        if (!POSITIVE_INTEGER.test(cell.getAttribute(name) ?? '1')) cell.removeAttribute(name);
      }
      const scope = cell.getAttribute('scope');
      if (scope !== null && !(TABLE_SCOPES as readonly string[]).includes(scope))
        cell.removeAttribute('scope');
      cleanContent(cell, cleaning, cell.localName !== TABLE_CELL_TAG, components);
    });
  const row = (tr: Element) => {
    keepAttributes(tr, CONTENT_ATTRIBUTES);
    cells(tr);
  };
  keepChildren(el, [TABLE_CAPTION_TAG, TABLE_HEAD_TAG, TABLE_BODY_TAG, TABLE_ROW_TAG], (part) => {
    if (part.localName === TABLE_ROW_TAG) return row(part);
    keepAttributes(part, CONTENT_ATTRIBUTES);
    if (part.localName === TABLE_CAPTION_TAG) cleanContent(part, cleaning, true, components);
    else keepChildren(part, [TABLE_ROW_TAG], row);
  });
}

/**
 * Rich text and components, recursively. `inline` content (an option, a prompt) keeps inline tags only, and with
 * `components` (a caption) inline components too. The content of a rich block (`host`) keeps blocks and the host's
 * public children. Dangerous elements go with their content; other unknown HTML is unwrapped; unknown custom elements
 * stay (with no content) so the player can show its "unsupported" notice in their place.
 */
export function cleanContent(
  parent: Element,
  cleaning: Cleaning,
  inline: boolean,
  components: boolean = !inline,
  host?: ComponentManifest,
): void {
  const { manifests, urlPolicy } = cleaning;
  for (const node of Array.from(parent.childNodes)) {
    if (node.nodeType === Node.TEXT_NODE) continue;
    if (node.nodeType !== Node.ELEMENT_NODE) {
      node.remove();
      continue;
    }
    const el = node as Element;
    const tag = el.localName;
    const spec = host && publicChild(host, tag);
    if (REMOVED_WITH_CONTENT.has(tag)) {
      el.remove();
    } else if (tag === MATH_TAG) {
      if (cleaning.math === undefined) el.remove();
      else cleaning.math(el);
    } else if (tag === PAGE_TAG && components && !inline) {
      keepAttributes(el, [...PAGE_ATTRIBUTES, ...HELP_ATTRIBUTES, SCORE_BANDS_ATTRIBUTE]);
      cleanContent(el, cleaning, false);
    } else if (tag === REFERENCE_TAG && parent.localName === DOC_TAG) {
      // A reference sheet, beside the pages; anywhere else it is unwrapped.
      keepAttributes(el, REFERENCE_ATTRIBUTES);
      cleanContent(el, cleaning, false);
    } else if ((tag === COLUMNS_TAG || tag === COLUMN_TAG) && components && !inline) {
      keepAttributes(el, CONTENT_ATTRIBUTES);
      cleanContent(el, cleaning, false);
    } else if (tag === BOX_TAG && components && !inline) {
      keepAttributes(el, [...CONTENT_ATTRIBUTES, ...BOX_ATTRIBUTES]);
      cleanContent(el, cleaning, false);
    } else if ((tag === BOX_TITLE_TAG || tag === BOX_LABEL_TAG) && parent.localName === BOX_TAG) {
      // A frame's head: inline text, a badge or a picture, no component.
      keepAttributes(el, CONTENT_ATTRIBUTES);
      cleanContent(el, cleaning, true, false);
    } else if (tag === TASK_TAG && components && !inline) {
      keepAttributes(el, [...CONTENT_ATTRIBUTES, ...TASK_ATTRIBUTES.filter((name) => name !== 'check')]);
      cleanContent(el, cleaning, false);
    } else if ((tag === INSTRUCTION_TAG || tag === TASK_LABEL_TAG) && parent.localName === TASK_TAG) {
      // A task's head: inline text, a badge or a picture, no component; a tag may have an icon.
      keepAttributes(el, [...CONTENT_ATTRIBUTES, ...(TAG_ATTRIBUTES[tag] ?? [])]);
      cleanContent(el, cleaning, true, false);
    } else if (tag === SUBTASK_TAG && parent.localName === TASK_TAG) {
      keepAttributes(el, [...CONTENT_ATTRIBUTES, ...(TAG_ATTRIBUTES[tag] ?? [])]);
      cleanContent(el, cleaning, false);
    } else if (tag === STEPS_TAG && components && !inline) {
      // Steps: their look, what to get ready and the steps themselves; nothing else between them.
      keepAttributes(el, [...CONTENT_ATTRIBUTES, ...STEPS_ATTRIBUTES]);
      keepChildren(el, [MATERIALS_TAG, STEP_TAG], (part) => {
        keepAttributes(part, [
          ...CONTENT_ATTRIBUTES,
          ...(part.localName === STEP_TAG ? STEP_ATTRIBUTES : []),
        ]);
        cleanContent(part, cleaning, false);
      });
    } else if (tag === STEP_TITLE_TAG && parent.localName === STEP_TAG) {
      // A step's title: inline text, a badge or a picture, no component.
      keepAttributes(el, CONTENT_ATTRIBUTES);
      cleanContent(el, cleaning, true, false);
    } else if (tag === BUBBLE_TAG && components && !inline) {
      // A speech bubble: who speaks, and text as a paragraph holds it.
      keepAttributes(el, [...CONTENT_ATTRIBUTES, ...BUBBLE_ATTRIBUTES]);
      cleanContent(el, cleaning, true, true);
    } else if (tag === NOTE_TAG && components && !inline) {
      keepAttributes(el, [...CONTENT_ATTRIBUTES, ...NOTE_ATTRIBUTES]);
      cleanContent(el, cleaning, false);
    } else if (tag === CHECK_TAG && components && !inline) {
      // A Check element: its attributes only, and what it offers of help (a task's own); the help module draws it
      // where practice checks a question at a time, and a task's help in any mode.
      keepAttributes(el, [...CHECK_ATTRIBUTES, 'lang', 'dir', ...HELP_ATTRIBUTES]);
      el.replaceChildren();
    } else if (PICTURE_TAGS.has(tag)) {
      cleanPicture(el, urlPolicy);
    } else if (tag === BADGE_TAG) {
      // A badge: its look and its text, nothing else in it.
      keepAttributes(el, [...CONTENT_ATTRIBUTES, ...BADGE_ATTRIBUTES]);
      el.replaceChildren(el.textContent ?? '');
    } else if (tag === INK_TAG) {
      // A hand-drawn mark: its look, its seed and its text with formatting; no link, picture, badge or mark in it.
      keepAttributes(el, [...CONTENT_ATTRIBUTES, ...INK_ATTRIBUTES]);
      cleanContent(el, cleaning, true, false);
      for (const out of el.querySelectorAll(MATH_TAG)) out.remove();
      for (const out of el.querySelectorAll(['a', ...PICTURE_TAGS, BADGE_TAG, INK_TAG].join()))
        out.replaceWith(...out.childNodes);
    } else if (tag === FIGURE_TAG && !inline) {
      cleanFigure(el, cleaning, components);
    } else if (tag === TABLE_TAG && !inline) {
      cleanTable(el, cleaning, components);
    } else if (tag === CHART_TAG && components && !inline) {
      // A chart: its look and its table, which the player draws it from; nothing else in it.
      keepAttributes(el, [...CONTENT_ATTRIBUTES, ...CHART_ATTRIBUTES]);
      keepChildren(el, [TABLE_TAG], (table) => cleanTable(table, cleaning, components));
    } else if (tag === DIAGRAM_TAG && components && !inline) {
      // A diagram: its look and its nodes, each holding what a table's data cell holds; nothing else in it.
      keepAttributes(el, [...CONTENT_ATTRIBUTES, ...DIAGRAM_ATTRIBUTES]);
      keepChildren(el, [DIAGRAM_NODE_TAG], (node) => {
        keepAttributes(node, [...CONTENT_ATTRIBUTES, ...DIAGRAM_NODE_ATTRIBUTES]);
        cleanContent(node, cleaning, false, components);
      });
    } else if (INLINE_TAGS.has(tag) || (BLOCK_TAGS.has(tag) && !inline)) {
      const url = URL_ATTRIBUTES[tag];
      const allowed = [...CONTENT_ATTRIBUTES, ...(TAG_ATTRIBUTES[tag] ?? [])];
      keepAttributes(el, allowed, urlPolicy, url === undefined ? NONE : new Set([url]));
      cleanContent(el, cleaning, inline, components, host);
    } else if (spec) {
      cleanChild(el, spec, cleaning);
    } else if (
      components &&
      manifests.has(tag) &&
      (!inline || (manifests.get(tag) as ComponentManifest).display === 'inline')
    ) {
      cleanComponent(el, manifests.get(tag) as ComponentManifest, cleaning);
    } else if (tag.includes('-') && tag !== DOC_TAG && tag !== PAGE_TAG && tag !== REFERENCE_TAG) {
      keepAttributes(el, UNKNOWN_ATTRIBUTES);
      el.replaceChildren();
    } else {
      cleanContent(el, cleaning, inline, components, host);
      el.replaceWith(...Array.from(el.childNodes));
    }
  }
}

const publicChild = (manifest: ComponentManifest, tag: string): ChildSpec | undefined =>
  manifest.children.find((c) => c.tag === tag && c.visibility === 'public');

/**
 * Keeps `lang`, `dir`, the public and derived attributes of `specs` and the `extra` ones, URLs only where the policy
 * allows them.
 */
function keepPublic(
  el: Element,
  specs: readonly AttributeSpec[],
  cleaning: Cleaning,
  extra: readonly string[] = [],
): void {
  const kept = specs.filter((a) => a.visibility !== 'private');
  keepAttributes(
    el,
    [...CONTENT_ATTRIBUTES, ...kept.map((a) => a.name), ...extra],
    cleaning.urlPolicy,
    new Set(kept.filter((a) => a.type === 'url').map((a) => a.name)),
  );
}

/** A declared public child: its public attributes, and its text or rich inline content. */
function cleanChild(child: Element, spec: ChildSpec, cleaning: Cleaning): void {
  keepPublic(child, spec.attributes, cleaning);
  if (spec.content === 'text') child.textContent = child.textContent ?? '';
  else cleanContent(child, cleaning, true);
}

/**
 * A component keeps `id`, `v`, `lang`, `dir`, its public and derived attributes (the engine's view keeps a
 * component's language) and what it offers: help (`HELP_ATTRIBUTES`), or where nothing is graded a rubric
 * (`RUBRIC_ATTRIBUTE`); and its declared public children; a rich block also keeps its rich content around them.
 */
function cleanComponent(el: Element, manifest: ComponentManifest, cleaning: Cleaning): void {
  keepPublic(el, allAttributes(manifest), cleaning, manifest.graded ? HELP_ATTRIBUTES : [RUBRIC_ATTRIBUTE]);
  if (manifest.content === 'flow') {
    cleanContent(el, cleaning, false, false, manifest);
    return;
  }
  for (const node of Array.from(el.childNodes)) {
    if (node.nodeType === Node.TEXT_NODE) continue;
    const spec = publicChild(manifest, (node as Element).localName);
    if (node.nodeType !== Node.ELEMENT_NODE || spec === undefined) node.remove();
    else cleanChild(node as Element, spec, cleaning);
  }
}

/**
 * Parses a view into an inert fragment (template content: no scripts run, nothing loads, no elements upgrade) that
 * holds one `<astl-doc>`. Not cleaned yet: the manifests of its lazy elements may still have to load.
 */
export function readView(view: string): DocumentFragment {
  const template = document.createElement('template');
  template.innerHTML = inertStyles(view);
  const roots = Array.from(template.content.children);
  const doc = roots[0];
  if (roots.length !== 1 || doc === undefined || doc.localName !== DOC_TAG)
    throw new LoadError('view_invalid');
  for (const node of Array.from(template.content.childNodes)) if (node !== doc) node.remove();
  return template.content;
}

/** The custom elements of the format itself, which are no component and load no element. */
const FORMAT_ELEMENTS: ReadonlySet<string> = new Set([
  DIAGRAM_TAG,
  DIAGRAM_NODE_TAG,
  CHART_TAG,
  COLUMNS_TAG,
  COLUMN_TAG,
  CHECK_TAG,
  BADGE_TAG,
  INK_TAG,
  BOX_TAG,
  BOX_TITLE_TAG,
  BOX_LABEL_TAG,
  TASK_TAG,
  INSTRUCTION_TAG,
  TASK_LABEL_TAG,
  SUBTASK_TAG,
  STEPS_TAG,
  MATERIALS_TAG,
  STEP_TAG,
  STEP_TITLE_TAG,
  BUBBLE_TAG,
  NOTE_TAG,
  REFERENCE_TAG,
  DRAWN_FIGURE_TAG,
  MUSIC_TAG,
]);

/** The custom element tags in a read view: the lazy elements to load before it is cleaned. */
export function viewTags(fragment: DocumentFragment): Set<string> {
  return new Set(
    Array.from(fragment.querySelectorAll('*'), (el) => el.localName).filter(
      (tag) => tag.includes('-') && !FORMAT_ELEMENTS.has(tag),
    ),
  );
}

/** Whether a read view offers help (hints, explanations, feedback, advice): then the help module loads with it. */
export function hasHelp(fragment: DocumentFragment): boolean {
  const offers = [...HELP_ATTRIBUTES, SCORE_BANDS_ATTRIBUTE].map((name) => `[${name}]`);
  return fragment.querySelector(offers.join()) !== null;
}

/** Whether a read view has open answers with something to compare them with: then their module loads with it. */
export function hasRubrics(fragment: DocumentFragment): boolean {
  return fragment.querySelector(`[${RUBRIC_ATTRIBUTE}]`) !== null;
}

/** Whether a read view is a book (`kind="book"` on its `astl-doc`): then the book's module loads with it. */
export function isBook(fragment: DocumentFragment): boolean {
  return fragment.firstElementChild?.getAttribute('kind') === 'book';
}

/** Whether a read view has reference sheets: then their module loads with it. */
export function hasReferences(fragment: DocumentFragment): boolean {
  return fragment.querySelector(REFERENCE_TAG) !== null;
}

/**
 * Loads what draws the figures and the music of `content`, if it has some: mounted after that, they show at once. Until
 * then, and without it, each is its description, as a picture that did not load.
 */
export async function loadPictures(content: ParentNode): Promise<void> {
  const has = (tag: string): boolean => content.querySelector(tag) !== null;
  const drawing = [
    has(DRAWN_FIGURE_TAG) ? import('./figure.js').then(({ loadFigures }) => loadFigures(content)) : null,
    has(MUSIC_TAG) ? import('./music.js').then(({ loadMusic }) => loadMusic(content)) : null,
  ];
  for (const one of await Promise.allSettled(drawing)) {
    if (one.status === 'rejected') console.error(one.reason);
  }
}

/** Whether a read view needs the module of styles and layouts (which draws badges, frames, tasks and paper too). */
export function isStyled(fragment: DocumentFragment): boolean {
  return (
    fragment.querySelector(
      `[${INERT_STYLE}],${COLUMNS_TAG},${BADGE_TAG},${BOX_TAG},${TASK_TAG},${TABLE_TAG},:is(${PAGE_TAG},${REFERENCE_TAG})[${PAPER_ATTRIBUTE}]`,
    ) !== null
  );
}

/**
 * Cleans a read view in place. Views are engine output; the cleaning is defence in depth against a tampered or
 * hand-edited view: the content format's allow-list (`@astl/core` content.ts), each registered component's
 * manifest and the URL policy (the engine's, so the URLs it kept stay).
 */
export function cleanView(
  fragment: DocumentFragment,
  manifests: ReadonlyMap<string, ComponentManifest>,
  urlPolicy: UrlPolicy = isSafeUrl,
  math?: (formula: Element) => void,
): DocumentFragment {
  const doc = fragment.firstElementChild as Element;
  keepAttributes(doc, [...DOC_ATTRIBUTES, SCORE_BANDS_ATTRIBUTE]);
  cleanContent(doc, { manifests, urlPolicy, ...(math === undefined ? {} : { math }) }, false);
  return fragment;
}

/** `readView` and `cleanView` in one step, for views whose elements are all loaded. */
export function parseView(
  view: string,
  manifests: ReadonlyMap<string, ComponentManifest>,
  urlPolicy: UrlPolicy = isSafeUrl,
): DocumentFragment {
  return cleanView(readView(view), manifests, urlPolicy);
}
