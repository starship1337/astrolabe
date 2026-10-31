/**
 * createAuthoring: the editor-independent logic of the authoring kit. Pure (no DOM), so hosts, agents and tests can
 * use it in any runtime; the web components and adapters are thin layers on top.
 */
import {
  type ComponentManifest,
  createI18n,
  DOC_TAG,
  type EditorDescriptor,
  type EditorTemplate,
  type ElementNode,
  type Engine,
  element,
  type Issue,
  isElement,
  isSafeUrl,
  isSourceId,
  type MessageCatalog,
  type MessageParams,
  type Node,
  PAGE_TAG,
  STYLE_TEMPLATE_ATTRIBUTE,
  type StyleScope,
  type StyleTemplate,
  strictUrlPolicy,
  type UrlPolicy,
  type ValidationReport,
} from '@astrolabe/core';
import { engineMessages, type LocalChecker, localChecker, parseHtml } from '@astrolabe/engine';
import type { ElementEntry } from '@astrolabe/player';
import { type InspectorChange, updateElement } from './edit.js';
import { type InspectorModel, type InspectorOption, inspectorModel, styleTemplateField } from './inspect.js';
import { EDITOR_NAMESPACE, editorMessages } from './messages.js';
import {
  applyEdits,
  attributeValue,
  type Edit,
  type ElementRange,
  elementTree,
  escapeHtml,
  scanElements,
  scanRanges,
  tokenize,
  usedIds,
} from './scan.js';

export interface AuthoringOptions {
  readonly engine: Engine;
  /** One per component type authors can insert and inspect. Each tag must be registered in the engine. */
  readonly descriptors: readonly EditorDescriptor[];
  /** Player elements for `<astl-preview>`, eager or lazy. */
  readonly elements?: readonly ElementEntry[];
  /** The author's UI locale: labels, issues, template texts. */
  readonly locale: string;
  /** More or overriding catalogs (any namespace), e.g. another UI locale. */
  readonly catalogs?: readonly MessageCatalog[];
  /**
   * Style templates authors can pick (register the same ones with the engine and the player): the inspector offers
   * them per component and for the whole document, labelled from their catalogs; `<astl-preview>` renders them.
   */
  readonly styleTemplates?: readonly StyleTemplate[];
  /**
   * The engine's URL policy (`createEngine({ urlPolicy })`): the preview's player cleans with it and editors check
   * picture addresses with it before they show them. Default `isSafeUrl`.
   */
  readonly urlPolicy?: UrlPolicy;
  /**
   * Stores a picture file and returns its address (and size): the host's upload, used by the picture dialog, by
   * pictures pasted or dropped into the editor and by picture fields; also by `url` fields with `accept` (a video,
   * its captions). The address must pass `urlPolicy`. Without it, pictures and files are added by address only.
   * `signal` aborts when the author cancels or picks another file. The file's type is the browser's guess: check type
   * and size on the server, and serve SVG with `nosniff`.
   */
  readonly uploadAsset?: UploadAsset;
}

/** A stored picture, as `uploadAsset` returns it: its address, and its size in pixels when known. */
export interface UploadedAsset {
  readonly src: string;
  readonly width?: number;
  readonly height?: number;
}

export type UploadAsset = (file: File, options: { readonly signal: AbortSignal }) => Promise<UploadedAsset>;

/** A picture as the picture dialog asks for it: `alt` is `''` for a decorative picture. */
export interface PictureFields {
  readonly src: string;
  readonly alt: string;
  readonly width?: number;
  readonly height?: number;
  /** A caption makes the picture a figure. */
  readonly caption?: string;
}

/**
 * A picture's width or height as the content format takes it: a positive whole number of pixels (a safe integer),
 * from a number or its written form; anything else is no size.
 */
export function pictureSize(value: unknown): number | undefined {
  const n =
    typeof value === 'number'
      ? value
      : typeof value === 'string' && /^[1-9]\d*$/.test(value)
        ? Number(value)
        : NaN;
  return Number.isSafeInteger(n) && n > 0 ? n : undefined;
}

/**
 * The source HTML of a picture: an `<img>` that sits in text, or with a caption a `<figure>` that stands on its own.
 * Every value is read once and escaped, and only the attributes of the content format are written.
 */
