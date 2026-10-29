import { tokensCss } from '@astrolabe/tokens';
import { type CSSResultGroup, css, unsafeCSS } from 'lit';
import { verdictStyles, visuallyHidden } from '../a11y.js';

export const playerStyles: CSSResultGroup = [
  // Tokens sit on :host so host pages can override any --astl-* property on <astl-player> itself.
  unsafeCSS(tokensCss(':host')),
  visuallyHidden,
  verdictStyles,
  css`
    :host {
      display: block;
      color: var(--astl-ink);
    }
    :host([hidden]) {
      display: none;
    }
    .root {
      display: flex;
      flex-direction: column;
      gap: var(--astl-space-4);
      padding: var(--astl-space-4);
      background: var(--astl-canvas);
      color: var(--astl-ink);
      font-family: var(--astl-font-body);
      font-size: var(--astl-size-ui);
      line-height: 1.4;
    }
    .root > * {
      box-sizing: border-box;
      inline-size: 100%;
      max-inline-size: 760px;
      margin-inline: auto;
    }
    .status {
      margin-block: 0;
      color: var(--astl-ink-muted);
    }
    .problem {
      margin-block: 0;
      padding-block: var(--astl-space-3);
      padding-inline: var(--astl-space-4);
      border: var(--astl-outline-width) dashed var(--astl-danger);
      border-radius: var(--astl-radius-m);
      background: var(--astl-danger-soft);
      color: var(--astl-ink);
    }

    .header {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--astl-space-3) var(--astl-space-5);
    }
    .counter {
      margin-block: 0;
      font-weight: 600;
    }
    .progress {
      display: flex;
      flex-wrap: wrap;
      gap: var(--astl-space-1);
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .segment {
      box-sizing: border-box;
      display: inline-flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 3px;
      min-inline-size: var(--astl-target-min);
      min-block-size: var(--astl-target-min);
      padding: var(--astl-space-1);
      border: var(--astl-outline-width) solid var(--astl-outline);
      border-radius: var(--astl-radius-m);
      background: var(--astl-surface);
      color: var(--astl-ink);
      font: inherit;
      font-size: var(--astl-size-small);
    }
    button.segment {
      cursor: pointer;
    }
    /* Answered state as a bar: filled = answered, striped = partly, empty = not answered (not colour alone). */
    .segment::after {
      content: '';
      box-sizing: border-box;
      inline-size: 1.25rem;
      block-size: 0.375rem;
      border: 1px solid currentColor;
      border-radius: var(--astl-radius-pill);
    }
    .segment[data-state='done']::after {
      background: currentColor;
    }
    .segment[data-state='partial']::after {
      background: repeating-linear-gradient(45deg, currentColor 0 2px, transparent 2px 4px);
    }
    .segment[aria-current='step'] {
      border-color: var(--astl-accent);
      background: var(--astl-accent);
      color: var(--astl-on-accent);
      font-weight: 700;
      text-decoration: underline;
    }
    .timer {
      margin-block: 0;
      margin-inline-start: auto;
      font-variant-numeric: tabular-nums;
      font-weight: 600;
    }
    .timer-label {
      color: var(--astl-ink-muted);
      font-weight: 400;
    }

    .canvas {
      padding: var(--astl-space-5);
      border-radius: var(--astl-radius-l);
      background: var(--astl-surface);
      color: var(--astl-ink);
      font-size: var(--astl-size-content);
      line-height: var(--astl-line-height-content);
      overflow-wrap: break-word;
    }
    .canvas[hidden],
    astl-page[hidden] {
      display: none;
    }
    astl-doc,
    astl-page {
      display: block;
    }
    .astl-page-heading {
      margin-block: 0 var(--astl-space-4);
      font-family: var(--astl-font-display);
      font-size: 1.3em;
      line-height: 1.25;
    }
    .canvas :where(p, ul, ol, blockquote) {
      margin-block: 0 var(--astl-space-4);
    }
    .canvas :where(h2, h3, h4) {
      margin-block: var(--astl-space-5) var(--astl-space-3);
      font-family: var(--astl-font-display);
      line-height: 1.25;
    }
    .canvas :where(ul, ol) {
      padding-inline-start: var(--astl-space-5);
    }
    .canvas a {
      color: var(--astl-accent);
    }
    .canvas code {
      font-family: var(--astl-font-mono);
      font-size: 0.9em;
    }
    .canvas mark {
      background: var(--astl-warning-soft);
      color: var(--astl-ink);
    }
    .canvas blockquote {
      margin-inline: 0;
      padding-inline-start: var(--astl-space-4);
      border-inline-start: var(--astl-outline-width) solid var(--astl-line);
    }
    .astl-notice {
      display: inline-block;
      margin-block: var(--astl-space-1);
      padding-block: var(--astl-space-1);
      padding-inline: var(--astl-space-3);
      border: var(--astl-outline-width) dashed var(--astl-warning);
      border-radius: var(--astl-radius-m);
      background: var(--astl-warning-soft);
      color: var(--astl-ink);
      font-size: var(--astl-size-small);
      line-height: 1.4;
    }

    .result {
      padding-block: var(--astl-space-4);
      padding-inline: var(--astl-space-5);
      border: var(--astl-outline-width) solid var(--astl-line);
      border-radius: var(--astl-radius-l);
      background: var(--astl-surface);
    }
    .result-title {
      margin-block: 0 var(--astl-space-2);
      font-size: 1.125rem;
    }
    .score {
      margin-block: 0 var(--astl-space-2);
      font-size: 1.25rem;
      font-weight: 700;
    }
    .counts {
      display: flex;
      flex-wrap: wrap;
      gap: var(--astl-space-2) var(--astl-space-4);
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .passed {
      margin-block: var(--astl-space-2) 0;
      font-weight: 600;
    }

    .footer {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--astl-space-3);
    }
    .nav,
    .actions {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--astl-space-2);
    }
    .actions {
      margin-inline-start: auto;
    }
    .hint {
      color: var(--astl-ink-muted);
      font-size: var(--astl-size-small);
    }
    .button {
      box-sizing: border-box;
      min-inline-size: var(--astl-target-min);
      min-block-size: var(--astl-target-min);
      padding-block: var(--astl-space-2);
      padding-inline: var(--astl-space-4);
      border: var(--astl-outline-width) solid var(--astl-outline);
      border-radius: var(--astl-radius-m);
      background: var(--astl-surface);
      color: var(--astl-ink);
      font: inherit;
      font-weight: 600;
      cursor: pointer;
      transition: background-color var(--astl-duration-fast);
    }
    .button:hover {
      background: var(--astl-accent-soft);
    }
    .button.primary {
      border-color: var(--astl-accent);
      background: var(--astl-accent);
      color: var(--astl-on-accent);
    }
    .button.primary:hover {
      text-decoration: underline;
    }
    .button:disabled,
    .button[aria-disabled='true'] {
      border-style: dashed;
      cursor: not-allowed;
    }
    .button:disabled {
      background: var(--astl-surface);
      color: var(--astl-ink-muted);
    }
    .confirm {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--astl-space-3);
      inline-size: 100%;
      padding-block: var(--astl-space-3);
      padding-inline: var(--astl-space-4);
      border: var(--astl-outline-width) solid var(--astl-warning);
      border-radius: var(--astl-radius-m);
      background: var(--astl-warning-soft);
      color: var(--astl-ink);
    }
    .confirm p {
      margin-block: 0;
    }
    :focus-visible {
      outline: var(--astl-focus-width) solid var(--astl-focus);
      outline-offset: var(--astl-focus-offset);
    }
  `,
];
