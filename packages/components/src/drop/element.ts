import type { Answers, ComponentManifest, MessageCatalog } from '@astl/core';
import { type ElementRegistration, renderVerdict, verdictIcon } from '@astl/player';
import { type CSSResultGroup, css, html, nothing, type TemplateResult } from 'lit';
import { ifDefined } from 'lit/directives/if-defined.js';
import { InlineFieldElement } from '../inline-field.js';
import { inlineStyles } from '../inline-styles.js';
import { dropManifest } from './manifest.js';
import { dropUiMessages } from './ui-messages.js';

/** U+2060: keeps the text right after the drop (a full stop, a comma) on its line. */
const WORD_JOINER = String.fromCodePoint(0x2060);

/**
 * What a drop asks of its word bank (`<astl-word-bank>` with that id in the same view; the two folders never import
 * each other): its pick and place state, and what a click on the drop means.
 */
interface Bank extends HTMLElement {
  readonly pick: {
    readonly picked: string | null;
    readonly target: string | null;
    readonly over: string | null;
    readonly dragging: string | null;
    keydown(event: KeyboardEvent, item: string): boolean;
    pointerdown(event: PointerEvent, item: string): void;
    reset(): void;
    readonly touchmove: AddEventListenerOptions & EventListenerObject;
  };
  activate(drop: DropElement, event: MouseEvent): void;
  requestUpdate(): void;
}

const textOf = (el: Element | undefined): string => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();

/**
 * `<astl-drop>`: a gap in running text that holds a word of its bank. One slot, the element id, answered with the
 * word's id. The drop is a button; what a press does is its bank's business (put the picked word here, take this one
 * out, or wait for a word), so one pick and place serves the bank and all its drops. A held word can be dragged on.
 */
export class DropElement extends InlineFieldElement {
  static override manifest: ComponentManifest = dropManifest;
  static override messages: readonly MessageCatalog[] = dropUiMessages;

  // Notes on the rules are JS comments between css parts: inside a css literal they would ship to every student.
  static override styles: CSSResultGroup = [
    // A slot in the line with the metrics of a gap (inline-styles.ts: on the baseline, at least 24 px, the WCAG 2.5.8
    // inline exception), so the sentence keeps its lines, and the corners of the bank's chips, so a placed word looks
    // as it did there. Empty drops are all one width, so the width tells nothing about the answer; an empty one holds
    // a zero-width space (generated; the button holds nothing else, or :empty misses it), so it sits on the baseline
    // as a full one does. Its widest leaves room for the punctuation after it (the field's hair in inline-styles.ts
    // included), which stays with it, as a gap's does. A word hyphenates inside the slot rather than leave the line, and
    // the icon keeps its room.
    css`
      .field.verdict {
        --astl-drop-icon: calc(1.1em + var(--astl-space-1));
      }
      .field > .control {
        min-inline-size: max(var(--astl-target-min), 5em);
        max-inline-size: calc(var(--astl-inline-line, 100%) - var(--astl-drop-icon, 0px) - 1ch);
        padding-inline: var(--astl-space-2);
        border-radius: var(--astl-field-radius, var(--astl-radius-m));
        white-space: normal;
        overflow-wrap: var(--astl-inline-wrap, anywhere);
        hyphens: var(--astl-inline-hyphens, auto);
        cursor: pointer;
        touch-action: manipulation;
        user-select: none;
        -webkit-user-select: none;
        -webkit-touch-callout: none;
        transition: translate var(--astl-duration-fast);
      }
      .control:disabled {
        cursor: default;
      }
      .field > .control:empty::before {
        content: '\\200b';
      }
    `,
    // Locked without verdicts (review): the word written on a line, as a read-only gap shows its answer (that shared
    // rule keys on readonly, which a button cannot be).
    css`
      .field > .control:disabled:not([data-verdict]) {
        border-color: transparent;
        border-block-end-color: var(--astl-outline);
        border-radius: 0;
        background: transparent;
      }
    `,
    // Waiting for a word: the selection look (border, fill, weight; in hc the selected bar at the inline start), never
    // a verdict border. Where a picked word would go (the arrow keys' target, or under a dragged word): a doubled
    // edge, which forced colours keep. Its word dragged on (the bank moves the `chip` with the pointer): lifted, and
    // no pointer target, so what is under it counts.
    css`
      .control[aria-pressed='true'] {
        border-width: var(--astl-focus-width);
        border-inline-start-width: max(var(--astl-focus-width), var(--astl-selected-bar));
        border-color: var(--astl-selected);
        background: var(--astl-selected-soft);
        font-weight: var(--astl-selected-weight);
      }
      .control[data-target] {
        border-color: var(--astl-accent);
        outline: var(--astl-outline-width) solid var(--astl-accent);
        outline-offset: calc(-2 * var(--astl-outline-width));
        background: var(--astl-accent-soft);
      }
      .control[data-dragging] {
        position: relative;
        z-index: 1;
        box-shadow: 0 var(--astl-space-1) 0 0 var(--astl-outline);
        transition: none;
        pointer-events: none;
      }
      @media (prefers-reduced-motion: reduce) {
        .control {
          transition: none;
        }
      }
    `,
    inlineStyles,
  ];

