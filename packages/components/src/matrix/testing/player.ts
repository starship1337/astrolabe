/**
 * Mounting fixtures in `<astl-player>` and driving them like a keyboard user: tab stops in DOM order, keyboard
 * scripts that answer a grading case, focus recording. What differs per component type comes from its driver
 * (testing/driver.ts). Test-only (excluded from the build).
 */

import {
  type AttemptPolicy,
  type Checker,
  type CheckRequest,
  PlayerEvent,
  PRACTICE_POLICY,
  type ReadyDetail,
  type Snapshot,
  type SubmitRequest,
} from '@astl/core';
import { localChecker } from '@astl/engine';
import { type AstlPlayer, definePlayer, type ElementRegistration } from '@astl/player';
import { vi } from 'vitest';
import { testElements } from '../../../../player/src/testing/components/index.js';
import { focusRingWidth, type TEST_THEMES } from '../../../../player/src/testing/index.js';
import { builtInStyleTemplates } from '../../../../tokens/src/index.js';
import { builtInElements } from '../../elements.js';
import type { ComponentModel, PlayerElement } from '../../testing/driver.js';
import { filesShown, testFiles } from '../../testing/files.js';
import { conformanceEngine } from '../../testing/fixtures.js';
import type { AnswerPlan, FixtureModel } from '../../testing/models.js';
import { press, type Step, tabs } from './keyboard.js';

/** Every built-in element, loaded up front, and the test-only ones: the matrix checks them all. */
export const registrations: readonly ElementRegistration[] = [
  ...(await Promise.all(builtInElements.map((entry) => entry.load()))),
  ...testElements,
];

export type { PlayerElement } from '../../testing/driver.js';

/** A token theme (light, dark, hc); components do not depend on the tokens package. */
export type Theme = (typeof TEST_THEMES)[number];

export interface Mounted {
  readonly model: FixtureModel;
  readonly player: AstlPlayer;
  readonly root: ShadowRoot;
  /** The fixed-width container around the player. */
  readonly host: HTMLElement;
  /** Buttons before and after the player: keyboard walks start and end there. */
  readonly start: HTMLButtonElement;
  readonly end: HTMLButtonElement;
  readonly ready: ReadyDetail | null;
  /** Requests the checker received. */
  readonly checks: CheckRequest[];
  readonly submits: SubmitRequest[];
  /** Component elements by id. */
  readonly elements: ReadonlyMap<string, PlayerElement>;
  /** What each driver's `atRest` measured on a fresh attempt (every page shown once), by id; empty when restored. */
  readonly atRest: ReadonlyMap<string, unknown>;
}

export interface MountOptions {
  readonly locale: string;
  readonly theme: Theme;
  readonly width: number;
  readonly policy?: AttemptPolicy;
  readonly snapshot?: Snapshot | null;
  readonly persist?: boolean;
}

let defined = false;

function button(label: string): HTMLButtonElement {
  const el = document.createElement('button');
  el.type = 'button';
  el.textContent = label;
  return el;
}

/** Waits for the player's and every element's pending render. */
export async function settle(mounted: Mounted): Promise<void> {
  await mounted.player.updateComplete;
  await Promise.all(
    [...mounted.elements.values()].map((el) => (el as { updateComplete?: unknown }).updateComplete),
  );
  // The browser's media controls (their Tab stops) depend on whether the file's metadata loaded: wait until each
  // media element has it, or has failed (the fixtures' media hosts do not resolve here).
  const media = [...mounted.elements.values()].flatMap((el) => [
    ...(el.shadowRoot?.querySelectorAll('video, audio') ?? []),
  ]) as HTMLMediaElement[];
  for (let frame = 0; frame < 300 && !media.every((m) => m.readyState > 0 || m.error !== null); frame++) {
    await new Promise((resolve) => requestAnimationFrame(resolve));
  }
  await filesShown(mounted.elements.values());
  // A table's box learns whether it scrolls (a stop of the keyboard then) from a ResizeObserver after a layout, and
  // updates a frame later; so does a timeline's axis, which fits its labels, fields and names to its width, a picture
  // to drag onto, whose fields stand on the picture or in a list (its buttons re-made under a Tab walk otherwise), and
  // the elements laid out by their own width (a true or false, a picture with labels, a match with lines, a board), a
  // diagram, whose nodes the player places a frame after it learns its width, a chart, drawn a frame after it, steps,
  // which stand in a row where they fit, margin notes, which stand in the margin where there is one, and a recording,
  // drawn with as many lines as its width holds.
  if (
    mounted.root.querySelector(
      '.astl-table, astl-timeline, astl-image-drop, astl-true-false, astl-image-label, astl-match, astl-drawing, astl-diagram, astl-chart, astl-steps, astl-note, astl-recording',
    ) !== null
  ) {
    for (let frame = 0; frame < 3; frame++) await new Promise((resolve) => requestAnimationFrame(resolve));
  }
}

