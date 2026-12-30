/**
 * The fixture matrix driver of `<astl-recording>` (see testing/driver.ts), in a player with a place for recordings
 * (testing/files.ts). The matrix gives nobody a microphone, and a file is chosen in the browser's own window, which no key
 * reaches: the address of one is set, as when the page was loaded again, and what the keyboard then does is take it out.
 * Its answer is optional and gets no verdict and no solution. Test-only.
 */
import { type ComponentDriver, shownChildren, text } from '../../testing/driver.js';
import { recordingManifest } from '../manifest.js';

interface Model {
  /** In seconds. */
  readonly max: number;
}

interface Shown {
  /** What can be listened to, by its length; the name of a file that is no sound; null without an answer. */
  readonly file: string | null;
  /** What is said of it. */
  readonly said: string;
  readonly buttons: readonly string[];
  /** The line under the buttons, or in place of them. */
  readonly note: string;
}

const rootOf = (element: Element): ShadowRoot => element.shadowRoot as ShadowRoot;
const buttonsOf = (element: Element): HTMLButtonElement[] => [
  ...rootOf(element).querySelectorAll<HTMLButtonElement>('button'),
];
const nameOf = (button: Element): string => button.getAttribute('aria-label') ?? text(button);
const firstSentence = (words: string): string => words.split('.')[0] ?? '';

/** Input: none. */
export const driver: ComponentDriver<Model, never> = {
  tag: recordingManifest.tag,
  model: ({ attrs }) => ({ max: Number(attrs.max ?? 60) }),
  plan(component, values) {
    const value = values[component.id];
    const own = value === undefined ? {} : { [component.id]: value };
    return { input: null, programmatic: own, rejected: [], sent: own };
  },
  emptyUnits: () => 0,
  stops: buttonsOf,
  answer: (element) => buttonsOf(element).map(() => 'Tab' as const),
  // The last button of an attached recording takes it out; with none, the buttons ask for what the matrix has not got.
  edit(element) {
    const attached = rootOf(element).querySelector('.done') !== null;
    return attached ? { focus: buttonsOf(element).at(-1) as HTMLElement, steps: ['Enter'] } : null;
  },
  read(element): Shown {
    const root = rootOf(element);
    return {
      file: text(root.querySelector('.time') ?? root.querySelector('strong')) || null,
      said: text(root.querySelector('.done')),
      buttons: buttonsOf(element).map(nameOf),
      note: firstSentence(text(root.querySelector('.note, .zone.off'))),
    };
  },
  expected(component, state, t): Shown {
    const address = state.answers[component.id] ?? '';
    if (address !== '') {
      const sound = address.endsWith('.wav');
      // The tunes of testing/files.ts: a quarter of a second for each sign of the address.
      const length = `0:${String(Math.round(address.length / 4)).padStart(2, '0')}`;
      const keys = [...(sound ? ['ui.play'] : []), ...(state.disabled ? [] : ['ui.again', 'ui.remove'])];
      return {
        file: sound ? `0:00 ${t('ui.of', { length })}` : address.slice(address.lastIndexOf('/') + 1),
        said: t('ui.attached'),
        buttons: keys.map((key) => t(key)),
        note: '',
      };
    }
    const [minutes, seconds] = component.max < 120 ? [0, component.max] : [component.max / 60, 0];
    const length = t('ui.length', { minutes, seconds, both: 'no' });
    return {
      file: null,
      said: '',
      buttons: state.disabled ? [] : [t('ui.record'), t('ui.choose')],
      note: firstSentence(state.disabled ? t('ui.none') : t('ui.limit', { length, can: 'yes' })),
    };
  },
  texts(element, _component, t) {
    const root = rootOf(element);
    const [record, choose] = buttonsOf(element);
    return [
      ...shownChildren(element, 'astl-prompt'),
      ['the microphone', text(record), t('ui.record')],
      ['the picker', text(choose), t('ui.choose')],
      ['the picker offers sounds', choose?.nextElementSibling?.getAttribute('accept'), 'audio/*'],
      [
        'the buttons are described by how long it may be',
        buttonsOf(element).map((one) => one.getAttribute('aria-describedby')),
        buttonsOf(element).map(() => root.querySelector('p[id]')?.id),
      ],
    ];
  },
  overlap: (root) => [
    [
      ['prompt', root.querySelector('legend')],
      ['zone', root.querySelector('.zone')],
    ],
    [
      ['sound', root.querySelector('.line')],
      ['said', root.querySelector('.done')],
      ['buttons', root.querySelector('.row')],
      ['note', root.querySelector('.note')],
    ],
    [
      ['play', root.querySelector('[part~="play"]')],
      ['drawing', root.querySelector('.wave')],
      ['time', root.querySelector('.time')],
    ],
  ],
};
