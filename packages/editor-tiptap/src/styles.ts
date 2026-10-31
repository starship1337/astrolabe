import { tokens, tokensCss } from '@astrolabe/tokens';
import { type CSSResult, type CSSResultGroup, css, unsafeCSS } from 'lit';

/** Class of the element the built-in surface mounts TipTap in, a light-DOM child of `<astl-editor>`. */
export const SURFACE_CLASS = 'astl-surface';

/**
 * Every token as `inherit` on `selector`, for elements that redeclare the tokens on their own `:host` (the kit
 * elements): a rule from the outer tree wins over `:host`, so tokens set on `<astl-editor>` reach them. The kit's
 * preview forwards them to its player the same way.
 */
function inheritTokens(selector: string): CSSResult {
  const names = [tokens.scale, tokens.themes.light, tokens.themeScale.light].flatMap(Object.keys);
  const lines = ['color-scheme: inherit;', ...names.map((name) => `--astl-${name}: inherit;`)];
  return unsafeCSS(`${selector} {\n${lines.join('\n')}\n}`);
}

/** The shadow root of `<astl-editor>`: tokens, the surface beside the kit, everything in one column when narrow. */
export const editorStyles: CSSResultGroup = [
  // Tokens sit on :host so host pages can override any --astl-* property on <astl-editor> itself.
  unsafeCSS(tokensCss(':host')),
  inheritTokens('astl-insert-menu, astl-inspector, astl-issues, astl-preview, astl-picture-dialog'),
  css`
    :host {
      display: block;
      container-type: inline-size;
      color: var(--astl-ink);
      font-family: var(--astl-font-body);
      font-size: var(--astl-size-ui);
      line-height: 1.4;
    }
    :host([hidden]) {
      display: none;
    }
    .layout {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      gap: var(--astl-space-4);
    }
    .surface,
    .side {
      display: flex;
      flex-direction: column;
      gap: var(--astl-space-4);
      min-inline-size: 0;
    }
    ::slotted(*) {
      box-sizing: border-box;
      inline-size: 100%;
      max-inline-size: 100%;
    }
    .tools {
      display: flex;
      flex-wrap: wrap;
      gap: var(--astl-space-2);
    }
    .tools button {
      min-block-size: var(--astl-target-min);
      min-inline-size: var(--astl-target-min);
      padding-inline: var(--astl-space-3);
      border: var(--astl-outline-width) solid var(--astl-outline);
      border-radius: var(--astl-radius-m);
      background: var(--astl-surface);
      color: var(--astl-ink);
      font: inherit;
      cursor: pointer;
    }
    .tools button:focus-visible {
      outline: var(--astl-focus-width) solid var(--astl-focus);
      outline-offset: var(--astl-focus-offset);
    }
    .status {
      margin: 0;
      padding: var(--astl-space-4);
      border: var(--astl-outline-width) solid var(--astl-line);
      border-radius: var(--astl-radius-l);
      background: var(--astl-surface);
      color: var(--astl-ink-muted);
    }
    @container (min-inline-size: 48rem) {
      .layout {
        grid-template-columns: minmax(0, 3fr) minmax(18rem, 2fr);
        align-items: start;
      }
      .preview {
        grid-column: 1 / -1;
      }
    }
  `,
];

/**
 * The surface's own stylesheet, adopted by the document (or shadow root) that holds `<astl-editor>`, since the surface
 * lives in the light DOM. Generic: it styles atoms, blocks and pages, never a component type.
 */
