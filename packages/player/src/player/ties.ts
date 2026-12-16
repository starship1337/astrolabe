/**
 * Words tied by a no-break space ("z kapturem", "43 · 11 =", a sign and its word), in a module of its own: the player
 * loads it with a view that has one.
 *
 * A browser keeps a tie in any room. Words wider together than their whole line then broke where nothing should:
 * inside a word, with no hyphen ("z kapture / m" in a narrow card on a phone), though the next line had room for it.
 * Here the tie gives way first: where the line ends at it, or in the word after it, an ordinary space stands in for it
 * and the word goes to the next line whole.
 *
 * Measured, as no style says "here, rather than inside a word": in the box whose lines the text stands in (through the
 * slots, where a component shows it), each time its size changes or a face has loaded. Another width, or another face,
 * tries every tie again.
 *
 * Only the mounted copy changes: the view and what an editor saves keep their ties.
 */
import { INK_TAG, INLINE_TAGS } from '@astl/core';

/** What a line of text runs on through: formatting and hand-drawn marks, but no line break and no picture. */
const FLOWS: ReadonlySet<string> = new Set(
  [...INLINE_TAGS, INK_TAG].filter((tag) => tag !== 'br' && tag !== 'img'),
);

/** A tie: a no-break space, as wide as a digit or narrow too. */
const TIE = /[\u00A0\u2007\u202F]/u;

/** Words tied to one another. */
const TIED = /\S+(?:[\u00A0\u2007\u202F]+\S+)+/gu;

/** One of them; the spaces between a number's digits are its own ("2 000"). */
const WORD = /(?:\S*\d[\u00A0\u2007\u202F](?=\d))*\S+/gu;

type DrawMark = (mark: HTMLElement) => void;

/** Text that runs on in the same lines, with a tie in it. */
class Passage {
  /** The ties that gave way. */
  readonly #loose: { readonly text: Text; readonly at: number; readonly tie: string }[] = [];
  /** The box whose lines it stands in, and the width its ties were tried in; 0: not yet. */
  #box: Element | null = null;
  #width = 0;
  readonly #observer = new ResizeObserver(() => this.settleSoon());

  /** `parent` is the element it is the text of, formatting aside; `draw` draws a hand-drawn mark in it anew. */
  constructor(
    readonly parent: Element,
    private readonly texts: readonly Text[],
    private readonly draw: DrawMark | undefined,
  ) {}

  /** A frame later: the elements have rendered by then, and nothing moves in an observer's own delivery. */
  settleSoon(): void {
    requestAnimationFrame(() => this.#settle());
  }

  /** Tries every tie again, in the face that has loaded. */
  retry(): void {
    this.#width = 0;
    this.settleSoon();
  }

  #settle(): void {
    if (!this.parent.isConnected) return;
    const box = boxOf(this.parent);
    if (box !== this.#box) {
      this.#box = box;
      this.#observer.disconnect();
      this.#observer.observe(box);
    }
    const { width } = box.getBoundingClientRect();
    // On a page that does not show: once it does.
    if (width === 0) return;
    const had = this.#loose.length;
    if (width !== this.#width) this.#tighten(0);
    this.#width = width;
    this.#giveWay();
    if (had + this.#loose.length === 0) return;
    // The marks' own observer draws them when their block changes its size, and this can move words in the same one.
    for (const mark of this.parent.querySelectorAll<HTMLElement>(INK_TAG)) this.draw?.(mark);
  }

  /** Word by word in reading order, each measured where the words before it have settled. */
  #giveWay(): void {
    const all = this.texts.map((text) => text.data).join('');
    for (const tied of all.matchAll(TIED)) {
      let end = -1;
      for (const { 0: word, index } of tied[0].matchAll(WORD)) {
        const from = tied.index + index;
        const to = from + word.length;
        // The line ends between the last letter of the word before and the end of this one.
        if (end >= 0 && this.#isParted(end - 1, to)) this.#loosen(end, from);
        end = to;
        if (!this.#isParted(from, to)) continue;
        // Still on two lines, so wider than its own. The ties in a number give way then, and the one after a word: not
        // every browser hyphenates a tied word. But a word that is whole without that tie broke where it may, after a
        // hyphen, to keep the tie: so does the tie.
        const kept = this.#loose.length;
        this.#loosen(from, to + 1);
        if (!this.#isParted(from, to)) this.#tighten(kept);
      }
    }
  }

  /** The parts of the texts that hold the characters from `from` to `to`. */
  #parts(from: number, to: number): { text: Text; start: number; end: number }[] {
    let before = 0;
    return this.texts.flatMap((text) => {
      const start = Math.max(from - before, 0);
      const end = Math.min(to - before, text.length);
      before += text.length;
      return start < end ? [{ text, start, end }] : [];
    });
  }

  /** Whether the characters from `from` to `to` stand on more lines than one. */
  #isParted(from: number, to: number): boolean {
    const range = document.createRange();
    const rects = this.#parts(from, to).flatMap(({ text, start, end }) => {
      range.setStart(text, start);
      range.setEnd(text, end);
      return [...range.getClientRects()].filter((rect) => rect.width > 0);
    });
    // Under the first by more than half its own height: small letters beside large ones are on their line.
    return rects.some(({ top, height }) => top + height / 2 > (rects[0] as DOMRect).bottom);
  }

