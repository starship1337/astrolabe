/**
 * One pass over a source that sanitises it and validates it against the registered manifests. `validate` and
 * `compile` share it: compile only runs on an error-free analysis and works on the sanitised tree it returns.
 */
import {
  type AttributeSpec,
  allAttributes,
  BLOCK_TAGS,
  CAPTION_TAG,
  type ChildSpec,
  CONTENT_ATTRIBUTES,
  type ComponentDefinition,
  type ComponentManifest,
  type Direction,
  DOC_ATTRIBUTES,
  DOC_TAG,
  directionOf,
  type ElementNode,
  ENGINE_NAMESPACE,
  EngineIssue,
  element,
  FIGURE_TAG,
  INLINE_TAGS,
  type Issue,
  type IssueParams,
  isElement,
  isSourceId,
  LANGUAGE_TAG_PATTERN,
  MAX_ATTRIBUTES_PER_ELEMENT,
  MAX_NESTING_DEPTH,
  MAX_SOURCE_LENGTH,
  type Node,
  type NormalisationProfile,
  PAGE_ATTRIBUTES,
  PAGE_TAG,
  REMOVED_WITH_CONTENT,
  type Severity,
  STYLE_TEMPLATE_ATTRIBUTE,
  type StyleScope,
  type StyleTemplate,
  SUPPORTED_FORMATS,
  TAG_ATTRIBUTES,
  URL_ATTRIBUTES,
  type UrlPolicy,
} from '@astrolabe/core';
import { appendText, isHtmlWhitespace, parseSource } from './html.js';
import { isBooleanValue, parseDecimalValue, parseIntegerValue } from './kit/attributes.js';
import { mostAttributes } from './limits.js';

/**
 * Where inline components may sit: text-holding blocks, captions and inline formatting, never inside a link (and a
 * line break or a picture holds nothing).
 */
const TEXT_PARENTS: ReadonlySet<string> = new Set([
  ...[...BLOCK_TAGS].filter((t) => t !== 'ul' && t !== 'ol'),
  ...[...INLINE_TAGS].filter((t) => t !== 'a' && t !== 'br' && t !== 'img'),
  CAPTION_TAG,
]);

const DIRECTIONS: ReadonlySet<string> = new Set(['ltr', 'rtl', 'auto']);

export interface ComponentRecord {
  readonly definition: ComponentDefinition;
  /** Sanitised element, as given to the definition. */
  readonly element: ElementNode;
  readonly sourceId: string;
  /** Index into DocRecord.pages. */
  readonly page: number;
  readonly lang: string;
  readonly dir: Direction;
  /** Local ids (values of `id`-typed child attributes), in document order. */
  readonly localIds: readonly string[];
}

export interface PageRecord {
  /** null for the implicit page of a document without pages. */
  readonly sourceId: string | null;
  readonly label: string | null;
}

export interface DocRecord {
  /** Sanitised `astl-doc`; with explicit pages, the page elements are its direct children. */
  readonly root: ElementNode;
  readonly lang: string;
  readonly dir: Direction;
  readonly explicitPages: boolean;
  readonly pages: readonly PageRecord[];
  /** Sanitised page elements by identity, to their index in `pages`. */
  readonly pageNodes: ReadonlyMap<ElementNode, number>;
  /** Components by sanitised node identity, in document order. */
  readonly components: ReadonlyMap<ElementNode, ComponentRecord>;
}

export interface Analysis {
  readonly ok: boolean;
  readonly issues: readonly Issue[];
  /** null when the analysis stopped before reading the document (size, root, format). */
  readonly doc: DocRecord | null;
}

export interface AnalyseOptions {
  readonly definitions: ReadonlyMap<string, ComponentDefinition>;
  readonly urlPolicy: UrlPolicy;
  readonly profile: NormalisationProfile;
  /** Registered style templates by name, for `style-template` values. Default: none. */
  readonly styleTemplates?: ReadonlyMap<string, StyleTemplate>;
}

export function analyse(source: string, options: AnalyseOptions): Analysis {
  return new Analyser(options).run(source);
}

interface Host {
  readonly manifest: ComponentManifest;
  readonly id: string | null;
  /** The declared children read so far (in a rich block, its inline children), where they are, their local ids. */
  readonly children: ElementNode[];
  readonly places: Map<ElementNode, Where>;
  readonly localIds: Set<string>;
}

