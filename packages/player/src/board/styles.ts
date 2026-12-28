/** The look of a board and of the controls it shares with other work in a frame, adopted by the element's root. */
import { mathCss } from '@astl/tokens';
import { type CSSResult, css, unsafeCSS } from 'lit';
import { drawn } from './drawn.js';
import { tipStyles } from './tip.js';

/**
 * The box: tools over the sheet, and over the sheet's lower corners what the tool in hand can be set to and the way to
 * the whole window. On a page the bar and the corners stay in the window while a tall sheet scrolls under them, the bar
 * under what the player keeps there itself (`--astl-sticky-top`), and in what a keyboard on the screen leaves in sight
 * of the window (window.ts: `--above`, `--covered`). The box clips its corners without being a scroller itself, or
 * nothing in it would stick to the page's.
 */
const frame = css`
  .mark {
    block-size: 0;
  }
  .board {
    --top: max(var(--astl-sticky-top, 0px), var(--above, 0px));
    position: relative;
    display: flex;
    flex-direction: column;
    box-sizing: border-box;
    overflow: clip;
    border: var(--astl-outline-width) solid var(--astl-outline);
    border-radius: var(--astl-radius-m);
    background: var(--astl-surface);
    color: var(--astl-ink);
    font-family: var(--astl-font-body);
    font-size: var(--astl-size-ui);
    font-weight: 400;
    line-height: 1.4;
  }
  .window {
    --astl-sticky-top: 0px;
    position: fixed;
    inset: auto;
    inset-block-start: var(--window-top, 0);
    inset-inline: 0;
    box-sizing: border-box;
    inline-size: 100%;
    max-inline-size: none;
    container-type: inline-size;
    block-size: var(--window-height, 100%);
    max-block-size: none;
    margin: 0;
    padding: 0;
    border: 0;
    background: var(--astl-surface);
    color: var(--astl-ink);
    overscroll-behavior: contain;
  }
  .window::backdrop {
    background: var(--astl-surface);
  }
  .window .board {
    block-size: 100%;
    border: 0;
    border-radius: 0;
  }
  .icon {
    display: block;
    inline-size: 24px;
    block-size: 24px;
    fill: none;
    stroke: currentColor;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
`;

/**
 * Buttons: at least the target size, the chosen one filled with the accent, the ones with words as tall. The lines
 * between their groups give way where a bar has just the room for its buttons.
 */
const buttons = css`
  .bar,
  .pill,
  .group,
  .side {
    display: flex;
    align-items: center;
    gap: 2px;
  }
  .bar {
    flex: none;
    padding: 4px;
    border-block-end: 1px solid var(--astl-line);
    background: var(--astl-surface);
  }
  .board > .bar:first-child {
    position: sticky;
    inset-block-start: var(--top);
    z-index: 4;
  }
  .push {
    flex: 1;
  }
  .tool {
    position: relative;
    flex: none;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    box-sizing: border-box;
    min-inline-size: var(--astl-target-min);
    min-block-size: var(--astl-target-min);
    margin: 0;
    padding: 0;
    border: 0;
    border-radius: var(--astl-radius-s);
    background: none;
    color: inherit;
    font: inherit;
    font-weight: 700;
    white-space: nowrap;
    cursor: pointer;
  }
  .tool.words {
    padding-inline: var(--most, var(--astl-space-3));
  }
  .tool.done {
    --most: 18px;
    margin-inline-start: auto;
  }
  @media (hover: hover) {
    .tool:hover:not([aria-disabled='true'], [aria-pressed='true'], .done) {
      background: var(--astl-accent-soft);
    }
  }
  .tool[aria-pressed='true'],
  .tool.done {
    background: var(--astl-accent);
    color: var(--astl-on-accent);
    forced-color-adjust: none;
  }
  .tool[aria-disabled='true'] {
    color: color-mix(in srgb, var(--astl-ink-muted) 55%, transparent);
    cursor: default;
  }
  @media (forced-colors: active) {
    .tool[aria-disabled='true'] {
      color: GrayText;
    }
  }
  .tool.notation {
    min-inline-size: 48px;
    font-size: 1.125em;
  }
  .tool.notation:not([aria-pressed='true']) {
    background: var(--astl-accent-soft);
  }
  .tool :is(sup, sub) {
    font-size: 0.78em;
    line-height: 0;
  }
  .rule {
    display: grid;
    place-content: stretch center;
    flex: 0 1 auto;
    inline-size: 11px;
    min-inline-size: 1px;
    block-size: 26px;
  }
  .rule::before {
    content: '';
    border-inline-start: 1px solid var(--astl-line);
  }
  .more::after {
    content: '';
    position: absolute;
    inset-block-end: 5px;
    inset-inline-end: 5px;
    border: 4px solid;
    border-color: transparent currentColor currentColor transparent;
    forced-color-adjust: none;
  }
  .more:dir(rtl)::after {
    border-color: transparent transparent currentColor currentColor;
  }
`;

