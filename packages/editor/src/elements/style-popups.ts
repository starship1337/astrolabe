/**
 * The toolbar's popups of the style controls: the menus of values, the colours, and the panel with the form or the
 * rules. Outside the editor's first load: the toolbar loads this module when one of them first opens, and draws them
 * in its own root, as its other popups.
 */
import type { EditorAdapter, EditorStyleChanges, EditorStyleState } from '@astl/core';
import { type CSSResult, css, html, nothing, type TemplateResult } from 'lit';
import type { Authoring } from '../authoring.js';
import { type EditorFont, styleMapOf } from '../style-model.js';
import { colorControl, colorStyles } from './color-control.js';
import type { StyleOpen } from './style-load.js';

/** The popups of the style controls: menus of values, and the colours. */
export type StylePopup = 'font' | 'size' | 'color' | 'highlight' | 'align' | 'spacing';

/** The font sizes of the menu, in px. */
const FONT_SIZES: readonly number[] = [10, 11, 12, 14, 16, 18, 20, 24, 28, 32, 36, 48, 72];
const ALIGNS = ['start', 'center', 'end', 'justify'] as const;
const LINE_HEIGHTS: readonly string[] = ['1', '1.15', '1.5', '2'];
const BLOCK_SPACES: readonly (readonly [string, string])[] = [
  ['0px', 'none'],
  ['8px', 'small'],
  ['16px', 'medium'],
  ['24px', 'large'],
];

/** One value of a menu of values: what it writes, and its label. */
interface Choice {
  readonly value: string | null;
  readonly label: string;
  /** A stack to show the label in, in a font menu. */
  readonly font?: string;
}

export const stylePopupStyles: CSSResult = css`
  ${colorStyles}
  .colors {
    inline-size: min(16rem, calc(100vw - 2 * var(--astl-space-4)));
  }
  .panel {
    inline-size: min(26rem, calc(100vw - 2 * var(--astl-space-4)));
    max-block-size: min(40rem, calc(100vh - 2 * var(--astl-space-4)));
  }
  .panel astl-style-rules::part(root) {
    padding: 0;
    border: 0;
  }
  .panel astl-style-rules::part(title) {
    display: none;
  }
  .panel-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--astl-space-2);
    margin-block-end: var(--astl-space-2);
    font-weight: 600;
  }
`;

/** What a popup needs from its toolbar. */
export interface StylePopupContext {
  /** Which one is open: `panel` shows the form of a target, or the rules. */
  readonly popup: StylePopup | { readonly panel: StyleOpen['target'] };
  readonly styles: EditorStyleState;
  readonly fonts: readonly EditorFont[];
  /** A typed colour was refused. */
  readonly colorError: boolean;
  readonly authoring: Authoring | null;
  readonly adapter: EditorAdapter | null;
  readonly t: (key: string, params?: Record<string, string | number>) => string;
  /** On the selected text, then closes the popup. */
  readonly setText: (changes: EditorStyleChanges) => void;
  /** On each text block of the selection, then closes the popup. */
  readonly setBlock: (changes: EditorStyleChanges) => void;
  readonly refuseColor: () => void;
  /** Closes the popup; the focus goes back to its button with `back`. */
  readonly close: (back: boolean) => void;
  /** The arrows, Home and End along a menu's buttons, as the toolbar's other menus. */
  readonly menuKeydown: (event: KeyboardEvent) => void;
}

/** A menu of values: one checked at a time, each writing what it says. */
function choiceMenu(
  context: StylePopupContext,
  popup: StylePopup,
  groups: readonly {
    readonly title?: string;
    readonly choices: readonly Choice[];
    readonly now: string | null;
  }[],
  choose: (choice: Choice, group: number) => void,
  label: string,
): TemplateResult {
  return html`<div
    id=${popup}
    class="menu"
    popover="manual"
    role="menu"
    aria-label=${label}
    part="style-menu"
    @keydown=${context.menuKeydown}
  >
    ${groups.map(
      (group, at) => html`<div class="menu-section" role="group" aria-label=${group.title ?? nothing}>
        ${group.title === undefined ? nothing : html`<div class="menu-group" aria-hidden="true">${group.title}</div>`}
        ${group.choices.map(
          (choice) => html`<button
            type="button"
            role="menuitemradio"
            tabindex="-1"
            data-value=${choice.value ?? ''}
            aria-checked=${String(choice.value === group.now)}
            data-font=${choice.font ?? nothing}
            @click=${() => choose(choice, at)}
          >
            ${choice.label}
          </button>`,
        )}
      </div>`,
    )}
  </div>`;
}

