/**
 * The fixture matrix driver of `<astl-video>` (see testing/driver.ts): nothing to answer, and the same in every
 * state. A file is the browser's player, whose Tab stops in Chromium are the element itself and, once the file's
 * metadata loaded, its own controls, which focus events do not tell apart (the walk sees the element once; the
 * fixtures' media hosts do not resolve here, so the element is all). A provider video is its Play button: the matrix
 * never presses it, so nothing loads from the provider. Test-only.
 */
import type { ElementNode } from '@astrolabe/core';
import { type ComponentDriver, isVisible, tabs, text } from '../../testing/driver.js';
import { videoManifest } from '../manifest.js';

/** Tab stops of Chromium's video controls: with the file's metadata, and when it failed to load. */
const NATIVE_STOPS = { loaded: 7, failed: 1 } as const;

interface Model {
  readonly label: string;
  readonly provider: 'youtube' | 'vimeo' | null;
  /** The captions' language, when the file has captions. */
  readonly captions: string | null;
}

interface Shown {
  readonly title: string;
  /** The Play button's name and description, or the player's controls and how it loads. */
  readonly control: Readonly<Record<string, string | boolean | null>>;
  /** A provider's frame: none until Play. */
  readonly frames: number;
}

const playerOf = (element: Element) =>
  element.shadowRoot?.querySelector<HTMLElement>('[part~="player"]') ?? null;
const playOf = (element: Element) =>
  element.shadowRoot?.querySelector<HTMLButtonElement>('[part~="play"]') ?? null;
const byIds = (root: ShadowRoot, ids: string | null) =>
  (ids ?? '')
    .split(' ')
    .map((id) => text(root.getElementById(id)))
    .join(' ');

export const driver: ComponentDriver<Model, never> = {
  tag: videoManifest.tag,
  model(el: ElementNode): Model {
    const provider =
      el.attrs.youtube !== undefined ? 'youtube' : el.attrs.vimeo !== undefined ? 'vimeo' : null;
    return {
      label: el.attrs.label ?? '',
      provider,
      captions: el.attrs.captions === undefined ? null : (el.attrs['captions-lang'] ?? 'en'),
    };
  },
  plan: () => ({ input: null, programmatic: {}, rejected: [], sent: {} }),
  emptyUnits: () => 0,
  stops(element, component) {
    if (component.provider !== null) return [playOf(element) as HTMLButtonElement];
    const player = playerOf(element) as HTMLVideoElement;
    const count = player.readyState > 0 ? NATIVE_STOPS.loaded : NATIVE_STOPS.failed;
    return Array.from({ length: count }, () => player);
  },
  answer: (element, component) => tabs(driver.stops(element, component).length),
  read(element): Shown {
    const root = element.shadowRoot as ShadowRoot;
    const play = playOf(element);
    const media = root.querySelector('video');
    const track = media?.querySelector('track') ?? null;
    const control =
      play !== null
        ? {
            name: byIds(root, play.getAttribute('aria-labelledby')),
            description: byIds(root, play.getAttribute('aria-describedby')),
          }
        : {
            name: byIds(root, media?.getAttribute('aria-labelledby') ?? null),
            controls: media?.controls ?? false,
            preload: media?.getAttribute('preload') ?? null,
            captions: track === null ? null : `${track.kind} ${track.srclang} default=${track.default}`,
          };
    return {
      title: text(root.querySelector('[part~="title"]')),
      control,
      frames: root.querySelectorAll('iframe').length,
    };
  },
  expected(component, _state, t): Shown {
    const control =
      component.provider !== null
        ? {
            name: `${t('ui.play')} ${component.label}`,
            description: t('ui.loads', { provider: component.provider }),
          }
        : {
            name: component.label,
            controls: true,
            preload: 'metadata',
            captions: component.captions === null ? null : `captions ${component.captions} default=true`,
          };
    return { title: component.label, control, frames: 0 };
  },
  texts(element, component, t, locale) {
    const root = element.shadowRoot as ShadowRoot;
    const play = playOf(element);
    const track = root.querySelector('track');
    const language = (tag: string) => new Intl.DisplayNames([locale], { type: 'language' }).of(tag) ?? tag;
    return [
      ['title shown', isVisible(root.querySelector('[part~="title"]')), true],
      ['play', text(play?.querySelector('.play')), component.provider === null ? '' : t('ui.play')],
      [
        'what Play loads',
        text(root.querySelector('.loads')),
        component.provider === null ? '' : t('ui.loads', { provider: component.provider }),
      ],
      [
        'captions named in the UI language',
        track?.label ?? null,
        component.captions === null ? null : language(component.captions),
      ],
    ];
  },
  overlap: (shadow) => [
    [
      ['title', shadow.querySelector('[part~="title"]')],
      ['player', shadow.querySelector('[part~="player"], [part~="play"]')],
      ['what Play loads', shadow.querySelector('.loads')],
    ],
  ],
};