/**
 * The sheet: its paper drawn in CSS a square is --square wide in, the picture and the drawing over it, laid out from
 * the left whatever the page reads in. Its focus ring is inside: the view clips what is around it. So is that of the
 * button under a closed board; both are named by two classes, over the ring an element gives everything in it.
 */
const sheet = css`
  .view {
    position: relative;
    direction: ltr;
    flex: 1 1 auto;
    min-block-size: 0;
    overflow: clip;
  }
  .window .view {
    overflow: auto;
    overscroll-behavior: contain;
  }
  .sheet {
    ${drawn}
    position: relative;
    overflow: clip;
  }
  .sheet[data-paper='squares'] {
    background-image:
      linear-gradient(var(--rule) 1px, transparent 1px), linear-gradient(90deg, var(--rule) 1px, transparent 1px);
    background-position:
      0 -1px,
      -1px 0;
    background-size: var(--square) var(--square);
  }
  .sheet[data-paper='lines'] {
    background-image: linear-gradient(var(--rule) 1px, transparent 1px);
    background-position: 0 -1px;
    background-size: 100% calc(2 * var(--square));
  }
  .sheet[data-paper='dots'] {
    background-image: radial-gradient(circle, var(--astl-rule) 1.6px, transparent 2.1px);
    background-position: calc(var(--square) / 2) calc(var(--square) / 2);
    background-size: var(--square) var(--square);
  }
  .sheet[data-tool] {
    cursor: crosshair;
    touch-action: pinch-zoom;
    user-select: none;
    -webkit-user-select: none;
    -webkit-touch-callout: none;
  }
  .window .sheet[data-tool] {
    touch-action: none;
  }
  .sheet:is([data-tool='select'], [data-tool='pan']) {
    cursor: default;
  }
  .sheet:is([data-tool='text'], [data-tool='formula']) {
    cursor: text;
  }
  .sheet[data-tool='eraser'] {
    cursor: none;
  }
  .view > .sheet:focus-visible {
    outline: var(--astl-focus-width) solid var(--astl-focus);
    outline-offset: calc(-1 * var(--astl-focus-width));
  }
  .drawing {
    position: absolute;
    inset: 0;
    display: block;
    inline-size: 100%;
    block-size: 100%;
    pointer-events: none;
  }
  .picture {
    position: absolute;
    pointer-events: none;
  }
  .drawing foreignObject {
    font-weight: 400;
    line-height: normal;
  }
  .gone {
    --pen-ink: color-mix(in srgb, var(--astl-ink) 22%, var(--astl-surface));
    --pen-blue: color-mix(in srgb, var(--astl-pen-blue) 22%, var(--astl-surface));
    --pen-red: color-mix(in srgb, var(--astl-pen-red) 22%, var(--astl-surface));
    --pen-green: color-mix(in srgb, var(--astl-pen-green) 22%, var(--astl-surface));
  }
`;

