import { describe, expect, it } from 'vitest';
import { isMathTag, MATH_TAGS, mathAttribute, mathAttributeNames } from './mathml.js';

describe('the MathML subset', () => {
  it('holds the layout elements of school maths and chemistry, never what is not drawn or may be HTML', () => {
    for (const tag of ['math', 'mfrac', 'msqrt', 'mroot', 'msubsup', 'munderover', 'mmultiscripts', 'mtable'])
      expect(isMathTag(tag), tag).toBe(true);
    for (const tag of [
      'semantics',
      'annotation',
      'annotation-xml',
      'maction',
      'mglyph',
      'merror',
      'none',
      'p',
    ])
      expect(isMathTag(tag), tag).toBe(false);
    expect(MATH_TAGS.size).toBe(26);
  });

  it('keeps an attribute only where the subset reads it, with a value it reads, normalised', () => {
    expect(mathAttribute('math', 'display', 'BLOCK')).toBe('block');
    expect(mathAttribute('math', 'display', 'wide')).toBeNull();
    expect(mathAttribute('mi', 'mathvariant', 'normal')).toBe('normal');
    expect(mathAttribute('mi', 'mathvariant', 'bold')).toBeNull();
    expect(mathAttribute('mn', 'mathvariant', 'normal')).toBeNull();
    expect(mathAttribute('mo', 'stretchy', ' TRUE ')).toBe('true');
    expect(mathAttribute('mo', 'stretchy', 'yes')).toBeNull();
    expect(mathAttribute('mrow', 'scriptlevel', '+1')).toBe('+1');
    expect(mathAttribute('mrow', 'displaystyle', 'false')).toBe('false');
    expect(mathAttribute('mtd', 'columnspan', '2')).toBe('2');
    expect(mathAttribute('mtd', 'columnspan', '0')).toBeNull();
    expect(mathAttribute('mtd', 'columnalign', 'Left')).toBe('left');
    expect(mathAttribute('menclose', 'notation', 'top  updiagonalstrike top box')).toBe('top box');
    expect(mathAttribute('menclose', 'notation', 'circle')).toBeNull();
  });

  it('reads lengths as MathML Core does: a unit on every number but zero', () => {
    for (const value of ['0.1667em', '-1em', '.5ex', '12px', '50%', '0', '0.0', '+2mm'])
      expect(mathAttribute('mspace', 'width', value), value).toBe(value.toLowerCase());
    for (const value of ['1', '-1width', 'thin', 'calc(1em)', '', '-', '1e3px'])
      expect(mathAttribute('mspace', 'width', value), value).toBeNull();
  });

  it('never takes a member of Object.prototype for an element or an attribute', () => {
    expect(mathAttribute('constructor', 'display', 'block')).toBeNull();
    expect(mathAttribute('math', 'constructor', 'x')).toBeNull();
    expect(mathAttribute('math', '__proto__', 'x')).toBeNull();
    expect(mathAttribute('mo', 'toString', 'true')).toBeNull();
    expect(mathAttributeNames('constructor')).toEqual(['displaystyle', 'scriptlevel']);
    expect(mathAttributeNames('mfrac')).toEqual(['displaystyle', 'scriptlevel', 'linethickness']);
  });
});
