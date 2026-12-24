/**
 * Shared CSS of the chips students pick up and place, a `.chip` box around its button: the cards of categorise, the
 * words of the word bank and the items and boxes of a chain (order). Imported only by them (one small chunk with their
 * elements, none with the others). An element lists it after its own rules and before `blockStyles`; to refine a rule
 * here, it uses a more specific selector.
 */
import { type CSSResultGroup, css } from 'lit';

// The box carries the border and the ring; its button is the target. A long word hyphenates in its own language.
// Touches on a chip scroll and zoom as usual (touch-action); a long press starts a drag. Picked: lifted with a solid
// shadow edge, the move icon and the theme's selection fill; in hc also a bar at the inline start (selected-*
// tokens). Never by colour alone, never like a verdict border. Dragged: above the rest.
export const chipStyles: CSSResultGroup = css`
  .chip {
    position: relative;
    max-inline-size: 100%;
    border: var(--astl-outline-width) solid var(--astl-outline);
    border-radius: var(--astl-radius-m);
    background: var(--astl-surface-raised);
    color: var(--astl-ink);
    hyphens: auto;
    transition:
      translate var(--astl-duration-fast),
      box-shadow var(--astl-duration-fast);
  }
  .chip:has(> button:hover:not(:disabled)) {
    background: var(--astl-accent-soft);
  }
  .chip > button {
    box-sizing: border-box;
    display: flex;
    align-items: center;
    gap: var(--astl-space-2);
    min-inline-size: var(--astl-target-min);
    min-block-size: var(--astl-target-min);
    margin: 0;
    padding-block: var(--astl-space-2);
    padding-inline: var(--astl-space-3);
    border: 0;
    border-radius: inherit;
    background: transparent;
    color: inherit;
    font: inherit;
    line-height: 1.4;
    text-align: start;
    cursor: grab;
    touch-action: manipulation;
    user-select: none;
    -webkit-user-select: none;
    -webkit-touch-callout: none;
  }
  .chip > button:disabled {
    cursor: default;
  }
  .move {
    flex: none;
    inline-size: 1.1em;
    block-size: 1.1em;
    color: var(--astl-selected);
  }
  .chip[data-picked] {
    border-color: var(--astl-selected);
    background: var(--astl-selected-soft);
    box-shadow: 0 var(--astl-space-1) 0 0 var(--astl-selected);
    translate: 0 calc(-1 * var(--astl-space-1));
  }
  .chip[data-picked]::before {
    content: '';
    position: absolute;
    inset-block: 0;
    inset-inline-start: 0;
    inline-size: var(--astl-selected-bar);
    background: var(--astl-selected);
  }
  .chip[data-dragging] {
    z-index: 1;
    box-shadow: 0 var(--astl-space-1) 0 0 var(--astl-outline);
    transition: none;
  }
  .chip[data-dragging] > button {
    cursor: grabbing;
  }
  @media (prefers-reduced-motion: reduce) {
    .chip {
      transition: none;
    }
  }
`;
