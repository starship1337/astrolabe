import { visuallyHidden } from '@astl/player';
import { nativeSelectCss, tokens, tokensCss } from '@astl/tokens';
import { type CSSResult, type CSSResultGroup, css, html, type TemplateResult, unsafeCSS } from 'lit';

/**
 * Every token as `inherit` on `selector`, for elements that redeclare the tokens on their own `:host` (the player): a
 * rule from the outer tree wins over `:host`, so tokens set on the kit element reach them.
 */
export function inheritTokens(selector: string): CSSResult {
  const names = [tokens.scale, tokens.themes.light, tokens.themeScale.light].flatMap(Object.keys);
  const lines = ['color-scheme: inherit;', ...names.map((name) => `--astl-${name}: inherit;`)];
  return unsafeCSS(`${selector} {\n${lines.join('\n')}\n}`);
}

/** Shared look of the kit elements: a card, native controls with 44px targets, visible focus. Tokens only. */
export const kitStyles: CSSResultGroup = [
  // Tokens sit on :host so host pages can override any --astl-* property on the element itself.
  unsafeCSS(tokensCss(':host')),
  visuallyHidden,
  // The focus ring is the editor's (2px, 1px out by default): it never reaches a field 4px away, where the player's 3px
  // ring 2px out did.
  css`
    :host {
      display: block;
      color: var(--astl-ink);
      font-family: var(--astl-font-body);
      font-size: var(--astl-size-ui);
      line-height: 1.4;
    }
    :host([hidden]) {
      display: none;
    }
    .kit {
      box-sizing: border-box;
      display: flex;
      flex-direction: column;
      gap: var(--astl-space-3);
      min-inline-size: 0;
      padding: var(--astl-space-4);
      border: var(--astl-outline-width) solid var(--astl-line);
      border-radius: var(--astl-radius-l);
      background: var(--astl-surface);
      color: var(--astl-ink);
      overflow-wrap: anywhere;
    }
    .title {
      margin: 0;
      font-family: var(--astl-font-display);
      font-size: 1.125rem;
      line-height: 1.3;
    }
    .note {
      margin: 0;
      color: var(--astl-ink-muted);
    }
    ul {
      display: flex;
      flex-direction: column;
      gap: var(--astl-space-2);
      margin: 0;
      padding: 0;
      list-style: none;
    }
    button {
      box-sizing: border-box;
      display: inline-flex;
      align-items: center;
      gap: var(--astl-space-2);
      min-block-size: var(--astl-target-min);
      min-inline-size: var(--astl-target-min);
      margin: 0;
      padding-block: var(--astl-space-2);
      padding-inline: var(--astl-space-3);
      border: var(--astl-outline-width) solid var(--astl-outline);
      border-radius: var(--astl-radius-m);
      background: var(--astl-surface);
      color: var(--astl-ink);
      font: inherit;
      text-align: start;
      cursor: pointer;
    }
    button:hover:not(:disabled) {
      background: var(--astl-accent-soft);
    }
  `,
  // Disabled shows without colour too: a dashed border and no fill. In the high contrast theme the line and muted
  // colours are as dark as the enabled ones. Disabled (no editor yet), the primary button must not look pressable.
  css`
    button:is(:disabled, [aria-disabled='true']) {
      border-color: var(--astl-line);
      border-style: dashed;
      background: transparent;
      color: var(--astl-ink-muted);
      cursor: not-allowed;
    }
    button.primary {
      border-color: var(--astl-accent);
      background: var(--astl-accent);
      color: var(--astl-on-accent);
      font-weight: 600;
    }
    button.primary:hover:not(:disabled) {
      background: var(--astl-accent);
      text-decoration: underline;
    }
    button.primary:disabled {
      border-color: var(--astl-line);
      background: transparent;
      color: var(--astl-ink-muted);
    }
    input:not([type='checkbox'], [type='radio']),
    select,
    textarea {
      box-sizing: border-box;
      inline-size: 100%;
      min-inline-size: 0;
      min-block-size: var(--astl-target-min);
      margin: 0;
      padding-block: var(--astl-space-1);
      padding-inline: var(--astl-space-2);
      border: var(--astl-outline-width) solid var(--astl-outline);
      border-radius: var(--astl-radius-s);
      background: var(--astl-surface);
      color: var(--astl-ink);
      font: inherit;
    }
    input[type='checkbox'],
    input[type='radio'] {
      flex: none;
      inline-size: 1.25rem;
      block-size: 1.25rem;
      margin: 0;
      accent-color: var(--astl-accent);
    }
    :focus-visible {
      outline: var(--astl-editor-focus-width, 2px) solid var(--astl-focus);
      outline-offset: var(--astl-editor-focus-offset, 1px);
    }
    .icon {
      flex: none;
      inline-size: 1.25rem;
      block-size: 1.25rem;
    }
  `,
  // A select's chevron of its own, inset from the end like the dropdown's, after the fields' padding and background.
  unsafeCSS(nativeSelectCss('select')),
  // Forced colours: disabled as the system draws disabled controls (the dashed border stays). The Canvas backplate
  // forced colours draw behind text would hide the HighlightText label on the Highlight fill, so the primary button
  // uses only system colours here and keeps its own. Disabled, it stays forced: its muted label would not read on the
  // fill.
  css`
    @media (forced-colors: active) {
      button.primary {
        border-color: ButtonText;
      }
      button:disabled,
      button.primary:disabled {
        border-color: GrayText;
        color: GrayText;
      }
      button.primary:not(:disabled) {
        forced-color-adjust: none;
      }
    }
  `,
];

