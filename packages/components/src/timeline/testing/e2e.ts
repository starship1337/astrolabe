/**
 * The end-to-end driver of `<astl-timeline>` (see testing/e2e.ts), one way of answering per element: a field is a
 * native select of the events' letters (type-ahead: the letter); a marker is a slider (Home, then Page Up by a step and
 * the arrow keys by a snap); a letter's value is typed in its field; a card is picked with Space, moved as a marker
 * and put with Space. Test-only.
 */
import type { ElementNode } from '@astl/core';
import { childrenOf, type E2eDriver, type Key, press, typeAhead } from '../../testing/e2e.js';
import { axisOf, snapOf, snapOfAnswer, stepsTo } from '../axis.js';

const LETTERS = 'ABCDEFGHIJKL';
const MAX_LENGTH = 500;

/** An element's axis and snap as its attributes give them: the snap place of a value, and snap places per step. */
function snapping(attrs: Readonly<Record<string, string | undefined>>) {
  const axis = axisOf(attrs.min ?? null, attrs.max ?? null, attrs.step ?? null);
  if (typeof axis !== 'object') return null;
  const snap = snapOf(axis, attrs.snap ?? null);
  if (snap === 'snap') return null;
  return {
    place: (value: string) => snapOfAnswer(axis, snap, value),
    perStep: stepsTo({ n: 0, d: 1 }, snap.by, axis.step) ?? 1,
  };
}

export const driver: E2eDriver = {
  tag: 'astl-timeline',
  focus: (focus) => {
    if (focus.localName === 'select' && focus.data.field !== undefined)
      return { kind: 'field', value: focus.data.field };
    const item = focus.data.item;
    if (item === undefined) return {};
    if (focus.localName === 'input') return { kind: 'value', value: item };
    if (focus.localName === 'button') return { kind: 'card', value: item };
    return { kind: 'marker', value: item };
  },
  slots: (focus) => (['field', 'marker', 'value', 'card'].includes(focus.kind) ? [focus.value] : []),
  async enter(page, focus, values) {
    const attrs = await page.evaluate((host) => {
      const element = document.querySelector('astl-player')?.shadowRoot?.querySelector(`[id="${host}"]`);
      return {
        events: [...(element?.querySelectorAll(':scope > astl-timeline-event') ?? [])].map((e) => e.id),
        min: element?.getAttribute('min') ?? undefined,
        max: element?.getAttribute('max') ?? undefined,
        step: element?.getAttribute('step') ?? undefined,
        snap: element?.getAttribute('snap') ?? undefined,
      };
    }, focus.host);
    for (const value of values.values()) {
      if (focus.kind === 'field') {
        const letter = LETTERS[attrs.events.indexOf(value)];
        if (letter === undefined) throw new Error(`timeline ${focus.host} has no event ${value}`);
        await typeAhead(page, letter);
      } else if (focus.kind === 'value') {
        await page.keyboard.insertText(value);
      } else {
        const axis = snapping({ min: attrs.min, max: attrs.max, step: attrs.step, snap: attrs.snap });
        const k = axis?.place(value) ?? null;
        if (axis === null || k === null) throw new Error(`timeline ${focus.host} has no place ${value}`);
        const keys: Key[] = [
          'Home',
          ...Array.from({ length: Math.floor(k / axis.perStep) }, (): Key => 'PageUp'),
          ...Array.from({ length: k % axis.perStep }, (): Key => 'ArrowRight'),
        ];
        if (focus.kind === 'card') await press(page, 'Space', ...keys, 'Space');
        else await press(page, ...keys);
      }
    }
    return false;
  },
  playable(element: ElementNode, values) {
    const mode = element.attrs.mode;
    if (mode === 'points')
      return Object.values(values).every((value) => value.length <= MAX_LENGTH) ? values : null;
    if (mode === 'marks' || mode === 'place') {
      const axis = snapping(element.attrs);
      return axis !== null && Object.values(values).every((value) => axis.place(value) !== null)
        ? values
        : null;
    }
    const events = childrenOf(element, 'astl-timeline-event').map((e) => e.attrs.id ?? '');
    return Object.values(values).every((value) => events.includes(value)) ? values : null;
  },
};