interface Scope {
  /** Tag of the nearest kept ancestor (unwrapped elements do not count). */
  readonly parent: string;
  readonly inLink: boolean;
  /** `flow`: rich text; `inline` / `text`: content of a component child with that content model. */
  readonly mode: 'flow' | 'inline' | 'text';
  /** The component whose child content this is. */
  readonly host: Host | null;
  readonly page: string | null;
  readonly pageIndex: number;
  /** How messages name the page this content is on (`namePage`). */
  readonly pageName: IssueParams;
  readonly lang: string;
  readonly dir: Direction;
}

interface Place {
  readonly path: string;
  /** Pre-order position in the source, used to sort issues into document order. */
  readonly order: number;
  /** 1-based index among same-tag siblings. */
  readonly index: number;
}

interface Where {
  readonly order: number;
  readonly page: string | null;
  readonly element: string | null;
  readonly tag: string | null;
  readonly path: string;
}

type Visitor = (el: ElementNode, place: Place) => Node[] | null;

function own(attrs: Readonly<Record<string, string>>, name: string): string | undefined {
  return Object.hasOwn(attrs, name) ? attrs[name] : undefined;
}

function segment(el: ElementNode, index: number): string {
  const id = own(el.attrs, 'id');
  return id ? `${el.tag}#${id}` : `${el.tag}[${index}]`;
}

function hasContent(nodes: readonly Node[]): boolean {
  return nodes.some((n) => n.type === 'element' || n.value.trim() !== '');
}

/** Nothing a student would see: whitespace, line breaks and paragraphs of those (an editor's empty line). */
function isBlank(nodes: readonly Node[]): boolean {
  return nodes.every((n) =>
    n.type === 'text' ? n.value.trim() === '' : n.tag === 'br' || (n.tag === 'p' && isBlank(n.children)),
  );
}

/**
 * How a message names a page: by its number (from 1; 0 for the content of a document without pages) and its title when
 * it has one (`titled`: `yes` or `no`), never by its id, which authors do not see.
 */
function namePage(number: number, label: string | undefined): IssueParams {
  const title = label?.trim() ?? '';
  return { page: number, title, titled: title === '' ? 'no' : 'yes' };
}

function isSupportedFormat(value: string): boolean {
  return /^\d+$/.test(value) && SUPPORTED_FORMATS.includes(Number(value));
}

function placementAllowed(display: 'inline' | 'block', scope: Scope): boolean {
  if (display === 'inline') return !scope.inLink && TEXT_PARENTS.has(scope.parent);
  return scope.parent === PAGE_TAG || scope.parent === DOC_TAG;
}

function outOfRange(value: number, spec: AttributeSpec): boolean {
  return (spec.min !== undefined && value < spec.min) || (spec.max !== undefined && value > spec.max);
}

/** Content language and direction below an element with these (already validated) attributes. */
function languageOf(
  attrs: Readonly<Record<string, string>>,
  scope: Pick<Scope, 'lang' | 'dir'>,
): Pick<Scope, 'lang' | 'dir'> {
  const lang = own(attrs, 'lang');
  const dir = own(attrs, 'dir');
  return {
    lang: lang ?? scope.lang,
    dir: dir === 'ltr' || dir === 'rtl' ? dir : lang !== undefined ? directionOf(lang) : scope.dir,
  };
}

class Analyser {
  private readonly options: AnalyseOptions;
  private readonly found: { readonly order: number; readonly issue: Issue }[] = [];
  private readonly ids = new Set<string>();
  private readonly components = new Map<ElementNode, ComponentRecord>();
  /** Components by source id (the first of duplicates), for `ValidateContext.find`. */
  private readonly bySource = new Map<string, ComponentRecord>();
  /** Definition checks, run once the whole document is read so `find` sees components that come later. */
  private readonly checks: (() => void)[] = [];
  private order = 0;
  private errors = 0;
  /**
   * Components of any registered type, graded or not: a document of ungraded ones alone (nothing to answer, or only
   * answers for a teacher) is a practice-only exercise, not an empty one.
   */
  private componentCount = 0;
  /** The components that declare each child tag, as listed in CHILD_OUTSIDE. */
  private readonly owners = new Map<string, string>();

  constructor(options: AnalyseOptions) {
    this.options = options;
    for (const { manifest } of options.definitions.values()) {
      for (const { tag } of manifest.children) {
        const known = this.owners.get(tag);
        this.owners.set(tag, known === undefined ? manifest.tag : `${known}, ${manifest.tag}`);
      }
    }
  }

