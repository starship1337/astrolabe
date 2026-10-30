/**
 * Compile: view + answer key + metadata from an error-free analysis. Deterministic for (source, secret, salt).
 */
import {
  type AnswerKey,
  type Compilation,
  type CompileContext,
  type ComponentManifest,
  DOC_TAG,
  type ElementNode,
  element,
  FORMAT_VERSION,
  groupMax,
  KEY_FORMAT_VERSION,
  type KeySlot,
  type Metadata,
  type Node,
  type NormalisationProfile,
  PAGE_ATTRIBUTES,
  PAGE_TAG,
  type PageMetadata,
  type ScoringGroup,
  type SlotKind,
  STYLE_TEMPLATE_ATTRIBUTE,
  type UrlPolicy,
} from '@astrolabe/core';
import type { ComponentRecord, DocRecord } from './analyse.js';
import { guardView } from './guard.js';
import { parseHtml, serializeHtml } from './html.js';
import {
  elementPath,
  type Hmac,
  idMessage,
  opaqueId,
  pagePath,
  permutation,
  seedWords,
  sha256Hex,
} from './ids.js';
import { parseDecimalValue } from './kit/attributes.js';
import { round6 } from './round.js';

export interface CompileSetup {
  readonly hmac: Hmac;
  readonly salt: string;
  readonly profile: NormalisationProfile;
  readonly slotKinds: ReadonlyMap<string, SlotKind>;
  /** Checks URLs that definitions write into views. */
  readonly urlPolicy: UrlPolicy;
}

/** Definition bugs fail the compile loudly: they would leak answers or produce ungradeable keys. */
function definitionError(manifest: ComponentManifest, message: string): Error {
  return new Error(`Component definition ${manifest.tag}: ${message}`);
}

function own(attrs: Readonly<Record<string, string>>, name: string): string | undefined {
  return Object.hasOwn(attrs, name) ? attrs[name] : undefined;
}

