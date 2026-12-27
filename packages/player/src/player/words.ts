/**
 * Fields in running text and the text glued to them, in a module of its own: the player loads it with a view that has
 * components, and it changes only lines that hold a field (`display: 'inline'`).
 *
 * Chromium breaks a line before and after any box in it (a field's control, the hint's "?"), and the word joiner the
 * built-in fields put after themselves does not stop it next to a box: a field inside a word broke the word ("bia /
 * [ł]e"), and a "?" after a field could go on alone to the next line (in a table's cell, out of the cell). So each
 * field in a line of text goes into a word (`astl-word`) that never breaks around its boxes: the field, the letters and
 * punctuation glued to it up to the spaces around, the other fields among them, and the "?" the help module puts at the
 * end of the word. Formatting the word crosses is split there (a copy of it holds the part inside the word). A run of
 * letters inside the word (`astl-word-run`) still breaks, as a long word does, when the word is wider than its whole
 * line, but never right before a box: Chromium takes a break before a box from the letter before it, so the letters
 * next to a box stay out of the runs.
 *
 * A word cuts no box an author drew (a speech bubble, a label: `EDGES`), as the cut would show: two boxes for one. It
 * stays inside a box that holds all of it. One that holds only a part of it goes in whole, with what in it is no part
 * of the word in a run, which breaks as the line does; a box with lines of its own (`OWN_LINES`) is as wide as they
 * ask, so the word ends at its edge instead, as at a picture's.
 *
 * Where letters follow a field in its word ("bia[ł]e"), or punctuation closes the word after it ("wielbłą[d].",
 * "[pole]),"), the word gets a span at its end for each of its fields, in their order (`astl-word-end`, the field's
 * `wordEnd`), after that punctuation: a field draws its verdict and its solution there, not inside the word, and the
 * help module puts its "?" after it, so the full stop stays right after the word, as before a footnote's mark.
 *
 * Only the mounted copy changes: the view, the answers and what an editor saves stay as they are.
 */
import { type ComponentManifest, INLINE_TAGS, PICTURE_TAGS } from '@astl/core';
import { css } from 'lit';

/** Formatting a word may cross: the format's inline elements but a line break and a picture. */
const FORMATS: ReadonlySet<string> = new Set(
  [...INLINE_TAGS].filter((tag) => tag !== 'br' && !PICTURE_TAGS.has(tag)),
);

/** White space a line may break at; the no-break spaces glue as letters do. */
const BREAK = /(?![   ])[\s​]/u;

/** What words are made of, with their fields: letters, their marks and digits. */
const LETTER = /[\p{L}\p{M}\p{N}]/u;