  run(source: string): Analysis {
    const outside: Where = { order: 0, page: null, element: null, tag: null, path: '' };
    if (source.length > MAX_SOURCE_LENGTH) {
      this.add(EngineIssue.SOURCE_TOO_LARGE, { max: MAX_SOURCE_LENGTH }, outside);
      return this.result(null);
    }
    if (mostAttributes(source, MAX_ATTRIBUTES_PER_ELEMENT) > MAX_ATTRIBUTES_PER_ELEMENT) {
      this.add(EngineIssue.SOURCE_TOO_COMPLEX, { max: MAX_ATTRIBUTES_PER_ELEMENT }, outside);
      return this.result(null);
    }
    const parsed = parseSource(source);
    if (parsed === null) {
      this.add(EngineIssue.SOURCE_TOO_DEEP, { max: MAX_NESTING_DEPTH }, outside);
      return this.result(null);
    }
    const roots = parsed.filter((n) => n.type === 'element' || !isHtmlWhitespace(n.value));
    const raw = roots[0];
    if (roots.length !== 1 || !isElement(raw, DOC_TAG)) {
      this.add(EngineIssue.DOC_ROOT_INVALID, {}, outside);
      return this.result(null);
    }
    const doc: Where = { order: this.order++, page: null, element: null, tag: null, path: DOC_TAG };
    const format = own(raw.attrs, 'format');
    if (format !== undefined && !isSupportedFormat(format)) {
      this.add(EngineIssue.DOC_FORMAT_UNSUPPORTED, { format }, doc);
      return this.result(null);
    }

    const attrs: Record<string, string> = {};
    const onRoot: Where = { ...doc, tag: DOC_TAG };
    for (const [name, value] of Object.entries(raw.attrs)) {
      if (!DOC_ATTRIBUTES.includes(name)) {
        this.add(EngineIssue.ATTRIBUTE_REMOVED, { tag: DOC_TAG, attribute: name }, onRoot, 'warning');
      } else if (name === 'lang') {
        if (LANGUAGE_TAG_PATTERN.test(value)) attrs.lang = value;
        else this.add(EngineIssue.DOC_LANG_INVALID, { lang: value }, doc);
      } else if (name === 'dir') {
        if (value === 'ltr' || value === 'rtl') attrs.dir = value;
        else this.invalid(DOC_TAG, name, value, 'enum', ['ltr', 'rtl'], onRoot);
      } else {
        attrs[name] = value;
        if (name === STYLE_TEMPLATE_ATTRIBUTE) this.styleTemplate(value, DOC_TAG, 'document', onRoot);
      }
    }
    if (own(raw.attrs, 'lang') === undefined) this.add(EngineIssue.DOC_LANG_MISSING, {}, doc);
    const lang = attrs.lang ?? 'und';
    const dir: Direction = attrs.dir === 'ltr' || attrs.dir === 'rtl' ? attrs.dir : directionOf(lang);

    const explicit = raw.children.some((c) => isElement(c, PAGE_TAG));
    const loose = raw.children.some((c) =>
      c.type === 'element' ? c.tag !== PAGE_TAG : !isHtmlWhitespace(c.value),
    );
    if (explicit && loose) this.add(EngineIssue.DOC_MIXED_PAGES, {}, doc);

    const base: Scope = {
      parent: DOC_TAG,
      inLink: false,
      mode: 'flow',
      host: null,
      page: null,
      pageIndex: 0,
      pageName: namePage(0, undefined),
      lang,
      dir,
    };
    const pages: PageRecord[] = [];
    const pageNodes = new Map<ElementNode, number>();
    let children: Node[];
    if (explicit) {
      children = this.visitNodes(raw, base, DOC_TAG, (el, place) => {
        if (el.tag !== PAGE_TAG) return null;
        const index = pages.length;
        const page = this.visitPage(el, index, place, base);
        pages.push({ sourceId: own(el.attrs, 'id') ?? null, label: own(el.attrs, 'label') ?? null });
        pageNodes.set(page, index);
        return [page];
      });
    } else {
      pages.push({ sourceId: null, label: null });
      children = this.visitNodes(raw, base, DOC_TAG);
    }

    if (!explicit && !hasContent(children)) this.add(EngineIssue.DOC_EMPTY, {}, doc);
    else if (this.componentCount === 0) this.add(EngineIssue.NO_COMPONENTS, {}, doc, 'warning');
    for (const check of this.checks) check();

    return this.result({
      root: element(DOC_TAG, attrs, children),
      lang,
      dir,
      explicitPages: explicit,
      pages,
      pageNodes,
      components: this.components,
    });
  }

  private result(doc: DocRecord | null): Analysis {
    // Array sort is stable, so issues of one node keep the order they were found in.
    const issues = [...this.found].sort((a, b) => a.order - b.order).map((f) => f.issue);
    return { ok: this.errors === 0, issues, doc };
  }

