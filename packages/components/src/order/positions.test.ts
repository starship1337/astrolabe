import { describe, expect, it } from 'vitest';
import { chainColumns, digitsOf, growing, moved, orderOf, positionOf, read } from './positions.js';

const ITEMS = ['a', 'b', 'c', 'd'];
const at = (positions: Record<string, string>) => new Map(Object.entries(positions));

describe('positions of an ordering', () => {
  it.each([
    [['a', 'b', 'c'], 'a', 2, ['b', 'c', 'a']],
    [['a', 'b', 'c'], 'c', 0, ['c', 'a', 'b']],
    [['a', 'b', 'c'], 'b', 1, ['a', 'b', 'c']],
  ] as const)('moves in %j item %s to %i', (order, item, position, expected) => {
    expect(moved(order, item, position)).toEqual(expected);
  });

  it.each([
    ['1', 4, 1],
    ['4', 4, 4],
    ['01', 4, 1],
    ['12', 12, 12],
    ['0', 4, null],
    ['5', 4, null],
    ['', 4, null],
    ['-1', 4, null],
    ['1.5', 4, null],
    [' 1', 4, null],
    ['1e0', 4, null],
    ['99999999999999999999', 4, null],
  ] as const)('reads %j among %i as %j', (text, count, expected) => {
    expect(positionOf(text, count)).toBe(expected);
  });

  it.each([
    ['1', 12, true],
    ['1', 10, true],
    ['1', 9, false],
    ['2', 20, true],
    ['2', 12, false],
    ['0', 12, false],
    ['', 12, false],
    ['12', 12, false],
  ] as const)('knows whether %j among %i may still grow: %j', (text, count, expected) => {
    expect(growing(text, count)).toBe(expected);
  });
});

describe('what the positions say', () => {
  it('has an answer for every item with a position of its own', () => {
    const { answers, repeated, stray } = read(at({ a: '2', b: '1', c: '4', d: '3' }), ITEMS);
    expect(Object.fromEntries(answers)).toEqual({ a: 2, b: 1, c: 4, d: 3 });
    expect(repeated).toEqual([]);
    expect(stray).toBe(false);
  });

  it('has none for items that share a position, and names it once', () => {
    const { answers, repeated } = read(at({ a: '3', b: '1', c: '3', d: '3' }), ITEMS);
    expect(Object.fromEntries(answers)).toEqual({ b: 1 });
    expect(repeated).toEqual([3]);
    expect(read(at({ a: '3', b: '1', c: '03', d: '1' }), ITEMS).repeated).toEqual([1, 3]);
  });

  it('has none for a number that is no position, and says so; an empty box says nothing', () => {
    const { answers, repeated, stray } = read(at({ a: '0', b: '5', c: '2', d: '' }), ITEMS);
    expect(Object.fromEntries(answers)).toEqual({ c: 2 });
    expect(repeated).toEqual([]);
    expect(stray).toBe(true);
    expect(read(at({ c: '2', d: '' }), ITEMS).stray).toBe(false);
  });

  it('lets a number that is being typed give way to the one that is there already', () => {
    const positions = at({ a: '1', b: '1', c: '2' });
    expect(Object.fromEntries(read(positions, ITEMS, 'b').answers)).toEqual({ a: 1, c: 2 });
    expect(read(positions, ITEMS, 'b').repeated).toEqual([]);
    // It gives way to one item, not to two that share the number anyway.
    expect(read(at({ a: '1', b: '1', c: '1' }), ITEMS, 'b').repeated).toEqual([1]);
    // Alone with its number, it has it.
    expect(Object.fromEntries(read(at({ b: '1' }), ITEMS, 'b').answers)).toEqual({ b: 1 });
  });

  it('gives an order only when it is complete', () => {
    expect(orderOf(at({ a: '2', b: '1', c: '4', d: '3' }), ITEMS)).toEqual(['b', 'a', 'd', 'c']);
    expect(orderOf(at({ a: '2', b: '1', c: '4' }), ITEMS)).toBeNull();
    expect(orderOf(at({ a: '2', b: '1', c: '4', d: '4' }), ITEMS)).toBeNull();
    expect(orderOf(new Map(), [])).toEqual([]);
  });
});

describe('what a box for a number keeps', () => {
  it.each([
    // Up to nine items: one digit, the one typed last.
    ['3', '3', 4, '3'],
    ['32', '2', 4, '2'],
    ['23', '2', 4, '2'],
    ['3a', 'a', 4, '3'],
    ['a', 'a', 4, ''],
    ['', null, 4, ''],
    ['0', '0', 4, '0'],
    ['7', '7', 4, '7'],
    [' 4 ', null, 4, '4'],
    ['142', null, 4, '2'],
    // Ten items and more: two digits, then the next one starts a new number.
    ['1', '1', 12, '1'],
    ['12', '2', 12, '12'],
    ['123', '3', 12, '3'],
    ['312', '3', 12, '3'],
    ['-11', null, 12, '11'],
    ['2026', null, 12, '26'],
  ] as const)('keeps of %j, %j just typed, among %i items: %j', (value, typed, count, expected) => {
    expect(digitsOf(value, typed, count)).toBe(expected);
  });
});

describe('how the boxes of a chain stand', () => {
  it.each([
    // [width, boxes, least box, arrow, boxes a line]
    ['all in one line', 708, 5, 114, 34, 5],
    ['exactly', 706, 5, 114, 34, 5],
    ['a pixel short: two even lines', 705, 5, 114, 34, 3],
    ['four of seven', 700, 7, 130, 34, 4],
    ['nine in lines of three, not four and four and one', 700, 9, 130, 34, 3],
    ['four: two and two', 500, 4, 120, 34, 2],
    ['a phone, long words: a column', 342, 5, 114, 34, 1],
    ['a phone, letters', 342, 7, 44, 34, 4],
    ['no width yet', 0, 5, 114, 34, 1],
  ] as const)('%s', (_, width, count, box, arrow, expected) => {
    expect(chainColumns(width, count, box, arrow)).toBe(expected);
  });
});
