/**
 * Steps (`<astl-steps>`): their list for assistive technology, their look and, for the ones in a row, the room they need.
 *
 * What to get ready becomes a group named by its heading ("You will need:", in the language of the content), and the
 * steps a list, each opening with its number in words ("Step 2:"), hidden from the eyes, who see it drawn by the
 * stylesheet. The picture a step opens with after its title is marked for the stylesheet, which draws it round. Words
 * that stand in a step without a paragraph get one, as the stylesheet places each thing in a step by itself.
 *
 * Steps with little room have `data-narrow`: a phone. A row (`variant` `pictures` and `strip`) never shows there, and
 * elsewhere only where all of it fits: `data-row` is tried in the next frame whenever the steps' width or a step's size
 * changes, and when the page's faces finish loading, and taken back where the row would overflow. The boxes of a
 * strip's titles are placed here too: equally wide where every title fits so, else by what each needs (`shares`), all as
 * tall as the tallest, of two lines at most.
 * Everything is set through attributes and the CSSOM, which a strict Content Security Policy allows. A module of its
 * own, with its strings: it comes with the views that have steps, and the editor's surface watches its steps with it.
 */
import {
  createI18n,
  INLINE_TAGS,
  MATERIALS_TAG,
  MATH_TAG,
  type MessageCatalog,
  ROUND_PICTURE_TAGS,
  STEP_TAG,
  STEP_TITLE_TAG,
  STEPS_TAG,
  type Translate,
} from '@astl/core';
import { STEP_POINT, stepsCss } from '@astl/tokens';
import { css, unsafeCSS } from 'lit';
import en from '../messages/steps/en.json' with { type: 'json' };
import pl from '../messages/steps/pl.json' with { type: 'json' };
import { PLAYER_NAMESPACE, playerMessages } from '../messages.js';
import { runtime } from '../runtime.js';

/** The strings of steps in the player namespace: in this module, so a player without steps never loads them. */
export const stepsMessages: readonly MessageCatalog[] = [
  { namespace: PLAYER_NAMESPACE, locale: 'en', messages: en },
  { namespace: PLAYER_NAMESPACE, locale: 'pl', messages: pl },
];

const translatorOf = (locale: string): Translate =>
  createI18n({ catalogs: [...playerMessages, ...stepsMessages, ...runtime.catalogs] }).translator(
    locale,
    PLAYER_NAMESPACE,
  );

/** The heading of what to get ready, in the language of its content where there are strings in it, else in `locale`. */
export function materialsHead(
  content: string | null | undefined,
  locale: string,
): { text: string; lang: string } {
  const primary = (tag: string) => tag.toLowerCase().split('-')[0] ?? '';
  const known = stepsMessages.some((catalog) => catalog.locale === primary(content ?? ''));
  const lang = known ? (content as string) : locale;
  return { text: translatorOf(lang)('steps.materials'), lang };
}

const stepsSheet = css`
  ${unsafeCSS(stepsCss('.canvas', ":host([data-theme='hc']) .canvas"))}
`.styleSheet;

/** Adopts the steps' stylesheet in a player's root, once. */
export function adoptStepsSheet(root: Node): void {
  if (
    stepsSheet !== undefined &&
    root instanceof ShadowRoot &&
    !root.adoptedStyleSheets.includes(stepsSheet)
  ) {
    root.adoptedStyleSheets = [...root.adoptedStyleSheets, stepsSheet];
  }
}

const LIST = 'astl-steps-list';
/** Between two boxes of a strip, in px. */
const SEAM = 2;
/** At most this wide, in the steps' em, their list has little room. */
const NARROW = 22;
/** A strip's titles take at most this height, in the steps' em: two lines. */
const TALL = 3.25;

const stepsIn = (steps: HTMLElement): HTMLElement[] => [
  ...steps.querySelectorAll<HTMLElement>(`:scope > .${LIST} > ${STEP_TAG}`),
];

const total = (widths: readonly number[]): number => widths.reduce((sum, width) => sum + width, 0);

/**
 * Widths of boxes that fill `room`. Where every box has room for its text in one line (`most`) they are equal, but for a
 * box whose text needs more: it gets that, and the others share what it leaves. Where they have not, each gets the width
 * of its longest word (`least`) and of the rest a part by how much more its text wants. Null when even the longest words
 * do not fit.
 */
