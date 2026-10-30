/**
 * The fixture matrix driver of `<astl-audio>` (see testing/driver.ts): nothing to answer, and the same in every
 * state. The browser's player has Tab stops of its own in Chromium, more once the file's metadata loaded (the walk
 * sees the element once; the fixtures' media hosts do not resolve here); then the transcript's summary, closed.
 * Test-only.
 */
import { type ElementNode, textContent } from '@astrolabe/core';
import { type ComponentDriver, isVisible, tabs, text } from '../../testing/driver.js';
import { audioManifest } from '../manifest.js';

/** Tab stops of Chromium's audio controls: with the file's metadata, and when it failed to load. */
const NATIVE_STOPS = { loaded: 6, failed: 2 } as const;

interface Model {
  readonly label: string;
  /** The transcript's lines, as the view holds them; null without one. */
  readonly transcript: string | null;
}

interface Shown {
  readonly title: string | null;
  /** The player's name, controls and how it loads. */
  readonly player: Readonly<Record<string, string | boolean>>;
  /** The transcript: the slotted lines and whether they show; null without one. */
  readonly transcript: { readonly lines: string; readonly open: boolean } | null;
}

const summaryOf = (element: Element) => element.shadowRoot?.querySelector('summary') ?? null;

export const driver: ComponentDriver<Model, never> = {
  tag: audioManifest.tag,
  model(el: ElementNode): Model {
    const transcript = el.children.find(
      (n): n is ElementNode => n.type === 'element' && n.tag === 'astl-transcript',
    );
    return {
      label: (el.attrs.label ?? '').trim(),
      transcript: transcript === undefined ? null : textContent(transcript),
    };
  },
  plan: () => ({ input: null, programmatic: {}, rejected: [], sent: {} }),
  emptyUnits: () => 0,
  stops(element) {
    const player = element.shadowRoot?.querySelector('audio') as HTMLAudioElement;
    const count = player.readyState > 0 ? NATIVE_STOPS.loaded : NATIVE_STOPS.failed;
    const summary = summaryOf(element);
    return [...Array.from({ length: count }, () => player), ...(summary === null ? [] : [summary])];
  },
  answer: (element, component) => tabs(driver.stops(element, component).length),
  read(element): Shown {
    const root = element.shadowRoot as ShadowRoot;
    const audio = root.querySelector('audio');
    const details = root.querySelector('details');
    const slotted = details?.querySelector('slot')?.assignedElements()[0];
    return {
      title:
        root.querySelector('[part~="title"]') === null ? null : text(root.querySelector('[part~="title"]')),
      player: {
        name: text(root.getElementById(audio?.getAttribute('aria-labelledby') ?? '')),
        controls: audio?.controls ?? false,
        preload: audio?.getAttribute('preload') ?? '',
      },
      transcript: details === null ? null : { lines: slotted?.textContent ?? '', open: details.open },
    };
  },
  expected: (component): Shown => ({
    title: component.label === '' ? null : component.label,
    player: { name: component.label, controls: true, preload: 'metadata' },
    transcript: component.transcript === null ? null : { lines: component.transcript, open: false },
  }),
  texts(element, component, t) {
    const summary = summaryOf(element);
    return [
      [
        'summary',
        summary === null ? null : text(summary),
        component.transcript === null ? null : t('ui.transcript'),
      ],
      ['player shown', isVisible(element.shadowRoot?.querySelector('audio')), true],
    ];
  },
  overlap: (shadow) => [
    [
      ['title', shadow.querySelector('[part~="title"]')],
      ['player', shadow.querySelector('audio')],
      ['transcript', shadow.querySelector('summary')],
    ],
  ],
};
