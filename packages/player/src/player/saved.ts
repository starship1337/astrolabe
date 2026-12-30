/**
 * What a player keeps in the browser (`<astl-player persist>`): the snapshot of a view, which comes back the next time
 * the view loads here, so that a reload or a closed tab costs the student nothing. In a module of its own: a player
 * without the attribute never loads it.
 *
 * One entry per view, by its hash. Beside the snapshot it says which attempt it comes from, by the seed of that
 * attempt's policy: under another seed it is another attempt, which goes on with the answers but has its checks to
 * itself, and begins empty where the one before it was handed in. It says that policy's mode too: a test takes nothing
 * over from practice, whose answers the student could check. What nobody touched for 30 days goes as the next view
 * loads; where the storage is full, the entries of other views go, the oldest first, until the new one fits.
 *
 * A line above the card says when the work was saved and offers to start over: on a shared computer the next student
 * finds the answers of the last one. It goes with the first page turned after a change, never at the change itself,
 * which would move the page under the student's hands. Hosts style the part `saved`.
 */
import {
  type AttemptMode,
  type AttemptPolicy,
  type AttemptState,
  createI18n,
  isSnapshot,
  type MessageCatalog,
  type Snapshot,
  type Translate,
} from '@astl/core';
import { css, html, nothing, type TemplateResult } from 'lit';
import type { AttemptChange } from '../attempt/controller.js';
import en from '../messages/saved/en.json' with { type: 'json' };
import pl from '../messages/saved/pl.json' with { type: 'json' };
import { PLAYER_NAMESPACE, playerMessages } from '../messages.js';
import { runtime } from '../runtime.js';

const PREFIX = 'astl:snapshot:';
/** How long an entry nobody touches stays: 30 days. */
const KEEP_MS = 30 * 24 * 60 * 60 * 1000;

/** The strings of the line in the player namespace: in this module, so a player without `persist` never loads them. */
export const savedMessages: readonly MessageCatalog[] = [
  { namespace: PLAYER_NAMESPACE, locale: 'en', messages: en },
  { namespace: PLAYER_NAMESPACE, locale: 'pl', messages: pl },
];

/** An entry in storage: the snapshot, and its attempt's seed and mode (none in an entry of an earlier release). */
interface Entry extends Snapshot {
  readonly attempt?: string | null;
  readonly mode?: AttemptMode;
}

/** What comes back. */
export interface Saved {
  readonly snapshot: Snapshot;
  /** Whether another attempt goes on with it than the one it was saved in. */
  readonly other: boolean;
}

/** When an entry was saved, in ms; NaN where nothing says so. */
function savedAt(key: string): number {
  try {
    return Date.parse(JSON.parse(localStorage.getItem(key) ?? '').savedAt);
  } catch {
    return Number.NaN;
  }
}

/** The entries of every view, the oldest first. */
const entries = () =>
  Object.keys(localStorage)
    .filter((key) => key.startsWith(PREFIX))
    .map((key) => ({ key, at: savedAt(key) }))
    .sort((a, b) => a.at - b.at);

/** What is kept of a view for an attempt under this policy, once the entries that had their time are gone. */
export function readSaved(viewHash: string | null, { mode, seed }: AttemptPolicy): Saved | null {
  if (viewHash === null) return null;
  const own = PREFIX + viewHash;
  try {
    const now = Date.now();
    // An entry that says nothing of its age goes too; one from the future stays, as clocks go wrong both ways.
    for (const { key, at } of entries()) if (!(now - at < KEEP_MS)) localStorage.removeItem(key);
    const value: unknown = JSON.parse(localStorage.getItem(own) ?? 'null');
    if (!isSnapshot(value)) return null;
    const { attempt = seed, mode: from, ...snapshot } = value as Entry;
    // Left where it is, for the exercise, until the student does something in the test.
    if (mode === 'test' && from === 'practice') return null;
    if (attempt === seed) return { snapshot, other: false };
    if (!snapshot.submitted) return { snapshot: { ...snapshot, checks: 0 }, other: true };
    localStorage.removeItem(own);
  } catch {
    // Storage is missing or blocked (a private window, a sandboxed frame): the exercise begins empty.
  }
  return null;
}

/** Whether there is anything of the student's in a snapshot, an answer or something on a scratchpad. */
const hasWork = ({ answers, scratchpad, scratchpads }: Snapshot): boolean =>
  Object.keys(answers).length > 0 || scratchpad !== undefined || scratchpads !== undefined;