  private add(
    code: string,
    params: IssueParams,
    where: Where,
    severity: Severity = 'error',
    namespace: string = ENGINE_NAMESPACE,
  ): void {
    if (severity === 'error') this.errors++;
    const at = { page: where.page, element: where.element, tag: where.tag, path: where.path };
    this.found.push({ order: where.order, issue: { code, severity, namespace, params, at } });
  }

  private where(scope: Scope, place: Place, tag: string): Where {
    return { order: place.order, page: scope.page, element: scope.host?.id ?? null, tag, path: place.path };
  }

  /** Visits the children of `parent`; `special` may take over an element (returning null falls back). */
  private visitNodes(parent: ElementNode, scope: Scope, parentPath: string, special?: Visitor): Node[] {
    const out: Node[] = [];
    const counts = new Map<string, number>();
    for (const child of parent.children) {
      const order = this.order++;
      if (child.type === 'text') {
        appendText(out, child.value);
        continue;
      }
      const index = (counts.get(child.tag) ?? 0) + 1;
      counts.set(child.tag, index);
      const place: Place = { path: `${parentPath} > ${segment(child, index)}`, order, index };
      for (const node of special?.(child, place) ?? this.visitElement(child, scope, place)) {
        if (node.type === 'text') appendText(out, node.value);
        else out.push(node);
      }
    }
    return out;
  }

  private visitElement(el: ElementNode, scope: Scope, place: Place): Node[] {
    const tag = el.tag;
    const where = this.where(scope, place, tag);
    if (tag === DOC_TAG) {
      this.add(EngineIssue.PLACEMENT_INVALID, { tag }, where);
      return [];
    }
    if (tag === PAGE_TAG) {
      // Keep the content so it is still validated, in the enclosing page.
      this.add(EngineIssue.PAGE_NESTED, scope.pageName, where);
      return this.visitNodes(el, scope, place.path);
    }
    const definition = this.options.definitions.get(tag);
    if (definition !== undefined) {
      if (scope.host !== null) {
        this.add(EngineIssue.COMPONENT_NESTED, { tag, parent: scope.host.manifest.tag }, where);
        return [];
      }
      return [this.visitComponent(el, definition, scope, place)];
    }
    if (REMOVED_WITH_CONTENT.has(tag)) {
      this.add(EngineIssue.ELEMENT_REMOVED, { tag }, where, 'warning');
      return [];
    }
    if (BLOCK_TAGS.has(tag) || INLINE_TAGS.has(tag)) {
      if (scope.mode === 'text' || (scope.mode === 'inline' && BLOCK_TAGS.has(tag))) {
        this.add(EngineIssue.ELEMENT_REMOVED, { tag }, where, 'warning');
        return this.visitNodes(el, scope, place.path);
      }
      return [this.visitRichText(el, scope, place, where)];
    }
    // A figure is a block: in a prompt or an option it is unwrapped like the other blocks, below.
    if (tag === FIGURE_TAG && scope.mode === 'flow') return [this.visitFigure(el, scope, place, where)];
    if (tag.includes('-')) {
      const host = scope.host;
      const spec = host?.manifest.children.find((c) => c.tag === tag);
      // The inline children of a rich block sit in its text, where an inline component may (not inside another).
      if (host && spec && host.manifest.content === 'flow' && scope.mode === 'flow') {
        if (scope.inLink || !TEXT_PARENTS.has(scope.parent))
          this.add(EngineIssue.PLACEMENT_INVALID, { tag }, where);
        const node = this.visitDeclaredChild(el, spec, scope, place, where, host.localIds);
        host.places.set(node, where);
        host.children.push(node);
        return [node];
      }
      const owners = this.owners.get(tag);
      if (host && spec) this.add(EngineIssue.CHILD_UNEXPECTED, { tag: host.manifest.tag, child: tag }, where);
      else if (owners !== undefined)
        this.add(EngineIssue.CHILD_OUTSIDE, { child: tag, parents: owners }, where);
      else this.add(EngineIssue.ELEMENT_UNKNOWN, { tag }, where);
      return [];
    }
    this.add(EngineIssue.ELEMENT_REMOVED, { tag }, where, 'warning');
    return this.visitNodes(el, scope, place.path);
  }

  private visitRichText(el: ElementNode, scope: Scope, place: Place, where: Where): ElementNode {
    const attrs = this.richAttributes(el, where);
    const inner: Scope = {
      ...scope,
      ...languageOf(attrs, scope),
      parent: el.tag,
      inLink: scope.inLink || el.tag === 'a',
    };
    return element(el.tag, attrs, this.visitNodes(el, inner, place.path));
  }