/** What shows while one works: the frame and the grips of what is picked, the eraser, the keyboard's cursor, sizes. */
const marks = css`
  .picked,
  .cursor {
    fill: none;
    stroke: var(--astl-accent);
    stroke-width: 1.5px;
    vector-effect: non-scaling-stroke;
  }
  .grip {
    fill: var(--astl-surface);
    stroke: var(--astl-accent);
    stroke-width: 2px;
    vector-effect: non-scaling-stroke;
  }
  .grip[data-around] {
    fill: none;
  }
  .grip[data-held] {
    fill: var(--astl-focus);
    stroke: var(--astl-surface);
  }
  .marquee {
    fill: color-mix(in srgb, var(--astl-accent) 12%, transparent);
    stroke: var(--astl-accent);
    stroke-width: 1px;
    vector-effect: non-scaling-stroke;
  }
  .eraser {
    fill: color-mix(in srgb, var(--astl-surface) 70%, transparent);
    stroke: var(--astl-outline);
    stroke-width: 1.5px;
    vector-effect: non-scaling-stroke;
  }
  .cursor {
    stroke: var(--astl-focus);
    stroke-width: 2.5px;
  }
  .measure {
    position: absolute;
    inset-block-start: 0;
    inset-inline-start: 0;
    padding: 1px 8px;
    border-radius: var(--astl-radius-s);
    background: var(--astl-ink);
    color: var(--astl-surface);
    forced-color-adjust: none;
    font: 700 14px / 1.4 var(--astl-font-body);
    white-space: nowrap;
    pointer-events: none;
  }
  .hint {
    position: absolute;
    inset: 0;
    display: grid;
    place-content: center;
    justify-items: center;
    box-sizing: border-box;
    padding: 10px 10px 66px;
    color: var(--astl-ink-muted);
    font: 400 var(--astl-size-ui) / 1.4 var(--astl-font-body);
    text-align: center;
    pointer-events: none;
  }
  .hint > * {
    max-inline-size: 100%;
    text-wrap: balance;
  }
  .hint span {
    padding: 2px 10px;
    border-radius: var(--astl-radius-s);
    background: var(--astl-surface);
    -webkit-box-decoration-break: clone;
    box-decoration-break: clone;
  }
  .hint > strong {
    color: var(--astl-ink);
    font-size: 1.15em;
    font-weight: 700;
  }
`;

/**
 * Typing on the sheet. A text's field is as large as its text: a copy of the text lays the box out and the field
 * fills it. A formula is typed in the dock under the sheet, and drawn where it goes with a frame and a caret.
 */
const typing = css`
  .typing,
  .typed {
    position: absolute;
    inset-block-start: 0;
    inset-inline-start: 0;
    transform-origin: 0 0;
    inline-size: max-content;
    color: var(--ink);
    outline: 2px solid var(--astl-accent);
    outline-offset: 5px;
    border-radius: 2px;
  }
  .typing,
  .ruler {
    line-height: 1.3;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }
  .typing > span {
    display: block;
    min-inline-size: 1.2em;
    visibility: hidden;
  }
  .typing > textarea {
    position: absolute;
    inset: 0;
    box-sizing: border-box;
    inline-size: 100%;
    block-size: 100%;
    margin: 0;
    padding: 0;
    border: 0;
    overflow: hidden;
    resize: none;
    background: none;
    color: inherit;
    font: inherit;
    letter-spacing: inherit;
    white-space: inherit;
    overflow-wrap: inherit;
    outline: none;
    user-select: text;
    -webkit-user-select: text;
  }
  .typed {
    min-inline-size: 10px;
    min-block-size: 28px;
    font-weight: 400;
    line-height: normal;
    pointer-events: none;
  }
  .typed::after {
    content: '';
    position: absolute;
    inset-block: 3px;
    inset-inline-end: -3px;
    inline-size: 2px;
    background: var(--astl-accent);
    animation: caret 1.1s steps(1) infinite;
  }
  @keyframes caret {
    50% {
      background: transparent;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .typed::after {
      animation: none;
    }
  }
  .ruler {
    position: absolute;
    inset-block-start: 0;
    inset-inline-start: 0;
    inline-size: max-content;
    visibility: hidden;
    pointer-events: none;
  }
  .ruler[data-formula] {
    line-height: normal;
    white-space: normal;
  }
`;

