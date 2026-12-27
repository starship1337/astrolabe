/**
 * The look of the panels that set what is picked on a board, in the place of its dock: axes and their graphs
 * (graphs.ts), the labels of a figure (figures.ts). Over the dock's and the buttons' own look (styles.ts); it comes with
 * the first of them.
 */
import { type CSSResult, css } from 'lit';

/**
 * Lines of fields and buttons; `.seg` holds buttons of which one is pressed, `.stepper` a number between two. A number
 * is written from the left on any page, its minus before it.
 */
export const panelStyles: CSSResult = css`
  .settings {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 9px;
  }
  .dock.settings:focus-visible {
    outline-offset: calc(-1 * var(--astl-focus-width));
  }
  :is(.window, .fill) .settings {
    max-block-size: 66%;
  }
  .settings .line {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px 12px;
    margin: 0;
  }
  .settings .words {
    flex-shrink: 1;
    white-space: normal;
    text-align: start;
  }
  .words > .icon {
    flex: none;
  }
  .settings .muted {
    margin: 0;
    padding-inline: 4px;
    color: var(--astl-ink-muted);
  }
  .of {
    display: inline-flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px 10px;
  }
  .end {
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }
  .number {
    direction: ltr;
    box-sizing: border-box;
    inline-size: 88px;
    block-size: var(--astl-target-min);
    margin: 0;
    padding: 0 var(--astl-space-1);
    border: var(--astl-outline-width) solid var(--astl-outline);
    border-radius: var(--astl-radius-s);
    background: var(--astl-surface);
    color: inherit;
    font: inherit;
    font-size: max(16px, 1.06em);
    text-align: center;
  }
  .number::placeholder {
    color: var(--astl-ink-muted);
    opacity: 1;
  }
  .number[aria-invalid] {
    border-color: var(--astl-danger);
  }
  .stepper,
  .seg {
    display: flex;
    align-items: center;
    padding: 2px;
    border-radius: calc(var(--astl-radius-s) + 2px);
    background: var(--astl-accent-soft);
  }
  .seg {
    gap: 2px;
  }
  .stepper .name {
    min-inline-size: 58px;
    padding: 0;
    font-size: inherit;
    font-weight: 700;
    text-align: center;
  }
`;
