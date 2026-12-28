/**
 * The board's rows of buttons: a toolbar each, with one tab stop that the arrow keys move (WAI-ARIA APG, toolbar). A
 * button that does nothing now stays in its place and in the way of the arrow keys, marked with `aria-disabled`.
 */
import type { DrawingColor } from '@astl/core/drawing';
import { html, type LitElement, nothing, type TemplateResult } from 'lit';
import { RovingFocus } from '../interaction/roving-focus.js';
import en from '../messages/controls/en.json' with { type: 'json' };
import pl from '../messages/controls/pl.json' with { type: 'json' };
import { drawIcon, type Icon, type OwnIcon } from './icons.js';
import type { Strings } from './words.js';

/** The words of the controls that are the same wherever they stand (`controls.*`). */
export const CONTROL_WORDS: Strings = { en, pl };

export interface Button {
  readonly label: string;
  readonly icon?: Icon | OwnIcon;
  /** Words shown beside the icon, or a formula: the button needs no tooltip then. */
  readonly words?: string | TemplateResult;
  /** What it shows in place of an icon; screen readers have the label. */
  readonly glyph?: TemplateResult;
  /** Class names for its look (styles.ts). */
  readonly look?: string;
  readonly ink?: DrawingColor;
  /** The key that does the same: as its tooltip shows it, and as `aria-keyshortcuts` writes it. */
  readonly key?: string;
  readonly shortcut?: string;
  readonly pressed?: boolean;
  readonly expanded?: boolean;
  readonly off?: boolean;
  press(): void;
}

/** A command key's shortcut, as the tooltip shows it on this computer and as assistive tech reads it. */
export function chord(letter: string, shift = false): { readonly key: string; readonly shortcut: string } {
  const mac = /mac|iphone|ipad/i.test(navigator.platform);
  return {
    key: mac ? `${shift ? '⇧' : ''}⌘${letter}` : `Ctrl+${shift ? 'Shift+' : ''}${letter}`,
    shortcut: `${mac ? 'Meta' : 'Control'}+${shift ? 'Shift+' : ''}${letter}`,
  };
}

/** A button, a line between two groups of them, free room that parts them, or a name the row shows, a note under it. */
export type RowPart = Button | 'rule' | 'push' | { readonly name: string; readonly note?: string };

interface Row {
  readonly roving: RovingFocus;
  /** How many buttons it has now. */
  count: number;
}

export class Toolbars {
  readonly #host: LitElement;
  readonly #rows = new Map<string, Row>();

  constructor(host: LitElement) {
    this.#host = host;
  }

  #row(name: string): Row {
    const known = this.#rows.get(name);
    if (known !== undefined) return known;
    const host = this.#host;
    const row: Row = {
      count: 0,
      roving: new RovingFocus(host, {
        axis: 'inline',
        wrap: true,
        count: () => row.count,
        item: (i) => host.renderRoot.querySelectorAll<HTMLElement>(`[data-row="${name}"] .tool`)[i] ?? null,
      }),
    };
    this.#rows.set(name, row);
    return row;
  }

  /** The row `name`, with the class names `look`; a button on its own is no toolbar. */
  render(name: string, label: string, look: string, parts: readonly RowPart[]): TemplateResult {
    const row = this.#row(name);
    const { roving } = row;
    const buttons = parts.filter((part) => typeof part === 'object' && 'press' in part);
    row.count = buttons.length;
    const stop = Math.min(roving.active, buttons.length - 1);
    const alone = buttons.length === 1;
    return html`<div
      class=${look}
      role=${alone ? nothing : 'toolbar'}
      aria-label=${alone ? nothing : label}
      data-row=${name}
      >${parts.map((part) => {
        if (typeof part === 'string') return html`<span class=${part}></span>`;
        if ('name' in part) {
          const { name, note } = part;
          return html`<p class="name"
            ><strong>${name}</strong>${note === undefined ? nothing : html`<span>${note}</span>`}</p
          >`;
        }
        const i = buttons.indexOf(part);
        const { label, words, glyph, off = false } = part;
        return html`<button
          type="button"
          class=${part.look === undefined ? 'tool' : `tool ${part.look}`}
          data-ink=${part.ink ?? nothing}
          tabindex=${i === stop ? 0 : -1}
          aria-label=${glyph !== undefined || words === label ? nothing : label}
          aria-pressed=${part.pressed ?? nothing}
          aria-expanded=${part.expanded ?? nothing}
          aria-disabled=${off ? 'true' : nothing}
          aria-keyshortcuts=${part.shortcut ?? nothing}
          data-tip=${words === undefined ? label : nothing}
          data-key=${part.key ?? nothing}
          @focus=${() => {
            if (roving.active !== i) roving.focus(i);
          }}
          @keydown=${(event: KeyboardEvent) => roving.keydown(event, i)}
          @click=${off ? null : () => part.press()}
          >${part.icon === undefined ? nothing : drawIcon(part.icon)}${words ?? nothing}${
            glyph === undefined
              ? nothing
              : html`<span class="glyph" aria-hidden="true">${glyph}</span><span class="astl-vh">${label}</span>`
          }</button
        >`;
      })}</div
    >`;
  }
}
