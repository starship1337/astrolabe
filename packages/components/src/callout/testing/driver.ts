/**
 * The fixture matrix driver of `<astl-callout>` (see testing/driver.ts): nothing to answer and nothing to focus; in
 * every state it shows its icon, its kind label and its content. Test-only.
 */
import { textContent } from '@astrolabe/core';
import { type ComponentDriver, isVisible, tabs, text } from '../../testing/driver.js';
import { calloutManifest } from '../manifest.js';

interface Model {
  readonly kind: string;
  /** Whether it has text to show (a callout left empty shows its label only). */
  readonly says: boolean;
}

interface Shown {
  readonly role: string | null;
  /** The label the note is named by. */
  readonly name: string | null;
  readonly icon: boolean;
}

const labelOf = (shadow: ShadowRoot) => shadow.querySelector<HTMLElement>('[part~="label"]');

export const driver: ComponentDriver<Model, never> = {
  tag: calloutManifest.tag,
  model: (el) => ({ kind: el.attrs.kind ?? 'info', says: textContent(el).trim() !== '' }),
  plan: () => ({ input: null, programmatic: {}, rejected: [], sent: {} }),
  emptyUnits: () => 0,
  // The links in its content, if any: the callout itself has nothing to focus.
  stops: (element) => [...element.querySelectorAll<HTMLElement>('a[href]')],
  answer: (element) => tabs(element.querySelectorAll('a[href]').length),
  read(element): Shown {
    const shadow = element.shadowRoot as ShadowRoot;
    const note = shadow.querySelector('[part~="callout"]');
    const by = note?.getAttribute('aria-labelledby') ?? '';
    return {
      role: note?.getAttribute('role') ?? null,
      name: by === '' ? null : text(shadow.getElementById(by)),
      icon: isVisible(shadow.querySelector('[part~="icon"]')),
    };
  },
  expected: (component, _state, t): Shown => ({
    role: 'note',
    name: t(`ui.kind.${component.kind}`),
    icon: true,
  }),
  texts(element, component, t) {
    const shadow = element.shadowRoot as ShadowRoot;
    const slot = shadow.querySelector('slot');
    return [
      ['label', isVisible(labelOf(shadow)) && text(labelOf(shadow)), t(`ui.kind.${component.kind}`)],
      [
        'content shown',
        (slot?.assignedNodes() ?? []).some((n) => (n.textContent ?? '').trim() !== ''),
        component.says,
      ],
    ];
  },
  overlap: (shadow) => [
    [
      ['icon', shadow.querySelector('[part~="icon"]')],
      ['label', labelOf(shadow)],
      ['body', shadow.querySelector('[part~="body"]')],
    ],
  ],
};