/** Over the sheet's lower corners; out of the way of what is being drawn, under it or not. */
const corners = css`
  .corners {
    position: sticky;
    inset-block-end: calc(var(--covered, 0px) + var(--dock, 0px));
    z-index: 3;
    flex: none;
    block-size: 0;
  }
  .corners > div {
    position: absolute;
    inset-block-end: 10px;
    inset-inline: 10px;
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    gap: 6px;
    pointer-events: none;
  }
  .pill {
    flex-wrap: wrap;
    box-sizing: border-box;
    max-inline-size: 100%;
    padding: 3px;
    border: 1px solid var(--astl-line);
    border-radius: calc(var(--astl-radius-s) + 4px);
    background: var(--astl-surface);
    box-shadow: 0 2px 10px color-mix(in srgb, var(--astl-ink) 14%, transparent);
    pointer-events: auto;
  }
  .board[data-busy] .pill {
    opacity: 0.12;
    pointer-events: none;
  }
  .way {
    margin-inline-start: auto;
  }
  .way output {
    order: -1;
    min-inline-size: 52px;
    font-weight: 700;
    text-align: center;
  }
  .under {
    position: sticky;
    inset-block-start: calc(var(--top) + var(--astl-target-min) + 9px);
    z-index: 4;
    block-size: 0;
  }
  .under > .pill {
    position: absolute;
    inset-block-start: 6px;
    inset-inline-start: 96px;
  }
  .window .under > .pill {
    inset-inline: 0;
    inline-size: fit-content;
    margin-inline: auto;
  }
  .corners .shapes {
    margin-inline: auto;
  }
  .color > .glyph {
    box-sizing: border-box;
    inline-size: 24px;
    block-size: 24px;
    border-radius: 50%;
    background: var(--ink);
    forced-color-adjust: none;
  }
  .color[aria-pressed='true'] {
    background: none;
  }
  .color[aria-pressed='true'] > .glyph {
    box-shadow:
      0 0 0 3px var(--astl-surface),
      0 0 0 5.5px var(--ink);
  }
  [data-ink='ink'] {
    --ink: var(--astl-ink);
  }
  [data-ink='blue'] {
    --ink: var(--astl-pen-blue);
  }
  [data-ink='red'] {
    --ink: var(--astl-pen-red);
  }
  [data-ink='green'] {
    --ink: var(--astl-pen-green);
  }
  .notice {
    flex: 1 0 100%;
    box-sizing: border-box;
    margin: 0;
    padding: var(--astl-space-2) var(--astl-space-3);
    border: var(--astl-outline-width) solid var(--astl-warning);
    border-radius: var(--astl-radius-s);
    background: var(--astl-warning-soft);
    color: var(--astl-ink);
    font-weight: 600;
  }
`;

/**
 * The dock a formula is typed in: under the sheet and, on a page, at the window's edge or over a keyboard on the screen
 * while the sheet goes on below it, so that the drawing the formula is about stays in sight. The field's panel is part
 * of it: its signs in one row that scrolls, its periodic table no higher than leaves room for the sheet, and no
 * preview, since the board draws the formula where it goes. In a place no taller than its own it takes from the sheet,
 * and scrolls where even that is too little: over the keyboard of a phone on its side.
 */