/** The plus of an add action (`button[data-add]`; `button.add` in an item), as the surface's "Add option" draws it. */
export const addIcon: TemplateResult = html`<svg class="plus" viewBox="0 0 20 20" aria-hidden="true" focusable="false">
  <path d="M10 4v12M4 10h12" />
</svg>`;

/**
 * The card's buttons (the inspector's, the help form's, a picture field's) as compact as the surface's authoring
 * controls, and each recognisable as a button at rest: a text button has a hairline in the outline colour (3:1 at
 * least), an add action (`data-add`, `.add`) a plus and the accent colour, an icon alone (`.icon`, `data-action`) only
 * its icon; a subtle fill on hover, the kit's focus ring; an unavailable one keeps its dashed line, a destructive one
 * its colour.
 * Their height, text and icons follow `--astl-editor-control-size` (1.75rem), `--astl-editor-control-font-size`
 * (0.8125rem) and `--astl-editor-control-icon-size` (0.875rem), which `<astl-editor>` passes down; a target stays at
 * least 24px (WCAG 2.5.8). Form fields keep their size.
 */
export const compactButtons: CSSResult = css`
  button {
    gap: 0.25rem;
    min-block-size: max(24px, var(--astl-editor-control-size, 1.75rem));
    min-inline-size: max(24px, var(--astl-editor-control-size, 1.75rem));
    padding-block: 0;
    padding-inline: var(--astl-space-2);
    border-width: 1px;
    border-color: var(--astl-outline);
    border-radius: var(--astl-radius-s);
    background: transparent;
    color: var(--astl-ink-muted);
    font-size: var(--astl-editor-control-font-size, 0.8125rem);
    font-weight: 600;
    line-height: 1.2;
  }
  button:is(.icon, [data-action]):not(:disabled, [aria-disabled='true']) {
    border-color: transparent;
  }
  button:is([data-add], .add):not(:disabled, [aria-disabled='true']) {
    padding-inline-start: var(--astl-space-1);
    border-color: transparent;
    color: var(--astl-accent);
  }
  button:hover:not(:disabled, [aria-disabled='true']) {
    background: var(--astl-accent-soft);
    color: var(--astl-ink);
  }
  button :is(svg, .icon) {
    inline-size: var(--astl-editor-control-icon-size, 0.875rem);
    block-size: var(--astl-editor-control-icon-size, 0.875rem);
  }
  svg.plus {
    flex: none;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.8;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
`;

/** How far a floating element (a popup, a dialog) keeps from the viewport's edges, in the viewport's pixels. */
export const VIEWPORT_MARGIN = 8;

/**
 * Tells a floating element how much of the viewport it may take (`--room-inline`, `--room-block`: the viewport less a
 * margin on each side), which its styles use as its largest size, so it scrolls inside rather than past an edge.
 * Lengths go through its effective zoom (`currentCSSZoom`): a page that enlarges its text with `zoom` multiplies the
 * element's own lengths, viewport units included, while the viewport's size is in its own pixels. Returns that zoom.
 */
export function fitViewport(element: HTMLElement): number {
  const zoom = (element as HTMLElement & { readonly currentCSSZoom?: number }).currentCSSZoom || 1;
  const { clientWidth, clientHeight } = document.documentElement;
  element.style.setProperty('--room-inline', `${(clientWidth - 2 * VIEWPORT_MARGIN) / zoom}px`);
  element.style.setProperty('--room-block', `${(clientHeight - 2 * VIEWPORT_MARGIN) / zoom}px`);
  return zoom;
}
