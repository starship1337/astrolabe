/**
 * The fixture matrix driver of `<astl-upload>` (see testing/driver.ts), in a player with a place for files
 * (testing/files.ts). A file is chosen in the browser's own window, which no key of the matrix reaches: the address of
 * one is set, as when the page was loaded again, and what the keyboard then does is take it out. Its answer is optional
 * and gets no verdict and no solution. Test-only.
 */
import { type ComponentDriver, isVisible, shownChildren, text } from '../../testing/driver.js';
import { uploadManifest } from '../manifest.js';

interface Model {
  readonly kinds: readonly string[];
  /** In megabytes. */
  readonly max: number;
}

interface Shown {
  /** The name of the attached file, and what is said of it; null without one. */
  readonly file: readonly [name: string, said: string] | null;
  /** The picture itself, not the sign of a file. */
  readonly picture: boolean;
  readonly buttons: readonly string[];
  /** The line under the buttons, or in place of them. */
  readonly note: string;
}

const rootOf = (element: Element): ShadowRoot => element.shadowRoot as ShadowRoot;
const buttonsOf = (element: Element): HTMLButtonElement[] => [
  ...rootOf(element).querySelectorAll<HTMLButtonElement>('button'),
];
const nameOf = (address: string): string => address.slice(address.lastIndexOf('/') + 1);
/** On a phone there is also a button for the camera; the matrix runs in a browser that has none. */
const camera = (): boolean => 'capture' in HTMLInputElement.prototype;

/** Input: none. */
export const driver: ComponentDriver<Model, never> = {
  tag: uploadManifest.tag,
  model: ({ attrs }) => ({
    kinds: (attrs.accept ?? 'image pdf').split(' '),
    max: Number(attrs.max ?? 10),
  }),
  plan(component, values) {
    const value = values[component.id];
    const own = value === undefined ? {} : { [component.id]: value };
    return { input: null, programmatic: own, rejected: [], sent: own };
  },
  emptyUnits: () => 0,
  stops: buttonsOf,
  answer: (element) => buttonsOf(element).map(() => 'Tab' as const),
  // The last button of an attached file takes it out; with none, a button only opens the browser's window.
  edit(element) {
    const attached = rootOf(element).querySelector('strong') !== null;
    return attached ? { focus: buttonsOf(element).at(-1) as HTMLElement, steps: ['Enter'] } : null;
  },
  read(element): Shown {
    const root = rootOf(element);
    const name = root.querySelector('strong');
    return {
      file: name === null ? null : [text(name), text(root.querySelector('.done'))],
      picture: root.querySelector('[part="picture"] canvas') !== null,
      buttons: buttonsOf(element).map(text),
      note: text(root.querySelector('.note, .zone.off')).split('.')[0] ?? '',
    };
  },
  expected(component, state, t): Shown {
    const address = state.answers[component.id] ?? '';
    if (address !== '') {
      const picture = !address.endsWith('.pdf');
      return {
        file: [nameOf(address), t('ui.attached', { kind: picture ? 'image' : 'file' })],
        picture,
        buttons: state.disabled ? [] : [t('ui.replace'), t('ui.remove')],
        note: '',
      };
    }
    const start = [...(camera() && component.kinds.includes('image') ? ['ui.photo'] : []), 'ui.choose'];
    const kinds = component.kinds.length > 1 ? 'both' : (component.kinds[0] ?? '');
    return {
      file: null,
      picture: false,
      buttons: state.disabled ? [] : start.map((key) => t(key)),
      note: (state.disabled ? t('ui.none') : t('ui.limit', { kinds, size: `${component.max} MB` })).replace(
        /\.$/,
        '',
      ),
    };
  },
  texts(element, component, t) {
    const root = rootOf(element);
    const [choose] = buttonsOf(element).slice(-1);
    const picker = choose?.nextElementSibling;
    return [
      ...shownChildren(element, 'astl-prompt'),
      ['button', text(choose), t('ui.choose')],
      [
        'the picker offers what the question takes',
        [...new Set((picker?.getAttribute('accept') ?? '').split(',').map((type) => type.split('/')[0]))],
        [...component.kinds.map((kind) => (kind === 'pdf' ? 'application' : kind))],
      ],
      [
        'the buttons are described by what can be attached',
        buttonsOf(element).map((one) => one.getAttribute('aria-describedby')),
        buttonsOf(element).map(() => root.querySelector('p[id]')?.id),
      ],
      ['that a file can be dropped', isVisible(root.querySelector('.drop')), true],
    ];
  },
  overlap: (root) => [
    [
      ['prompt', root.querySelector('legend')],
      ['zone', root.querySelector('.zone')],
    ],
    [
      ['picture', root.querySelector('[part="picture"]')],
      ['name', root.querySelector('strong')],
      ['size', root.querySelector('.size')],
      ['said', root.querySelector('.done')],
      ['buttons', root.querySelector('.row')],
    ],
  ],
};
