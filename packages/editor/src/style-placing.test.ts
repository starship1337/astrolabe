/**
 * Placements as data: each position writes what reads back as that position, through the allow-list, for a picture
 * and a component alike; a placed style splits into what places it and the rest; each layout shape has its columns.
 */
import { cleanStyle, styleText } from '@astl/core/declarations';
import { describe, expect, it } from 'vitest';
import { LAYOUT_COLUMNS, LAYOUT_SHAPES, layoutHtml } from './style-model.js';
import {
  PICTURE_POSITIONS,
  PLACEMENTS,
  positionChanges,
  positionOf,
  splitPlacement,
  widthChanges,
  widthPercent,
} from './style-placing.js';

/** A style with `changes` applied, as the editor writes it. */
const apply = (style: string, changes: Record<string, string | null>): string => {
  const kept = cleanStyle(style).declarations.filter(([name]) => !Object.hasOwn(changes, name));
  const added = Object.entries(changes).flatMap(([name, value]) =>
    value === null ? [] : [`${name}: ${value}`],
  );
  return styleText([...kept, ...cleanStyle(added.join('; ')).declarations]);
};

describe('placements', () => {
  it.each(PLACEMENTS.map((one) => [one]))(
    '%s: written, kept by the allow-list, and read back',
    (placement) => {
      const written = apply(
        'color: #111111; width: 40%',
        positionChanges(placement, 'color: #111111; width: 40%'),
      );
      expect(cleanStyle(written).removed).toEqual([]);
      expect(positionOf(written)).toBe(placement);
      // Another position after it leaves no trace of this one.
      const back = apply(written, positionChanges('inline', written));
      expect(positionOf(back)).toBe('inline');
      expect(back).not.toMatch(/float|margin|display/);
    },
  );

  it('keeps the old names as aliases', () => {
    expect(PICTURE_POSITIONS).toBe(PLACEMENTS);
  });

  it('a width by the handle or the field reads back, and leaves "full width" when narrower', () => {
    const full = apply('', positionChanges('full', ''));
    const narrower = apply(full, widthChanges(full, 60));
    expect(widthPercent(narrower)).toBe(60);
    expect(positionOf(narrower)).toBe('inline');
  });

  it('splits a style into what places the element and the rest', () => {
    const style =
      'float: inline-end; margin-inline-start: 16px; margin-block-end: 8px; width: 50%; padding: 12px; color: #111111';
    expect(splitPlacement(style)).toEqual({
      placed: 'float: inline-end; margin-inline-start: 16px; margin-block-end: 8px; width: 50%',
      rest: 'padding: 12px; color: #111111',
    });
    expect(splitPlacement('')).toEqual({ placed: '', rest: '' });
  });
});

describe('layout shapes', () => {
  it.each(LAYOUT_SHAPES.map((one) => [one]))('%s: the source has its columns and their widths', (shape) => {
    const grows = [...layoutHtml(shape).matchAll(/<astl-column(?: style="flex-grow: (\d+)")?>/g)].map((m) =>
      m[1] === undefined ? null : Number(m[1]),
    );
    expect(grows).toEqual(LAYOUT_COLUMNS[shape]);
  });
});