/** Keeps a snapshot of the attempt under this policy. False when work the student could lose is kept nowhere. */
export function writeSaved(snapshot: Snapshot, { mode, seed }: AttemptPolicy): boolean {
  const { viewHash, page, submitted } = snapshot;
  const work = hasWork(snapshot);
  try {
    if (viewHash !== null) {
      const own = PREFIX + viewHash;
      // Nothing to come back to: no entry, as after "Start over".
      if (!work && !submitted && page === 0) localStorage.removeItem(own);
      else if (fit(own, JSON.stringify({ ...snapshot, attempt: seed, mode } satisfies Entry))) return true;
    }
  } catch {
    // Storage is missing or blocked.
  }
  return !work || submitted;
}

/** Stores an entry, in the place of the oldest ones where there is no room; false when it never fits. */
function fit(own: string, value: string): boolean {
  let kept: string[] | undefined;
  const gone: [key: string, value: string][] = [];
  for (;;) {
    try {
      localStorage.setItem(own, value);
      return true;
    } catch {
      kept ??= entries().map(({ key }) => key);
      const oldest = kept.shift();
      if (oldest === undefined) break;
      gone.push([oldest, localStorage.getItem(oldest) ?? '']);
      localStorage.removeItem(oldest);
    }
  }
  for (const [key, before] of gone) localStorage.setItem(key, before);
  return false;
}

/** The line above the card. */
export interface SavedLine {
  /** The student went on with what came back. */
  touch(): void;
  /** Follows the attempt: the line, or null once it goes. */
  after(change: AttemptChange): SavedLine | null;
  render(
    attempt: { readonly state: AttemptState; readonly policy: AttemptPolicy },
    locale: string,
    startOver: () => void,
  ): TemplateResult | typeof nothing;
}

/** The line about what came back; null when that is nothing of the student's, only the page they were at. */
export function savedLine(player: HTMLElement, { snapshot, other }: Saved): SavedLine | null {
  const { submitted } = snapshot;
  if (!hasWork(snapshot)) return null;
  const root = player.shadowRoot as ShadowRoot;
  const { styleSheet } = savedStyles;
  if (styleSheet && !root.adoptedStyleSheets.includes(styleSheet)) {
    root.adoptedStyleSheets = [...root.adoptedStyleSheets, styleSheet];
  }
  const when = new Date(snapshot.savedAt);
  let touched = false;
  // The line outlives a change of the language or the policy, which loads the view again.
  let words: { readonly for: string; readonly t: Translate } | null = null;
  const translate = (locale: string): Translate => {
    const asked = `${runtime.version} ${locale}`;
    if (words?.for !== asked) {
      const { translator } = createI18n({
        catalogs: [...playerMessages, ...savedMessages, ...runtime.catalogs],
      });
      words = { for: asked, t: translator(locale, PLAYER_NAMESPACE) };
    }
    return words.t;
  };
  const line: SavedLine = {
    touch() {
      touched = true;
    },
    after(change) {
      const { type } = change;
      // A result the host has says it all: handed in, and what came of it.
      if (type === 'reset' || (type === 'state' && change.state === 'submitted')) return null;
      if (type === 'result' && change.given) return null;
      if (type === 'page') return touched ? null : line;
      touched = true;
      return line;
    },
    render({ state, policy }, locale, startOver) {
      if (state === 'review') return nothing;
      const t = translate(locale);
      // Neither the day and its month nor the hour and what follows it part at a line's end.
      const format = (options: Intl.DateTimeFormatOptions) =>
        new Intl.DateTimeFormat(locale, options).format(when).replaceAll(' ', '\u00A0');
      const text = submitted
        ? t('error.attempt_closed')
        : t('saved.line', {
            date: format({ day: 'numeric', month: 'long' }),
            time: format({ hour: 'numeric', minute: '2-digit' }),
          });
      // A test whose pages only go forward has no way back to its first, but for another attempt.
      const again = !submitted && (other || policy.mode !== 'test' || policy.navigation !== 'linear');
      return html`<div class="saved" part="saved">
        <p>${text}</p>
        ${
          again
            ? html`<button type="button" class="button" @click=${startOver}>${t('action.reset')}</button>`
            : nothing
        }
      </div>`;
    },
  };
  return line;
}

const savedStyles = css`
  .saved {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--astl-space-2) var(--astl-space-4);
    padding-block: var(--astl-space-2);
    padding-inline: var(--astl-space-4);
    border: var(--astl-outline-width) solid var(--astl-line);
    border-radius: var(--astl-radius-m);
    background: var(--astl-surface);
  }
  .saved p {
    flex: 1 1 16rem;
    margin-block: 0;
  }
`;
