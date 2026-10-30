/**
 * The fixture matrix driver of `<astl-word-bank>` (see testing/driver.ts): no slots of its own (its gaps hold the
 * answers, and their driver enters them from the gaps), every word a tab stop, placed words shown as placed. Test-only.
 */
import { byId, type ComponentDriver, isVisible, shownChildren, tabs, text } from '../../testing/driver.js';
import { wordBankManifest } from '../manifest.js';

interface WordBankModel {
  /** Word ids in view order. */
  readonly words: readonly string[];
  readonly reuse: boolean;
}

interface WordShown {
  readonly id: string;
  /** A gap holds it (a bank without reuse). */
  readonly placed: boolean;
  readonly locked: boolean;
}

const buttonsOf = (element: Element) => [
  ...(element.shadowRoot?.querySelectorAll<HTMLButtonElement>('[part~="word"] > button') ?? []),
];

export const driver: ComponentDriver<WordBankModel, never> = {
  tag: wordBankManifest.tag,
  model: (el) => ({
    words: el.children.flatMap((n) =>
      n.type === 'element' && n.tag === 'astl-word' ? [n.attrs.id ?? ''] : [],
    ),
    reuse: Object.hasOwn(el.attrs, 'reuse'),
  }),
  plan: () => ({ input: null, programmatic: {}, rejected: [], sent: {} }),
  emptyUnits: () => 0,
  stops: (element) => buttonsOf(element).filter((button) => !button.disabled),
  answer: (element) => tabs(buttonsOf(element).filter((button) => !button.disabled).length),
  read: (element): readonly WordShown[] =>
    [...(element.shadowRoot?.querySelectorAll<HTMLElement>('[part~="word"]') ?? [])]
      .map((chip) => ({
        id: chip.dataset.word ?? '',
        placed: chip.hasAttribute('data-placed'),
        locked: (chip.querySelector('button') as HTMLButtonElement).disabled,
      }))
      .sort(byId),
  // Its words are placed where some gap holds them: an answer that is one of its (opaque, so unique) word ids.
  expected(component, state): readonly WordShown[] {
    const held = new Set(Object.values(state.answers));
    return component.words
      .map((id) => ({ id, placed: !component.reuse && held.has(id), locked: state.disabled }))
      .sort(byId);
  },
  texts(element, _component, t) {
    const shadow = element.shadowRoot as ShadowRoot;
    const hint = shadow.querySelector('.hint');
    return [
      ['label', text(shadow.querySelector('legend > bdi')), t('ui.label')],
      ['hint', isVisible(hint) && text(hint), t('ui.hint')],
      ...shownChildren(element, 'astl-word'),
    ];
  },
  overlap: (shadow) => [
    [
      ['label', shadow.querySelector('legend')],
      ['words', shadow.querySelector('.words')],
    ],
  ],
};
