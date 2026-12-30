/**
 * Speech bubbles (`<astl-bubble>`): who speaks, then the words as a quotation, in the order a screen reader says them
 * ("Ola says:", then the words), whichever side the speaker is on.
 *
 * The picture the words open with, or the figure its author drew, is the speaker's own: it goes beside the box, the name
 * (`speaker`) under it, or in its place when there is none. The words get a box of their own, which an author's style on
 * the bubble dresses: its colours, its border, its text; only where the bubble stands (its margins, its width, a side) is
 * the whole row's.
 * A module of its own, with its strings and its look: it comes with the views that have bubbles.
 */
import { BUBBLE_TAG, createI18n, type MessageCatalog, ROUND_PICTURE_TAGS, type Translate } from '@astl/core';
import { BUBBLE_PLACE, bubbleCss } from '@astl/tokens';
import { css, unsafeCSS } from 'lit';
import en from '../messages/bubbles/en.json' with { type: 'json' };
import pl from '../messages/bubbles/pl.json' with { type: 'json' };
import { PLAYER_NAMESPACE, playerMessages } from '../messages.js';
import { runtime } from '../runtime.js';

/** The strings of bubbles in the player namespace: in this module, so a player without bubbles never loads them. */
const bubbleMessages: readonly MessageCatalog[] = [
  { namespace: PLAYER_NAMESPACE, locale: 'en', messages: en },
  { namespace: PLAYER_NAMESPACE, locale: 'pl', messages: pl },
];

const translatorOf = (locale: string): Translate =>
  createI18n({ catalogs: [...playerMessages, ...bubbleMessages, ...runtime.catalogs] }).translator(
    locale,
    PLAYER_NAMESPACE,
  );

// In high contrast an author's ground gives way to the page's: here it is painted, as the tail covers a line with it.
const bubbleSheet = css`
  ${unsafeCSS(bubbleCss('.canvas', '.canvas[data-tight]', "[data-tight='very']"))}
  :host([data-theme='hc']) .canvas astl-bubble {
    --astl-author-ground: var(--astl-surface);
  }
`.styleSheet;

/** Adopts the bubbles' stylesheet in a player's root, once. */
export function adoptBubbleSheet(root: Node): void {
  if (
    bubbleSheet !== undefined &&
    root instanceof ShadowRoot &&
    !root.adoptedStyleSheets.includes(bubbleSheet)
  ) {
    root.adoptedStyleSheets = [...root.adoptedStyleSheets, bubbleSheet];
  }
}

/** The speaker's picture: the one a bubble opens with, itself its first content. Any other is part of the words. */
function faceOf(bubble: ParentNode): HTMLElement | null {
  for (const node of bubble.childNodes) {
    if (node.nodeType === Node.TEXT_NODE && /^[\t\n\f\r ]*$/.test(node.textContent ?? '')) continue;
    return node instanceof HTMLElement && ROUND_PICTURE_TAGS.has(node.localName) ? node : null;
  }
  return null;
}

/** Gives the style on a bubble to the box of its words, but for where the bubble stands (`BUBBLE_PLACE`). */
function dressWords(bubble: HTMLElement, words: HTMLElement): void {
  if (bubble.style.length === 0) return;
  // The text of all of it: a shorthand with a variable in it has no longhands to copy.
  words.style.cssText = bubble.style.cssText;
  for (const name of [...words.style]) if (BUBBLE_PLACE.test(name)) words.style.removeProperty(name);
  for (const name of [...bubble.style]) if (!BUBBLE_PLACE.test(name)) bubble.style.removeProperty(name);
  for (const el of [bubble, words]) if (el.getAttribute('style') === '') el.removeAttribute('style');
}

const part = (tag: 'div' | 'span', name: string, text = ''): HTMLElement => {
  const el = document.createElement(tag);
  el.className = `astl-bubble-${name}`;
  el.textContent = text;
  return el;
};

/** Who speaks: their picture and their name, then "says:" for screen readers where either tells who. */
function whoSpeaks(name: string, face: HTMLElement | null, locale: string): HTMLElement {
  const who = part('span', 'who');
  if (face !== null) {
    face.classList.add('astl-bubble-face');
    who.append(face);
  }
  if (name !== '') who.append(part('span', 'name', name));
  if (name !== '' || (face?.getAttribute('alt')?.trim() ?? '') !== '') {
    const says = document.createElement('span');
    says.className = 'astl-vh';
    says.lang = locale;
    says.textContent = translatorOf(locale)('bubble.says');
    who.append(says);
  }
  return who;
}

/** Gives the bubbles of a view their parts. Done on the copy that gets mounted, after its styles. */
export function markBubbles(content: ParentNode, locale: string): void {
  for (const bubble of content.querySelectorAll<HTMLElement>(BUBBLE_TAG)) {
    const who = whoSpeaks(bubble.getAttribute('speaker') ?? '', faceOf(bubble), locale);
    const say = part('div', 'say');
    const words = part('div', 'words');
    words.setAttribute('role', 'blockquote');
    words.append(...bubble.childNodes);
    dressWords(bubble, words);
    say.append(words);
    bubble.append(who, say);
  }
}