  /**
   * The attributes a rich-text element keeps: `lang` and `dir`, plus its own (TAG_ATTRIBUTES). A picture also needs a
   * `src` the URL policy accepts (else an error: a picture without one cannot be shown) and an `alt`.
   */
  private richAttributes(el: ElementNode, where: Where): Record<string, string> {
    const attrs: Record<string, string> = {};
    const extra = Object.hasOwn(TAG_ATTRIBUTES, el.tag) ? (TAG_ATTRIBUTES[el.tag] ?? []) : [];
    const picture = el.tag === 'img';
    for (const [name, value] of Object.entries(el.attrs)) {
      if (CONTENT_ATTRIBUTES.has(name)) {
        if (this.globalAttribute(name, value, el.tag, where)) attrs[name] = value;
      } else if (!extra.includes(name)) {
        this.add(EngineIssue.ATTRIBUTE_REMOVED, { tag: el.tag, attribute: name }, where, 'warning');
      } else if (name === URL_ATTRIBUTES[el.tag]) {
        // A blank picture address is a missing one (reported below).
        if (picture && value.trim() === '') continue;
        if (this.allowsUrl(value, el.tag, name, where, picture)) attrs[name] = value;
      } else if (name === 'start' && parseIntegerValue(value) === null) {
        this.invalid(el.tag, name, value, 'integer', [], where);
      } else if ((name === 'width' || name === 'height') && !((parseIntegerValue(value) ?? 0) > 0)) {
        this.invalid(el.tag, name, value, 'integer', [], where);
      } else {
        attrs[name] = value;
      }
    }
    if (picture) {
      if ((own(el.attrs, 'src') ?? '').trim() === '') {
        this.add(EngineIssue.ATTRIBUTE_REQUIRED, { tag: el.tag, attribute: 'src' }, where);
      }
      if (own(el.attrs, 'alt') === undefined) this.add(EngineIssue.IMG_ALT_MISSING, {}, where);
    }
    return attrs;
  }

  /**
   * A figure: directly in a page or the document (a block), or in a rich block, with exactly one picture and at most
   * one caption. A caption holds rich inline text, which may hold inline components like any text.
   */
  private visitFigure(el: ElementNode, scope: Scope, place: Place, where: Where): ElementNode {
    if (scope.parent !== PAGE_TAG && scope.parent !== DOC_TAG && scope.parent !== scope.host?.manifest.tag) {
      this.add(EngineIssue.PLACEMENT_INVALID, { tag: el.tag }, where);
    }
    const attrs = this.richAttributes(el, where);
    const inner: Scope = { ...scope, ...languageOf(attrs, scope), parent: FIGURE_TAG };
    let pictures = 0;
    let captions = 0;
    let other = false;
    const children = this.visitNodes(el, inner, place.path, (child, childPlace) => {
      if (child.tag === 'img') pictures++;
      else if (child.tag === CAPTION_TAG) {
        captions++;
        const caption = this.richAttributes(child, this.where(inner, childPlace, child.tag));
        const text: Scope = { ...inner, ...languageOf(caption, inner), parent: CAPTION_TAG, mode: 'inline' };
        return [element(CAPTION_TAG, caption, this.visitNodes(child, text, childPlace.path))];
      } else other = true;
      return null;
    });
    if (children.some((n) => n.type === 'text' && !isHtmlWhitespace(n.value))) other = true;
    if (pictures !== 1 || captions > 1 || other) this.add(EngineIssue.FIGURE_INVALID, {}, where);
    return element(FIGURE_TAG, attrs, children);
  }

  private visitPage(el: ElementNode, index: number, place: Place, base: Scope): ElementNode {
    const id = own(el.attrs, 'id');
    const where: Where = {
      order: place.order,
      page: id ?? null,
      element: null,
      tag: PAGE_TAG,
      path: place.path,
    };
    const attrs: Record<string, string> = {};
    for (const [name, value] of Object.entries(el.attrs)) {
      if (!PAGE_ATTRIBUTES.includes(name)) {
        this.add(EngineIssue.ATTRIBUTE_REMOVED, { tag: PAGE_TAG, attribute: name }, where, 'warning');
      } else if (CONTENT_ATTRIBUTES.has(name)) {
        if (this.globalAttribute(name, value, PAGE_TAG, where)) attrs[name] = value;
      } else {
        attrs[name] = value;
        if (name === 'id') this.sourceId(value, PAGE_TAG, where);
      }
    }
    if (id === undefined) this.add(EngineIssue.ID_MISSING, { tag: PAGE_TAG }, where);
    const scope: Scope = {
      ...base,
      ...languageOf(attrs, base),
      parent: PAGE_TAG,
      page: id ?? null,
      pageIndex: index,
      pageName: namePage(index + 1, own(el.attrs, 'label')),
    };
    const children = this.visitNodes(el, scope, place.path);
    if (isBlank(children)) this.add(EngineIssue.PAGE_EMPTY, scope.pageName, where, 'warning');
    return element(PAGE_TAG, attrs, children);
  }