export async function compileDocument(doc: DocRecord, setup: CompileSetup): Promise<Compilation> {
  const paths = doc.pages.map((p) => pagePath(p.sourceId));
  for (const rec of doc.components.values()) {
    paths.push(elementPath(rec.sourceId));
    for (const local of rec.localIds) paths.push(elementPath(rec.sourceId, local));
  }
  const digestList = await Promise.all(paths.map((p) => setup.hmac(idMessage(setup.salt, p))));
  const digests = new Map<string, Uint8Array>();
  const ids = new Map<string, string>();
  const taken = new Set<string>();
  paths.forEach((path, i) => {
    const digest = digestList[i] as Uint8Array;
    const id = opaqueId(digest);
    // 80-bit ids practically never collide; if they do, failing beats merging two slots.
    if (taken.has(id)) throw new Error(`Opaque id collision for ${path}`);
    taken.add(id);
    digests.set(path, digest);
    ids.set(path, id);
  });
  const idOf = (path: string): string => ids.get(path) as string;

  const pageIds = doc.pages.map((p) => idOf(pagePath(p.sourceId)));
  const bySource = new Map([...doc.components.values()].map((rec) => [rec.sourceId, rec]));
  const contexts = new Map<ComponentRecord, CompileContext>();
  for (const rec of doc.components.values()) {
    contexts.set(rec, compileContext(rec, idOf, digests, setup.profile, bySource));
  }
  const contextOf = (rec: ComponentRecord): CompileContext => contexts.get(rec) as CompileContext;

  const viewNode = (node: Node): Node => {
    if (node.type === 'text') return node;
    const rec = doc.components.get(node);
    if (rec === undefined) return element(node.tag, node.attrs, node.children.map(viewNode));
    const ctx = contextOf(rec);
    const view = rec.definition.toView(rec.element, ctx);
    guardView(view, rec.element, rec.definition.manifest, { id: ctx.opaque(), urlPolicy: setup.urlPolicy });
    return view;
  };
  const viewPage = (page: ElementNode, id: string): ElementNode => {
    const attrs: Record<string, string> = { id };
    for (const name of PAGE_ATTRIBUTES) {
      const value = own(page.attrs, name);
      if (name !== 'id' && value !== undefined) attrs[name] = value;
    }
    return element(PAGE_TAG, attrs, page.children.map(viewNode));
  };
  const children = doc.explicitPages
    ? doc.root.children.map((n) => {
        const index = n.type === 'element' ? doc.pageNodes.get(n) : undefined;
        return index === undefined || n.type !== 'element'
          ? viewNode(n)
          : viewPage(n, pageIds[index] as string);
      })
    : [element(PAGE_TAG, { id: pageIds[0] as string }, doc.root.children.map(viewNode))];
  const rootAttrs: Record<string, string> = { format: String(FORMAT_VERSION), lang: doc.lang, dir: doc.dir };
  // Kept as written, also when this engine does not know it: the players that show the view may.
  const template = own(doc.root.attrs, STYLE_TEMPLATE_ATTRIBUTE);
  if (template !== undefined) rootAttrs[STYLE_TEMPLATE_ATTRIBUTE] = template;
  const root = element(DOC_TAG, rootAttrs, children);

  const slots: Record<string, KeySlot> = {};
  const groups: ScoringGroup[] = [];
  /** Slots of ungraded types (open answers): in the key for the server, in no group. */
  const open: string[] = [];
  for (const rec of doc.components.values()) {
    const manifest = rec.definition.manifest;
    // Ungraded types without slot kinds (flash cards, media) have nothing to answer.
    if (manifest.slotKinds.length === 0) continue;
    const ctx = contextOf(rec);
    const page = pageIds[rec.page] as string;
    const groupId = ctx.opaque();
    const ownIds = new Set([groupId, ...rec.localIds.map((l) => ctx.opaque(l))]);
    const specs = rec.definition.slots(rec.element, ctx);
    if (specs.length === 0 && manifest.graded) {
      throw definitionError(manifest, 'slots() returned no slots for a graded element');
    }
    const slotIds: string[] = [];
    for (const spec of specs) {
      const kind = setup.slotKinds.get(spec.kind);
      if (kind === undefined || !manifest.slotKinds.includes(spec.kind)) {
        throw definitionError(manifest, `slot kind "${spec.kind}" is not registered or not in its manifest`);
      }
      if (!kind.isKey(spec.key))
        throw definitionError(manifest, `slot ${spec.id} has an invalid ${spec.kind} key`);
      if (!ownIds.has(spec.id) || Object.hasOwn(slots, spec.id)) {
        throw definitionError(manifest, `slot id ${spec.id} must be a fresh id from context.opaque()`);
      }
      slots[spec.id] = { kind: spec.kind, group: groupId, page, key: spec.key };
      slotIds.push(spec.id);
    }
    // The manifest check makes ungraded types produce ungraded kinds only.
    if (!manifest.graded || manifest.scoring === null) {
      open.push(...slotIds);
      continue;
    }
    const mode = own(rec.element.attrs, 'scoring') ?? manifest.scoring.default;
    const rule = manifest.scoring.modes[mode];
    if (rule === undefined) throw definitionError(manifest, `unknown scoring mode ${mode}`);
    const points = parseDecimalValue(own(rec.element.attrs, 'points') ?? '1') ?? 1;
    groups.push({ id: groupId, rule, points, slots: slotIds, page });
  }

  // Unwrapping can leave nesting the HTML parser rebuilds (a list item inside a list item, once a table around it is
  // gone). Serve the tree a browser builds from the view, so the hash covers what students actually get.
  const view = serializeHtml(parseHtml(serializeHtml([root])));
  const viewHash = await sha256Hex(view);
  const key: AnswerKey = {
    format: KEY_FORMAT_VERSION,
    lang: doc.lang,
    viewHash,
    pages: pageIds,
    slots,
    groups,
  };
  return { view, viewHash, key, metadata: metadataOf(doc, root, pageIds, key, open) };
}