export function shares(room: number, least: readonly number[], most: readonly number[]): number[] | null {
  const short = room - total(least);
  if (short < 0) return null;
  const wants = total(most) - total(least);
  if (wants > short) return least.map((width, i) => width + (short * ((most[i] as number) - width)) / wants);
  const out: (number | null)[] = most.map(() => null);
  for (;;) {
    const open = out.filter((width) => width === null).length;
    const share = (room - total(out.map((width) => width ?? 0))) / open;
    const over = most.findIndex((width, i) => out[i] === null && width > share);
    if (over < 0) return out.map((width) => width ?? share);
    out[over] = most[over] as number;
  }
}

/** Places the titles of a strip in a row over its cards; false where they do not fit. */
function placeStrip(list: HTMLElement, em: number): boolean {
  const titles = [...list.querySelectorAll<HTMLElement>(`:scope > ${STEP_TAG} > ${STEP_TITLE_TAG}`)];
  const room = list.clientWidth;
  // Without the strip's height each title has its own (the stylesheet).
  list.style.removeProperty('--astl-steps-strip');
  const [least, most] = ['min-content', 'max-content'].map((size) => {
    for (const title of titles) title.style.setProperty('inline-size', size);
    return titles.map((title) => title.offsetWidth + 1);
  }) as [number[], number[]];
  const lap = STEP_POINT - SEAM;
  const widths = shares(room + lap * (titles.length - 1), least, most);
  if (widths === null) return false;
  const part = (px: number) => `${((100 * px) / room).toFixed(3)}%`;
  let at = 0;
  titles.forEach((title, i) => {
    title.style.setProperty('inset-inline-start', part(at));
    title.style.setProperty('inline-size', part(widths[i] as number));
    at += (widths[i] as number) - lap;
  });
  const height = Math.max(0, ...titles.map((title) => title.offsetHeight));
  list.style.setProperty('--astl-steps-strip', `${height}px`);
  return height <= TALL * em;
}

/** Takes back styles set here, and the attribute with the last of them: `[style]` means an author's to the content. */
function unstyle(el: HTMLElement, ...names: string[]): void {
  for (const name of names) el.style.removeProperty(name);
  if (el.getAttribute('style') === '') el.removeAttribute('style');
}

/** Takes back what `placeStrip` wrote. */
function unplaceStrip(list: HTMLElement): void {
  unstyle(list, '--astl-steps-strip');
  for (const title of list.querySelectorAll<HTMLElement>(`:scope > ${STEP_TAG} > ${STEP_TITLE_TAG}`))
    unstyle(title, 'inset-inline-start', 'inline-size');
}

/** Works out how steps fit their width: the work of one frame, done whenever that may have changed. */
export function layoutSteps(steps: HTMLElement): void {
  const list = steps.querySelector<HTMLElement>(`:scope > .${LIST}`);
  if (list === null || !steps.isConnected || steps.clientWidth === 0) return;
  const em = Number.parseFloat(getComputedStyle(steps).fontSize) || 16;
  const variant = steps.getAttribute('variant');
  // A page never gets shorter while the row is tried: the browser would move what it shows.
  steps.style.setProperty('min-block-size', `${steps.offsetHeight}px`);
  steps.removeAttribute('data-row');
  const narrow = steps.clientWidth <= NARROW * em;
  let row = false;
  if (!narrow && (variant === 'pictures' || variant === 'strip')) {
    steps.setAttribute('data-row', '');
    row = (variant === 'pictures' || placeStrip(list, em)) && list.scrollWidth <= list.clientWidth + 1;
  }
  if (!row) steps.removeAttribute('data-row');
  if (!row || variant !== 'strip') unplaceStrip(list);
  steps.toggleAttribute('data-narrow', list.clientWidth <= NARROW * em);
  unstyle(steps, 'min-block-size');
}

const pending = new Set<HTMLElement>();
const shown = new Set<HTMLElement>();
const owners = new WeakMap<Element, HTMLElement>();
let frame = 0;
let sizes: ResizeObserver | null = null;
let fontsWatched = false;

/** Works out how steps fit in the next frame (once, however often asked): never inside the observer's callback. */
function later(steps: HTMLElement): void {
  pending.add(steps);
  if (frame !== 0) return;
  frame = requestAnimationFrame(() => {
    frame = 0;
    const due = [...pending];
    pending.clear();
    for (const one of due) layoutSteps(one);
  });
}

/**
 * Watches steps: works out how they fit whenever their width or a step's size changes, and when the page's faces finish
 * loading. Returns the unwatching, for a surface that takes the steps away.
 */