  private visitComponent(
    raw: ElementNode,
    definition: ComponentDefinition,
    scope: Scope,
    place: Place,
  ): ElementNode {
    const manifest = definition.manifest;
    const tag = manifest.tag;
    const errorsBefore = this.errors;
    const id = own(raw.attrs, 'id');
    const where: Where = { order: place.order, page: scope.page, element: id ?? null, tag, path: place.path };
    this.componentCount++;
    if (!placementAllowed(manifest.display, scope)) this.add(EngineIssue.PLACEMENT_INVALID, { tag }, where);

    const el = this.upgrade(raw, definition, where);
    const specs = allAttributes(manifest);
    const attrs: Record<string, string> = {};
    for (const [name, value] of Object.entries(el.attrs)) {
      if (CONTENT_ATTRIBUTES.has(name)) {
        if (this.globalAttribute(name, value, tag, where)) attrs[name] = value;
        continue;
      }
      const spec = specs.find((s) => s.name === name);
      if (spec === undefined || spec.visibility === 'derived') {
        this.add(EngineIssue.ATTRIBUTE_REMOVED, { tag, attribute: name }, where, 'warning');
        continue;
      }
      if (spec.type === 'url') {
        if (this.allowsUrl(value, tag, name, where)) attrs[name] = value;
        continue;
      }
      attrs[name] = value;
      if (name === 'id') {
        this.sourceId(value, tag, where);
      } else if (name === 'scoring' && manifest.scoring !== null) {
        const modes = manifest.scoring.modes;
        if (!Object.hasOwn(modes, value)) {
          const list = Object.keys(modes).join(', ');
          this.add(EngineIssue.SCORING_MODE_INVALID, { tag, mode: value, modes: list }, where);
        }
      } else if (name === 'points' && manifest.scoring !== null) {
        const points = parseDecimalValue(value);
        if (points === null || outOfRange(points, spec))
          this.add(EngineIssue.POINTS_INVALID, { value }, where);
      } else if (name === STYLE_TEMPLATE_ATTRIBUTE) {
        this.styleTemplate(value, tag, 'component', where);
      } else {
        this.checkValue(spec, value, tag, where);
      }
    }
    this.checkRequired(specs, attrs, tag, where);

    const language = languageOf(attrs, scope);
    const childPlaces = new Map<ElementNode, Where>();
    // A Set, so a source with thousands of children cannot make the duplicate check quadratic.
    const localIds = new Set<string>();
    const host: Host = { manifest, id: id ?? null, children: [], places: childPlaces, localIds };
    const inner: Scope = { ...scope, ...language, parent: tag, host };
    // A rich block's content is rich text (its inline children are collected on the way); others hold children only.
    let children: Node[];
    if (manifest.content === 'flow') children = this.visitNodes(el, { ...inner, mode: 'flow' }, place.path);
    else {
      const own = this.visitComponentChildren(el, manifest, inner, place, where, childPlaces, localIds);
      host.children.push(...own);
      children = own;
    }
    for (const spec of manifest.children) {
      const count = host.children.filter((c) => c.tag === spec.tag).length;
      if (count < spec.min || (spec.max !== null && count > spec.max)) {
        const params = { tag, child: spec.tag, min: spec.min, max: spec.max ?? -1, count };
        this.add(EngineIssue.CHILD_COUNT, params, where);
      }
    }

    const node = element(tag, attrs, children);
    if (this.errors === errorsBefore) {
      const page = scope.pageIndex;
      this.checks.push(() => this.runDefinition(definition, node, language.lang, where, childPlaces, page));
    }
    if (id !== undefined) {
      const record: ComponentRecord = {
        definition,
        element: node,
        sourceId: id,
        page: scope.pageIndex,
        ...language,
        localIds: [...localIds],
      };
      this.components.set(node, record);
      if (!this.bySource.has(id)) this.bySource.set(id, record);
    }
    return node;
  }

