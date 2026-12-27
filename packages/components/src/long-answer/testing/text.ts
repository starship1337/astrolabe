/**
 * A formatted answer in a real player, and what its editor's browser tests do with it: a keyboard, a mouse, what has the
 * focus and what is said. Browser-only, test-only.
 */
import {
  type AttemptPolicy,
  type Checker,
  type PlayerElementApi,
  PRACTICE_POLICY,
  type Snapshot,
  type SubmitRequest,
} from '@astl/core';
import { localChecker } from '@astl/engine';
import type { AstlPlayer } from '@astl/player';
import { userEvent } from 'vitest/browser';
import { press } from '../../matrix/testing/keyboard.js';
import type { Step } from '../../testing/driver.js';
import { conformanceEngine } from '../../testing/fixtures.js';
import { centre, click, type Point } from '../../testing/pointer.js';

export const PROMPT = 'Show that <em>n</em> + <em>n</em> is even.';
export const NAME = 'Show that n + n is even.';
export const HALF = '$\\frac{1}{2}$';
/** A formula never breaks over lines: this one is wider than a phone. */
export const WIDE = 'So $(n-1)^2+n^2+(n+1)^2=n^2-2n+1+n^2+n^2+2n+1=3n^2+2$';

export type Answer = HTMLElement &
  Pick<PlayerElementApi, 'openWindow'> & { readonly updateComplete: Promise<unknown> };
export interface Mounted {
  readonly player: AstlPlayer;
  readonly submits: SubmitRequest[];
  readonly el: Answer;
  readonly root: ShadowRoot;
}

export interface Options {
  readonly tools?: string;
  readonly attrs?: string;
  readonly policy?: AttemptPolicy;
  readonly lang?: string;
  readonly theme?: 'dark' | 'hc';
  /** What an earlier visit left. */
  readonly snapshot?: Snapshot | null;
  /** What comes before the question in the exercise, and after it. */
  readonly around?: readonly [before: string, after: string];
}

export async function mount(value = '', options: Options = {}): Promise<Mounted> {
  const { tools = 'format formula', attrs = '', policy = PRACTICE_POLICY, lang = 'en', theme } = options;
  const formatted = tools === '' ? '' : ` tools="${tools}"`;
  const [before, after] = options.around ?? ['', ''];
  const engine = conformanceEngine();
  const compiled = await engine.compile(
    `<astl-doc lang="${lang}">${before}<astl-long-answer id="why"${formatted}${attrs}><astl-prompt>${PROMPT}</astl-prompt></astl-long-answer>${after}</astl-doc>`,
    { salt: 'the same at every visit' },
  );
  if (!compiled.ok) throw new Error(JSON.stringify(compiled.issues));
  const local = localChecker(engine, compiled.key, policy);
  const submits: SubmitRequest[] = [];
  const checker: Checker = {
    check: (request) => local.check(request),
    submit: (request) => {
      submits.push(request);
      return local.submit(request);
    },
  };
  const player = document.createElement('astl-player');
  player.locale = 'en';
  if (theme !== undefined) player.setAttribute('theme', theme);
  document.body.append(player);
  await player.load({ view: compiled.view, policy, checker, snapshot: options.snapshot ?? null });
  const el = player.shadowRoot?.querySelector('astl-long-answer') as unknown as Answer;
  const at = { player, submits, el, root: el.shadowRoot as ShadowRoot };
  if (value !== '') player.setAnswers({ [el.id]: value });
  await settled(at);
  return at;
}

/** After its render, a measured frame and what that changed. */
export async function settled({ player, el }: Pick<Mounted, 'player' | 'el'>): Promise<void> {
  for (let i = 0; i < 2; i++) {
    await player.updateComplete;
    await el.updateComplete;
    await new Promise((resolve) => requestAnimationFrame(resolve));
  }
  await el.updateComplete;
}

export const answer = ({ player, el }: Mounted): string => player.getAnswers()[el.id] ?? '';
export const textOf = ({ root }: Mounted): HTMLElement => root.querySelector('.text') as HTMLElement;
export const field = ({ root }: Mounted): HTMLInputElement | null => root.querySelector('.formula-input');
export const said = (el: Element | null | undefined): string =>
  (el?.textContent ?? '').replace(/\s+/g, ' ').trim();
export const count = ({ root }: Mounted): string => said(root.querySelector('.count'));
export const live = ({ player }: Mounted): string => said(player.shadowRoot?.querySelector('.live'));

export const nameOf = (one: Element): string => one.ariaLabel ?? said(one.querySelector('.astl-vh') ?? one);
export function button({ root }: Mounted, name: string): HTMLButtonElement {
  const found = [...root.querySelectorAll('button')].find(
    (one) => nameOf(one) === name && one.checkVisibility(),
  );
  if (found === undefined) throw new Error(`no button "${name}"`);
  return found;
}
export const boxOf = ({ root }: Mounted, part: string): DOMRect =>
  (root.querySelector(part) as Element).getBoundingClientRect();
/** What has the focus: a button by its name, the text, the formula field. */
export function focus({ root }: Mounted): string | null {
  const active = root.activeElement;
  if (active === null) return null;
  return active.matches('.text') ? 'text' : active.matches('.formula-input') ? 'formula' : nameOf(active);
}

/** Keys pressed one after another, text typed as it is. */
export async function type(at: Mounted, ...steps: readonly (Step | string)[]): Promise<void> {
  await press(
    steps.map((step) => (typeof step === 'string' && !(step in NAMED) ? { keys: step } : (step as Step))),
  );
  await settled(at);
}
const NAMED: Partial<Record<string, true>> = {
  Tab: true,
  Enter: true,
  Space: true,
  Escape: true,
  Backspace: true,
  ArrowDown: true,
  ArrowLeft: true,
  ArrowRight: true,
  ArrowUp: true,
};
/** Keys with others held, one after another, as `userEvent.keyboard` writes them. */
export async function keys(at: Mounted, ...pressed: readonly string[]): Promise<void> {
  for (const one of pressed) {
    await userEvent.keyboard(one);
    await settled(at);
  }
}
/** The command key of this computer with another. */
export const mod = (key: string): string => `{ControlOrMeta>}${key}{/ControlOrMeta}`;

/** Presses a tool with the mouse. */
export async function tool(at: Mounted, name: string): Promise<void> {
  await click(centre(button(at, name)));
  await settled(at);
}

/** Where a piece of the text is. */
export function rangeOf(at: Mounted, piece: string): Range {
  const walker = document.createTreeWalker(textOf(at), NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
    const start = node.textContent?.indexOf(piece) ?? -1;
    if (start < 0) continue;
    const range = document.createRange();
    range.setStart(node, start);
    range.setEnd(node, start + piece.length);
    return range;
  }
  throw new Error(`no "${piece}" in the text`);
}
/** The focus in the text, the caret where it was: in a new one after all of it. */
export async function enter(at: Mounted): Promise<void> {
  at.el.focus();
  await settled(at);
}
/** Selects a piece of the text, or puts the caret after it, the focus in the text. */
export async function select(at: Mounted, piece: string, after = false): Promise<void> {
  await enter(at);
  const { startContainer, startOffset, endOffset } = rangeOf(at, piece);
  getSelection()?.setBaseAndExtent(
    startContainer,
    after ? endOffset : startOffset,
    startContainer,
    endOffset,
  );
  await settled(at);
}
/** The point in front of a piece of the text, on its line. */
export function before(at: Mounted, piece: string): Point {
  const { x, y, height } = rangeOf(at, piece).getBoundingClientRect();
  return { x: x + 1, y: y + height / 2 };
}
