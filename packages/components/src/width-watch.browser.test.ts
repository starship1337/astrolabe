/**
 * The built-ins that lay themselves out by their own width (`WidthWatch`): in every layout an author or a host puts
 * them in, they take the width their content needs, never none, and follow it with no ResizeObserver loop. As size
 * containers they took none in a box sized by its content: a floated true or false or label was 0 px wide.
 */
import type { ElementRegistration } from '@astl/player';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { elementContext, installTokens } from '../../player/src/testing/index.js';
import { imageLabelElement } from './image-label/element.js';
import { matchElement } from './match/element.js';
import type { PlayerElement } from './testing/driver.js';
import { type FixtureModel, fixtureModels } from './testing/models.js';
import { trueFalseElement } from './true-false/element.js';

const models = await fixtureModels();
const byName = (name: string) => models.find((m) => m.name === name) as FixtureModel;

/** Each element, a fixture of it, and what its own width switches: the attribute and the element that holds it. */
const CASES: readonly {
  readonly registration: ElementRegistration;
  readonly fixture: string;
  readonly holder: string;
  readonly attribute: string;
  /** Whether the attribute is on at `rem` rem of the element's width. */
  readonly on: (rem: number) => boolean;
}[] = [
  {
    registration: matchElement,
    fixture: 'match-lines-long-words',
    holder: '.board',
    attribute: 'data-narrow',
    on: (rem) => rem <= 30,
  },
  {
    registration: trueFalseElement,
    fixture: 'true-false-basic',
    holder: '.statements',
    attribute: 'data-wide',
    on: (rem) => rem >= 36,
  },
  {
    registration: imageLabelElement,
    fixture: 'image-label-compass',
    holder: 'fieldset',
    attribute: 'data-wide',
    on: (rem) => rem >= 34,
  },
];

/** The layouts the element is put in, each in a frame of the width under test. */
const LAYOUTS: Readonly<Record<string, (element: HTMLElement) => HTMLElement>> = {
  'the flow': (element) => wrap('', element),
  'a float on the element': (element) => {
    element.style.setProperty('float', 'inline-start');
    return wrap('', element);
  },
  'a floated frame': (element) => wrap('', wrap('float: inline-start', element)),
  'an inline-block': (element) => wrap('', wrap('display: inline-block', element)),
  'a flex row, beside an aside': (element) => {
    const aside = document.createElement('aside');
    aside.style.cssText = 'inline-size: 120px; flex: none';
    return wrap('display: flex', aside, element);
  },
  'a grid column sized auto': (element) => wrap('display: grid; grid-template-columns: auto', element),
  'a table cell': (element) => {
    const table = document.createElement('table');
    const row = table.insertRow();
    row.insertCell().textContent = 'Topic';
    row.insertCell().append(element);
    return wrap('', table);
  },
  'two columns, as astl-columns lays them out': (element) => {
    const [one, two] = [document.createElement('div'), document.createElement('div')];
    for (const column of [one, two]) column.style.cssText = 'flex: 1 1 0; min-inline-size: min(10rem, 100%)';
    one.textContent = 'Left column.';
    two.append(element);
    return wrap('display: flex; flex-wrap: wrap; gap: 16px', one, two);
  },
};

function wrap(style: string, ...children: HTMLElement[]): HTMLElement {
  const box = document.createElement('div');
  box.style.cssText = style;
  box.append(...children);
  return box;
}

/** Two frames: a resize applies a frame later. */
const frames = () =>
  new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve(null))));

function element(registration: ElementRegistration, fixture: string): PlayerElement {
  const template = document.createElement('template');
  template.innerHTML = byName(fixture).view;
  const el = document.importNode(
    template.content.querySelector(registration.manifest.tag) as Element,
    true,
  ) as PlayerElement;
  customElements.upgrade(el);
  el.attach(
    elementContext([registration], registration.manifest.tag, { locale: 'pl', number: 0, seed: null }),
  );
  return el;
}

