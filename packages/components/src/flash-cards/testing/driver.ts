/**
 * The fixture matrix driver of `<astl-flash-cards>` (see testing/driver.ts): nothing to answer. The matrix only Tabs
 * past the deck (card, previous, next), so in every state it shows the front of the first card. Test-only.
 */
import type { ElementNode, Node } from '@astrolabe/core';
import { type ComponentDriver, isVisible, tabs, text } from '../../testing/driver.js';
import { flashCardsManifest } from '../manifest.js';

interface Model {
  readonly total: number;
  /** What the first front says (its text, pictures by their alt text), and its place among the children. */
  readonly first: string;
  readonly at: number;
}

interface Shown {
  readonly side: string | null;
  readonly caption: string;
  readonly name: string | null;
  /** The light-DOM child the card shows. */
  readonly slotted: string | null;
}

const spoken = (nodes: readonly Node[]): string =>
  nodes
    .map((n) =>
      n.type === 'text' ? n.value : n.tag === 'img' ? ` ${n.attrs.alt ?? ''} ` : spoken(n.children),
    )
    .join('');

const cardOf = (element: Element) =>
  element.shadowRoot?.querySelector<HTMLButtonElement>('[part~="card"]') ?? null;
const navOf = (element: Element) => [
  ...(element.shadowRoot?.querySelectorAll<HTMLButtonElement>('[part~="previous"], [part~="next"]') ?? []),
];

export const driver: ComponentDriver<Model, never> = {
  tag: flashCardsManifest.tag,
  model(element) {
    const children = element.children.filter((n): n is ElementNode => n.type === 'element');
    const fronts = children.filter((n) => n.tag === 'astl-front');
    const first = fronts[0];
    return {
      total: fronts.length,
      first: spoken(first?.children ?? [])
        .replace(/\s+/g, ' ')
        .trim(),
      at: first === undefined ? -1 : children.indexOf(first),
    };
  },
  plan: () => ({ input: null, programmatic: {}, rejected: [], sent: {} }),
  emptyUnits: () => 0,
  stops: (element) => [cardOf(element) as HTMLButtonElement, ...navOf(element)],
  answer: (element) => tabs(1 + navOf(element).length),
  read(element): Shown {
    const card = cardOf(element);
    const slotted = card?.querySelector('slot')?.assignedElements()[0];
    return {
      side: card?.dataset.side ?? null,
      caption: text(card?.querySelector('[part~="side"]')),
      name: card?.getAttribute('aria-label') ?? null,
      slotted:
        slotted === undefined ? null : `${slotted.localName} ${[...element.children].indexOf(slotted)}`,
    };
  },
  expected(component, _state, t): Shown {
    const caption = t('ui.card', { n: 1, total: component.total, side: 'front' });
    return {
      side: 'front',
      caption,
      name: t('ui.name', { card: caption, text: component.first }),
      slotted: `astl-front ${component.at}`,
    };
  },
  texts(element, component, t) {
    const root = element.shadowRoot as ShadowRoot;
    const nav = navOf(element).map(text);
    const front = cardOf(element)?.querySelector('slot')?.assignedElements()[0];
    return [
      ['hint', text(root.querySelector('.hint')), t('ui.hint', { total: component.total })],
      ['card described by the hint', cardOf(element)?.getAttribute('aria-describedby'), 'hint'],
      ['previous and next', nav, component.total > 1 ? [t('ui.previous'), t('ui.next')] : []],
      ['first front shown', isVisible(front), true],
    ];
  },
  overlap: (shadow) => [
    [
      ['hint', shadow.querySelector('.hint')],
      ['card', shadow.querySelector('[part~="card"]')],
      ['previous', shadow.querySelector('[part~="previous"]')],
      ['next', shadow.querySelector('[part~="next"]')],
    ],
    [
      ['side', shadow.querySelector('[part~="side"]')],
      ['face', shadow.querySelector('.face')],
    ],
  ],
};
