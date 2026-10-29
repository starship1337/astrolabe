/**
 * Pre-parse limits. The HTML tokenizer compares every new attribute with the earlier ones on the same tag, so a tag
 * with tens of thousands of attributes takes quadratic time; this scan finds such tags in one pass, before parsing.
 */

const TAB = 9;
const LF = 10;
const FF = 12;
const CR = 13;
const SPACE = 32;
const DOUBLE_QUOTE = 34;
const SINGLE_QUOTE = 39;
const SLASH = 47;
const LESS = 60;
const EQUALS = 61;
const GREATER = 62;

// The tokenizer's states inside a tag.
const TAG_NAME = 0;
const BEFORE_NAME = 1;
const NAME = 2;
const AFTER_NAME = 3;
const BEFORE_VALUE = 4;
const DOUBLE_QUOTED = 5;
const SINGLE_QUOTED = 6;
const UNQUOTED = 7;
const AFTER_QUOTED = 8;
const SELF_CLOSING = 9;
const STATES = 10;
const DONE = -1;

function isSpace(c: number): boolean {
  return c === SPACE || c === LF || c === TAB || c === FF || c === CR;
}

function isAlpha(c: number): boolean {
  return (c >= 65 && c <= 90) || (c >= 97 && c <= 122);
}

/** Next state for character `c`; `starts` is set when an attribute name starts. */
function step(state: number, c: number, out: { starts: boolean }): number {
  out.starts = false;
  switch (state) {
    case TAG_NAME:
      if (c === GREATER) return DONE;
      if (c === SLASH) return SELF_CLOSING;
      return isSpace(c) ? BEFORE_NAME : TAG_NAME;
    case BEFORE_NAME:
    case SELF_CLOSING:
      if (c === GREATER) return DONE;
      if (c === SLASH) return SELF_CLOSING;
      if (isSpace(c)) return BEFORE_NAME;
      out.starts = true;
      return NAME;
    case NAME:
      if (c === GREATER) return DONE;
      if (c === SLASH) return SELF_CLOSING;
      if (c === EQUALS) return BEFORE_VALUE;
      return isSpace(c) ? AFTER_NAME : NAME;
    case AFTER_NAME:
      if (c === GREATER) return DONE;
      if (c === SLASH) return SELF_CLOSING;
      if (c === EQUALS) return BEFORE_VALUE;
      if (isSpace(c)) return AFTER_NAME;
      out.starts = true;
      return NAME;
    case BEFORE_VALUE:
      if (c === GREATER) return DONE;
      if (c === DOUBLE_QUOTE) return DOUBLE_QUOTED;
      if (c === SINGLE_QUOTE) return SINGLE_QUOTED;
      return isSpace(c) ? BEFORE_VALUE : UNQUOTED;
    case DOUBLE_QUOTED:
      return c === DOUBLE_QUOTE ? AFTER_QUOTED : DOUBLE_QUOTED;
    case SINGLE_QUOTED:
      return c === SINGLE_QUOTE ? AFTER_QUOTED : SINGLE_QUOTED;
    case UNQUOTED:
      if (c === GREATER) return DONE;
      return isSpace(c) ? BEFORE_NAME : UNQUOTED;
    default:
      // AFTER_QUOTED: without a space, the next character starts the next attribute.
      if (c === GREATER) return DONE;
      if (c === SLASH) return SELF_CLOSING;
      if (isSpace(c)) return BEFORE_NAME;
      out.starts = true;
      return NAME;
  }
}

/**
 * The largest number of attributes on any start or end tag, counted as the HTML tokenizer counts them, stopping
 * early once a tag has more than `limit`.
 *
 * Every `<` or `</` followed by a letter is read as a possible tag, also inside comments, raw text such as
 * `<script>` and attribute values: whether the tokenizer reads such text as markup depends on tree construction
 * (SVG, MathML, `<select>`, script escapes), and a wrong guess could hide a real tag. All possible tags are followed
 * at once with the tokenizer's attribute states; two in the same state behave the same from then on, so they merge
 * and keep the higher count. That keeps the scan linear, and every real tag is counted from its own start, so the
 * result is never too low. It is too high only for text with hundreds of attribute-like words in one tag-shaped run.
 */
export function mostAttributes(html: string, limit: number): number {
  let counts = new Int32Array(STATES).fill(-1);
  let next = new Int32Array(STATES).fill(-1);
  const out = { starts: false };
  let live = 0;
  let most = 0;
  for (let p = 0; p < html.length; p++) {
    const c = html.charCodeAt(p);
    const startsName = isAlpha(c) && p > 0 && startsTagAt(html, p);
    if (live === 0 && !startsName) {
      // Nothing to follow: move to just before the next possible tag name.
      const before = nextNameStart(html, p) - 1;
      if (before < 0) break;
      p = before;
      continue;
    }
    next.fill(-1);
    live = 0;
    for (let state = 0; state < STATES; state++) {
      const count = counts[state] ?? -1;
      if (count < 0) continue;
      const to = step(state, c, out);
      const total = out.starts ? count + 1 : count;
      if (total > most) most = total;
      if (to === DONE) continue;
      if ((next[to] ?? -1) < total) {
        if ((next[to] ?? -1) < 0) live++;
        next[to] = total;
      }
    }
    if (most > limit) return most;
    if (startsName && (next[TAG_NAME] ?? -1) < 0) {
      live++;
      next[TAG_NAME] = 0;
    }
    [counts, next] = [next, counts];
  }
  return most;
}

/** Whether the letter at `p` starts a tag name: it follows `<` or `</`. */
function startsTagAt(html: string, p: number): boolean {
  const before = html.charCodeAt(p - 1);
  return before === LESS || (before === SLASH && p > 1 && html.charCodeAt(p - 2) === LESS);
}

/** Index of the first letter at or after `from` that starts a tag name, or -1. */
function nextNameStart(html: string, from: number): number {
  for (let lt = html.indexOf('<', from); lt >= 0; lt = html.indexOf('<', lt + 1)) {
    if (isAlpha(html.charCodeAt(lt + 1))) return lt + 1;
    if (html.charCodeAt(lt + 1) === SLASH && isAlpha(html.charCodeAt(lt + 2))) return lt + 2;
  }
  return -1;
}
