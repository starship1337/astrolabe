/** DOM and keyboard helpers for browser tests (test-only, excluded from the build). */
import {
  createI18n,
  type ElementContext,
  type I18n,
  type MessageParams,
  type PlayerElementApi,
  type Translate,
} from '@astl/core';
import { type Theme, tokensCss } from '@astl/tokens';
import { userEvent } from 'vitest/browser';
import { elementTranslator, PLAYER_NAMESPACE, playerMessages } from '../messages.js';
import { cleanMath } from '../player/math.js';
import type { ElementRegistration } from '../runtime.js';
import type { Dataset } from './datasets.js';

export type PlayerElement = HTMLElement & PlayerElementApi;

/** The focused element, looking through open shadow roots. */
export function deepActiveElement(): Element | null {
  let element = document.activeElement;
  while (element?.shadowRoot?.activeElement) element = element.shadowRoot.activeElement;
  return element;
}

/** Whether `node` is `host` or inside it, through any number of shadow roots. */
export function within(host: Element, node: Node | null): boolean {
  let current: Node | null = node;
  while (current) {
    if (current === host || host.contains(current)) return true;
    const root = current.getRootNode();
    current = root instanceof ShadowRoot ? root.host : null;
  }
  return false;
}

/**
 * Presses Tab until focus is inside `target`; returns the focused element. The default limit passes a long inspector
 * on the way (a deck of 50 flash cards lists 50 backs, each with a Remove button; a picture field lists seven
 * controls for each of up to 30 zones).
 */
