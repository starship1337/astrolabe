/**
 * createAuthoring: the editor-independent logic of the authoring kit. Pure (no DOM), so hosts, agents and tests can
 * use it in any runtime; the web components and adapters are thin layers on top.
 */
import {
  createI18n,
  DOC_TAG,
  type EditorDescriptor,
  type ElementNode,
  type Engine,
  type InteractionManifest,
  type Issue,
  isElement,
  isSourceId,
  type MessageCatalog,
  type MessageParams,
  type Node,
  PAGE_TAG,
  type ValidationReport,
} from '@astrolabe/core';
import { engineMessages, type LocalChecker, localChecker, parseHtml } from '@astrolabe/engine';
import type { ElementRegistration } from '@astrolabe/player';
import { type InspectorChange, updateElement } from './edit.js';
import { type InspectorModel, inspectorModel } from './inspect.js';
import { EDITOR_NAMESPACE, editorMessages } from './messages.js';
import { applyEdits, type Edit, escapeHtml, scanRanges, usedIds } from './scan.js';

export interface AuthoringOptions {
  readonly engine: Engine;
  /** One per interaction type authors can insert and inspect. Each tag must be registered in the engine. */
  readonly descriptors: readonly EditorDescriptor[];
  /** Player elements for `<astl-preview>`. */
  readonly elements?: readonly ElementRegistration[];
  /** The author's UI locale: labels, issues, template texts. */
  readonly locale: string;
  /** More or overriding catalogs (any namespace), e.g. another UI locale. */
  readonly catalogs?: readonly MessageCatalog[];
}

export interface OutlineInteraction {
  readonly id: string | null;
  readonly tag: string;
  /** Translated type label (the tag when there is no descriptor). */
  readonly label: string;
  /** Issues located on this interaction or its children. */
  readonly errors: number;
  readonly warnings: number;
}

export interface OutlinePage {
  /** null for the implicit page of a document without pages. */
  readonly id: string | null;
  readonly label: string | null;
  /** Issues located on the page, its content and its interactions. */
  readonly errors: number;
  readonly warnings: number;
  readonly interactions: readonly OutlineInteraction[];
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
  readonly elements: readonly ElementRegistration[];
  /** The descriptor of an interaction tag, or null. */
  descriptor(tag: string): EditorDescriptor | null;
  /** A message in the authoring locale: kit (`astl.editor`), descriptor, engine and extra catalogs. */
  t(namespace: string, key: string, params?: MessageParams): string;
  /**
   * The descriptor's template, ready to insert into `source`: `{{id}}` becomes `<idPrefix>-<n>` with the smallest n
   * whose id `source` does not use, `{{t:key}}` an escaped message of the manifest namespace. Throws for a tag
   * without a descriptor.
   */
  instantiate(tag: string, source: string): string;
  /** The inspector model of one interaction element (source HTML), or null for elements it does not know. */
  inspect(elementHtml: string): InspectorModel | null;
  /** The element HTML with one inspector change applied; everything else stays byte-identical. */
  update(elementHtml: string, change: InspectorChange): string;
  validate(source: string): ValidationReport;
  /** An issue as a sentence in the authoring locale. */
  describe(issue: Issue): string;
  /** `source` with fresh ids on pages and interactions that lack one (or have an empty one). */
  assignIds(source: string): string;
  /** Pages, their interactions and issue counts. */
  outline(source: string): Outline;
  /** Compiles with a random per-session salt and grades locally. The source is not stored anywhere. */
  preview(source: string): Promise<PreviewResult>;
}

/** 128 random bits as hex: mixed into every preview, so preview ids never match published views. */
function sessionSalt(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return `preview-${Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')}`;
}

function freshId(prefix: string, used: Set<string>): string {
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
      throw new TypeError(`Editor descriptor <${tag}> has no interaction in the engine`);
    if (!isSourceId(`${descriptor.idPrefix}-1`)) {
      throw new TypeError(
        `Editor descriptor <${tag}>: idPrefix "${descriptor.idPrefix}" does not make valid ids`,
      );
    }
    byTag.set(tag, descriptor);
  }
  const i18n = createI18n({
    catalogs: [
      ...editorMessages,
      ...engineMessages,
      ...options.descriptors.flatMap((d) => d.messages ?? []),
      ...(options.catalogs ?? []),
    ],
  });
  const t = (namespace: string, key: string, params?: MessageParams): string =>
    i18n.t(locale, namespace, key, params);
  const manifestOf = (tag: string): InteractionManifest | null =>
    byTag.get(tag)?.manifest ?? registered.get(tag) ?? null;
  const salt = sessionSalt();

  const textsFor = (manifest: InteractionManifest) => ({
    message: (key: string, fallback: string) => {
      const message = t(manifest.messages, key);
      return message === key ? fallback : message;
    },
    unset: t(EDITOR_NAMESPACE, 'inspector.unset'),
    untitled: (n: number) => t(EDITOR_NAMESPACE, 'inspector.untitled', { n }),
  });

  const labelOf = (tag: string): string => {
    const descriptor = byTag.get(tag);
    if (descriptor === undefined) return tag;
    const label = t(descriptor.manifest.messages, descriptor.label);
    return label === descriptor.label ? tag : label;
  };

  const outline = (source: string): Outline => {
    const { issues } = engine.validate(source);
    const interactions = (nodes: readonly Node[], out: OutlineInteraction[] = []): OutlineInteraction[] => {
      for (const node of nodes) {
        if (node.type !== 'element') continue;
        if (registered.has(node.tag)) {
          const id = Object.hasOwn(node.attrs, 'id') ? (node.attrs.id ?? null) : null;
          const counts = count(issues, (i) => id !== null && i.at.element === id);
          out.push({ id, tag: node.tag, label: labelOf(node.tag), ...counts });
        } else {
          interactions(node.children, out);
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
      interactions: interactions(content),
    });
    const nodes = parseHtml(source);
    const doc = nodes.find((n): n is ElementNode => isElement(n, DOC_TAG));
    const content = doc?.children ?? nodes;
    const pages: OutlinePage[] = [];
    if (content.some((n) => isElement(n, PAGE_TAG))) {
      // Loose content between pages (an error) is listed as an implicit page where it has interactions.
      let loose: Node[] = [];
      const flush = () => {
        const entry = page(null, null, loose);
        if (entry.interactions.length > 0) pages.push(entry);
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

  return {
    engine,
    locale,
    descriptors: [...byTag.values()],
    elements: options.elements ?? [],
    descriptor: (tag) => byTag.get(tag) ?? null,
    t,
    instantiate(tag, source) {
      const descriptor = byTag.get(tag);
      if (descriptor === undefined) throw new TypeError(`No editor descriptor for <${tag}>`);
      const id = freshId(descriptor.idPrefix, usedIds(source));
      const namespace = descriptor.manifest.messages;
      return descriptor.template
        .replace(/\{\{t:([^}]+)\}\}/g, (_, key: string) => escapeHtml(t(namespace, key.trim())))
        .replace(/\{\{id\}\}/g, id);
    },
    inspect(elementHtml) {
      const el = firstElement(parseHtml(elementHtml));
      if (el === null) return null;
      const manifest = manifestOf(el.tag);
      if (manifest === null) return null;
      return inspectorModel(el, manifest, byTag.get(el.tag) ?? null, textsFor(manifest));
    },
    update: updateElement,
    validate: (source) => engine.validate(source),
    describe(issue) {
      const own = t(issue.namespace, issue.code, issue.params);
      return own === issue.code ? engine.describe(issue, locale) : own;
    },
    assignIds(source) {
      const used = usedIds(source);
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
    },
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
