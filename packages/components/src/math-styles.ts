/**
 * The look of formulas (tokens' `mathCss`) for the elements that copy their items into their own shadow roots (order,
 * word bank, categorise, mark words, image drop): the player's sheet reaches only its own root and slotted content.
 * Built-ins only; it loads with those element chunks.
 */
import { mathCss } from '@astl/tokens';
import { type CSSResult, unsafeCSS } from 'lit';

export const mathStyles: CSSResult = unsafeCSS(mathCss(''));
