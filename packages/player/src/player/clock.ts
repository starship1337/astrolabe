/**
 * The time left of a test (a policy with a `deadline`) where it stays on the screen while the page scrolls, in a module
 * of its own: a view without a deadline never loads it. Without it (or when its chunk fails) the time stands in the
 * header over the card and scrolls away with it.
 *
 * It stands with what else is at hand (player/bar.ts): at the head of the panel beside the card, where it stays at the
 * top of the screen also when the end of the page takes the panel's own top off it; on a narrow player over the buttons
 * of the bar; in such a bar alone in a test that has none of them. Its last five minutes are in the colours of a
 * warning, and the result of a hand-in at zero begins with a line that says so.
 *
 * Hosts style the part `timer`.
 */
import { createI18n, type MessageCatalog, type Translate } from '@astl/core';
import { css, html, type TemplateResult } from 'lit';
import en from '../messages/clock/en.json' with { type: 'json' };
import pl from '../messages/clock/pl.json' with { type: 'json' };
import { PLAYER_NAMESPACE, playerMessages } from '../messages.js';
import { runtime } from '../runtime.js';
import { adopt, sheetsOf } from './bar.js';
import { icon } from './contents.js';

/** The table of contents with the time over it, or the time alone (a view with reference sheets has a place for it). */
export { mountContents } from './bar.js';

/** How much is left when the clock begins to stand out: from the first announcement on (player.ts). */
const LAST_MS = 5 * 60_000;

/** The strings of the clock in the player namespace: in this module, so a view without a deadline never loads them. */
export const clockMessages: readonly MessageCatalog[] = [
  { namespace: PLAYER_NAMESPACE, locale: 'en', messages: en },
  { namespace: PLAYER_NAMESPACE, locale: 'pl', messages: pl },
];

const CLOCK_ICON = icon('M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18zM12 7v5l3.2 2');

/** The clock: `text`, of `left` ms; once it is over (null) an empty place. */
export const renderClock = (t: Translate, left: number | null, text: string): TemplateResult =>
  left === null
    ? html``
    : html`<p class="clock" part="timer" ?data-last=${left <= LAST_MS}>
        ${CLOCK_ICON}<span class="clock-words"><span class="clock-label" id="timer-label">${t('timer.label')}</span></span>
        <span class="clock-time" role="timer" aria-labelledby="timer-label">${text}</span>
      </p>`;

/** The line of a result whose test the time handed in. */
export function renderTimeUp(locale: string): TemplateResult {
  const i18n = createI18n({ catalogs: [...playerMessages, ...clockMessages, ...runtime.catalogs] });
  return html`<p class="time-up">${CLOCK_ICON}<span>${i18n.translator(locale, PLAYER_NAMESPACE)('timer.over')}</span></p>`;
}

// One line of it, whatever the text size: its words give way where they have no room beside the time (they go to a second
// line, which does not show, after an empty first one), and stay its name. They ask for no room either (their size is
// 0, and grows to what is free): a host's grid would make the player as wide as they are.
const lineStyles = css`
  .clock {
    display: flex;
    align-items: center;
    gap: 0.625rem;
    margin: 0;
    font-weight: 600;
    line-height: 1.3;
  }
  .clock > .contents-icon,
  .clock-label {
    color: var(--astl-ink-muted);
  }
  .clock > .contents-icon,
  .time-up > .contents-icon {
    inline-size: 1.375rem;
    block-size: 1.375rem;
  }
  .clock-words {
    display: flex;
    flex: 1;
    flex-wrap: wrap;
    inline-size: 0;
    block-size: 1lh;
    overflow: hidden;
  }
  .clock-words::before {
    content: '';
    block-size: 1lh;
  }
  .clock-label,
  .clock-time {
    white-space: nowrap;
  }
  .clock-time {
    font-size: 1.25rem;
    font-variant-numeric: tabular-nums;
    font-weight: 800;
  }
`;

// Over what the panel beside the card holds, which scrolls under it as it did alone (as a whole on a short screen, a
// phone on its side). The panel clips and is no box that scrolls, so the clock follows the page's own scroll: at the
// top of the screen once the panel's top is off it. What takes the focus there comes out below it: a margin of its
// height (its padding, its line and the border) and of a focus ring.
const sideStyles = css`
  .root[data-contents] > .contents:has(> .contents-under) {
    overflow: clip;
  }
  .contents-under {
    display: flex;
    flex-direction: column;
    min-block-size: 0;
  }
  .contents-under * {
    scroll-margin-block-start: 3.5rem;
  }
  @media (max-height: 30rem) {
    .contents-under {
      overflow-y: auto;
    }
  }
  .contents > .clock {
    position: sticky;
    inset-block-start: 0;
    z-index: 1;
    flex: none;
    padding-block: var(--astl-space-3);
    padding-inline: calc(var(--astl-space-2) + var(--astl-space-3));
    border-block-end: var(--astl-outline-width) solid var(--astl-line);
    background: var(--astl-surface);
  }
  .top-bar > .clock {
    padding: var(--astl-space-1);
    border-radius: var(--astl-radius-s);
  }
  .top-bar > .clock:not(:only-child) {
    margin-block-end: var(--astl-space-2);
  }
  .top-bar > .clock > .clock-time {
    font-size: 1.1875rem;
  }
`;

// The last minutes, and the line that says the time is up; with an edge where the soft fill does not show (hc, forced
// colours).
const lastStyles = css`
  .clock[data-last],
  .time-up {
    background: var(--astl-warning-soft);
  }
  .top-bar > .clock[data-last] {
    padding-inline: var(--astl-space-3);
  }
  .clock[data-last] > *,
  .clock[data-last] .clock-label,
  .time-up > .contents-icon {
    color: var(--astl-warning);
  }
  .time-up {
    display: flex;
    gap: 0.625rem;
    margin-block: 0 var(--astl-space-3);
    padding-block: var(--astl-space-2);
    padding-inline: var(--astl-space-3);
    border-radius: var(--astl-radius-m);
    font-weight: 600;
  }
  :host([data-theme='hc']) :is(.clock[data-last], .time-up) {
    outline: var(--astl-outline-width) solid var(--astl-warning);
    outline-offset: calc(-1 * var(--astl-outline-width));
  }
  @media (forced-colors: active) {
    .clock[data-last],
    .time-up {
      outline: var(--astl-outline-width) solid;
      outline-offset: calc(-1 * var(--astl-outline-width));
    }
  }
`;

const clockSheets = sheetsOf([lineStyles, sideStyles, lastStyles]);

/** Adopts the stylesheets of the clock in a player's root, once. */
export const adoptClockSheet = (root: Node): void => adopt(root, clockSheets);