export function pictureHtml(picture: PictureFields): string {
  const size = (name: string, value: unknown) => {
    const n = pictureSize(value);
    return n === undefined ? '' : ` ${name}="${n}"`;
  };
  const img =
    `<img src="${escapeHtml(String(picture.src))}" alt="${escapeHtml(String(picture.alt))}"` +
    `${size('width', picture.width)}${size('height', picture.height)}>`;
  const caption = String(picture.caption ?? '').trim();
  return caption === '' ? img : `<figure>${img}<figcaption>${escapeHtml(caption)}</figcaption></figure>`;
}

export interface OutlineComponent {
  readonly id: string | null;
  readonly tag: string;
  /** Translated type label (the tag when there is no descriptor). */
  readonly label: string;
  /** Issues located on this component or its children. */
  readonly errors: number;
  readonly warnings: number;
}

export interface OutlinePage {
  /** null for the implicit page of a document without pages. */
  readonly id: string | null;
  readonly label: string | null;
  /** Issues located on the page, its content and its components. */
  readonly errors: number;
  readonly warnings: number;
  readonly components: readonly OutlineComponent[];
}

export interface Outline {
  readonly pages: readonly OutlinePage[];
  /** Every issue of the document. */
  readonly errors: number;
  readonly warnings: number;
}

/** A playable preview, or the issues that block compiling. */
export type PreviewResult =
  | {
      readonly ok: true;
      readonly view: string;
      /** Local grading for this preview (practice policy). */
      readonly checker: LocalChecker;
      /** Warnings. */
      readonly issues: readonly Issue[];
    }
  | { readonly ok: false; readonly issues: readonly Issue[] };

export interface Authoring {
  readonly engine: Engine;
  readonly locale: string;
  readonly descriptors: readonly EditorDescriptor[];
  readonly elements: readonly ElementEntry[];
  readonly styleTemplates: readonly StyleTemplate[];
  readonly urlPolicy: UrlPolicy;
  /** The host's upload, or null: pictures are added by address only. */
  readonly uploadAsset: UploadAsset | null;
  /** The descriptor of a component tag, or null. */
  descriptor(tag: string): EditorDescriptor | null;
  /** The named starters of a component tag (`EditorDescriptor.templates`); none without a descriptor. */
  templates(tag: string): readonly EditorTemplate[];
  /** A message in the authoring locale: kit (`astl.editor`), descriptor, engine and extra catalogs. */
  t(namespace: string, key: string, params?: MessageParams): string;
  /**
   * The descriptor's template, or its named starter `templateId`, ready to insert into `source`: `{{id}}` becomes
   * `<idPrefix>-<n>` with the smallest n whose id `source` does not use, `{{t:key}}` an escaped message of the
   * manifest namespace, and other components written without an id get fresh ones too. An element of a type with a
   * `companion` and an empty attribute names the first such element of the template, else of `source`, else the one
   * `withCompanion` adds. Throws for a tag without a descriptor or an unknown starter.
   */
  instantiate(tag: string, source: string, templateId?: string): string;
  /**
   * `source` (with an inserted `tag` element) where that element, the one with the id `id` (default: the first whose
   * companion attribute names none on its page), names a companion element of its own page, as pages play one at a
   * time: the first one there, else the descriptor's `companion` template, added at the end of that page (of the
   * document, without pages). Null when nothing changes: the type has no companion, or the element names one of its
   * page already.
   */
  withCompanion(tag: string, source: string, id?: string): string | null;
  /**
   * The inspector model of one component element (source HTML), or null for elements it does not know. With the
   * whole document (`source`), fields offer what other elements hold (the words of the bank a drop takes its words
   * from); without it they show the attribute's own control.
   */
  inspect(elementHtml: string, source?: string): InspectorModel | null;
  /**
   * The document's own settings (its style template) as an inspector model for `<astl-doc>`, or null when the source
   * has no `<astl-doc>` root or there is nothing to set. Apply its changes with `update(source, change)`: the first
   * element of the source is the document, so only its start tag changes.
   */
  inspectDocument(source: string): InspectorModel | null;
  /** The element HTML with one inspector change applied; everything else stays byte-identical. */
  update(elementHtml: string, change: InspectorChange): string;
  validate(source: string): ValidationReport;
  /** An issue as a sentence in the authoring locale. */
  describe(issue: Issue): string;
  /** `source` with fresh ids on pages and components that lack one (or have an empty one). */
  assignIds(source: string): string;
  /** Pages, their components and issue counts. */
  outline(source: string): Outline;
  /** Compiles with a random per-session salt and grades locally. The source is not stored anywhere. */
  preview(source: string): Promise<PreviewResult>;
}

/** 128 random bits as hex: mixed into every preview, so preview ids never match published views. */
function sessionSalt(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return `preview-${Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')}`;
}