  /** Puts an ordinary space for each tie from `from` to `to`. */
  #loosen(from: number, to: number): void {
    for (const { text, start, end } of this.#parts(from, to)) {
      for (let at = start; at < end; at++) {
        const tie = text.data.charAt(at);
        if (!TIE.test(tie)) continue;
        text.replaceData(at, 1, ' ');
        this.#loose.push({ text, at, tie });
      }
    }
  }

  /** Puts back the ties that gave way after the first `kept` ones. */
  #tighten(kept: number): void {
    for (const { text, at, tie } of this.#loose.splice(kept)) text.replaceData(at, 1, tie);
  }
}

/** The box whose lines the text of `el` stands in. */
function boxOf(el: Element): Element {
  let at = el;
  while (/^(?:inline|contents)$/.test(getComputedStyle(at).display)) {
    at = at.assignedSlot ?? at.parentElement ?? (at.getRootNode() as ShadowRoot).host;
  }
  return at;
}

/** Adds to `out` the passages of `parent` and of what it holds. */
function collect(parent: Element, draw: DrawMark | undefined, out: Passage[] = []): Passage[] {
  let texts: Text[] = [];
  const close = () => {
    if (
      texts
        .map((text) => text.data)
        .join('')
        .search(TIED) >= 0
    )
      out.push(new Passage(parent, texts, draw));
    texts = [];
  };
  const walk = (node: Element) => {
    for (const child of node.childNodes) {
      if (child instanceof Text) texts.push(child);
      else if (child instanceof HTMLElement && FLOWS.has(child.localName)) walk(child);
      else {
        close();
        // Not into a formula or a drawing.
        if (child instanceof HTMLElement) collect(child, draw, out);
      }
    }
  };
  walk(parent);
  close();
  return out;
}

/** Every passage on show; one taken off the page leaves the set. */
const shown = new Set<Passage>();

// A face that arrives late widens or narrows words, often with no box changing its size.
document.fonts?.addEventListener('loadingdone', () => {
  for (const passage of shown) passage.retry();
});

/** Settles the ties of a mounted view from the next frame on; `draw` draws its hand-drawn marks where words move. */
export function watchTies(content: Element, draw?: DrawMark): void {
  for (const passage of shown) if (!passage.parent.isConnected) shown.delete(passage);
  for (const passage of collect(content, draw)) {
    shown.add(passage);
    passage.settleSoon();
  }
}