const baseSurfaceStyles: CSSResult = css`
  .astl-surface {
    display: block;
    min-inline-size: 0;
  }
  .astl-surface .tiptap {
    box-sizing: border-box;
    min-block-size: 16rem;
    padding: var(--astl-space-4);
    border: var(--astl-outline-width) solid var(--astl-outline);
    border-radius: var(--astl-radius-l);
    background: var(--astl-surface);
    color: var(--astl-ink);
    font-family: var(--astl-font-body);
    font-size: var(--astl-size-content);
    line-height: var(--astl-line-height-content);
  }
  .astl-surface .tiptap:focus-visible {
    outline: var(--astl-focus-width) solid var(--astl-focus);
    outline-offset: var(--astl-focus-offset);
  }

  /* What ProseMirror needs; TipTap would inject the same as a <style> element, which strict CSP blocks. */
  .astl-surface .ProseMirror {
    position: relative;
    overflow-wrap: break-word;
    white-space: pre-wrap;
    white-space: break-spaces;
    font-variant-ligatures: none;
    font-feature-settings: 'liga' 0;
  }
  .astl-surface .ProseMirror [contenteditable='false'] {
    white-space: normal;
  }
  .astl-surface .ProseMirror [contenteditable='false'] [contenteditable='true'] {
    white-space: pre-wrap;
  }
  .astl-surface img.ProseMirror-separator {
    display: inline !important;
    border: none !important;
    margin: 0 !important;
    inline-size: 0 !important;
    block-size: 0 !important;
  }
  .astl-surface .ProseMirror-gapcursor {
    display: none;
    position: absolute;
    margin: 0;
    pointer-events: none;
  }
  .astl-surface .ProseMirror-gapcursor::after {
    content: '';
    display: block;
    position: absolute;
    inset-block-start: -2px;
    inline-size: 20px;
    border-block-start: var(--astl-outline-width) solid var(--astl-ink);
    animation: astl-gapcursor-blink 1.1s steps(2, start) infinite;
  }
  .astl-surface .ProseMirror-focused .ProseMirror-gapcursor {
    display: block;
  }
  .astl-surface .ProseMirror-hideselection *::selection {
    background: transparent;
  }
  .astl-surface .ProseMirror-hideselection * {
    caret-color: transparent;
  }
  @keyframes astl-gapcursor-blink {
    to {
      visibility: hidden;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .astl-surface .ProseMirror-gapcursor::after {
      animation: none;
    }
  }

  /* Rich text. */
  .astl-surface :is(p, ul, ol, blockquote, h2, h3, h4) {
    margin-block: 0 var(--astl-space-3);
  }
  .astl-surface :is(h2, h3, h4) {
    font-family: var(--astl-font-display);
    line-height: 1.25;
  }
  .astl-surface blockquote {
    margin-inline: 0;
    padding-inline-start: var(--astl-space-3);
    border-inline-start: var(--astl-space-1) solid var(--astl-line);
  }
  .astl-surface code {
    font-family: var(--astl-font-mono);
  }

  /* A page: a head at the top with its number, its label (an input) and, from the second page on, a button that joins
     it to the page before. */
  .astl-surface .astl-page {
    padding-block-end: var(--astl-space-2);
  }
  .astl-surface .astl-page + .astl-page {
    margin-block-start: var(--astl-space-5);
    padding-block-start: var(--astl-space-4);
    border-block-start: var(--astl-outline-width) solid var(--astl-line);
  }
  /* The head starts a little before the column, so the label's text lines up with the paragraphs; the label's frame
     shows on hover and focus. A button that does not fit beside the label goes below it, at the end: on a phone, on
     every page alike, whatever the width of its page number. */
  .astl-surface .astl-page-head {
    --inset: calc(var(--astl-space-2) + var(--astl-outline-width));
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--astl-space-2);
    margin-block: 0 var(--astl-space-3);
    margin-inline-start: calc(-1 * var(--inset));
  }
  /* The number on a line of its own above the label, its text in line with the paragraphs. */
  .astl-surface .astl-page-number {
    flex: 1 0 100%;
    padding-inline-start: var(--inset);
    color: var(--astl-ink-muted);
    font-size: var(--astl-size-small);
  }
  .astl-surface .astl-page-label {
    box-sizing: border-box;
    flex: 1 1 16rem;
    min-inline-size: 0;
    min-block-size: var(--astl-target-min);
    margin: 0;
    padding-inline: var(--astl-space-2);
    border: var(--astl-outline-width) solid transparent;
    border-radius: var(--astl-radius-s);
    background: transparent;
    color: var(--astl-ink);
    font: inherit;
    font-family: var(--astl-font-display);
    font-size: 1.3em;
    font-weight: 700;
  }
  .astl-surface .astl-page-label::placeholder {
    color: var(--astl-ink-muted);
    opacity: 1;
  }
  .astl-surface .astl-page-label:hover,
  .astl-surface .astl-page-label:focus-visible {
    border-color: var(--astl-outline);
  }
  .astl-surface .astl-page-label:focus-visible,
  .astl-surface .astl-page-join:focus-visible {
    outline: var(--astl-focus-width) solid var(--astl-focus);
    outline-offset: var(--astl-focus-offset);
  }
  .astl-surface .astl-page-join {
    margin-inline-start: auto;
    min-block-size: var(--astl-target-min);
    min-inline-size: var(--astl-target-min);
    padding-inline: var(--astl-space-3);
    border: var(--astl-outline-width) solid var(--astl-outline);
    border-radius: var(--astl-radius-s);
    background: var(--astl-surface);
    color: var(--astl-ink);
    font: inherit;
    font-size: var(--astl-size-small);
    cursor: pointer;
  }

  /* An inline component (a gap): a chip with its answer, a long word broken inside it rather than past the column. */
  .astl-surface .astl-chip {
    display: inline-block;
    padding-inline: var(--astl-space-1);
    border: var(--astl-outline-width) solid var(--astl-accent);
    border-radius: var(--astl-radius-s);
    background: var(--astl-accent-soft);
    color: var(--astl-ink);
    font-weight: 600;
    line-height: 1.3;
    overflow-wrap: anywhere;
    cursor: pointer;
  }

  /* A block component (a closed question): framed, its name and id on top, one line per rich child. */
  .astl-surface .astl-block {
    margin-block: 0 var(--astl-space-3);
    padding: var(--astl-space-3);
    border: var(--astl-outline-width) solid var(--astl-line);
    border-inline-start: var(--astl-space-1) solid var(--astl-accent);
    border-radius: var(--astl-radius-m);
    background: var(--astl-surface-raised);
  }
  .astl-surface .astl-block.astl-atom {
    cursor: pointer;
  }
  .astl-surface .astl-block-head {
    margin-block-end: var(--astl-space-2);
    color: var(--astl-ink-muted);
    font-size: var(--astl-size-small);
    font-weight: 600;
    user-select: none;
  }
  .astl-surface .astl-child {
    padding-block: var(--astl-space-1);
    padding-inline-start: var(--astl-space-5);
  }
  .astl-surface .astl-child::before {
    content: '\\2022';
    display: inline-block;
    inline-size: var(--astl-space-5);
    margin-inline-start: calc(-1 * var(--astl-space-5));
    color: var(--astl-ink-muted);
  }
  /* A child the type allows once (a prompt) reads as the block's heading. */
  .astl-surface .astl-child.astl-single {
    padding-inline-start: 0;
    font-weight: 600;
  }
  .astl-surface .astl-child.astl-single::before {
    content: none;
  }
  .astl-surface div.astl-chip {
    display: block;
    inline-size: fit-content;
    margin-block: var(--astl-space-1);
  }

  /* An inline child of a rich block (a word to select): underlined; filled while its flag is set (a correct word). */
  .astl-surface .astl-mark {
    border-block-end: var(--astl-outline-width) dashed var(--astl-ink-muted);
  }
  .astl-surface .astl-mark[data-flagged] {
    border-block-end: var(--astl-outline-width) solid var(--astl-accent);
    background: var(--astl-accent-soft);
  }

  /* The selected atom or block gets the focus ring. */
  .astl-surface .ProseMirror-selectednode {
    outline: var(--astl-focus-width) solid var(--astl-focus);
    outline-offset: var(--astl-focus-offset);
  }

  .astl-surface .astl-picture {
    display: inline-flex;
    flex-direction: column;
    gap: var(--astl-space-1);
    max-inline-size: 100%;
    vertical-align: middle;
    cursor: pointer;
  }
  .astl-surface .astl-picture img {
    max-inline-size: 100%;
    block-size: auto;
  }
  .astl-surface .astl-picture-alt {
    color: var(--astl-ink-muted);
    font-size: var(--astl-size-small);
    line-height: 1.3;
    overflow-wrap: anywhere;
  }
  .astl-surface .astl-picture-edit {
    display: none;
  }
  .astl-surface .astl-picture.ProseMirror-selectednode .astl-picture-edit,
  .astl-surface .astl-figure .astl-picture-edit {
    display: inline-flex;
    align-items: center;
  }
  .astl-surface .astl-picture-edit {
    align-self: flex-start;
    min-block-size: var(--astl-target-min);
    min-inline-size: var(--astl-target-min);
    padding-inline: var(--astl-space-2);
    border: var(--astl-outline-width) solid var(--astl-outline);
    border-radius: var(--astl-radius-s);
    background: var(--astl-surface);
    color: var(--astl-ink);
    font: inherit;
    font-size: var(--astl-size-small);
    cursor: pointer;
  }
  .astl-surface .astl-figure {
    margin-block: 0 var(--astl-space-3);
    margin-inline: 0;
  }
  .astl-surface .astl-figure .astl-picture {
    display: flex;
  }
  .astl-surface .astl-figure figcaption {
    margin-block: var(--astl-space-1);
    padding-inline-start: var(--astl-space-2);
    border-inline-start: var(--astl-outline-width) solid var(--astl-line);
    font-size: var(--astl-size-small);
  }
`;