/** Inside a word between two of its letters (or fields): an apostrophe or a hyphen ("rock'n'roll", "biało-[gap]y"). */
const JOINER = /['’‐-]/u;

/** The styles that show at a cut through an element: room around it, edges, corners, a shadow, lines of its own. */
const EDGES = /(?:^|; )(?:display: (?:inline-)?block|float|margin|padding|border|box-shadow)/;

/** The styles of a box with lines of its own: the line around has it whole, or not at all. */
const OWN_LINES = /(?:^|; )(?:display: (?:inline-)?block|float)/;

const WORD = 'astl-word';
const RUN = 'astl-word-run';
const END = 'astl-word-end';

type Point = readonly [node: Node, offset: number];

/** One letter of the text in a word, or a box in it: a field, or the end of a word. */
type Atom =
  | { readonly text: Text; readonly from: number; readonly to: number; readonly char: string }
  | { readonly box: Element };

const looks = (node: Node, styles: RegExp): boolean =>
  node.nodeType === Node.ELEMENT_NODE && styles.test((node as Element).getAttribute('style') ?? '');

/** Formatting, whose content flows on in the line; the word's own spans are boxes. */
function isFormat(node: Node | null): node is Element {
  return (
    node !== null &&
    node.nodeType === Node.ELEMENT_NODE &&
    FORMATS.has((node as Element).localName) &&
    !(node as Element).className.startsWith(WORD)
  );
}

const pointBefore = (node: Node): Point => [
  node.parentNode as Node,
  Array.prototype.indexOf.call(node.parentNode?.childNodes ?? [], node),
];
const pointAfter = (node: Node): Point => {
  const [parent, index] = pointBefore(node);
  return [parent, index + 1];
};

/** The node before `node` in reading order, inside `line`: formatting is entered and left, nothing else is. */
function previous(node: Node, line: Node): Node | null {
  for (let at: Node | null = node; at !== null && at !== line; at = at.parentNode) {
    let before = at.previousSibling;
    if (before === null) continue;
    while (isFormat(before) && before.lastChild !== null) before = before.lastChild;
    return before;
  }
  return null;
}

/** The node after `node` in reading order, inside `line`. */
function next(node: Node, line: Node): Node | null {
  for (let at: Node | null = node; at !== null && at !== line; at = at.parentNode) {
    let after = at.nextSibling;
    if (after === null) continue;
    while (isFormat(after) && after.firstChild !== null) after = after.firstChild;
    return after;
  }
  return null;
}

/**
 * Where the word of `field` starts (`back`) or ends: at the white space nearest to it in its line, or at a box that is
 * no field (a picture, a line break, another element). Fields and empty formatting on the way join it.
 */
function edge(field: Element, line: Node, isField: (el: Element) => boolean, back: boolean): Point {
  let point = back ? pointBefore(field) : pointAfter(field);
  for (let node = back ? previous(field, line) : next(field, line); node !== null; ) {
    if (node.nodeType === Node.TEXT_NODE) {
      const text = (node as Text).data;
      let i = back ? text.length : 0;
      while (back ? i > 0 && !BREAK.test(text.charAt(i - 1)) : i < text.length && !BREAK.test(text.charAt(i)))
        i += back ? -1 : 1;
      if (back ? i > 0 : i < text.length) return i === (back ? text.length : 0) ? point : [node, i];
      point = [node, back ? 0 : text.length];
    } else if (node.nodeType === Node.ELEMENT_NODE) {
      if (!isField(node as Element) && !isFormat(node)) return point;
      point = back ? pointBefore(node) : pointAfter(node);
    }
    node = back ? previous(node, line) : next(node, line);
  }
  return point;
}

/**
 * A word's start at the very beginning of formatting (or its end at the very end) moves out of it, so the word takes
 * the element itself and no empty copy of it stays behind; but not out of a box that holds the word's `other` end too.
 */
function outward(point: Point, other: Point, line: Node, back: boolean): Point {
  let [node, offset] = point;
  for (;;) {
    const length = node.nodeType === Node.TEXT_NODE ? (node as Text).length : node.childNodes.length;
    const atEdge = back ? offset === 0 : offset === length;
    if (!atEdge || node === line || (node.nodeType !== Node.TEXT_NODE && !isFormat(node)))
      return [node, offset];
    if (looks(node, EDGES) && node.contains(other[0])) return [node, offset];
    [node, offset] = back ? pointBefore(node) : pointAfter(node);
  }
}

/** The ends of the word of `field`, moved off the boxes it would cut, each of which holds one of them (see above). */
function uncut(ends: [start: Point, end: Point], field: Element, line: Node): void {
  for (const at of [0, 1] as const) {
    const back = at === 0;
    const other = back ? 1 : 0;
    for (let box: Node = ends[at][0]; box !== line; box = box.parentNode as Node) {
      if (!looks(box, EDGES) || box.contains(ends[other][0])) continue;
      if (!looks(box, OWN_LINES)) {
        const rest = field.ownerDocument.createRange();
        rest.selectNodeContents(box);
        if (back) rest.setEnd(...ends[at]);
        else rest.setStart(...ends[at]);
        const run = field.ownerDocument.createElement('span');
        run.className = RUN;
        run.append(rest.extractContents());
        rest.insertNode(run);
        ends[at] = back ? pointBefore(box) : pointAfter(box);
      } else if (box.contains(field)) ends[other] = [box, back ? box.childNodes.length : 0];
      else ends[at] = back ? pointAfter(box) : pointBefore(box);
    }
  }
}

/** The word's letters and boxes in reading order, formatting entered, what is no part of it left out (`uncut`). */
function atoms(parent: Node, out: Atom[] = []): Atom[] {
  for (const child of parent.childNodes) {
    if (child.nodeType === Node.TEXT_NODE) {
      const text = child as Text;
      let from = 0;
      for (const char of text.data) {
        out.push({ text, from, to: from + char.length, char });
        from += char.length;
      }
    } else if (isFormat(child)) atoms(child, out);
    else if (child.nodeType === Node.ELEMENT_NODE && (child as Element).className !== RUN)
      out.push({ box: child as Element });
  }
  return out;
}

/** Puts `spans` right after `atom`, out of formatting that ends there: the drawing takes no author's bold or colour. */
function placeAfter(atom: Atom, spans: readonly HTMLElement[], word: Element): void {
  let parent: Node;
  let before: Node | null;
  if ('box' in atom) {
    parent = atom.box.parentNode as Node;
    before = atom.box.nextSibling;
  } else {
    parent = atom.text.parentNode as Node;
    before = atom.to < atom.text.length ? atom.text.splitText(atom.to) : atom.text.nextSibling;
  }
  while (before === null && parent !== word && isFormat(parent)) {
    before = parent.nextSibling;
    parent = parent.parentNode as Node;
  }
  for (const span of spans) parent.insertBefore(span, before);
}

/**
 * Inside one word: an end for each field of a part of it where letters follow a field (`ends`), then the runs of
 * letters that may break, every letter but one right before a box (a break right after a box takes the word's own
 * nowrap, whatever the letter after it says).
 */
function arrange(
  word: HTMLElement,
  isField: (el: Element) => boolean,
  ends: Map<Element, HTMLElement>,
): void {
  const doc = word.ownerDocument;
  const list = atoms(word);
  const letter = (atom: Atom | undefined) =>
    atom !== undefined && ('box' in atom ? isField(atom.box) : LETTER.test(atom.char));
  // The parts of the word made of letters and fields, as index ranges; from the last, so a split keeps the others'.
  const parts: [number, number][] = [];
  for (let i = 0; i < list.length; i++) {
    const atom = list[i] as Atom;
    const joins = !('box' in atom) && JOINER.test(atom.char) && letter(list[i - 1]) && letter(list[i + 1]);
    if (!letter(atom) && !joins) continue;
    const last = parts.at(-1);
    if (last !== undefined && last[1] === i - 1) last[1] = i;
    else parts.push([i, i]);
  }
  const last = parts.at(-1)?.[1] ?? -1;
  for (const [from, to] of parts.reverse()) {
    const inPart = list.slice(from, to + 1);
    const fields = inPart.flatMap((atom) => ('box' in atom && isField(atom.box) ? [atom.box] : []));
    const first = inPart.findIndex((atom) => 'box' in atom);
    if (first < 0) continue;
    // What closes the word after its last part, punctuation glued to it (a full stop, a comma, a closing bracket or
    // quote), stays with the letters: the end goes after it, as a footnote's mark does.
    const closing = to === last && to < list.length - 1;
    if (!closing && !inPart.slice(first).some((atom) => !('box' in atom) && LETTER.test(atom.char))) continue;
    const spans = fields.map((field) => {
      const span = doc.createElement('span');
      span.className = END;
      ends.set(field, span);
      return span;
    });
    placeAfter((closing ? list.at(-1) : inPart.at(-1)) as Atom, spans, word);
  }
  // The runs: per text, its letters but those kept with a box: the one right before it, and punctuation next to a kept
  // one with the letter beside it ("ie." before the word's end, "(o" before a field), as a break there would leave
  // a full stop or a bracket alone on a line, or on the next one with a verdict. Only a text's last ones can be kept.
  const fresh = atoms(word);
  const kept: boolean[] = [];
  for (let i = fresh.length - 1; i >= 0; i--) {
    const atom = fresh[i] as Atom;
    const after = fresh[i + 1];
    if ('box' in atom || after === undefined) kept[i] = false;
    else if ('box' in after) kept[i] = true;
    else kept[i] = kept[i + 1] === true && (!LETTER.test(atom.char) || !LETTER.test(after.char));
  }
  const runs = new Map<Text, [number, number]>();
  for (let i = 0; i < fresh.length; i++) {
    const atom = fresh[i] as Atom;
    if ('box' in atom || kept[i] === true) continue;
    const run = runs.get(atom.text);
    if (run === undefined) runs.set(atom.text, [atom.from, atom.to]);
    else run[1] = atom.to;
  }
  for (const [text, [from, to]] of runs) {
    const middle = from > 0 ? text.splitText(from) : text;
    if (to - from < middle.length) middle.splitText(to - from);
    const run = doc.createElement('span');
    run.className = RUN;
    middle.replaceWith(run);
    run.append(middle);
  }
}

// A word never breaks around its boxes; its runs of letters break as a long word does (`overflow-wrap`), only when
// the word is wider than its whole line.
const wordsSheet = css`
  .canvas .astl-word {
    text-wrap-mode: nowrap;
  }
  .canvas .astl-word-run {
    text-wrap-mode: wrap;
  }
`.styleSheet;

/**
 * Puts each field of `content` in a line of text into its word (see above), with an end where letters follow it, and
 * the words' stylesheet into the player's `root`. Runs on the mounted copy before its elements upgrade (moving them
 * then calls nothing of theirs); returns what gives the fields their ends once they have upgraded (an element that
 * takes none loses it, and its "?" follows it).
 */
export function markWords(
  content: ParentNode,
  elements: ReadonlyMap<string, { readonly manifest: ComponentManifest }>,
  root: Node,
): () => void {
  // First, before the players' own: the style templates' sheet stays the last but help's.
  if (wordsSheet !== undefined && root instanceof ShadowRoot && !root.adoptedStyleSheets.includes(wordsSheet))
    root.adoptedStyleSheets = [wordsSheet, ...root.adoptedStyleSheets];
  const isField = (el: Element) => elements.get(el.localName)?.manifest.display === 'inline';
  const wordEnds = new Map<Element, HTMLElement>();
  const done = new Set<Element>();
  for (const field of content.querySelectorAll('*')) {
    if (done.has(field) || !isField(field)) continue;
    let line: Node = field.parentNode as Node;
    while (isFormat(line) && line.parentNode !== null) line = line.parentNode;
    const last = edge(field, line, isField, false);
    const start = outward(edge(field, line, isField, true), last, line, true);
    const ends: [Point, Point] = [start, outward(last, start, line, false)];
    uncut(ends, field, line);
    const doc = field.ownerDocument;
    const range = doc.createRange();
    range.setStart(...ends[0]);
    range.setEnd(...ends[1]);
    const word = doc.createElement('span');
    word.className = WORD;
    word.append(range.extractContents());
    range.insertNode(word);
    for (const atom of atoms(word)) if ('box' in atom) done.add(atom.box);
    arrange(word, isField, wordEnds);
  }
  return () => {
    for (const [field, end] of wordEnds) {
      if ('wordEnd' in field) (field as { wordEnd: HTMLElement | null }).wordEnd = end;
      else end.remove();
    }
  };
}
