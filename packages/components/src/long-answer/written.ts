/**
 * A formatted answer (`@astl/core/writing`) with nothing to write it with: handed in, in review, the answer of a worked
 * example or a model answer. The editor (writing.ts) is one of these too: it says how much is written in the same words,
 * and its text looks the same.
 */
import { directionOf } from '@astl/core';
import { readWriting, writingNodes, writingWords } from '@astl/core/writing';
import {
  build,
  drawIcon,
  HTML_NAMESPACE,
  type Strings,
  type Words,
  type WordsHost,
  wordsOf,
} from '@astl/player/controls';
import { styles } from '@astl/player/interaction';
import { mathCss } from '@astl/tokens';
import { type CSSResult, css, html, type LitElement, nothing, type TemplateResult, unsafeCSS } from 'lit';
import { followScroll, scrollShadowStyles } from '../scroll-shadow.js';
import en from './messages/writing/en.json' with { type: 'json' };
import pl from './messages/writing/pl.json' with { type: 'json' };
import type { Tools } from './text.js';

const WORDS: Strings = { en, pl };

/** What the element says of the answer at every render. */
export interface TextView {
  readonly value: string;
  /** The question: the element of this id in its content names the text. */
  readonly task: { readonly id: string; readonly content: unknown };
  readonly tools: Tools;
  /** The lines there is room for before anything is written. */
  readonly rows: number;
  readonly placeholder: string | null;
  /** How many words the author asks for. */
  readonly least: number | null;
  /** The player keeps what is written in this browser. */
  readonly kept: boolean;
  /** There is nothing to write: the answer is handed in, or `example` is another one's. */
  readonly locked: boolean;
  readonly example: boolean;
  /** What a model answer is named: it shows as its text alone, under a name in the place of the question. */
  readonly model?: string;
}

/** What it needs of its element. */
export interface TextOptions extends WordsHost {
  /** The answer changed. */
  report(value: string): void;
  announce(text: string): void;
  /** The whole window closed. */
  closed?(): void;
}

export class Written {
  protected readonly words: Words;
  #value: string | null = null;
  /** The answer's own elements: a node stands in one place, and they change only with the answer. */
  #nodes: readonly Node[] = [];
  #counted = { value: '', count: 0 };

  constructor(host: LitElement, options: TextOptions, ...words: readonly Strings[]) {
    this.words = wordsOf(options, WORDS, ...words);
    followScroll(host, { bare: true });
  }

  render(view: TextView): TemplateResult {
    const { value, task, rows, example, model } = view;
    const { ui, lang } = this.words;
    if (value !== this.#value) {
      this.#value = value;
      this.#nodes = writingNodes(readWriting(value)).map((node) => build(node, HTML_NAMESPACE));
    }
    return html`${model === undefined ? task.content : nothing}
      <div
        class="written"
        part=${model !== undefined ? 'model' : example ? 'example' : 'input'}
        role="group"
        aria-label=${model ?? nothing}
        aria-labelledby=${model === undefined ? task.id : nothing}
        lang=${ui.lang}
        dir=${ui.dir}
        ${styles({ '--rows': `${rows}` })}
      >
        ${example ? html`<span class="astl-vh">${this.words.t('example.label', { answer: '' })}</span>` : nothing}
        <div class="text astl-scroll" lang=${lang || nothing} dir=${directionOf(lang)}
          ><div class="astl-width-mark"></div>${this.#nodes}</div
        >
        ${
          example || model !== undefined || this.said(value, view.least) === ''
            ? nothing
            : html`<div class="foot">${this.count(value, view.least)}</div>`
        }
      </div>`;
  }

  /** How much is written, and of how much; with a tick once it is as much as the author asks for. */
  protected count(value: string, least: number | null): TemplateResult {
    const said = this.said(value, least);
    const enough = least !== null && this.#words(value) >= least;
    return html`<p class="count" id="count" part="counter"
      >${
        enough
          ? html`<span aria-hidden="true">${this.said(value, null)}</span>${drawIcon('done')}<span class="astl-vh"
              >${said}</span
            >`
          : said
      }</p
    >`;
  }

  /** The same in words; nothing of a text without any, a calculation say, where the author asks for no number of them. */
  protected said(value: string, least: number | null): string {
    const count = this.#words(value);
    const { t } = this.words;
    if (least === null) return count === 0 ? '' : t('writing.words', { count });
    return count < least ? t('writing.words.of', { count, least }) : t('writing.words.enough', { count });
  }

  #words(value: string): number {
    if (value !== this.#counted.value) this.#counted = { value, count: writingWords(readWriting(value)) };
    return this.#counted.count;
  }
}

/**
 * The text of an answer in its box, and the line under it. A formula never breaks over lines: with nothing to write,
 * a text with one wider than the box scrolls sideways to its end.
 */
export const writtenStyles: readonly CSSResult[] = [
  unsafeCSS(mathCss('.text')),
  scrollShadowStyles,
  css`
    .written {
      overflow: clip;
      border: var(--astl-outline-width) solid var(--astl-outline);
      border-radius: var(--astl-radius-m);
      background: var(--astl-surface);
      color: var(--astl-ink);
    }
    .text {
      box-sizing: border-box;
      min-block-size: calc(var(--rows) * 1.7em + 40px);
      padding-block: 18px 22px;
      padding-inline: clamp(16px, 4%, 34px);
      font: 400 var(--astl-size-content) / 1.7 var(--astl-font-body);
      font-variant-ligatures: none;
      white-space: break-spaces;
      overflow-wrap: break-word;
    }
    .text :is(p, ul, ol) {
      margin-block: 0 0.6em;
      margin-inline: 0;
    }
    .text :is(li, li p) {
      margin-block-end: 0.15em;
    }
    .text > :last-child {
      margin-block-end: 0;
    }
    .text :is(ul, ol) {
      padding: 0;
      padding-inline-start: 1.7em;
    }
    .text math {
      font-size: 1.08em;
      white-space: nowrap;
    }
    .written > .text {
      overflow-y: hidden;
    }
    .written > .text:focus-visible {
      outline: var(--astl-focus-width) solid var(--astl-focus);
      outline-offset: calc(-1 * var(--astl-focus-width));
    }
    .written[part='example'] > .text {
      color: var(--astl-example-ink);
      font-family: var(--astl-font-hand);
    }
    .written[part='model'] > .text {
      min-block-size: 0;
      padding: var(--astl-model-inset, 14px 18px);
    }
  `,
  css`
    .foot {
      flex: none;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 2px 16px;
      box-sizing: border-box;
      min-block-size: 48px;
      padding-block: 2px;
      padding-inline: clamp(12px, 4%, 34px) 6px;
      border-block-start: 1px solid var(--astl-line);
      font: 400 var(--astl-size-ui) / 1.4 var(--astl-font-body);
    }
    .written > .foot {
      padding-inline: clamp(16px, 4%, 34px);
    }
    .count {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      margin: 0;
      margin-inline-start: auto;
      color: var(--astl-ink-muted);
      font-size: var(--astl-size-ui);
      font-weight: 700;
    }
    .count > .icon {
      inline-size: 22px;
      block-size: 22px;
      fill: none;
      stroke: var(--astl-success);
      stroke-width: 2.4;
      stroke-linecap: round;
      stroke-linejoin: round;
    }
  `,
];
