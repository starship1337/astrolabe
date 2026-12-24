/**
 * Shared CSS of the options with a painted control, a radio or a checkbox, `.option` boxes that show their pick: choice,
 * true-false and match.
 * Imported only by them (one small chunk with their elements, none with the others). An element lists it after its
 * own rules and before `blockStyles`; to refine a rule here, it uses a more specific selector.
 */
import { type CSSResultGroup, css } from 'lit';

// Painted controls: crisp in every theme, also when locked (a disabled native control fades out); forced colours draw
// the native one. A pick shows one hue: the checked control in the selected colour, as the option's edge. Selected:
// the theme's fill; in hc also a bar at the inline start (selected-* tokens), so a pick shows without the control
// mark and without colour, and never looks like a verdict border. Option texts can be long: they hyphenate. The radius
// of a checkbox is capped: however round a theme or template makes corners, it never turns into a radio's circle.
export const optionStyles: CSSResultGroup = css`
  .option {
    hyphens: auto;
  }
  input {
    appearance: none;
    flex: none;
    box-sizing: border-box;
    display: grid;
    place-content: center;
    inline-size: 1.25rem;
    block-size: 1.25rem;
    margin: 0;
    border: var(--astl-outline-width) solid var(--astl-outline);
    border-radius: 50%;
    background: var(--astl-surface);
    color: var(--astl-on-accent);
    font: inherit;
    cursor: inherit;
  }
  input:checked {
    border-color: var(--astl-selected);
    background: var(--astl-selected);
  }
  input[type='radio']:checked::before {
    content: '';
    inline-size: 0.5rem;
    block-size: 0.5rem;
    border-radius: 50%;
    background: currentColor;
  }
  input[type='checkbox'] {
    border-radius: min(var(--astl-radius-s), 0.375rem);
  }
  input[type='checkbox']:checked::before {
    content: '';
    inline-size: 0.8rem;
    block-size: 0.8rem;
    background: currentColor;
    clip-path: polygon(12% 50%, 0 63%, 38% 100%, 100% 22%, 86% 9%, 38% 72%);
  }
  @media (forced-colors: active) {
    input {
      appearance: auto;
    }
  }
  .option[data-selected] {
    border-color: var(--astl-selected);
    background: var(--astl-selected-soft);
  }
  .option[data-selected]::before {
    content: '';
    position: absolute;
    inset-block: 0;
    inset-inline-start: 0;
    inline-size: var(--astl-selected-bar);
    background: var(--astl-selected);
  }
`;