/**
 * Mounts a fixture's view in a player of `width` px with the built-in elements and style templates and a local
 * checker over the fixture's key (recording every request), the way a host page would.
 */
export async function mountPlayer(model: FixtureModel, options: MountOptions): Promise<Mounted> {
  if (!defined) {
    definePlayer({ elements: registrations, styleTemplates: builtInStyleTemplates });
    defined = true;
  }
  const start = button('start');
  const end = button('end');
  const host = document.createElement('div');
  host.style.inlineSize = `${options.width}px`;
  const player = document.createElement('astl-player');
  player.locale = options.locale;
  player.theme = options.theme;
  player.persist = options.persist ?? false;
  player.fileStore = testFiles();
  host.append(player);
  document.body.append(start, host, end);
  const policy = options.policy ?? PRACTICE_POLICY;
  const local = localChecker(conformanceEngine(), model.key, policy);
  const checks: CheckRequest[] = [];
  const submits: SubmitRequest[] = [];
  const checker: Checker = {
    check: (request) => {
      checks.push(request);
      return local.check(request);
    },
    submit: (request) => {
      submits.push(request);
      return local.submit(request);
    },
  };
  let ready: ReadyDetail | null = null;
  player.addEventListener(
    PlayerEvent.ready,
    (event) => {
      ready = (event as CustomEvent<ReadyDetail>).detail;
    },
    { once: true },
  );
  await player.load({
    view: model.view,
    policy,
    checker,
    ...(options.snapshot === undefined ? {} : { snapshot: options.snapshot }),
  });
  const root = player.shadowRoot as ShadowRoot;
  const tags = new Set(registrations.map((r) => r.manifest.tag));
  // The card's: what a reference sheet holds asks nothing, so the models leave it out (see `expectReference`).
  const elements = new Map(
    [...root.querySelectorAll<PlayerElement>('.root > .canvas *')]
      .filter((el) => tags.has(el.localName))
      .map((el) => [el.id, el]),
  );
  const atRest = new Map<string, unknown>();
  const mounted: Mounted = {
    model,
    player,
    root,
    host,
    start,
    end,
    ready,
    checks,
    submits,
    elements,
    atRest,
  };
  await settle(mounted);
  if ((options.snapshot ?? null) === null && !options.persist) {
    // Pages are shown one by one so hidden pages are measured too; showing a page does not start the attempt.
    for (let index = 0; index < model.pages.length; index++) {
      if (index !== player.page) {
        player.goTo(index);
        await settle(mounted);
      }
      for (const component of model.pages[index]?.components ?? []) {
        const element = elements.get(component.id);
        const measured = element && component.driver.atRest?.(element);
        if (measured !== undefined) atRest.set(component.id, measured);
      }
    }
    if (player.page !== 0) {
      player.goTo(0);
      await settle(mounted);
    }
  }
  return mounted;
}

/** `<astl-page>` elements of the mounted view, in order. */
export function pageElements(mounted: Mounted): HTMLElement[] {
  return [...mounted.root.querySelectorAll<HTMLElement>('.root > .canvas astl-page')];
}

export function elementOf(mounted: Mounted, component: ComponentModel): PlayerElement {
  const element = mounted.elements.get(component.id);
  if (element === undefined)
    throw new Error(`${mounted.model.name}: <${component.tag}#${component.id}> missing`);
  return element;
}

/** A component element of the canvas, or one stop of its own: a link, a control of help (in DOM order, also for hidden pages). */
type CanvasItem =
  | { readonly component: ComponentModel; readonly element: PlayerElement }
  | { readonly stop: HTMLElement };

/**
 * Components, links with an href, the controls of help rows (hint, check, "Why?"), the box of a table while it
 * scrolls sideways (a stop of its own, before what the table holds) and a chart's button that shows its table, of one
 * page in DOM order (components are not entered: their stops are theirs).
 */