const TEMPLATE_ID = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;

function freshId(prefix: string, used: ReadonlySet<string>): string {
  for (let n = 1; ; n++) {
    const id = `${prefix}-${n}`;
    if (!used.has(id)) return id;
  }
}

function firstElement(nodes: readonly Node[]): ElementNode | null {
  return nodes.find((n): n is ElementNode => n.type === 'element') ?? null;
}

interface Counts {
  errors: number;
  warnings: number;
}

function count(issues: readonly Issue[], where: (issue: Issue) => boolean): Counts {
  const out = { errors: 0, warnings: 0 };
  for (const issue of issues) {
    if (!where(issue)) continue;
    if (issue.severity === 'error') out.errors++;
    else out.warnings++;
  }
  return out;
}

export function createAuthoring(options: AuthoringOptions): Authoring {
  const { engine, locale } = options;
  const registered = new Map(engine.manifests.map((m) => [m.tag, m]));
  const byTag = new Map<string, EditorDescriptor>();
  for (const descriptor of options.descriptors) {
    const tag = descriptor.manifest.tag;
    if (byTag.has(tag)) throw new TypeError(`Editor descriptor for <${tag}> is given twice`);
    if (!registered.has(tag))
      throw new TypeError(`Editor descriptor <${tag}> has no component in the engine`);
    if (!isSourceId(`${descriptor.idPrefix}-1`)) {
      throw new TypeError(
        `Editor descriptor <${tag}>: idPrefix "${descriptor.idPrefix}" does not make valid ids`,
      );
    }
    const ids = (descriptor.templates ?? []).map((template) => template.id);
    if (ids.some((id, i) => !TEMPLATE_ID.test(id) || ids.indexOf(id) !== i)) {
      throw new TypeError(`Editor descriptor <${tag}>: template ids must be distinct kebab-case names`);
    }
    byTag.set(tag, descriptor);
  }
  const styleTemplates = options.styleTemplates ?? [];
  const i18n = createI18n({
    catalogs: [
      ...editorMessages,
      ...engineMessages,
      ...options.descriptors.flatMap((d) => d.messages ?? []),
      ...styleTemplates.flatMap((template) => template.catalogs ?? []),
      ...(options.catalogs ?? []),
    ],
  });
  const t = (namespace: string, key: string, params?: MessageParams): string =>
    i18n.t(locale, namespace, key, params);
  const manifestOf = (tag: string): ComponentManifest | null =>
    byTag.get(tag)?.manifest ?? registered.get(tag) ?? null;
  const salt = sessionSalt();

  const textsFor = (manifest: ComponentManifest) => ({
    message: (key: string, fallback: string, params?: MessageParams) => {
      const message = t(manifest.messages, key, params);
      return message === key ? fallback : message;
    },
    unset: t(EDITOR_NAMESPACE, 'inspector.unset'),
    untitled: (n: number) => t(EDITOR_NAMESPACE, 'inspector.untitled', { n }),
    region: (n: number) => t(EDITOR_NAMESPACE, 'field.region', { n }),
    point: (n: number) => t(EDITOR_NAMESPACE, 'field.point', { n }),
    variant: t(EDITOR_NAMESPACE, 'inspector.variant'),
    styleTemplate: t(EDITOR_NAMESPACE, 'inspector.styleTemplate'),
    sameAsDocument: t(EDITOR_NAMESPACE, 'inspector.styleTemplate.inherit'),
  });

  /** Templates usable at `scope` (and for `tag` at the component scope), labelled in the authoring locale. */
  const templateOptions = (scope: StyleScope, tag?: string): InspectorOption[] =>
    styleTemplates
      .filter(
        (template) =>
          template.scopes.includes(scope) &&
          (tag === undefined || template.components === undefined || template.components.includes(tag)),
      )
      .map((template) => {
        const label = t(template.messages, 'label');
        return { value: template.name, label: label === 'label' ? template.name : label };
      });

  const labelOf = (tag: string): string => {
    const descriptor = byTag.get(tag);
    if (descriptor === undefined) return tag;
    const label = t(descriptor.manifest.messages, descriptor.label);
    return label === descriptor.label ? tag : label;
  };

  const outline = (source: string): Outline => {
    const { issues } = engine.validate(source);
    const components = (nodes: readonly Node[], out: OutlineComponent[] = []): OutlineComponent[] => {
      for (const node of nodes) {
        if (node.type !== 'element') continue;
        if (registered.has(node.tag)) {
          const id = Object.hasOwn(node.attrs, 'id') ? (node.attrs.id ?? null) : null;
          const counts = count(issues, (i) => id !== null && i.at.element === id);
          out.push({ id, tag: node.tag, label: labelOf(node.tag), ...counts });
        } else {
          components(node.children, out);
        }
      }
      return out;
    };
    const page = (id: string | null, label: string | null, content: readonly Node[]): OutlinePage => ({
      id,
      label,
      ...count(issues, (i) =>
        id === null ? i.at.page === null && i.at.tag !== null && i.at.tag !== DOC_TAG : i.at.page === id,
      ),
      components: components(content),
    });
    const nodes = parseHtml(source);
    const doc = nodes.find((n): n is ElementNode => isElement(n, DOC_TAG));
    const content = doc?.children ?? nodes;
    const pages: OutlinePage[] = [];
    if (content.some((n) => isElement(n, PAGE_TAG))) {
      // Loose content between pages (an error) is listed as an implicit page where it has components.
      let loose: Node[] = [];
      const flush = () => {
        const entry = page(null, null, loose);
        if (entry.components.length > 0) pages.push(entry);
        loose = [];
      };
      for (const node of content) {
        if (!isElement(node, PAGE_TAG)) {
          loose.push(node);
          continue;
        }
        flush();
        const attr = (name: string) => (Object.hasOwn(node.attrs, name) ? (node.attrs[name] ?? null) : null);
        pages.push(page(attr('id'), attr('label'), node.children));
      }
      flush();
    } else {
      pages.push(page(null, null, content));
    }
    return { pages, ...count(issues, () => true) };
  };

  /** `source` with fresh ids, none of them in `used` (which takes them), on pages and components without one. */
  function withIds(source: string, used: Set<string>): string {
    const edits: Edit[] = [];
    for (const { tag, id, range } of scanRanges(source)) {
      if (id !== null && id.trim() !== '') continue;
      if (tag !== PAGE_TAG && !registered.has(tag)) continue;
      const prefix = tag === PAGE_TAG ? 'page' : (byTag.get(tag)?.idPrefix ?? tag.replace(/^astl-/, ''));
      const fresh = freshId(isSourceId(`${prefix}-1`) ? prefix : 'item', used);
      used.add(fresh);
      const written = range.startTag.attributes.find((a) => a.name === 'id');
      const at = range.startTag.start + 1 + tag.length;
      edits.push(
        written === undefined
          ? { start: at, end: at, text: ` id="${fresh}"` }
          : { start: written.start, end: written.end, text: `id="${fresh}"` },
      );
    }
    return applyEdits(source, edits);
  }

  /**
   * `html` (to insert into `source`) where each element of a type with a `companion` whose attribute is empty names
   * one: the first of `html` (a starter brings its own), else of `source`, else the one `withCompanion` adds.
   */
  function linkCompanions(html: string, source: string, used: ReadonlySet<string>): string {
    const edits: Edit[] = [];
    for (const { tag, range } of scanRanges(html)) {
      const companion = byTag.get(tag)?.companion;
      const other = companion === undefined ? undefined : byTag.get(companion.tag);
      if (companion === undefined || other === undefined) continue;
      if (attributeValue(range.startTag, companion.attribute)) continue;
      const first = (within: string) => scanElements(within).find((e) => e.tag === companion.tag && e.id)?.id;
      const value = first(html) ?? first(source) ?? freshId(other.idPrefix, used);
      const own = html.slice(range.start, range.end);
      const text = updateElement(own, { kind: 'attribute', name: companion.attribute, value });
      edits.push({ start: range.start, end: range.end, text });
    }
    return applyEdits(html, edits);
  }

  function instantiate(tag: string, source: string, templateId?: string): string {
    const descriptor = byTag.get(tag);
    if (descriptor === undefined) throw new TypeError(`No editor descriptor for <${tag}>`);
    const named = templateId === undefined ? null : descriptor.templates?.find((x) => x.id === templateId);
    if (named === undefined)
      throw new TypeError(`Editor descriptor <${tag}> has no template "${templateId}"`);
    const used = usedIds(source);
    const id = freshId(descriptor.idPrefix, used);
    const namespace = descriptor.manifest.messages;
    const html = (named?.template ?? descriptor.template)
      .replace(/\{\{t:([^}]+)\}\}/g, (_, key: string) => escapeHtml(t(namespace, key.trim())))
      .replace(/\{\{id\}\}/g, id);
    for (const written of usedIds(html)) used.add(written);
    // A starter can hold more components (gaps and their word bank): those it writes without an id get fresh ones.
    return linkCompanions(withIds(html, used), source, used);
  }

  return {
    engine,
    locale,
    descriptors: [...byTag.values()],
    elements: options.elements ?? [],
    styleTemplates,
    urlPolicy: strictUrlPolicy(options.urlPolicy ?? isSafeUrl),
    uploadAsset: options.uploadAsset ?? null,
    descriptor: (tag) => byTag.get(tag) ?? null,
    templates: (tag) => byTag.get(tag)?.templates ?? [],
    t,
    instantiate,
    withCompanion(tag, source, id) {
      const companion = byTag.get(tag)?.companion;
      if (companion === undefined || !byTag.has(companion.tag)) return null;
      const doc = elementTree(source).find((range) => range.name === DOC_TAG);
      if (doc === undefined) return null;
      const pages = doc.children.filter((range) => range.name === PAGE_TAG);
      const elements = scanRanges(source);
      // The page an element plays on: the document without pages (or for an element on none).
      const pageOf = (range: ElementRange) =>
        pages.find((page) => page.start <= range.start && range.end <= page.end) ?? doc;
      const companionsOf = (page: ElementRange) =>
        elements.flatMap((e) =>
          e.tag === companion.tag && e.id && page.start <= e.start && e.end <= page.end ? [e.id] : [],
        );
      const named = (range: ElementRange) => attributeValue(range.startTag, companion.attribute) ?? '';
      const target = elements.find(
        (e) =>
          e.tag === tag &&
          (id === undefined ? !companionsOf(pageOf(e.range)).includes(named(e.range)) : e.id === id),
      );
      if (target === undefined) return null;
      const page = pageOf(target.range);
      const own = companionsOf(page);
      if (own.includes(named(target.range))) return null;
      const [first] = own;
      const added = first === undefined ? instantiate(companion.tag, source) : '';
      const value = first ?? scanElements(added).find((e) => e.tag === companion.tag)?.id ?? '';
      const html = source.slice(target.start, target.end);
      const at = page.endTag?.start ?? page.end;
      return applyEdits(source, [
        {
          start: target.start,
          end: target.end,
          text: updateElement(html, { kind: 'attribute', name: companion.attribute, value }),
        },
        { start: at, end: at, text: added },
      ]);
    },
    inspect(elementHtml, source) {
      const el = firstElement(parseHtml(elementHtml));
      if (el === null) return null;
      const manifest = manifestOf(el.tag);
      if (manifest === null) return null;
      const templates = templateOptions('component', el.tag);
      // Another component of the document, scanned and parsed only when a field asks for it.
      const find = (id: string): ElementNode | null => {
        if (source === undefined || id === '') return null;
        const at = scanElements(source).find((e) => e.id === id);
        return at === undefined ? null : firstElement(parseHtml(source.slice(at.start, at.end)));
      };
      return inspectorModel(el, manifest, byTag.get(el.tag) ?? null, textsFor(manifest), templates, find);
    },
    inspectDocument(source) {
      // The scanner, as `update` uses it: the document is the first start tag (and no full parse per keystroke).
      const start = tokenize(source).find((tag) => tag.type === 'start');
      if (start?.name !== DOC_TAG) return null;
      const written = attributeValue(start, STYLE_TEMPLATE_ATTRIBUTE);
      const templates = templateOptions('document');
      if (templates.length === 0 && written === null) return null;
      const root = element(DOC_TAG, written === null ? {} : { [STYLE_TEMPLATE_ATTRIBUTE]: written });
      const label = t(EDITOR_NAMESPACE, 'inspector.documentStyle');
      const unset = t(EDITOR_NAMESPACE, 'inspector.styleTemplate.default');
      return {
        tag: DOC_TAG,
        id: null,
        label: t(EDITOR_NAMESPACE, 'inspector.document'),
        icon: null,
        fields: [styleTemplateField(root, label, unset, templates)],
      };
    },
    update: updateElement,
    validate: (source) => engine.validate(source),
    describe(issue) {
      const own = t(issue.namespace, issue.code, issue.params);
      return own === issue.code ? engine.describe(issue, locale) : own;
    },
    assignIds: (source) => withIds(source, usedIds(source)),
    outline,
    async preview(source) {
      const result = await engine.compile(source, { salt });
      if (!result.ok) return { ok: false, issues: result.issues };
      return {
        ok: true,
        view: result.view,
        checker: localChecker(engine, result.key),
        issues: result.issues,
      };
    },
  };
}