function colors(context: StylePopupContext, popup: 'color' | 'highlight'): TemplateResult {
  const property = popup === 'color' ? 'color' : 'background-color';
  return html`<div
    id=${popup}
    class="colors"
    popover="manual"
    role="dialog"
    aria-label=${context.t(`toolbar.${popup}`)}
    part="style-colors"
    @keydown=${(event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        context.close(true);
      }
    }}
    @focusout=${(event: FocusEvent) => {
      const next = event.relatedTarget as Node | null;
      if (next !== null && !(event.currentTarget as HTMLElement).contains(next)) context.close(false);
    }}
  >
    ${colorControl({
      id: popup,
      value: context.styles.text[property] ?? null,
      t: context.t,
      invalid: context.colorError,
      ground: popup === 'highlight',
      pick: (value) => context.setText({ [property]: value }),
      refuse: context.refuseColor,
    })}
  </div>`;
}

/** The default of `astl-style-open`: the form or the rules in a popup. */
function panel(context: StylePopupContext, target: StyleOpen['target']): TemplateResult {
  const { t, authoring, adapter } = context;
  const title = t(target === 'rules' ? 'style.rules.title' : `style.target.${target}`);
  return html`<div
    id="panel"
    class="panel"
    popover="manual"
    role="dialog"
    tabindex="-1"
    aria-label=${title}
    part="style-panel"
    @keydown=${(event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        context.close(true);
      }
    }}
  >
    <div class="panel-head">
      <span>${title}</span>
      <button type="button" data-close @click=${() => context.close(true)}>${t('style.close')}</button>
    </div>
    ${
      target === 'rules'
        ? html`<astl-style-rules .authoring=${authoring} .adapter=${adapter}></astl-style-rules>`
        : html`<astl-style-form .authoring=${authoring} .adapter=${adapter} .target=${target}></astl-style-form>`
    }
  </div>`;
}

/** The popup that is open. */
export function stylePopup(context: StylePopupContext): TemplateResult {
  const { popup, styles, t, fonts, setText, setBlock } = context;
  if (typeof popup === 'object') return panel(context, popup.panel);
  if (popup === 'color' || popup === 'highlight') return colors(context, popup);
  const { text } = styles;
  const none = { value: null, label: t('toolbar.default') };
  const block = styleMapOf(styles.targets.find((target) => target.kind === 'block')?.style ?? '');
  const number = (value: string | undefined) =>
    value === undefined ? null : String(Number.parseFloat(value));
  if (popup === 'font')
    return choiceMenu(
      context,
      'font',
      [
        {
          choices: [
            none,
            ...fonts.map((font) => ({ value: font.stack, label: font.name, font: font.stack })),
          ],
          now: text['font-family'] ?? null,
        },
      ],
      (choice) => setText({ 'font-family': choice.value }),
      t('toolbar.font.name'),
    );
  if (popup === 'size')
    return choiceMenu(
      context,
      'size',
      [
        {
          choices: [none, ...FONT_SIZES.map((n) => ({ value: `${n}px`, label: String(n) }))],
          now: text['font-size'] ?? null,
        },
      ],
      (choice) => setText({ 'font-size': choice.value }),
      t('toolbar.size.name'),
    );
  if (popup === 'align') {
    const now = block.get('text-align');
    return choiceMenu(
      context,
      'align',
      [
        {
          choices: ALIGNS.map((value) => ({ value, label: t(`toolbar.align.${value}`) })),
          now: now === 'left' ? 'start' : now === 'right' ? 'end' : (now ?? 'start'),
        },
      ],
      (choice) => setBlock({ 'text-align': choice.value === 'start' ? null : choice.value }),
      t('toolbar.align'),
    );
  }
  return choiceMenu(
    context,
    'spacing',
    [
      {
        title: t('toolbar.spacing.line'),
        choices: [none, ...LINE_HEIGHTS.map((value) => ({ value, label: value }))],
        now: number(block.get('line-height')),
      },
      {
        title: t('toolbar.spacing.after'),
        choices: [
          none,
          ...BLOCK_SPACES.map(([value, name]) => ({ value, label: t(`toolbar.spacing.${name}`) })),
        ],
        now: block.has('margin-block-end') ? `${number(block.get('margin-block-end'))}px` : null,
      },
    ],
    (choice, group) => setBlock({ [group === 0 ? 'line-height' : 'margin-block-end']: choice.value }),
    t('toolbar.spacing'),
  );
}
