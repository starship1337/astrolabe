/**
 * Compile: view + answer key + metadata from an error-free analysis. Deterministic for (source, secret, salt).
 */
import {
  type AnswerKey,
  BLOCK_TAGS,
  CHECK_FOR_ATTRIBUTE,
  CHECK_LABEL_ATTRIBUTE,
  CHECK_TAG,
  type Compilation,
  type CompileContext,
  type ComponentManifest,
  DEFAULT_DOC_KIND,
  DOC_TAG,
  type ElementNode,
  element,
  FEEDBACK_VARIANTS,
  FIGURE_TAG,
  FORMAT_VERSION,
  type GroupSpec,
  groupMax,
  isElement,
  isUngradedElement,
  itemCount,
  KEY_FORMAT_VERSION,
  type KeyHelp,
  type KeyRubric,
  type KeyScoreBand,
  type KeyScoreBands,
  type KeySlot,
  type Metadata,
  NOTE_FOR_ATTRIBUTE,
  type Node,
  type NormalisationProfile,
  PAGE_ATTRIBUTES,
  PAGE_TAG,
  PAPER_ATTRIBUTE,
  type PageMetadata,
  REFERENCE_ATTRIBUTES,
  REFERENCE_TAG,
  type ReferenceMetadata,
  RUBRIC_ATTRIBUTE,
  SCORE_BANDS_ATTRIBUTE,
  SCRATCHPAD_ATTRIBUTE,
  SCRATCHPAD_GRAPHS_ATTRIBUTE,
  type ScoringGroup,
  type SlotKind,
  STYLE_TEMPLATE_ATTRIBUTE,
  TABLE_TAG,
  TASK_TAG,
  type UrlPolicy,
} from '@astl/core';
import type {
  ComponentRecord,
  DocRecord,
  HelpRecord,
  ReferenceRecord,
  RubricRecord,
  ScoreBandRecord,
} from './analyse.js';
import { guardView } from './guard.js';
import { helpAttributes, rubricParts } from './help.js';
import { parseHtml, serializeHtml } from './html.js';
import {
  elementPath,
  type Hmac,
  idMessage,
  opaqueId,
  pagePath,
  permutation,
  referencePath,
  seedWords,
  sha256Hex,
  targetPath,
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

/**
 * The sets of an element's slots its definition gave (`groups()`, `items()`), checked: each has a fresh local id and
 * some of the slots, and every slot is in a set: in one of the items, in one or more of the groups.
 */
function slotSets(
  manifest: ComponentManifest,
  what: 'group' | 'item',
  sets: readonly GroupSpec[],
  slots: ReadonlySet<string>,
  fresh: ReadonlySet<string>,
): GroupSpec[] {
  const held = new Set<string>();
  const taken = new Set<string>();
  for (const set of sets) {
    if (!fresh.has(set.id) || taken.has(set.id)) {
      throw definitionError(manifest, `${what} id ${set.id} must be a fresh id from context.opaque(localId)`);
    }
    const some = new Set(set.slots);
    if (some.size === 0 || some.size < set.slots.length || set.slots.some((s) => !slots.has(s))) {
      throw definitionError(manifest, `${what} ${set.id} must hold some of the element's slots, each once`);
    }
    if (what === 'item' && set.slots.some((s) => held.has(s))) {
      throw definitionError(manifest, `item ${set.id} holds a slot of another item`);
    }
    taken.add(set.id);
    for (const s of some) held.add(s);
  }
  if (held.size < slots.size) {
    throw definitionError(manifest, `${what}s() must hold every slot of the element`);
  }
  return sets.map(({ id, slots: some }) => ({ id, slots: [...some] }));
}

/** A record's local ids: its children's, then the ones its definition derives (`localIds`), checked for clashes. */
function localIdsOf(rec: ComponentRecord): readonly string[] {
  const derived = rec.definition.localIds?.(rec.element) ?? [];
  const all = [...rec.localIds, ...derived];
  if (new Set(all).size !== all.length) {
    throw definitionError(rec.definition.manifest, 'localIds() returned an id twice or a child id');
  }
  return all;
}

export async function compileDocument(doc: DocRecord, setup: CompileSetup): Promise<Compilation> {
  const locals = new Map([...doc.components.values()].map((rec) => [rec, localIdsOf(rec)]));
  const localsOf = (rec: ComponentRecord): readonly string[] => locals.get(rec) ?? [];
  const paths = doc.pages.map((p) => pagePath(p.sourceId));
  for (const reference of doc.references) paths.push(referencePath(reference.sourceId));
  for (const rec of doc.components.values()) {
    paths.push(elementPath(rec.sourceId));
    for (const local of localsOf(rec)) paths.push(elementPath(rec.sourceId, local));
  }
  for (const check of doc.checks.values()) paths.push(elementPath(check.sourceId));
  for (const id of doc.seeded.values()) paths.push(elementPath(id));
  // What the margin notes are about, each once: a component has a view id, anything else gets one.
  const targets = new Map(
    [...doc.notes.values()].map((note) => [
      note.target,
      (doc.components.has(note.target) ? elementPath : targetPath)(note.id),
    ]),
  );
  for (const [target, path] of targets) if (!doc.components.has(target)) paths.push(path);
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
  // A mark's or a diagram's wobble: a number from its digest, as keyed as an opaque id, so no view holds anything made
  // of its id alone.
  const seeds = new Map(
    [...doc.seeded].map(([mark, id]) => [
      mark,
      String(seedWords(digests.get(elementPath(id)) as Uint8Array)[0]),
    ]),
  );
  const seededAttrs = (node: ElementNode): Readonly<Record<string, string>> => {
    const seed = seeds.get(node);
    return seed === undefined ? node.attrs : { ...node.attrs, seed };
  };
  /** The view attributes of an element that is no component: with the id a margin note names, or the one it names. */
  const viewAttrs = (node: ElementNode): Readonly<Record<string, string>> => {
    const attrs = seededAttrs(node);
    const target = targets.get(node);
    if (target !== undefined) return { id: idOf(target), ...attrs };
    const note = doc.notes.get(node);
    if (note === undefined) return attrs;
    return { ...attrs, [NOTE_FOR_ATTRIBUTE]: idOf(targets.get(note.target) as string) };
  };
  /** The margin notes that come right after a block, in the order they are written. */
  const beside = new Map<ElementNode, ElementNode[]>();
  for (const [node, { block }] of doc.notes) beside.set(block, [...(beside.get(block) ?? []), node]);
  /** An element with the seeds of the marks in it (a rich block's), for its definition's view. */
  const seeded = (node: ElementNode): ElementNode =>
    element(
      node.tag,
      seededAttrs(node),
      node.children.map((child) => (child.type === 'element' ? seeded(child) : child)),
    );

  const pageIds = doc.pages.map((p) => idOf(pagePath(p.sourceId)));
  const bySource = new Map([...doc.components.values()].map((rec) => [rec.sourceId, rec]));
  const contexts = new Map<ComponentRecord, CompileContext>();
  for (const rec of doc.components.values()) {
    contexts.set(rec, compileContext(rec, idOf, digests, setup.profile, bySource, localsOf));
  }
  const contextOf = (rec: ComponentRecord): CompileContext => contexts.get(rec) as CompileContext;

  /** The help by view id (of an element or a page): its content into the key, what it offers into `attrs`. */
  const help: Record<string, KeyHelp> = {};
  /** The view attributes of help whose hints cost something: their points come once the groups are known. */
  const costly: {
    readonly attrs: Record<string, string>;
    readonly id: string;
    readonly costs: readonly number[];
  }[] = [];
  const offer = (
    id: string,
    record: HelpRecord | null,
    attrs: Record<string, string>,
  ): Record<string, string> => {
    if (record === null) return attrs;
    help[id] = keyHelp(record);
    const costs = record.hints.map((h) => h.cost);
    Object.assign(
      attrs,
      helpAttributes({
        hints: costs,
        hintImportance: record.hints.map((h) => h.importance),
        explanation: record.explanation !== null,
        feedback: FEEDBACK_VARIANTS.filter((v) => Object.hasOwn(record.feedback, v)),
      }),
    );
    if (costs.some((c) => c > 0)) costly.push({ attrs, id, costs });
    return attrs;
  };
  /** The rubrics by the view id of their question: into the key, and into `attrs` what a student can compare with. */
  const rubrics: Record<string, KeyRubric> = {};
  const compare = (record: RubricRecord | null, ctx: CompileContext, attrs: Record<string, string>) => {
    if (record === null) return attrs;
    const rubric = keyRubric(record, ctx);
    rubrics[ctx.opaque()] = rubric;
    const parts = rubricParts(rubric);
    return parts.length === 0 ? attrs : { ...attrs, [RUBRIC_ATTRIBUTE]: parts.join(' ') };
  };
  /** The questions of each task's help (by its Check's opaque id), for what its hints take off. */
  const owned = new Map<string, ReadonlySet<string>>();
  /**
   * A Check element: its opaque id, its questions' opaque ids in `for`; one with nothing to check is left out. A task's
   * own Check offers the task's help, which the key holds by the Check's id with the questions it is for.
   */
  const viewCheck = (node: ElementNode): Node[] => {
    const check = doc.checks.get(node);
    if (check === undefined || check.targets.length === 0) return [];
    const id = idOf(elementPath(check.sourceId));
    const elements = check.targets.map((target) => idOf(elementPath(target)));
    const attrs: Record<string, string> = { id, [CHECK_FOR_ATTRIBUTE]: elements.join(' ') };
    for (const name of [CHECK_LABEL_ATTRIBUTE, 'lang', 'dir']) {
      const value = own(node.attrs, name);
      if (value !== undefined) attrs[name] = value;
    }
    if (check.help !== null) {
      owned.set(id, new Set(elements));
      offer(id, check.help, attrs);
      help[id] = { ...(help[id] as KeyHelp), elements };
    }
    return [element(CHECK_TAG, attrs, [])];
  };
  const viewNodes = (nodes: readonly Node[]): Node[] =>
    nodes.flatMap((node) => {
      if (node.type === 'text') return [node];
      // A note about an element is read after it, wherever it is written.
      const here = doc.notes.has(node) ? [] : node.tag === CHECK_TAG ? viewCheck(node) : [viewNode(node)];
      return [...here, ...(beside.get(node) ?? []).map(viewNode)];
    });
  const viewNode = (node: Node): Node => {
    if (node.type === 'text') return node;
    const rec = doc.components.get(node);
    // A task's own Check is a Check element at its end, as one written there would be.
    if (rec === undefined && node.tag === TASK_TAG)
      return element(node.tag, viewAttrs(node), [...viewNodes(node.children), ...viewCheck(node)]);
    if (rec === undefined) return element(node.tag, viewAttrs(node), viewNodes(node.children));
    const ctx = contextOf(rec);
    const source = seeds.size === 0 ? rec.element : seeded(rec.element);
    const view = rec.definition.toView(source, ctx);
    guardView(view, source, rec.definition.manifest, { id: ctx.opaque(), urlPolicy: setup.urlPolicy });
    return { ...view, attrs: compare(rec.rubric, ctx, offer(ctx.opaque(), rec.help, { ...view.attrs })) };
  };
  /** The view attributes of a page or a reference sheet, of those in `allowed`. */
  const pageAttrs = (page: ElementNode, allowed: readonly string[], id: string): Record<string, string> => {
    const attrs: Record<string, string> = { id };
    for (const name of allowed) {
      const value = own(page.attrs, name);
      if (name !== 'id' && name !== PAPER_ATTRIBUTE && value !== undefined) attrs[name] = value;
    }
    // The page's own paper, else its document's; plain is the default, which a view never writes.
    const paper = own(page.attrs, PAPER_ATTRIBUTE) ?? doc.paper;
    if (paper !== 'plain') attrs[PAPER_ATTRIBUTE] = paper;
    return attrs;
  };
  /** The advice by score, into the key by the view id of its page, and only that there is some into the view. */
  const pageBands: Record<string, readonly KeyScoreBand[]> = {};
  const viewPage = (page: ElementNode, index: number): ElementNode => {
    const id = pageIds[index] as string;
    const attrs = pageAttrs(page, PAGE_ATTRIBUTES, id);
    const bands = doc.pages[index]?.scoreBands ?? [];
    if (bands.length > 0) {
      attrs[SCORE_BANDS_ATTRIBUTE] = '';
      pageBands[id] = bands.map(keyScoreBand);
    }
    const children = viewNodes(page.children);
    return element(PAGE_TAG, offer(id, doc.pages[index]?.help ?? null, attrs), children);
  };
  const viewReference = ({ sourceId, node }: ReferenceRecord): ElementNode =>
    element(
      REFERENCE_TAG,
      pageAttrs(node, REFERENCE_ATTRIBUTES, idOf(referencePath(sourceId))),
      viewNodes(node.children),
    );
  const children = doc.explicitPages
    ? doc.root.children.flatMap((n) => {
        const index = n.type === 'element' ? doc.pageNodes.get(n) : undefined;
        return index === undefined || n.type !== 'element' ? viewNodes([n]) : [viewPage(n, index)];
      })
    : [
        viewPage(
          element(PAGE_TAG, doc.pageStyle === null ? {} : { style: doc.pageStyle }, doc.root.children),
          0,
        ),
      ];
  const rootAttrs: Record<string, string> = { format: String(FORMAT_VERSION), lang: doc.lang, dir: doc.dir };
  const style = own(doc.root.attrs, 'style');
  if (style !== undefined) rootAttrs.style = style;
  // Kept as written, also when this engine does not know it: the players that show the view may.
  const template = own(doc.root.attrs, STYLE_TEMPLATE_ATTRIBUTE);
  if (template !== undefined) rootAttrs[STYLE_TEMPLATE_ATTRIBUTE] = template;
  // Only a kind other than the default: the views (and their hashes) of every exercise stay as they were.
  if (doc.kind !== DEFAULT_DOC_KIND) rootAttrs.kind = doc.kind;
  // So of the scratchpads: the analysis kept what is not the default.
  for (const name of [SCRATCHPAD_ATTRIBUTE, SCRATCHPAD_GRAPHS_ATTRIBUTE]) {
    const value = own(doc.root.attrs, name);
    if (value !== undefined) rootAttrs[name] = value;
  }
  if (doc.scoreBands.length > 0) rootAttrs[SCORE_BANDS_ATTRIBUTE] = '';
  const scoreBands: KeyScoreBands = {
    ...(doc.scoreBands.length === 0 ? {} : { document: doc.scoreBands.map(keyScoreBand) }),
    ...(Object.keys(pageBands).length === 0 ? {} : { pages: pageBands }),
  };
  // The sheets come last: whoever reads the pages alone finds them where they always were.
  const root = element(DOC_TAG, rootAttrs, [...children, ...doc.references.map(viewReference)]);

  const slots: Record<string, KeySlot> = {};
  const groups: ScoringGroup[] = [];
  /** Slots of ungraded types and elements (open answers, opinions): in the key for the server, in no group. */
  const open: string[] = [];
  for (const rec of doc.components.values()) {
    const manifest = rec.definition.manifest;
    // Ungraded types without slot kinds (flash cards, media) have nothing to answer; an example is answered already.
    if (manifest.slotKinds.length === 0 || rec.definition.example?.(rec.element)) continue;
    const ctx = contextOf(rec);
    const page = pageIds[rec.page] as string;
    const groupId = ctx.opaque();
    const ownIds = new Set([groupId, ...localsOf(rec).map((l) => ctx.opaque(l))]);
    const specs = rec.definition.slots(rec.element, ctx);
    const ungraded =
      !manifest.graded || manifest.scoring === null || isUngradedElement(manifest, rec.element.attrs);
    if (specs.length === 0 && !ungraded) {
      throw definitionError(manifest, 'slots() returned no slots for a graded element');
    }
    const slotIds: string[] = [];
    for (const spec of specs) {
      const kind = setup.slotKinds.get(spec.kind);
      if (kind === undefined || !manifest.slotKinds.includes(spec.kind)) {
        throw definitionError(manifest, `slot kind "${spec.kind}" is not registered or not in its manifest`);
      }
      // A type that lists both (a choice that may ask for an opinion) gives each element the kinds of its grading.
      if ((kind.graded === false) !== ungraded) {
        throw definitionError(
          manifest,
          `slot ${spec.id} is of the ${ungraded ? 'graded' : 'ungraded'} kind "${spec.kind}" in a${ungraded ? 'n un' : ' '}graded element`,
        );
      }
      if (!kind.isKey(spec.key))
        throw definitionError(manifest, `slot ${spec.id} has an invalid ${spec.kind} key`);
      if (!ownIds.has(spec.id) || Object.hasOwn(slots, spec.id)) {
        throw definitionError(manifest, `slot id ${spec.id} must be a fresh id from context.opaque()`);
      }
      slots[spec.id] = { kind: spec.kind, group: groupId, page, key: spec.key };
      slotIds.push(spec.id);
    }
    if (ungraded) {
      open.push(...slotIds);
      continue;
    }
    const mode = own(rec.element.attrs, 'scoring') ?? manifest.scoring.default;
    const rule = manifest.scoring.modes[mode];
    if (rule === undefined) throw definitionError(manifest, `unknown scoring mode ${mode}`);
    const points = parseDecimalValue(own(rec.element.attrs, 'points') ?? '1') ?? 1;
    const parts = rec.definition.groups?.(rec.element, ctx) ?? null;
    const mine = new Set(slotIds);
    const fresh = new Set([...ownIds].filter((id) => id !== groupId && !mine.has(id)));
    if (parts !== null) {
      for (const { id, slots: some } of slotSets(manifest, 'group', parts, mine, fresh))
        groups.push({ id, rule, points, slots: some, page });
      continue;
    }
    const group = { id: groupId, rule, points, slots: slotIds, page };
    const items = rule === 'all-correct' ? null : (rec.definition.items?.(rec.element, ctx) ?? null);
    groups.push(items === null ? group : { ...group, items: slotSets(manifest, 'item', items, mine, fresh) });
  }

  // What each costly hint takes off in points (`hint-points`, a view attribute of HELP_ATTRIBUTES): its cost times the
  // points of its interaction, or of the questions of its page or task, which each lose that share.
  const pointsOf = (id: string): number =>
    groups
      .filter((g) => {
        const element = slots[g.slots[0] ?? '']?.group;
        return (
          g.page === id || element === id || (element !== undefined && (owned.get(id)?.has(element) ?? false))
        );
      })
      .reduce((sum, g) => sum + groupMax(g.rule, g.points, itemCount(g)), 0);
  for (const { attrs, id, costs } of costly) {
    const points = pointsOf(id);
    attrs['hint-points'] = costs.map((c) => round6(c * points)).join(' ');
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
    // Only with help, so the keys of sources without any stay as they were.
    ...(Object.keys(help).length === 0 ? {} : { help }),
    ...(Object.keys(rubrics).length === 0 ? {} : { rubrics }),
    ...(Object.keys(scoreBands).length === 0 ? {} : { scoreBands }),
  };
  const references = doc.references.map(({ sourceId, label }) => ({
    id: idOf(referencePath(sourceId)),
    label,
  }));
  return { view, viewHash, key, metadata: metadataOf(doc, children, pageIds, references, key, open) };
}

const isBlock = (node: Node): boolean =>
  isElement(node) && (BLOCK_TAGS.has(node.tag) || node.tag === FIGURE_TAG || node.tag === TABLE_TAG);

/**
 * The HTML of help content as a browser rebuilds it, like the view's (see the end of `compileDocument`). Blocks lose
 * the white space around them: how a source is laid out (or an editor writes it) does not change the key.
 */
const helpHtml = (content: readonly Node[]): string => {
  const blocks = content.some(isBlock);
  const kept = blocks ? content.filter((n) => isElement(n) || n.value.trim() !== '') : content;
  return serializeHtml(parseHtml(serializeHtml(kept)));
};

function keyHelp(record: HelpRecord): KeyHelp {
  const feedback: Record<string, string> = {};
  for (const variant of FEEDBACK_VARIANTS) {
    const content = record.feedback[variant];
    if (content !== undefined) feedback[variant] = helpHtml(content);
  }
  return {
    hints: record.hints.map((h) => ({ html: helpHtml(h.content), cost: h.cost })),
    explanation: record.explanation === null ? null : helpHtml(record.explanation),
    feedback,
  };
}

const keyScoreBand = ({ min, max, content }: ScoreBandRecord): KeyScoreBand => ({
  min,
  max,
  html: helpHtml(content),
});

const keyRubric = (record: RubricRecord, ctx: CompileContext): KeyRubric => ({
  points: record.points,
  criteria: record.criteria.map(({ id, content, points }) => ({
    id: ctx.opaque(id),
    html: helpHtml(content),
    points,
  })),
  modelAnswer: record.modelAnswer,
  graderNote: record.graderNote,
});

function compileContext(
  rec: ComponentRecord,
  idOf: (path: string) => string,
  digests: ReadonlyMap<string, Uint8Array>,
  profile: NormalisationProfile,
  bySource: ReadonlyMap<string, ComponentRecord>,
  localsOf: (rec: ComponentRecord) => readonly string[],
): CompileContext {
  const self = elementPath(rec.sourceId);
  const seed = seedWords(digests.get(self) as Uint8Array);
  const locals = new Set(localsOf(rec));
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
      if (other === undefined || (localId !== undefined && !localsOf(other).includes(localId))) {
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

function countWords(nodes: readonly Node[]): number {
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
  for (const node of nodes) walk(node);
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
  /** What the view holds before the reference sheets. */
  pageNodes: readonly Node[],
  pageIds: readonly string[],
  references: readonly ReferenceMetadata[],
  key: AnswerKey,
  open: readonly string[],
): Metadata {
  const { groups, viewHash } = key;
  const slots = Object.values(key.slots);
  // What a person may give each open answer: its rubric's points, at the question's first slot.
  const openPoints = Object.fromEntries(
    Object.entries(key.rubrics ?? {}).flatMap(([question, { points }]) => {
      const slot = open.find((id) => key.slots[id]?.group === question);
      return points > 0 && slot !== undefined ? [[slot, points]] : [];
    }),
  );
  const maxOf = (list: readonly ScoringGroup[]): number =>
    round6(list.reduce((sum, g) => sum + groupMax(g.rule, g.points, itemCount(g)), 0));
  const pages: PageMetadata[] = doc.pages.map((p, i) => ({
    id: pageIds[i] as string,
    label: p.label,
    slots: slots.filter((s) => s.page === pageIds[i]).length,
    maxScore: maxOf(groups.filter((g) => g.page === pageIds[i])),
  }));
  // A reference sheet counts in nothing but `references`.
  const records = [...doc.components.values()].filter((rec) => rec.page >= 0);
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
    ...(doc.kind === DEFAULT_DOC_KIND ? {} : { kind: doc.kind }),
    viewHash,
    pages,
    ...(references.length === 0 ? {} : { references }),
    elements: sortedRecord(records.map((r) => [r.definition.manifest.tag, 1])),
    slots: slots.length,
    open,
    ...(Object.keys(openPoints).length === 0
      ? {}
      : {
          openPoints: {
            total: round6(Object.values(openPoints).reduce((sum, points) => sum + points, 0)),
            slots: openPoints,
          },
        }),
    groups: groups.length,
    maxScore: maxOf(groups),
    words: countWords(pageNodes),
    extra: sortedRecord(extra),
  };
}
