/**
 * One `<astl-order>` on a page of its own, attached as a player attaches it; what it announces and reports is kept.
 * Five short items by default. Test-only.
 */
import { type Answers, type ChangeDetail, createI18n, type ElementContext, PlayerEvent } from '@astl/core';
import { playerMessages } from '@astl/player';
import { installTokens } from '../../../../player/src/testing/index.js';
import type { OrderElement } from '../element.js';
import { orderUiMessages } from '../ui-messages.js';

export const ID = 'kx91qwertyuiopas';
export const IDS = [
  'ka0bqwertyuiopas',
  'k55cqwertyuiopas',
  'kr2mqwertyuiopas',
  'kt7dqwertyuiopas',
  'kq4eqwertyuiopas',
] as const;
const NAMES = ['Bread', 'Butter', 'Jam', 'Plate', 'Knife'] as const;
export type Item = readonly [id: string, content: string];
export const ITEMS: readonly Item[] = IDS.map((id, k) => [id, NAMES[k] ?? ''] as const);

export const view = (attributes = '', items: readonly Item[] = ITEMS): string =>
  `<astl-order id="${ID}" v="1"${attributes}><astl-prompt>Lay the <em>table</em>.</astl-prompt>` +
  `${items.map(([id, content]) => `<astl-item id="${id}">${content}</astl-item>`).join('')}</astl-order>`;

export const idOf = (name: string): string => ITEMS.find(([, text]) => text === name)?.[0] ?? '';
/** Answers for an arrangement given as item texts: each item's 1-based position. */
export const answersOf = (...names: string[]): Answers =>
  Object.fromEntries(names.map((name, k) => [idOf(name), String(k + 1)]));
/** Answers by item text: `at({ Bread: 2 })`. */
export const at = (positions: Readonly<Record<string, number | string>>): Answers =>
  Object.fromEntries(Object.entries(positions).map(([name, position]) => [idOf(name), String(position)]));

export interface Mounted {
  readonly order: OrderElement;
  readonly announced: string[];
  readonly changes: ChangeDetail[];
}

function context(locale: string, announced: string[]): ElementContext {
  const i18n = createI18n({ catalogs: [...playerMessages, ...orderUiMessages] });
  return {
    locale,
    t: (key, params) => {
      const own = i18n.t(locale, 'astl.order', key, params);
      return own === key ? i18n.t(locale, 'astl.player', key, params) : own;
    },
    announce: (message) => announced.push(message),
    number: 0,
    seed: null,
  };
}

export async function mount(
  markup: string,
  options: { readonly locale?: string; readonly width?: number; readonly dir?: 'ltr' | 'rtl' } = {},
): Promise<Mounted> {
  installTokens();
  const host = document.createElement('div');
  host.className = 'astl-test-canvas astl-theme';
  host.lang = 'en';
  host.dir = options.dir ?? 'ltr';
  host.style.inlineSize = `${options.width ?? 480}px`;
  host.innerHTML = markup;
  const order = host.querySelector('astl-order') as OrderElement;
  const announced: string[] = [];
  order.attach(context(options.locale ?? 'en', announced));
  const changes: ChangeDetail[] = [];
  order.addEventListener(PlayerEvent.change, (e) => changes.push((e as CustomEvent<ChangeDetail>).detail));
  document.body.append(host);
  await order.updateComplete;
  return { order, announced, changes };
}

export const rootOf = (order: OrderElement): ShadowRoot => order.shadowRoot as ShadowRoot;

/** What an element says, on one line. */
export const said = (el: Element | null | undefined): string =>
  (el?.textContent ?? '').replace(/\s+/g, ' ').trim();

/** What a control is described by, each on one line. */
export const describedBy = (order: OrderElement, control: Element | undefined): string[] =>
  (control?.getAttribute('aria-describedby') ?? '')
    .split(' ')
    .filter((ref) => ref !== '')
    .map((ref) => said(rootOf(order).getElementById(ref)));
