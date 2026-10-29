/**
 * Compile: view + answer key + metadata from an error-free analysis. Deterministic for (source, secret, salt).
 */
import {
  type AnswerKey,
  allAttributes,
  type Compilation,
  type CompileContext,
  DOC_TAG,
  type ElementNode,
  element,
  FORMAT_VERSION,
  groupMax,
  type InteractionManifest,
  isOpaqueId,
  KEY_FORMAT_VERSION,
  type KeySlot,
  type Metadata,
  type Node,
  type NormalisationProfile,
  PAGE_TAG,
  type PageMetadata,
  type ScoringGroup,
  type SlotKind,
} from '@astrolabe/core';
import type { DocRecord, InteractionRecord } from './analyse.js';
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
import { GLOBAL_ATTRIBUTES, parseDecimalValue } from './kit/attributes.js';
import { round6 } from './round.js';

export interface CompileSetup {
  readonly hmac: Hmac;
  readonly salt: string;
  readonly profile: NormalisationProfile;
  readonly slotKinds: ReadonlyMap<string, SlotKind>;
}

/** Definition bugs fail the compile loudly: they would leak answers or produce ungradeable keys. */
function definitionError(manifest: InteractionManifest, message: string): Error {
  return new Error(`Interaction definition ${manifest.tag}: ${message}`);
}

function own(attrs: Readonly<Record<string, string>>, name: string): string | undefined {
  return Object.hasOwn(attrs, name) ? attrs[name] : undefined;
}

export async function compileDocument(doc: DocRecord, setup: CompileSetup): Promise<Compilation> {
  const paths = doc.pages.map((p) => pagePath(p.sourceId));
  for (const rec of doc.interactions.values()) {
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
  const contexts = new Map<InteractionRecord, CompileContext>();
  for (const rec of doc.interactions.values()) {
    contexts.set(rec, compileContext(rec, idOf, digests, setup.profile));
  }
  const contextOf = (rec: InteractionRecord): CompileContext => contexts.get(rec) as CompileContext;

  const viewNode = (node: Node): Node => {
    if (node.type === 'text') return node;
    const rec = doc.interactions.get(node);
    if (rec === undefined) return element(node.tag, node.attrs, node.children.map(viewNode));
    const ctx = contextOf(rec);
    const view = rec.definition.toView(rec.element, ctx);
    enforceView(view, rec, ctx);
    return view;
  };
  const viewPage = (page: ElementNode, id: string): ElementNode => {
    const attrs: Record<string, string> = { id };
    for (const name of ['label', 'lang', 'dir']) {
      const value = own(page.attrs, name);
      if (value !== undefined) attrs[name] = value;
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
  const root = element(DOC_TAG, { format: String(FORMAT_VERSION), lang: doc.lang, dir: doc.dir }, children);

  const slots: Record<string, KeySlot> = {};
  const groups: ScoringGroup[] = [];
  for (const rec of doc.interactions.values()) {
    const manifest = rec.definition.manifest;
    if (!manifest.graded || manifest.scoring === null) continue;
    const ctx = contextOf(rec);
    const page = pageIds[rec.page] as string;
    const groupId = ctx.opaque();
    const ownIds = new Set([groupId, ...rec.localIds.map((l) => ctx.opaque(l))]);
    const specs = rec.definition.slots(rec.element, ctx);
    if (specs.length === 0) throw definitionError(manifest, 'slots() returned no slots for a graded element');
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
  return { view, viewHash, key, metadata: metadataOf(doc, root, pageIds, groups, viewHash) };
}

function compileContext(
  rec: InteractionRecord,
  idOf: (path: string) => string,
  digests: ReadonlyMap<string, Uint8Array>,
  profile: NormalisationProfile,
): CompileContext {
  const self = elementPath(rec.sourceId);
  const seed = seedWords(digests.get(self) as Uint8Array);
  return {
    lang: rec.lang,
    dir: rec.dir,
    profile,
    opaque(localId?: string): string {
      if (localId === undefined) return idOf(self);
      if (!rec.localIds.includes(localId)) {
        throw definitionError(rec.definition.manifest, `"${localId}" is not a local id of ${rec.sourceId}`);
      }
      return idOf(elementPath(rec.sourceId, localId));
    },
    permute<T>(items: readonly T[], options: { avoidOriginal?: boolean; salt?: string } = {}): T[] {
      const order = permutation(seed, options.salt ?? '', items.length, options.avoidOriginal ?? false);
      return order.map((i) => items[i] as T);
    },
  };
}

/**
 * The manifest is the view allow-list: `id` and `v` first, then only public and derived attributes, no private
 * children or child attributes, and no source ids.
 */
function enforceView(view: ElementNode, rec: InteractionRecord, ctx: CompileContext): void {
  const manifest = rec.definition.manifest;
  const fail = (why: string): never => {
    throw definitionError(manifest, `toView ${why}`);
  };
  if (view?.type !== 'element' || view.tag !== manifest.tag) fail(`must return a <${manifest.tag}> element`);
  const names = Object.keys(view.attrs);
  if (names[0] !== 'id' || view.attrs.id !== ctx.opaque()) fail('must write id = context.opaque() first');
  if (names[1] !== 'v' || view.attrs.v !== String(manifest.version)) {
    fail(`must write v="${manifest.version}" second`);
  }
  const specs = allAttributes(manifest);
  for (const name of names.slice(2)) {
    if (GLOBAL_ATTRIBUTES.has(name)) continue;
    const spec = specs.find((s) => s.name === name);
    if (spec === undefined || spec.visibility === 'private' || name === 'id' || name === 'v') {
      fail(`writes the attribute ${name}, which is not public or derived`);
    } else if (spec.type === 'id' && !isOpaqueId(view.attrs[name] ?? '')) {
      fail(`writes the source id ${view.attrs[name]} in ${name}`);
    }
  }
  const walk = (nodes: readonly Node[]): void => {
    for (const node of nodes) {
      if (node.type !== 'element') continue;
      const spec = manifest.children.find((c) => c.tag === node.tag);
      if (spec?.visibility === 'private') fail(`keeps the private child <${node.tag}>`);
      if (spec !== undefined) {
        for (const [name, value] of Object.entries(node.attrs)) {
          if (GLOBAL_ATTRIBUTES.has(name)) continue;
          const attr = spec.attributes.find((a) => a.name === name);
          if (attr === undefined || attr.visibility === 'private') {
            fail(`writes the attribute ${name} on <${node.tag}>, which is not public or derived`);
          } else if (attr.type === 'id' && !isOpaqueId(value)) {
            fail(`writes the source id ${value} on <${node.tag}>`);
          }
        }
      }
      walk(node.children);
    }
  };
  walk(view.children);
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
  groups: readonly ScoringGroup[],
  viewHash: string,
): Metadata {
  const maxOf = (list: readonly ScoringGroup[]): number =>
    round6(list.reduce((sum, g) => sum + groupMax(g.rule, g.points, g.slots.length), 0));
  const pages: PageMetadata[] = doc.pages.map((p, i) => {
    const onPage = groups.filter((g) => g.page === pageIds[i]);
    return {
      id: pageIds[i] as string,
      label: p.label,
      slots: onPage.reduce((n, g) => n + g.slots.length, 0),
      maxScore: maxOf(onPage),
    };
  });
  const records = [...doc.interactions.values()];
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
    slots: groups.reduce((n, g) => n + g.slots.length, 0),
    groups: groups.length,
    maxScore: maxOf(groups),
    words: countWords(root),
    extra: sortedRecord(extra),
  };
}