const dock = css`
  .dock {
    position: sticky;
    inset-block-end: var(--covered, 0);
    z-index: 3;
    flex: none;
    padding: 9px 8px 8px;
    border-block-start: 1px solid var(--astl-line);
    background: var(--astl-surface);
    box-shadow: 0 -4px 16px color-mix(in srgb, var(--astl-ink) 10%, transparent);
  }
  :is(.window, .fill) .view {
    flex-basis: 0;
  }
  :is(.window, .fill) .dock {
    flex-shrink: 1;
    overflow: hidden auto;
    overscroll-behavior: contain;
    scroll-padding-block: 9px;
  }
  .dock .gap.inline {
    gap: 9px;
  }
  .dock .formula-box {
    display: grid;
    align-items: center;
    box-sizing: border-box;
    min-block-size: var(--astl-target-min);
    margin-inline-end: 212px;
    padding-inline: var(--astl-space-2);
    border: var(--astl-outline-width) solid var(--astl-outline);
    border-radius: var(--astl-radius-s);
    background: var(--astl-surface);
    font-size: 18px;
    overflow: hidden;
    cursor: text;
  }
  .dock[data-narrow] .formula-box {
    margin-inline-end: 98px;
  }
  .dock[data-narrow]:has(.notation) .formula-box {
    margin-inline-end: 148px;
  }
  .dock .formula-box > .formula-input {
    box-sizing: border-box;
    inline-size: 100%;
    min-block-size: 24px;
    margin: 0;
    padding: 0;
    border: 0;
    background: transparent;
    color: inherit;
    font: inherit;
    line-height: 1.4;
    outline: none;
  }
  .dock .formula-box:has(.formula-input:focus-visible) {
    outline: var(--astl-focus-width) solid var(--astl-focus);
    outline-offset: var(--astl-focus-offset);
  }
  .dock :is(.formula-shown, .preview) {
    display: none;
  }
  .dock :is(.tabs, .palette:not(.table)) {
    flex-wrap: nowrap;
    overflow-x: auto;
    scrollbar-width: none;
    margin: -4px;
    padding: 4px;
  }
  .dock :is(.tab, .palette:not(.table) .key) {
    flex: none;
  }
  .dock .palette.table {
    max-block-size: 210px;
    overflow: auto;
  }
  .dock > .side {
    position: absolute;
    inset-block-start: 9px;
    inset-inline-end: 8px;
  }
`;

/** A board that fills its place, a column it takes the rest of: its sheet scrolls under tools that stay where they are. */
const place = css`
  .fill {
    flex: 1;
    min-block-size: 0;
  }
  .fill > :is(.bar:first-child, .corners, .dock) {
    position: relative;
    inset-block: 0 auto;
  }
  .fill > .view {
    overflow: hidden auto;
    scrollbar-gutter: stable;
  }
  .fill .sheet[data-tool] {
    touch-action: none;
  }
`;

/**
 * A board in a text, in the text's own frame: the sheet stands between the lines, as far from the sides as they are
 * (`--astl-text-inset`), with a border that says where one works, and its focus ring around that. In the text's whole
 * window (`data-whole` on the element) its bar, its lines and its dock are laid out with what the text has there: the
 * question in its strip, the line at the end. The lines scroll then, and what is over them does not.
 */
const within = css`
  .within {
    overflow: visible;
    border: 0;
    border-radius: 0;
  }
  .between {
    margin-block: 7.5px 11.5px;
    margin-inline: calc(var(--astl-text-inset, 0px) - 2.5px);
  }
  .between > .view {
    border: 2.5px solid var(--astl-accent);
    border-radius: 10px;
  }
  .between > .view > .sheet:focus-visible {
    outline: none;
  }
  .between > .view:has(> .sheet:focus-visible) {
    outline: var(--astl-focus-width) solid var(--astl-focus);
    outline-offset: var(--astl-focus-offset);
  }
  :host([data-whole]),
  :host([data-whole]) .within {
    display: contents;
  }
  :host([data-whole]) .bar {
    order: -1;
    grid-area: 1 / 1 / 2 / -1;
  }
  :host([data-whole]) .lines {
    flex: 1;
    grid-area: 2 / 2;
    min-block-size: 0;
    overflow: auto;
    overscroll-behavior: contain;
  }
  :host([data-whole]) .dock {
    grid-area: 4 / 2;
  }
  :host([data-whole]) :is(.bar, .dock) {
    position: relative;
    inset-block: 0 auto;
  }
  :host([data-whole]) .corners {
    inset-block-end: 0;
  }
  :host([data-whole]) .under {
    inset-block-start: 0;
  }
  :host([data-whole]) .under > .pill {
    inset-inline: 0;
    inline-size: fit-content;
    margin-inline: auto;
  }
`;