export function watchSteps(steps: HTMLElement): () => void {
  shown.add(steps);
  sizes ??= new ResizeObserver((entries) => {
    for (const entry of entries) {
      const owner = owners.get(entry.target);
      if (owner !== undefined) later(owner);
    }
  });
  const watched = [steps, ...stepsIn(steps)];
  for (const el of watched) {
    owners.set(el, steps);
    sizes.observe(el);
  }
  if (!fontsWatched) {
    fontsWatched = true;
    document.fonts?.addEventListener('loadingdone', () => {
      for (const one of shown) {
        if (one.isConnected) later(one);
        else shown.delete(one);
      }
    });
  }
  later(steps);
  return () => {
    for (const el of watched) sizes?.unobserve(el);
    shown.delete(steps);
    pending.delete(steps);
  };
}

/** Selects a picture that a step may be drawn with. */
const ROUND = [...ROUND_PICTURE_TAGS].join();

/** Whether a block is such a picture alone: one, one with a caption, or a paragraph that holds one and nothing else. */
function isPicture(block: Element): boolean {
  if (block.matches(ROUND)) return true;
  if (block.localName === 'figure') return [...block.children].some((el) => el.matches(ROUND));
  return (
    block.localName === 'p' &&
    block.querySelectorAll(ROUND).length === 1 &&
    (block.textContent ?? '').trim() === '' &&
    [...block.querySelectorAll('*')].every(
      (el) => el.matches(ROUND) || (!el.localName.includes('-') && el.localName !== 'math'),
    )
  );
}

/** What of text may stand in a step without a paragraph: words, their formatting, pictures and formulas. */
const isText = (node: Node): boolean =>
  !(node instanceof Element) || INLINE_TAGS.has(node.localName) || node.localName === MATH_TAG;
const isBlank = (node: Node): boolean => node instanceof Text && node.data.trim() === '';

/**
 * Puts the words that stand in a step without a paragraph in one: the stylesheet places each thing in a step by itself,
 * so a bold word would leave its sentence, and a strip takes a step without any element for a title alone. The picture
 * the step opens with stays by itself.
 */
function wrapWords(step: HTMLElement, picture: Element | null): void {
  let words: ChildNode[] = [];
  const wrap = (): void => {
    if (!words.every(isBlank)) {
      const paragraph = document.createElement('p');
      words[0]?.before(paragraph);
      paragraph.append(...words);
    }
    words = [];
  };
  for (const node of [...step.childNodes]) {
    if (node !== picture && isText(node)) words.push(node);
    else wrap();
  }
  wrap();
}

let heads = 0;

/** Prepares a view's steps: the group of what to get ready, the list and its items, and the watch of their room. */
export function markSteps(content: ParentNode, locale: string): void {
  // The steps of views that are gone.
  for (const steps of shown) if (!steps.isConnected) shown.delete(steps);
  const all = [...content.querySelectorAll<HTMLElement>(STEPS_TAG)];
  if (all.length === 0) return;
  const t = translatorOf(locale);
  for (const steps of all) {
    const materials = steps.querySelector<HTMLElement>(`:scope > ${MATERIALS_TAG}`);
    if (materials !== null) {
      const { text, lang } = materialsHead(materials.closest('[lang]')?.getAttribute('lang'), locale);
      const head = document.createElement('p');
      head.className = 'astl-materials-head';
      head.id = `astl-materials-${++heads}`;
      head.lang = lang;
      head.textContent = text;
      materials.prepend(head);
      materials.setAttribute('role', 'group');
      materials.setAttribute('aria-labelledby', head.id);
    }
    const list = document.createElement('div');
    list.className = LIST;
    list.setAttribute('role', 'list');
    list.append(...[...steps.children].filter((child) => child.localName === STEP_TAG));
    steps.append(list);
    stepsIn(steps).forEach((step, i) => {
      step.setAttribute('role', 'listitem');
      const title = step.querySelector<HTMLElement>(`:scope > ${STEP_TITLE_TAG}`);
      const first = [...step.childNodes].find((node) => node !== title && !isBlank(node));
      const picture = first instanceof Element && isPicture(first) ? first : null;
      picture?.classList.add('astl-step-picture');
      wrapWords(step, picture);
      // A strip draws each step's number in its title's box, so a step without a title has an empty one.
      if (title === null && steps.getAttribute('variant') === 'strip')
        step.prepend(document.createElement(STEP_TITLE_TAG));
      const said = document.createElement('span');
      said.className = 'astl-vh';
      said.lang = locale;
      said.textContent = t('steps.number', { n: String(i + 1) });
      step.prepend(said);
    });
    watchSteps(steps);
  }
}