  /** Applies `v` handling: newer than the manifest is an error, older runs the definition's migrations. */
  private upgrade(raw: ElementNode, definition: ComponentDefinition, where: Where): ElementNode {
    const manifest = definition.manifest;
    const written = own(raw.attrs, 'v');
    const version = written === undefined ? null : parseIntegerValue(written);
    // Invalid values are reported by the attribute checks.
    if (version === null || version < 1 || version === manifest.version) return raw;
    if (version > manifest.version) {
      this.add(EngineIssue.VERSION_UNSUPPORTED, { tag: manifest.tag, version }, where);
      return raw;
    }
    let el = raw;
    for (let from = version; from < manifest.version; from++) {
      const step = definition.migrations?.[from];
      if (step === undefined) {
        this.add(EngineIssue.VERSION_UNSUPPORTED, { tag: manifest.tag, version }, where);
        return raw;
      }
      el = step(el);
    }
    return { ...el, attrs: { ...el.attrs, v: String(manifest.version) } };
  }

  private visitComponentChildren(
    el: ElementNode,
    manifest: ComponentManifest,
    scope: Scope,
    place: Place,
    host: Where,
    childPlaces: Map<ElementNode, Where>,
    localIds: Set<string>,
  ): ElementNode[] {
    const tag = manifest.tag;
    const out: ElementNode[] = [];
    const counts = new Map<string, number>();
    for (const child of el.children) {
      const order = this.order++;
      if (child.type === 'text') {
        if (!isHtmlWhitespace(child.value)) {
          this.add(EngineIssue.CHILD_UNEXPECTED, { tag, child: 'text' }, { ...host, order });
        }
        continue;
      }
      const index = (counts.get(child.tag) ?? 0) + 1;
      counts.set(child.tag, index);
      const childPlace: Place = { path: `${place.path} > ${segment(child, index)}`, order, index };
      const where = this.where(scope, childPlace, child.tag);
      const spec = manifest.children.find((c) => c.tag === child.tag);
      if (spec !== undefined) {
        const node = this.visitDeclaredChild(child, spec, scope, childPlace, where, localIds);
        childPlaces.set(node, where);
        out.push(node);
      } else if (REMOVED_WITH_CONTENT.has(child.tag)) {
        this.add(EngineIssue.ELEMENT_REMOVED, { tag: child.tag }, where, 'warning');
      } else if (this.options.definitions.has(child.tag)) {
        this.add(EngineIssue.COMPONENT_NESTED, { tag: child.tag, parent: tag }, where);
      } else if (child.tag.includes('-') && child.tag !== DOC_TAG && child.tag !== PAGE_TAG) {
        // A child another type declares is known, just not accepted here.
        if (this.owners.has(child.tag))
          this.add(EngineIssue.CHILD_UNEXPECTED, { tag, child: child.tag }, where);
        else this.add(EngineIssue.ELEMENT_UNKNOWN, { tag: child.tag }, where);
      } else {
        this.add(EngineIssue.CHILD_UNEXPECTED, { tag, child: child.tag }, where);
      }
    }
    return out;
  }

  private visitDeclaredChild(
    child: ElementNode,
    spec: ChildSpec,
    scope: Scope,
    place: Place,
    where: Where,
    localIds: Set<string>,
  ): ElementNode {
    const attrs: Record<string, string> = {};
    for (const [name, value] of Object.entries(child.attrs)) {
      if (CONTENT_ATTRIBUTES.has(name)) {
        if (this.globalAttribute(name, value, child.tag, where)) attrs[name] = value;
        continue;
      }
      const attr = spec.attributes.find((a) => a.name === name);
      if (attr === undefined || attr.visibility === 'derived') {
        this.add(EngineIssue.ATTRIBUTE_REMOVED, { tag: child.tag, attribute: name }, where, 'warning');
        continue;
      }
      if (attr.type === 'url') {
        if (this.allowsUrl(value, child.tag, name, where)) attrs[name] = value;
        continue;
      }
      attrs[name] = value;
      if (attr.type !== 'id') this.checkValue(attr, value, child.tag, where);
      else if (!isSourceId(value)) this.add(EngineIssue.ID_INVALID, { id: value, tag: child.tag }, where);
      else if (localIds.has(value)) this.add(EngineIssue.ID_DUPLICATE, { id: value }, where);
      else localIds.add(value);
    }
    this.checkRequired(spec.attributes, attrs, child.tag, where);
    const inner: Scope = { ...scope, ...languageOf(attrs, scope), parent: child.tag, mode: spec.content };
    return element(child.tag, attrs, this.visitNodes(child, inner, place.path));
  }