/**
 * The whole window: the question at hand in a strip under the bar, on a phone the tools under the sheet. The name and
 * the buttons with words in its bar are the narrower the less room there is, so that a wide face keeps them all in one
 * row too; the name's note then goes on in a second line. The tool after the name has room of its own around its icon.
 */
const whole = css`
  .name {
    flex: 99 1 0;
    display: flex;
    flex-direction: column;
    max-inline-size: max-content;
    margin: 0;
    padding-inline: clamp(4px, 20cqi - 66px, 12px) 0;
    line-height: 1.2;
  }
  .name > strong {
    font-size: clamp(1em, 4.5cqi, 1.125em);
    font-weight: 800;
  }
  .name > span {
    color: var(--astl-ink-muted);
    font-size: 0.875em;
  }
  .bar.top {
    flex-wrap: wrap;
    padding-inline: 8px;
  }
  .bar.top .words {
    padding-inline: clamp(4px, 20cqi - 61px, var(--most, 12px));
  }
  .strip {
    flex: none;
    max-block-size: 32%;
    padding: 10px 20px 12px;
    border-block-end: 1px solid var(--astl-line);
    background: var(--astl-accent-soft);
    overflow: auto;
    overscroll-behavior: contain;
    font-size: var(--astl-size-content);
    line-height: var(--astl-line-height-content);
  }
  .strip[hidden] {
    display: none;
  }
  .strip:focus-visible {
    outline-offset: calc(-1 * var(--astl-focus-width));
  }
  .bar.bottom {
    justify-content: center;
    gap: clamp(0px, calc((100% - 309px) / 6), 8px);
    border-block: 1px solid var(--astl-line) 0;
    padding-block-end: max(4px, env(safe-area-inset-bottom));
  }
  .bar.bottom > .tool {
    flex-shrink: 1;
    min-inline-size: 0;
    inline-size: var(--astl-target-min);
  }
  @container (max-width: 359px) {
    .bar.top {
      gap: 0;
      padding-inline: 2px;
    }
    .bar.top .tool:focus-visible:not([aria-pressed='true'], .done) {
      outline-offset: -1px;
    }
  }
`;

/**
 * Too narrow a place to draw in: a picture of the board, and under it the button that opens the whole window. An inert
 * board is the picture alone: its place opens it some other way.
 */
const card = css`
  .card .sheet {
    cursor: pointer;
  }
  .card > .group {
    border-block-start: 1px solid var(--astl-line);
  }
  :host([inert]) .card > .group {
    display: none;
  }
  .open {
    inline-size: 100%;
    min-block-size: 48px;
    padding: var(--astl-space-2) var(--astl-space-3);
    border-radius: 0;
    color: var(--astl-accent);
    font-weight: 800;
    white-space: normal;
  }
  .tool.open:focus-visible {
    outline-offset: calc(-1 * var(--astl-focus-width));
  }
`;

/** On paper the drawing alone. */
const print = css`
  @media print {
    .bar,
    .corners,
    .dock,
    .card > .group {
      display: none;
    }
  }
`;

/** The frame, its bars and buttons, the dock and the whole window: for work of another kind, which brings its own. */
export const controlStyles: readonly CSSResult[] = [frame, buttons, dock, whole, tipStyles, print];

export const boardStyles: readonly CSSResult[] = [
  unsafeCSS(mathCss('.sheet')),
  frame,
  buttons,
  sheet,
  marks,
  typing,
  corners,
  dock,
  place,
  within,
  whole,
  card,
  tipStyles,
  print,
];
