/** Where a native select's own chevron (`nativeSelectCss`) sits, for browser and e2e tests (test-only). */

/** In px, from the select's computed style. */
export interface SelectChevron {
  /** From the border box's inline end to the chevron. */
  readonly end: number;
  /** Between the end of the text's box and the chevron. */
  readonly room: number;
  /** Its width (twice its height). */
  readonly width: number;
  /** Whether it sits in the middle of the block size. */
  readonly centred: boolean;
}

/**
 * The chevron of `select`, or null where it shows the platform's arrow. Self-contained (no imports, no closures), so
 * Playwright can run it in a page: `locator.evaluate(selectChevron)`.
 */
export function selectChevron(select: Element): SelectChevron | null {
  const style = getComputedStyle(select);
  if (style.appearance !== 'none' || !style.backgroundImage.startsWith('linear-gradient')) return null;
  const px = (value: string) => Number.parseFloat(value);
  // The chevron's box, from the left: `calc(100% - 12px)` in left-to-right text, `12px` in right-to-left.
  const x = style.backgroundPositionX.split(',')[0]?.trim() ?? '';
  const offset = style.direction === 'rtl' ? px(x) : px(/^calc\(100% - (.+)\)$/.exec(x)?.[1] ?? '');
  const width = px(style.backgroundSize);
  return {
    end: px(style.borderInlineEndWidth) + offset,
    room: px(style.paddingInlineEnd) - offset - width,
    width,
    centred: style.backgroundPositionY.split(',')[0]?.trim() === '50%',
  };
}
