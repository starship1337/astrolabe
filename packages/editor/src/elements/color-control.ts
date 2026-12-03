import { parseStyleColor } from '@astl/core/declarations';
import { type CSSResult, css, html, nothing, type TemplateResult, unsafeCSS } from 'lit';
import { PALETTE_SIZE } from '../style-model.js';

const PALETTE = Array.from({ length: PALETTE_SIZE }, (_, i) => i + 1);

/**
 * The theme's colours first, each its own token: an author's colour that follows the theme by itself. The swatches go
 * four a row, narrower than a target only where the popup has less room (a phone with larger text).
 */
export const colorStyles: CSSResult = css`
  .swatches {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: var(--astl-space-1);
    max-inline-size: 16rem;
  }
  button.swatch {
    position: relative;
    justify-content: center;
    min-inline-size: 0;
    padding: 0;
    border-color: var(--astl-outline);
    forced-color-adjust: none;
  }
  button.swatch[aria-pressed='true'] {
    outline: var(--astl-focus-width) solid var(--astl-ink);
    outline-offset: calc(-1 * var(--astl-focus-width));
  }
  button.swatch[aria-pressed='true']::after {
    content: '';
    inline-size: 0.5rem;
    block-size: 0.5rem;
    border-radius: 50%;
    border: var(--astl-outline-width) solid var(--astl-ink);
    background: var(--astl-surface);
  }
  .custom {
    display: grid;
    grid-template-columns: var(--astl-target-min) minmax(0, 1fr);
    gap: var(--astl-space-2);
    align-items: end;
    margin-block-start: var(--astl-space-2);
  }
  .custom label {
    display: block;
    grid-column: 1 / -1;
    font-weight: 600;
  }
  .custom input[type='color'] {
    padding: var(--astl-outline-width);
  }
  .color-none {
    margin-block-start: var(--astl-space-2);
  }
  .color-error {
    margin: var(--astl-space-2) 0 0;
    padding: var(--astl-space-2);
    border-inline-start: var(--astl-space-1) solid var(--astl-danger);
    background: var(--astl-danger-soft);
  }
  ${unsafeCSS(
    PALETTE.flatMap((n) => [
      `button.swatch[data-n='${n}'] { background: var(--astl-palette-${n}); }`,
      `button.swatch[data-n='${n}'][data-soft] { background: var(--astl-palette-${n}-soft); }`,
    ]).join('\n'),
  )}
`;

/** A colour as `#rrggbb`, or null for what has no such form (a theme's colour); alpha left out. */
function hexOf(value: string | null | undefined): string | null {
  const parsed = value === null || value === undefined ? null : parseStyleColor(value);
  if (parsed === null) return null;
  const channel = (n: number) => Math.round(n).toString(16).padStart(2, '0');
  return `#${channel(parsed[0])}${channel(parsed[1])}${channel(parsed[2])}`;
}

/** What a typed colour comes to: `#rrggbb` or `#rgb`, the `#` optional; null: not a colour. */
const typedColor = (text: string): string | null => {
  const match = /^#?([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.exec(text.trim());
  return match === null ? null : `#${(match[1] as string).toLowerCase()}`;
};

export interface ColorControl {
  /** Prefix of the control's ids, unique in its root. */
  readonly id: string;
  /** The colour now, as a style holds it, or null. */
  readonly value: string | null;
  /** A message of the kit. */
  readonly t: (key: string, params?: Record<string, string | number>) => string;
  /** Set when the last typed colour was refused. */
  readonly invalid: boolean;
  /** A colour text goes on (a background, a highlight): the palette's soft forms, which it stays legible on. */
  readonly ground?: boolean;
  /** A colour was picked (`value`), or removed (null). */
  pick(value: string | null): void;
  /** The typed colour was refused: say so on the next render. */
  refuse(): void;
}

/**
 * Picks a colour: the theme's palette, then a custom one with the native picker and a hex field, then none. Colours
 * apply when committed (`change`): a picker's drag would otherwise be an undo step per move.
 */
export function colorControl(control: ColorControl): TemplateResult {
  const { id, value, t, invalid, ground = false } = control;
  const hex = hexOf(value);
  const swatch = (n: number) => `var(--astl-palette-${n}${ground ? '-soft' : ''})`;
  return html`<div class="swatches" role="group" aria-label=${t('style.color.theme')}>
      ${PALETTE.map(
        (n) => html`<button
          type="button"
          class="swatch"
          data-n=${n}
          ?data-soft=${ground}
          data-color=${swatch(n)}
          title=${t('style.color.swatch', { n })}
          aria-label=${t('style.color.swatch', { n })}
          aria-pressed=${String(value === swatch(n))}
          @click=${() => control.pick(swatch(n))}
        ></button>`,
      )}
    </div>
    <div class="custom">
      <label for="${id}-hex">${t('style.color.custom')}</label>
      <input
        type="color"
        aria-label=${t('style.color.picker')}
        .value=${hex ?? '#000000'}
        @change=${(event: Event) => control.pick((event.target as HTMLInputElement).value)}
      />
      <input
        id="${id}-hex"
        type="text"
        spellcheck="false"
        autocomplete="off"
        placeholder="#rrggbb"
        .value=${hex ?? ''}
        aria-invalid=${invalid ? 'true' : nothing}
        aria-describedby=${invalid ? `${id}-error` : nothing}
        @change=${(event: Event) => {
          const text = (event.target as HTMLInputElement).value;
          const typed = typedColor(text);
          if (typed !== null) control.pick(typed);
          else if (text.trim() === '') control.pick(null);
          else control.refuse();
        }}
        @keydown=${(event: KeyboardEvent) => {
          // In a popup, Enter must commit like a change, not leave a half-typed colour behind.
          if (event.key === 'Enter') {
            event.preventDefault();
            (event.target as HTMLInputElement).dispatchEvent(new Event('change', { bubbles: true }));
          }
        }}
      />
    </div>
    <div role="alert">${invalid ? html`<p class="color-error" id="${id}-error">${t('style.color.invalid')}</p>` : nothing}</div>
    <button type="button" class="color-none" aria-disabled=${value === null ? 'true' : nothing} @click=${() => {
      if (value !== null) control.pick(null);
    }}>
      ${t('style.color.none')}
    </button>`;
}