// A block with picture fields shows its picture with the zones and pins numbered on it, in the palette colour of their
// number, as the inspector's picture field draws them; a flag's zones solid, the others dashed. The picture never
// mirrors (coordinates count from its left edge).
const zoneStyles = css`
  .astl-surface .astl-zones {
    display: flex;
    flex-direction: column;
    gap: var(--astl-space-1);
    margin-block-start: var(--astl-space-2);
    max-inline-size: 32rem;
    user-select: none;
  }
  .astl-surface .astl-zones-frame {
    position: relative;
    direction: ltr;
    border: var(--astl-outline-width) solid var(--astl-line);
    background: var(--astl-canvas);
  }
  .astl-surface .astl-zones-frame img,
  .astl-surface .astl-zones-frame svg {
    position: absolute;
    inset: 0;
    inline-size: 100%;
    block-size: 100%;
  }
  .astl-surface .astl-zones-frame svg {
    overflow: visible;
  }
  .astl-surface .astl-zone {
    fill: var(--soft);
    fill-opacity: 0.4;
    stroke: var(--line);
    stroke-width: 2;
    vector-effect: non-scaling-stroke;
  }
  .astl-surface .astl-zone-dashed {
    fill-opacity: 0.15;
    stroke-dasharray: 6 4;
  }
  .astl-surface .astl-zone-badge {
    position: absolute;
    inset-inline-start: var(--x);
    inset-block-start: var(--y);
    translate: -50% -50%;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    box-sizing: border-box;
    min-inline-size: 1.5rem;
    block-size: 1.5rem;
    padding-inline: var(--astl-space-1);
    border: var(--astl-outline-width) solid var(--line);
    border-radius: 999px;
    background: var(--astl-surface);
    color: var(--astl-ink);
    font-size: var(--astl-size-small);
    font-weight: 700;
  }
  .astl-surface .astl-zone-pin {
    border-width: calc(2 * var(--astl-outline-width));
  }
  @media (forced-colors: active) {
    .astl-surface .astl-zone {
      fill: none;
      stroke: CanvasText;
    }
    .astl-surface .astl-zone-badge {
      border-color: CanvasText;
    }
  }
`;

/** The palette slot of a zone's number: `c1` to `c8`. */
const zonePalette = unsafeCSS(
  Array.from(
    { length: 8 },
    (_, i) =>
      `.astl-surface .astl-zones .c${i + 1}{--line:var(--astl-palette-${i + 1});--soft:var(--astl-palette-${i + 1}-soft)}`,
  ).join(''),
);

const surfaceStyles: CSSResult = css`${baseSurfaceStyles}${zoneStyles}${zonePalette}`;

/** Adopts the surface stylesheet into the document or shadow root holding `node`, once. */
export function adoptSurfaceStyles(node: Node): void {
  const root = node.getRootNode() as Partial<DocumentOrShadowRoot>;
  const sheet = surfaceStyles.styleSheet;
  if (sheet === undefined || root.adoptedStyleSheets === undefined) return;
  if (!root.adoptedStyleSheets.includes(sheet)) root.adoptedStyleSheets = [...root.adoptedStyleSheets, sheet];
}