  /** The word bank it takes words from, or null when the view has none with its `bank` id. */
  get bank(): Bank | null {
    const id = this.getAttribute('bank');
    const found =
      id && this.isConnected ? (this.getRootNode() as Document | ShadowRoot).getElementById(id) : null;
    return found?.localName === 'astl-word-bank' ? (found as Bank) : null;
  }

  /** The id of the word it holds; '' when empty. */
  get word(): string {
    return this.value;
  }

  /** Its number among the gaps of the text (0 outside a player). */
  get number(): number {
    return this.context.number;
  }

  /** Puts a word of its bank in (or '' takes it out), as the student did: reported like any answer. */
  place(word: string): void {
    this.updateValue(word);
    this.bank?.requestUpdate();
  }

  /** A word of its own bank, or '' to empty it: anything else cannot be shown, so the drop stays empty. */
  override setAnswers(answers: Answers): void {
    const value = answers[this.id];
    if (value === undefined) return;
    this.value = this.#word(value) === undefined ? '' : value;
    // The player sets answers on the gaps only (the bank has no slots): a pick or a wait of the bank goes with them.
    this.bank?.pick.reset();
  }

  #word(id: string): HTMLElement | undefined {
    if (id === '') return undefined;
    return [...(this.bank?.children ?? [])].find(
      (child): child is HTMLElement => child.localName === 'astl-word' && child.id === id,
    );
  }

  protected override render(): TemplateResult {
    const bank = this.bank;
    const pick = bank?.pick;
    const word = this.#word(this.value);
    const verdict = this.verdict;
    // A correct answer needs no correction: the solution shows for wrong and empty drops only.
    const solution = verdict === 'correct' ? undefined : this.#word(this.solutionValue ?? '');
    const ui = this.uiLanguage;
    const { number } = this.context;
    const name = number > 0 ? this.t('ui.name', { n: number }) : this.t('ui.namePlain');
    const label = word ? this.t('ui.label', { name, word: textOf(word) }) : this.t('ui.labelEmpty', { name });
    const describedBy = [verdict === null ? '' : 'verdict', solution === undefined ? '' : 'solution']
      .filter((id) => id !== '')
      .join(' ');
    const target =
      pick !== undefined && (pick.over ?? (pick.picked === null ? null : pick.target)) === this.id;
    const content = this.contentLang;
    const [inField, afterField] = this.afterControl(
      verdict === null
        ? nothing
        : renderVerdict(verdict, (key, params) => this.t(key, params), {
            hiddenWord: true,
            id: 'verdict',
            part: 'verdict',
            ...ui,
          }),
      solution === undefined
        ? nothing
        : html`<span class="solution" part="solution" id="solution" data-word=${solution.id}
            >${verdictIcon('correct')}<span class="astl-vh" lang=${ui.lang} dir=${ui.dir}
              >${this.t('ui.solution', { answer: textOf(solution) })}</span
            ><span aria-hidden="true">${textOf(solution)}</span></span
          >`,
    );
    return html`<span class=${verdict === null ? 'field' : 'field verdict'}
        ><button
          type="button"
          class="control chip"
          part="drop"
          data-word=${this.value}
          data-verdict=${ifDefined(verdict ?? undefined)}
          ?data-target=${target}
          ?data-dragging=${pick?.dragging === this.id}
          lang=${ifDefined(content === '' ? undefined : content)}
          aria-pressed=${pick?.picked === this.id ? 'true' : 'false'}
          aria-label=${label}
          aria-describedby=${describedBy === '' ? nothing : describedBy}
          ?disabled=${this.disabled}
          @click=${(event: MouseEvent) => bank?.activate(this, event)}
          @keydown=${(event: KeyboardEvent) => pick?.keydown(event, this.id)}
          @pointerdown=${(event: PointerEvent) => word && pick?.pointerdown(event, this.id)}
          @touchmove=${pick?.touchmove}
        >${
          word === undefined
            ? nothing
            : html`<span part="word" lang=${ifDefined(word.closest('[lang]')?.getAttribute('lang') ?? undefined)}
                  >${[...word.childNodes].map((node) => node.cloneNode(true))}</span
                >`
        }</button
        >${inField}</span
      >${afterField}${WORD_JOINER}`;
  }
}

export const dropElement: ElementRegistration = {
  manifest: dropManifest,
  element: DropElement,
  messages: dropUiMessages,
};