function canvasItems(mounted: Mounted, page: number): CanvasItem[] {
  const pageElement = pageElements(mounted)[page];
  if (pageElement === undefined) return [];
  const byId = new Map(mounted.model.components.map((i) => [i.id, i]));
  const items: CanvasItem[] = [];
  const walk = (parent: Element): void => {
    for (const child of parent.children) {
      const component = byId.get(child.id);
      const element = mounted.elements.get(child.id);
      if (component !== undefined && element === child) {
        items.push({ component, element });
        continue;
      }
      if (child.localName === 'a' && child.hasAttribute('href')) items.push({ stop: child as HTMLElement });
      if (child.classList.contains('astl-table-scroll') && (child as HTMLElement).tabIndex === 0)
        items.push({ stop: child as HTMLElement });
      // A chart's button that shows and hides its table.
      if (child.classList.contains('astl-chart-toggle')) items.push({ stop: child as HTMLElement });
      if (child.classList.contains('astl-help')) {
        // A row with nothing to show is hidden; on a hidden page its controls are stops once the page shows.
        if (!(child as HTMLElement).hidden)
          for (const control of child.querySelectorAll<HTMLElement>('button, summary'))
            items.push({ stop: control });
        continue;
      }
      walk(child);
    }
  };
  walk(pageElement);
  return items;
}

const visible = (el: Element) => el.getClientRects().length > 0;

/** The buttons over the content: the one that opens the view's reference sheets, if it has any, then the pages'. */
const headerStops = (mounted: Mounted) =>
  [...mounted.root.querySelectorAll<HTMLButtonElement>('.contents-bar button, .header button')].filter(
    visible,
  );

/** Every keyboard stop of the current page: header buttons, canvas stops (from the drivers), enabled footer buttons. */
export function tabStops(mounted: Mounted): HTMLElement[] {
  const footer = [...mounted.root.querySelectorAll<HTMLButtonElement>('.footer button')].filter(
    (b) => visible(b) && !b.disabled,
  );
  const canvas = canvasItems(mounted, mounted.player.page).flatMap((item): readonly HTMLElement[] =>
    'stop' in item ? [item.stop] : item.component.driver.stops(item.element, item.component),
  );
  return [...headerStops(mounted), ...canvas, ...footer];
}

/**
 * A readable name for a focus target, for comparing keyboard walks. Inside a component: its tag and id, then what
 * tells its controls apart (a radio group by its name, one stop per group; a checkbox by its value; data attributes).
 */
export function stopName(mounted: Mounted, target: Element): string {
  if (target === mounted.start) return 'start';
  if (target === mounted.end) return 'end';
  const root = target.getRootNode();
  if (root instanceof ShadowRoot && root !== mounted.root) {
    const host = root.host;
    const input = target as HTMLInputElement;
    const parts = [`${host.localName}#${host.id}`];
    if (input.type === 'radio') parts.push(`radios ${input.name}`);
    else if (input.type === 'checkbox') parts.push(`checkbox ${input.value}`);
    else parts.push(target.localName);
    for (const [name, value] of Object.entries((target as HTMLElement).dataset))
      parts.push(`${name}=${value}`);
    return parts.join(' ');
  }
  if (target.localName === 'a') return `link "${target.textContent?.trim()}"`;
  if (target.classList.contains('segment'))
    return `page segment ${target.querySelector('[aria-hidden]')?.textContent}`;
  return `${target.localName} "${target.textContent?.replace(/\s+/g, ' ').trim()}"`;
}

export interface FocusRecord {
  readonly name: string;
  /** Focus ring width (outline or box-shadow spread) when focus arrived. */
  readonly ring: number;
  /** Whether the ring covers the text right after its component (the full stop after a gap). */
  readonly covers: boolean;
}

/**
 * Whether an outline on `target` or on a box around it in its shadow root covers the first character of the text
 * right after the component: a field in running text has the punctuation right after it.
 */
