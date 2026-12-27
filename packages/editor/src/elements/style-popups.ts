/**
 * The toolbar's popups of the style controls: the menus of values, the colours, and the panel with the form or the
 * rules. Outside the editor's first load: the toolbar loads this module when one of them first opens, and draws them
 * in its own root, as its other popups.
 */
import type {
  EditorAdapter,
  EditorInkLook,
  EditorStyleChanges,
  EditorStyleState,
  InkShape,
} from '@astl/core';
import { INK_SHAPES, MAX_BADGE_PALETTE } from '@astl/core';
import {
  type CSSResult,
  css,
  html,
  nothing,
  type SVGTemplateResult,
  svg,
  type TemplateResult,
  unsafeCSS,
} from 'lit';
import type { Authoring } from '../authoring.js';
import { type EditorFont, styleMapOf } from '../style-model.js';
import { colorControl, colorStyles } from './color-control.js';
import { type StyleOpen, targetMessage } from './style-load.js';

/** The popups of the style controls: menus of values, and the colours. */
export type StylePopup = 'font' | 'size' | 'color' | 'highlight' | 'ink' | 'align' | 'spacing';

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
    inline-size: min(16rem, var(--room-inline));
  }
  .panel {
    inline-size: min(26rem, var(--room-inline));
    max-block-size: min(40rem, var(--room-block));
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
  .ink-menu .ink-shape {
    flex: none;
    inline-size: 2.5rem;
    block-size: 1.5rem;
    margin-inline-end: var(--astl-space-2);
    overflow: visible;
    fill: none;
    stroke: currentcolor;
    stroke-width: 2;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .ink-menu .ink-shape .ink-tint {
    fill: var(--astl-note);
    stroke: none;
  }
  .ink-menu .swatches {
    grid-template-columns: repeat(3, minmax(0, 1fr));
    padding: var(--astl-space-1) var(--astl-space-2) 0;
  }
  .ink-menu button.swatch {
    justify-content: center;
    padding: 0;
    border-color: var(--astl-outline);
  }
  .ink-menu button.swatch[aria-checked='true'] {
    border-color: var(--astl-outline);
    outline: var(--astl-focus-width) solid var(--astl-ink);
    outline-offset: calc(-1 * var(--astl-focus-width));
  }
  .ink-menu button.swatch[aria-checked='true']::after {
    content: '';
    inline-size: 0.5rem;
    block-size: 0.5rem;
    border-radius: 50%;
    border: var(--astl-outline-width) solid var(--astl-ink);
    background: var(--astl-surface);
  }
  ${unsafeCSS(
    [
      `.ink-menu button.swatch[data-n='accent'] { background: var(--astl-accent); }`,
      ...Array.from(
        { length: MAX_BADGE_PALETTE },
        (_, i) => `.ink-menu button.swatch[data-n='${i + 1}'] { background: var(--astl-palette-${i + 1}); }`,
      ),
    ].join('\n'),
  )}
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
  /** The arrows, Home and End along a menu's buttons, as the toolbar's other menus (the toolbar hears Escape). */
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
  const { t, authoring, adapter, styles } = context;
  const title = t(target === 'rules' ? 'style.rules.title' : targetMessage(target, styles.targets));
  return html`<div
    id="panel"
    class="panel"
    popover="manual"
    role="dialog"
    tabindex="-1"
    aria-label=${title}
    part="style-panel"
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

/** The drawing of each shape in the menu of hand-drawn marks, in a 40 by 24 box. */
const INK_ICONS: Readonly<Record<InkShape, SVGTemplateResult>> = {
  circle: svg`<ellipse cx="20" cy="12" rx="17" ry="8.5" transform="rotate(-4 20 12)"/>`,
  underline: svg`<path d="M3 18.5q9-2 17-.8t17-.4"/>`,
  double: svg`<path d="M3 15.5q9-1.6 17-.6t17-.3M4 20.5q9-1.6 16-.6t16-.3"/>`,
  wavy: svg`<path d="M3 18q2.5-3.5 5 0t5 0 5 0 5 0 5 0 5 0 5 0"/>`,
  box: svg`<path d="M2 4.5l35 .8M36.5 3l.4 18.4M38 20.3l-35-.4M4 21.8L3.4 3"/>`,
  strike: svg`<path d="M3 13.5q9-1.2 17-1.8t17-.9"/>`,
  highlight: svg`<path class="ink-tint" d="M3 11.5q17-1.5 34 0v8q-17 1.2-34 0z"/>`,
};

/**
 * The hand-drawn mark (`<astl-ink>`): its shape, each with its drawing, or none to take it off; its colour, the
 * accent or a colour of the theme, as swatches. Each choice goes on the selected text, or changes the mark the cursor
 * is in, then closes the menu. The swatches are a grid: the side arrows walk them, as up and down walk the menu.
 */
function inkMenu(context: StylePopupContext): TemplateResult {
  const { t, styles } = context;
  const now = styles.ink ?? null;
  const set = (look: EditorInkLook | null) => {
    context.adapter?.style?.setInk?.(look);
    context.close(true);
  };
  const palette = now === null ? null : (now.palette ?? 0);
  const shape = (value: InkShape | null, label: string) => html`<button
    type="button"
    role="menuitemradio"
    tabindex="-1"
    data-value=${value ?? ''}
    aria-checked=${String(value === (now?.shape ?? null))}
    @click=${() => set(value === null ? null : { shape: value, palette: now?.palette ?? null })}
  >
    ${
      value === null
        ? nothing
        : html`<svg class="ink-shape" viewBox="0 0 40 24" aria-hidden="true" focusable="false">${INK_ICONS[value]}</svg>`
    }${label}
  </button>`;
  const swatch = (slot: number) => {
    const label = slot === 0 ? t('toolbar.ink.accent') : t('style.color.swatch', { n: slot });
    return html`<button
      type="button"
      role="menuitemradio"
      tabindex="-1"
      class="swatch"
      data-value=${slot === 0 ? '' : String(slot)}
      data-n=${slot === 0 ? 'accent' : String(slot)}
      aria-label=${label}
      title=${label}
      aria-checked=${String(slot === palette)}
      @click=${() => set({ shape: now?.shape ?? 'circle', palette: slot === 0 ? null : slot })}
    ></button>`;
  };
  const keydown = (event: KeyboardEvent) => {
    const at = event.target as HTMLElement;
    if ((event.key === 'ArrowLeft' || event.key === 'ArrowRight') && at.classList.contains('swatch')) {
      const swatches = [
        ...(event.currentTarget as HTMLElement).querySelectorAll<HTMLElement>('button.swatch'),
      ];
      const step = event.key === 'ArrowRight' ? 1 : -1;
      event.preventDefault();
      swatches[(swatches.indexOf(at) + step + swatches.length) % swatches.length]?.focus();
    } else context.menuKeydown(event);
  };
  return html`<div
    id="ink"
    class="menu ink-menu"
    popover="manual"
    role="menu"
    aria-label=${t('toolbar.ink')}
    part="style-menu"
    @keydown=${keydown}
  >
    <div class="menu-section" role="group" aria-label=${t('toolbar.ink.shape')}>
      <div class="menu-group" aria-hidden="true">${t('toolbar.ink.shape')}</div>
      ${INK_SHAPES.map((value) => shape(value, t(`toolbar.ink.${value}`)))}
      ${shape(null, t('toolbar.ink.none'))}
    </div>
    <div class="menu-section" role="group" aria-label=${t('toolbar.ink.color')}>
      <div class="menu-group" aria-hidden="true">${t('toolbar.ink.color')}</div>
      <div class="swatches">${Array.from({ length: MAX_BADGE_PALETTE + 1 }, (_, slot) => swatch(slot))}</div>
    </div>
  </div>`;
}

/** The popup that is open. */
export function stylePopup(context: StylePopupContext): TemplateResult {
  const { popup, styles, t, fonts, setText, setBlock } = context;
  if (typeof popup === 'object') return panel(context, popup.panel);
  if (popup === 'color' || popup === 'highlight') return colors(context, popup);
  if (popup === 'ink') return inkMenu(context);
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