beforeAll(async () => {
  for (const { registration } of CASES)
    if (!customElements.get(registration.manifest.tag))
      customElements.define(registration.manifest.tag, registration.element);
  await page.viewport(1280, 1000);
});

afterEach(() => {
  document.body.replaceChildren();
});

describe('built-ins laid out by their own width', () => {
  for (const { registration, fixture, holder, attribute, on } of CASES) {
    it(`<${registration.manifest.tag}> takes the width its content needs in every layout, with no ResizeObserver loop`, async () => {
      installTokens();
      const loops: string[] = [];
      const onError = (event: ErrorEvent) => {
        if (event.message.includes('ResizeObserver')) loops.push(event.message);
      };
      window.addEventListener('error', onError);
      try {
        for (const width of [1000, 320]) {
          for (const [name, layout] of Object.entries(LAYOUTS)) {
            const frame = document.createElement('div');
            frame.className = 'astl-theme';
            frame.style.inlineSize = `${width}px`;
            const el = element(registration, fixture);
            frame.append(layout(el));
            document.body.append(frame);
            await frames();
            const box = el.getBoundingClientRect();
            // A size container took none here: 0 px in a float, an inline-block, a flex row and a grid column.
            expect(box.width, `${width} px, ${name}`).toBeGreaterThanOrEqual(150);
            expect(box.right, `${width} px, ${name}`).toBeLessThanOrEqual(
              frame.getBoundingClientRect().right + 0.5,
            );
            const rem = box.width / Number.parseFloat(getComputedStyle(document.documentElement).fontSize);
            const switched = el.shadowRoot?.querySelector(holder)?.hasAttribute(attribute);
            expect(switched, `${width} px, ${name}: ${attribute} at ${rem.toFixed(1)}rem`).toBe(on(rem));
            frame.remove();
          }
        }
        // In the flow through resizes: the layout follows a frame later.
        const frame = document.createElement('div');
        frame.className = 'astl-theme';
        const el = element(registration, fixture);
        frame.append(el);
        document.body.append(frame);
        for (const width of [1000, 330, 900, 300, 700]) {
          frame.style.inlineSize = `${width}px`;
          await frames();
          const rem =
            el.getBoundingClientRect().width /
            Number.parseFloat(getComputedStyle(document.documentElement).fontSize);
          expect(el.shadowRoot?.querySelector(holder)?.hasAttribute(attribute), `${width} px`).toBe(on(rem));
        }
      } finally {
        window.removeEventListener('error', onError);
      }
      expect(loops).toEqual([]);
    });

    it(`<${registration.manifest.tag}> shown from a hidden page, under an observer of its frame's size, lays itself out with no ResizeObserver loop`, async () => {
      installTokens();
      const loops: string[] = [];
      const onError = (event: ErrorEvent) => {
        if (event.message.includes('ResizeObserver')) loops.push(event.message);
      };
      window.addEventListener('error', onError);
      // The frame's whole box followed, as a player follows its host's width: a new layout applied inside the mark's
      // delivery changed the frame's height there, an observation no deeper than the mark's, which the browser skipped
      // and reported as a loop (once on every page turned to at a desktop's width).
      const followed = new ResizeObserver(() => {});
      try {
        for (const width of [1000, 320]) {
          const frame = document.createElement('div');
          frame.className = 'astl-theme';
          frame.style.inlineSize = `${width}px`;
          const hidden = wrap('display: none');
          const el = element(registration, fixture);
          hidden.append(el);
          frame.append(hidden);
          document.body.append(frame);
          followed.observe(frame);
          await frames();
          hidden.style.removeProperty('display');
          await frames();
          await frames();
          const rem =
            el.getBoundingClientRect().width /
            Number.parseFloat(getComputedStyle(document.documentElement).fontSize);
          expect(el.shadowRoot?.querySelector(holder)?.hasAttribute(attribute), `${width} px`).toBe(on(rem));
          followed.unobserve(frame);
          frame.remove();
        }
      } finally {
        followed.disconnect();
        window.removeEventListener('error', onError);
      }
      expect(loops).toEqual([]);
    });
  }
});