function compileContext(
  rec: ComponentRecord,
  idOf: (path: string) => string,
  digests: ReadonlyMap<string, Uint8Array>,
  profile: NormalisationProfile,
  bySource: ReadonlyMap<string, ComponentRecord>,
): CompileContext {
  const self = elementPath(rec.sourceId);
  const seed = seedWords(digests.get(self) as Uint8Array);
  const locals = new Set(rec.localIds);
  return {
    lang: rec.lang,
    dir: rec.dir,
    profile,
    opaque(localId?: string): string {
      if (localId === undefined) return idOf(self);
      if (!locals.has(localId)) {
        throw definitionError(rec.definition.manifest, `"${localId}" is not a local id of ${rec.sourceId}`);
      }
      return idOf(elementPath(rec.sourceId, localId));
    },
    opaqueOf(id: string, localId?: string): string {
      const other = bySource.get(id);
      if (other === undefined || (localId !== undefined && !other.localIds.includes(localId))) {
        const what = localId === undefined ? `component "${id}"` : `local id "${localId}" of "${id}"`;
        throw definitionError(rec.definition.manifest, `there is no ${what}`);
      }
      return idOf(elementPath(id, localId));
    },
    permute<T>(items: readonly T[], options: { avoidOriginal?: boolean; salt?: string } = {}): T[] {
      const order = permutation(seed, options.salt ?? '', items.length, options.avoidOriginal ?? false);
      return order.map((i) => items[i] as T);
    },
  };
}

/** Inline formatting does not separate words; every other element boundary does. */
const INLINE_TEXT: ReadonlySet<string> = new Set([
  'strong',
  'em',
  'b',
  'i',
  'u',
  's',
  'sub',
  'sup',
  'code',
  'mark',
  'span',
  'a',
]);

function countWords(root: ElementNode): number {
  const parts: string[] = [];
  const walk = (node: Node): void => {
    if (node.type === 'text') {
      parts.push(node.value);
      return;
    }
    const breaks = !INLINE_TEXT.has(node.tag);
    if (breaks) parts.push(' ');
    for (const child of node.children) walk(child);
    if (breaks) parts.push(' ');
  };
  walk(root);
  return parts
    .join('')
    .split(/\s+/u)
    .filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
}

function sortedRecord(entries: Iterable<[string, number]>): Record<string, number> {
  const map = new Map<string, number>();
  for (const [name, value] of entries) map.set(name, (map.get(name) ?? 0) + value);
  const out: Record<string, number> = {};
  for (const name of [...map.keys()].sort()) out[name] = round6(map.get(name) ?? 0);
  return out;
}

function metadataOf(
  doc: DocRecord,
  root: ElementNode,
  pageIds: readonly string[],
  key: AnswerKey,
  open: readonly string[],
): Metadata {
  const { groups, viewHash } = key;
  const slots = Object.values(key.slots);
  const maxOf = (list: readonly ScoringGroup[]): number =>
    round6(list.reduce((sum, g) => sum + groupMax(g.rule, g.points, g.slots.length), 0));
  const pages: PageMetadata[] = doc.pages.map((p, i) => ({
    id: pageIds[i] as string,
    label: p.label,
    slots: slots.filter((s) => s.page === pageIds[i]).length,
    maxScore: maxOf(groups.filter((g) => g.page === pageIds[i])),
  }));
  const records = [...doc.components.values()];
  const extra: [string, number][] = [];
  for (const rec of records) {
    const numbers = rec.definition.metadata?.(rec.element) ?? {};
    for (const [name, value] of Object.entries(numbers)) {
      if (Number.isFinite(value)) extra.push([`${rec.definition.manifest.tag}.${name}`, value]);
    }
  }
  return {
    format: FORMAT_VERSION,
    lang: doc.lang,
    dir: doc.dir,
    viewHash,
    pages,
    elements: sortedRecord(records.map((r) => [r.definition.manifest.tag, 1])),
    slots: slots.length,
    open,
    groups: groups.length,
    maxScore: maxOf(groups),
    words: countWords(root),
    extra: sortedRecord(extra),
  };
}
