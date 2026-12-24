import type { ComponentDefinition, ElementNode, Node, SlotSpec, ValidateContext } from '@astl/core';
import { kit, normalise } from '@astl/engine';
import { markWordsManifest } from './manifest.js';
import { markWordsMessages } from './messages.js';

const WORD = 'astl-mark-word';
const CATEGORY = 'astl-mark-category';

const localId = (child: ElementNode): string => kit.stringAttr(child, 'id') ?? '';
/** The category a word belongs to; `''` = a word without one. */
const categoryOf = (word: ElementNode): string => kit.stringAttr(word, 'category') ?? '';
const categoriesOf = (el: ElementNode): ElementNode[] => kit.children(el, CATEGORY);
const wordsOf = (el: ElementNode): ElementNode[] => kit.descendants(el, WORD);
const hasLink = (nodes: readonly Node[]): boolean =>
  nodes.some((n) => n.type === 'element' && (n.tag === 'a' || hasLink(n.children)));

/** Two to four named colours, and every word to mark in one of them. */
function validateCategories(id: string, el: ElementNode, ctx: ValidateContext): void {
  const [categories, words] = [categoriesOf(el), wordsOf(el)];
  if (categories.length === 1) ctx.report('MARK_WORDS_CATEGORY_SINGLE', { id });
  const names = new Set<string>();
  for (const category of categories) {
    const text = kit.label(category);
    const params = { id, category: text || localId(category) };
    if (text === '') ctx.report('MARK_WORDS_CATEGORY_EMPTY', params, { child: category });
    // The name labels a control, as a word is one: no link inside.
    if (hasLink(category.children)) ctx.report('MARK_WORDS_CATEGORY_LINK', params, { child: category });
    const name = normalise(text, ctx.profile, ctx.lang);
    if (name !== '' && names.has(name))
      ctx.report('MARK_WORDS_CATEGORY_DUPLICATE', params, { child: category });
    names.add(name);
  }
  const used = new Set(words.map(categoryOf));
  // A word to select says in which colour; `correct` alone does not.
  const unsaid = words.filter((word) => categoryOf(word) === '' && kit.boolAttr(word, 'correct'));
  for (const word of unsaid)
    ctx.report('MARK_WORDS_CATEGORY_MISSING', { id, word: localId(word) }, { child: word });
  if (used.size === 1 && used.has('') && unsaid.length === 0) ctx.report('MARK_WORDS_CATEGORY_NONE', { id });
  if (used.size === 1 && used.has('')) return;
  // A colour nothing belongs to may be there to mislead, but it is often a typo in a word's category.
  for (const category of categories) {
    if (used.has(localId(category))) continue;
    const params = { id, category: kit.label(category) || localId(category) };
    ctx.report('MARK_WORDS_CATEGORY_UNUSED', params, { severity: 'warning', child: category });
  }
}

export const markWordsDefinition: ComponentDefinition = {
  manifest: markWordsManifest,
  messages: markWordsMessages,
  validate(el, ctx) {
    const id = kit.stringAttr(el, 'id') ?? '';
    const words = wordsOf(el);
    const known = new Set(categoriesOf(el).map(localId));
    for (const word of words) {
      const params = { id, word: localId(word) };
      if (kit.text(word).trim() === '') ctx.report('MARK_WORDS_WORD_EMPTY', params, { child: word });
      // A word is a control: a link inside it would be a second one.
      if (hasLink(word.children)) ctx.report('MARK_WORDS_WORD_LINK', params, { child: word });
      const category = categoryOf(word);
      if (category !== '' && !known.has(category))
        ctx.report('MARK_WORDS_CATEGORY_UNKNOWN', { ...params, category }, { child: word });
    }
    if (known.size > 0) {
      validateCategories(id, el, ctx);
      return;
    }
    const correct = words.filter((w) => kit.boolAttr(w, 'correct')).length;
    if (correct === 0) ctx.report('MARK_WORDS_CORRECT_MISSING', { id });
    else if (correct === words.length) ctx.report('MARK_WORDS_ALL_CORRECT', { id }, { severity: 'warning' });
  },
  slots(el, ctx): SlotSpec[] {
    const marks = categoriesOf(el).length > 0;
    return wordsOf(el).map((word) => {
      const id = ctx.opaque(localId(word));
      if (!marks) return { id, kind: 'flag', key: { correct: kit.boolAttr(word, 'correct') } };
      const category = categoryOf(word);
      return { id, kind: 'mark', key: { correct: category === '' ? '' : ctx.opaque(category) } };
    });
  },
  toView: (el, ctx) => kit.publicView(el, markWordsManifest, ctx),
};