  private runDefinition(
    definition: ComponentDefinition,
    node: ElementNode,
    lang: string,
    where: Where,
    childPlaces: ReadonlyMap<ElementNode, Where>,
    page: number,
  ): void {
    const manifest = definition.manifest;
    definition.validate(node, {
      lang,
      profile: this.options.profile,
      find: (id) => {
        const record = this.bySource.get(id);
        return record?.page === page ? record.element : undefined;
      },
      report: (code, params = {}, options = {}) => {
        if (!manifest.issues.includes(code)) {
          throw new Error(
            `Component definition ${manifest.tag}: issue ${code} is not listed in its manifest`,
          );
        }
        const child = options.child;
        const at = child === undefined ? where : (childPlaces.get(child) ?? { ...where, tag: child.tag });
        this.add(code, params, at, options.severity ?? 'error', manifest.messages);
      },
    });
  }

  /** A page or component id: one namespace for the whole document. */
  private sourceId(value: string, tag: string, where: Where): void {
    if (!isSourceId(value)) this.add(EngineIssue.ID_INVALID, { id: value, tag }, where);
    else if (this.ids.has(value)) this.add(EngineIssue.ID_DUPLICATE, { id: value }, where);
    else this.ids.add(value);
  }

  /**
   * A URL attribute through the URL policy: a blocked URL is reported and the attribute dropped. A `required` one (a
   * picture's address: without it nothing can be shown) is an error; a link without its address is still text.
   */
  private allowsUrl(value: string, tag: string, attribute: string, where: Where, required = false): boolean {
    if (this.options.urlPolicy(value, { tag, attribute })) return true;
    const params = { url: value, tag };
    if (required) this.add(EngineIssue.URL_BLOCKED, params, where);
    else this.add(EngineIssue.URL_BLOCKED, params, where, 'warning');
    return false;
  }

  /** `lang` and `dir`, allowed on every element. Returns whether the value is kept. */
  private globalAttribute(name: string, value: string, tag: string, where: Where): boolean {
    const valid = name === 'lang' ? LANGUAGE_TAG_PATTERN.test(value) : DIRECTIONS.has(value);
    if (!valid && name === 'lang') this.invalid(tag, name, value, 'string', [], where);
    else if (!valid) this.invalid(tag, name, value, 'enum', [...DIRECTIONS], where);
    return valid;
  }

  /** ATTRIBUTE_INVALID; for enums the message lists the allowed values. */
  private invalid(
    tag: string,
    attribute: string,
    value: string,
    type: AttributeSpec['type'],
    values: readonly string[],
    where: Where,
  ): void {
    const params = { tag, attribute, value, type, values: values.join(', ') };
    this.add(EngineIssue.ATTRIBUTE_INVALID, params, where);
  }

  /**
   * A `style-template` value: a registered template allowed at this scope and, on a component, for its tag.
   * Otherwise a warning; the attribute stays (the players that show the view may know more templates).
   */
  private styleTemplate(name: string, tag: string, scope: StyleScope, where: Where): void {
    const template = this.options.styleTemplates?.get(name);
    const allowed =
      template?.scopes.includes(scope) === true &&
      (scope === 'document' || template.components === undefined || template.components.includes(tag));
    if (!allowed) this.add(EngineIssue.STYLE_TEMPLATE_UNKNOWN, { name, tag }, where, 'warning');
  }

  private checkValue(spec: AttributeSpec, value: string, tag: string, where: Where): void {
    let valid: boolean;
    switch (spec.type) {
      case 'string':
        valid = true;
        break;
      case 'boolean':
        valid = isBooleanValue(spec.name, value);
        break;
      case 'integer':
      case 'number': {
        const n = spec.type === 'integer' ? parseIntegerValue(value) : parseDecimalValue(value);
        valid = n !== null && !outOfRange(n, spec);
        break;
      }
      case 'enum':
        valid = (spec.values ?? []).includes(value);
        break;
      case 'id':
        if (!isSourceId(value)) this.add(EngineIssue.ID_INVALID, { id: value, tag }, where);
        return;
      case 'url':
        // Checked by the URL policy before any value check (a blocked URL is removed, not kept as invalid).
        return;
    }
    if (!valid)
      this.invalid(tag, spec.name, value, spec.type, spec.type === 'enum' ? (spec.values ?? []) : [], where);
  }

  private checkRequired(
    specs: readonly AttributeSpec[],
    attrs: Readonly<Record<string, string>>,
    tag: string,
    where: Where,
  ): void {
    for (const spec of specs) {
      if (!spec.required || spec.visibility === 'derived' || Object.hasOwn(attrs, spec.name)) continue;
      if (spec.name === 'id') this.add(EngineIssue.ID_MISSING, { tag }, where);
      else this.add(EngineIssue.ATTRIBUTE_REQUIRED, { tag, attribute: spec.name }, where);
    }
  }
}
