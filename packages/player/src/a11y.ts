/**
 * Accessibility helpers shared by the player and interaction elements: a visually hidden class, the verdict
 * renderer (icon + word + border style, never colour alone) and polite announcements.
 */
import type { GroupVerdict, Translate } from '@astrolabe/core';
import { type CSSResult, css, html, svg, type TemplateResult } from 'lit';
import { ifDefined } from 'lit/directives/if-defined.js';

/** Slot verdicts (`correct`, `incorrect`) are a subset of group verdicts. */
export type Verdict = GroupVerdict;

/** `.astl-vh`: hidden on screen, still read by screen readers. */
export const visuallyHidden: CSSResult = css`
  .astl-vh {
    position: absolute !important;
    inline-size: 1px !important;
    block-size: 1px !important;
    margin: -1px !important;
    padding: 0 !important;
    border: 0 !important;
    overflow: hidden !important;
    clip-path: inset(50%) !important;
    white-space: nowrap !important;
  }
`;

/**
 * Verdict styling. `[data-verdict]` sets `--astl-verdict-color`, `--astl-verdict-soft` and `--astl-verdict-border`
 * (solid = correct, double = partial, dashed = incorrect, dotted = empty) for borders of the element that carries it.
 */
export const verdictStyles: CSSResult = css`
  [data-verdict='correct'] {
    --astl-verdict-color: var(--astl-success);
    --astl-verdict-soft: var(--astl-success-soft);
    --astl-verdict-border: solid;
  }
  [data-verdict='partial'] {
    --astl-verdict-color: var(--astl-warning);
    --astl-verdict-soft: var(--astl-warning-soft);
    --astl-verdict-border: double;
  }
  [data-verdict='incorrect'] {
    --astl-verdict-color: var(--astl-danger);
    --astl-verdict-soft: var(--astl-danger-soft);
    --astl-verdict-border: dashed;
  }
  [data-verdict='empty'] {
    --astl-verdict-color: var(--astl-ink-muted);
    --astl-verdict-soft: var(--astl-surface);
    --astl-verdict-border: dotted;
  }
  .astl-verdict {
    display: inline-flex;
    align-items: center;
    gap: var(--astl-space-1);
    color: var(--astl-verdict-color);
    font-weight: 600;
  }
  .astl-verdict-icon {
    inline-size: 1.1em;
    block-size: 1.1em;
    flex: none;
  }
`;

const ICONS: Readonly<Record<Verdict, TemplateResult>> = {
  correct: svg`<path d="M4 10.5l4 4 8-9" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>`,
  partial: svg`<circle cx="10" cy="10" r="7" fill="none" stroke="currentColor" stroke-width="2"/><path d="M10 3a7 7 0 0 0 0 14z" fill="currentColor"/>`,
  incorrect: svg`<path d="M5.5 5.5l9 9m0-9l-9 9" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/>`,
  empty: svg`<circle cx="10" cy="10" r="7" fill="none" stroke="currentColor" stroke-width="2" stroke-dasharray="3 3"/>`,
};

/** A decorative icon per verdict (hidden from assistive technology: the word carries the meaning). */
export function verdictIcon(verdict: Verdict): TemplateResult {
  return html`<svg class="astl-verdict-icon" viewBox="0 0 20 20" aria-hidden="true" focusable="false">${ICONS[verdict]}</svg>`;
}

export interface VerdictOptions {
  /** Hide the word visually (it stays readable, e.g. through `aria-describedby`). */
  readonly hiddenWord?: boolean;
  /** id of the word element, for `aria-describedby`. */
  readonly id?: string;
  /** `part` name of the wrapper. */
  readonly part?: string;
  /**
   * UI language and direction of the word. Pass the context locale: the word is UI text, and inside content of
   * another language it would otherwise be read with the content's voice and bidi rules.
   */
  readonly lang?: string;
  readonly dir?: 'ltr' | 'rtl';
}

/** Icon + word (`verdict.*` messages, e.g. "Dobrze", "Jeszcze nie") inside a `[data-verdict]` wrapper. */
export function renderVerdict(verdict: Verdict, t: Translate, options: VerdictOptions = {}): TemplateResult {
  return html`<span class="astl-verdict" data-verdict=${verdict} part=${ifDefined(options.part)}
    >${verdictIcon(verdict)}<span
      class=${options.hiddenWord ? 'astl-vh' : 'astl-verdict-word'}
      id=${ifDefined(options.id)}
      lang=${ifDefined(options.lang)}
      dir=${ifDefined(options.dir)}
      >${t(`verdict.${verdict}`)}</span
    ></span
  >`;
}

const pending = new WeakMap<HTMLElement, ReturnType<typeof setTimeout>>();

/**
 * Puts a message into a polite live region. The region is emptied first and filled in a later task, so screen
 * readers also announce a message that repeats the previous one.
 */
export function announce(region: HTMLElement, message: string): void {
  clearTimeout(pending.get(region));
  region.textContent = '';
  pending.set(
    region,
    setTimeout(() => {
      region.textContent = message;
    }, 60),
  );
}

let fallback: HTMLElement | null = null;

/** A shared polite live region in `document.body`, for elements used without a player. */
export function documentLiveRegion(): HTMLElement {
  if (fallback?.isConnected) return fallback;
  fallback = document.createElement('div');
  fallback.setAttribute('aria-live', 'polite');
  fallback.style.cssText =
    'position:absolute;inline-size:1px;block-size:1px;margin:-1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap';
  document.body.append(fallback);
  return fallback;
}
