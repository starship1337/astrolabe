/**
 * The fixture matrix driver of `<astl-audio>` (see testing/driver.ts): nothing to answer, and the same in every
 * state. Chromium's controls of a media element that has loaded nothing (`preload="none"`) are three Tab stops, the
 * element itself and two of its own (the walk sees the element once); then the transcript's summary, closed.
 * Test-only.
 */
import { type ElementNode, textContent } from '@astrolabe/core';
import { type ComponentDriver, isVisible, tabs, text } from '../../testing/driver.js';
import { audioManifest } from '../manifest.js';

/** Tab stops of the browser's controls of a media element with nothing loaded. */
const NATIVE_STOPS = 3;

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
    const summary = summaryOf(element);
    return [...Array.from({ length: NATIVE_STOPS }, () => player), ...(summary === null ? [] : [summary])];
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
    player: { name: component.label, controls: true, preload: 'none' },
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