export async function tabInto(target: Element, limit = 300): Promise<Element> {
  for (let i = 0; i < limit; i++) {
    await userEvent.tab();
    const active = deepActiveElement();
    if (active !== null && within(target, active)) return active;
  }
  throw new Error(`Tab never reached <${target.localName}${target.id ? `#${target.id}` : ''}>`);
}

/** Keyboard-reachable controls in a shadow root or subtree. */
export function focusables(root: ParentNode): HTMLElement[] {
  return [
    ...root.querySelectorAll<HTMLElement>(
      'input:not([disabled]), button:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
    ),
  ].filter((el) => el.getClientRects().length > 0);
}

export function once<T = unknown>(target: EventTarget, type: string): Promise<T> {
  return new Promise((resolve) =>
    target.addEventListener(type, (event) => resolve((event as CustomEvent<T>).detail), { once: true }),
  );
}

export function record<T = unknown>(target: EventTarget, type: string): T[] {
  const seen: T[] = [];
  target.addEventListener(type, (event) => seen.push((event as CustomEvent<T>).detail));
  return seen;
}

let installed = false;

/** Token stylesheet on `:root` plus a canvas class that mimics the player's content area. */
export function installTokens(): void {
  if (installed && document.getElementById('astl-test-tokens')) return;
  const style = document.createElement('style');
  style.id = 'astl-test-tokens';
  style.textContent = `${tokensCss(':root, .astl-theme')}
body { margin: 0; background: var(--astl-canvas); color: var(--astl-ink); }
.astl-test-canvas {
  box-sizing: border-box; overflow: auto; padding: var(--astl-space-3);
  background: var(--astl-surface); color: var(--astl-ink);
  font-family: var(--astl-font-body); font-size: var(--astl-size-content); line-height: var(--astl-line-height-content);
}`;
  document.head.append(style);
  installed = true;
}

function i18nFor(registrations: readonly ElementRegistration[]): I18n {
  return createI18n({ catalogs: [...playerMessages, ...registrations.flatMap((r) => r.messages)] });
}

/** A UI translator for one element namespace, with the shared player fallback (as the player builds it). */
export function uiTranslator(
  registrations: readonly ElementRegistration[],
  locale: string,
  namespace: string = PLAYER_NAMESPACE,
): Translate {
  return elementTranslator(i18nFor(registrations), locale, namespace);
}

function registrationOf(registrations: readonly ElementRegistration[], tag: string): ElementRegistration {
  const registration = registrations.find((r) => r.manifest.tag === tag);
  if (registration === undefined) throw new Error(`no registration for <${tag}>`);
  return registration;
}

/** The context a player would attach: UI locale, translator, live region stand-in, number and seed. */
export function elementContext(
  registrations: readonly ElementRegistration[],
  tag: string,
  options: { readonly locale: string; readonly number: number; readonly seed: string | null },
  announced: string[] = [],
): ElementContext {
  const t = uiTranslator(registrations, options.locale, registrationOf(registrations, tag).manifest.messages);
  return {
    locale: options.locale,
    t: (key: string, params?: MessageParams) => t(key, params),
    announce: (message) => announced.push(message),
    number: options.number,
    seed: options.seed,
  };
}

export interface MountedDataset {
  /** The fixed-width content area (`overflow: auto`). */
  readonly container: HTMLElement;
  /** A button before the container: keyboard walks start here. */
  readonly start: HTMLButtonElement;
  /** The dataset's elements, in reading order. */
  readonly elements: readonly PlayerElement[];
  /** Position among inline elements per element (0 for block ones). */
  readonly numbers: readonly number[];
  /** Re-attaches every element with another UI locale and waits for the render. */
  relocalize(locale: string): Promise<void>;
}

/**
 * Renders a dataset the way the player mounts a view: parse inert, attach contexts before connecting, then insert
 * into a canvas of `width` px with the content language and direction.
 */
export async function mountDataset(
  dataset: Dataset,
  options: {
    readonly registrations: readonly ElementRegistration[];
    readonly locale: string;
    readonly theme?: Theme;
    readonly width?: number;
  },
): Promise<MountedDataset> {
  installTokens();
  for (const registration of options.registrations) {
    if (!customElements.get(registration.manifest.tag)) {
      customElements.define(registration.manifest.tag, registration.element);
    }
  }
  const start = document.createElement('button');
  start.type = 'button';
  start.textContent = 'Start';
  const container = document.createElement('div');
  container.className = 'astl-test-canvas astl-theme';
  container.dataset.theme = options.theme ?? 'light';
  container.lang = dataset.lang;
  container.dir = dataset.dir;
  container.style.inlineSize = `${options.width ?? 320}px`;
  const template = document.createElement('template');
  template.innerHTML = dataset.markup;
  const content = document.importNode(template.content, true);
  // Formulas as the player gives them to its elements: cleaned with the subset and named by a line of text.
  for (const formula of [...content.querySelectorAll('math')]) cleanMath(formula);
  customElements.upgrade(content);
  const tags = new Set(options.registrations.map((r) => r.manifest.tag));
  const elements = [...content.querySelectorAll<PlayerElement>('*')].filter((el) => tags.has(el.localName));
  if (elements.length !== dataset.elements.length) {
    throw new Error(
      `${dataset.name}: ${elements.length} elements rendered, ${dataset.elements.length} described`,
    );
  }
  let inline = 0;
  const numbers = elements.map((el) =>
    registrationOf(options.registrations, el.localName).manifest.display === 'inline' ? ++inline : 0,
  );
  const attach = (locale: string) =>
    elements.forEach((el, i) => {
      el.attach(
        elementContext(options.registrations, el.localName, {
          locale,
          number: numbers[i] ?? 0,
          seed: dataset.seed,
        }),
      );
    });
  attach(options.locale);
  container.append(content);
  document.body.append(start, container);
  await settle(elements);
  return {
    container,
    start,
    elements,
    numbers,
    async relocalize(locale: string) {
      attach(locale);
      await settle(elements);
    },
  };
}

/** Waits for pending Lit renders (any element with `updateComplete`). */
export async function settle(elements: readonly Element[]): Promise<void> {
  await Promise.all(elements.map((el) => (el as { updateComplete?: Promise<unknown> }).updateComplete));
}

/**
 * The first question's own Check in a player's shadow root (practice checks each question on its own): the button of
 * its row whose text starts with "Check" or "Sprawdź"; a page's own Check is not one.
 */
export function questionCheck(root: ParentNode): HTMLButtonElement {
  const found = [...root.querySelectorAll<HTMLButtonElement>('.astl-help:not([data-page]) button')].find(
    (b) => /^(Check|Sprawdź)\s/.test(b.textContent?.replace(/\s+/g, ' ').trim() ?? ''),
  );
  if (found === undefined) throw new Error("no question's Check");
  return found;
}