function ringCoversText(target: Element): boolean {
  const root = target.getRootNode();
  if (!(root instanceof ShadowRoot)) return false;
  const next = root.host.nextSibling;
  const at = next?.nodeType === Node.TEXT_NODE ? (next.textContent ?? '').search(/\S/) : -1;
  if (next === null || at < 0) return false;
  const range = document.createRange();
  range.setStart(next, at);
  range.setEnd(next, at + 1);
  const char = range.getBoundingClientRect();
  for (let el: Element | null = target; el !== null; el = el.parentElement) {
    const style = getComputedStyle(el);
    if (style.outlineStyle === 'none') continue;
    const reach = Number.parseFloat(style.outlineOffset) + Number.parseFloat(style.outlineWidth);
    const box = el.getBoundingClientRect();
    if (
      box.right + reach > char.left &&
      box.left - reach < char.right &&
      box.bottom + reach > char.top &&
      box.top - reach < char.bottom
    ) {
      return true;
    }
  }
  return false;
}

/**
 * Records every focus move inside the document, the player and the components. Moves inside one shadow tree are
 * not seen at the document level (the retargeted target equals the related target), hence a listener per root.
 */
export function recordFocus(mounted: Mounted): { readonly records: FocusRecord[]; stop(): void } {
  const records: FocusRecord[] = [];
  let last: EventTarget | null = null;
  const listener = (event: Event) => {
    const target = event.composedPath()[0];
    if (!(target instanceof Element) || target === last) return;
    last = target;
    records.push({
      name: stopName(mounted, target),
      ring: focusRingWidth(target),
      covers: ringCoversText(target),
    });
  };
  const roots: (Document | ShadowRoot)[] = [
    document,
    mounted.root,
    ...[...mounted.elements.values()].flatMap((el) => (el.shadowRoot ? [el.shadowRoot] : [])),
  ];
  for (const root of roots) root.addEventListener('focusin', listener, true);
  return {
    records,
    stop: () => {
      for (const root of roots) root.removeEventListener('focusin', listener, true);
    },
  };
}

export interface Script {
  /** From the start button: every page answered, the focus on the last stop of the last page. */
  readonly answer: Step[];
  /** From there: Tab to the primary action (Check or Hand in) and press Enter. */
  readonly finish: Step[];
}

/**
 * The keyboard script a student follows on a fresh attempt (free navigation): Tab past the page segments, through
 * each page's stops (each component's driver enters its part of the plan), Tab to "Next" and press Enter (focus
 * moves to the next page's heading), and on the last page Tab past "Back" to the primary action.
 */
export function answerScript(mounted: Mounted, plan: AnswerPlan): Script {
  const pages = pageElements(mounted).length;
  const answer: Step[] = tabs(headerStops(mounted).length);
  for (let page = 0; page < pages; page++) {
    for (const item of canvasItems(mounted, page)) {
      if ('stop' in item) {
        answer.push('Tab');
        continue;
      }
      const { component, element } = item;
      if (component.driver.stops(element, component).length === 0) continue;
      answer.push(...component.driver.answer(element, component, plan.inputs[component.id] ?? null));
    }
    if (page < pages - 1) answer.push(...tabs(page > 0 ? 2 : 1), 'Enter');
  }
  return { answer, finish: [...tabs(pages > 1 ? 2 : 1), 'Enter'] };
}

/** Resolves with the next `astl-result` detail. */
export function nextResult(mounted: Mounted): Promise<unknown> {
  return new Promise((resolve) =>
    mounted.player.addEventListener(PlayerEvent.result, (e) => resolve((e as CustomEvent).detail), {
      once: true,
    }),
  );
}

/**
 * Runs `action` with fake timeouts and returns what the player's live region says afterwards: announcements are
 * written after a short timeout (so repeated messages are read again), which would otherwise cost a real wait.
 */
export async function announced(mounted: Mounted, action: () => Promise<void>): Promise<string> {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  try {
    await action();
    vi.runOnlyPendingTimers();
  } finally {
    vi.useRealTimers();
  }
  return mounted.root.querySelector('.root > .live')?.textContent ?? '';
}

/** Applies a plan: programmatic answers first, then the keyboard script; `finish` also presses the primary action. */
export async function enterAnswers(mounted: Mounted, plan: AnswerPlan, finish: boolean): Promise<void> {
  if (Object.keys(plan.programmatic).length > 0) mounted.player.setAnswers(plan.programmatic);
  await settle(mounted);
  const script = answerScript(mounted, plan);
  mounted.start.focus();
  await press(finish ? [...script.answer, ...script.finish] : script.answer);
  await settle(mounted);
}
