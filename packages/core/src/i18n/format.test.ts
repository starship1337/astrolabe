import { describe, expect, it } from 'vitest';
import { icuFormatter, MessageSyntaxError, messageParams, parseMessage, pluralCategories } from './format.js';

const f = (message: string, params: Record<string, string | number> = {}, locale = 'en') =>
  icuFormatter.format(message, params, locale);

const PL_ANSWERS =
  '{n, plural, one {# poprawna odpowiedź} few {# poprawne odpowiedzi} many {# poprawnych odpowiedzi} other {# odpowiedzi}}';

describe('icuFormatter', () => {
  it('replaces simple arguments and keeps unknown ones visible', () => {
    expect(f('Page {page} of {total}', { page: 2, total: 3 })).toBe('Page 2 of 3');
    expect(f('Hello {name}')).toBe('Hello {name}');
  });

  it('uses Polish plural categories one / few / many', () => {
    expect(f(PL_ANSWERS, { n: 1 }, 'pl')).toBe('1 poprawna odpowiedź');
    expect(f(PL_ANSWERS, { n: 3 }, 'pl')).toBe('3 poprawne odpowiedzi');
    expect(f(PL_ANSWERS, { n: 5 }, 'pl')).toBe('5 poprawnych odpowiedzi');
    expect(f(PL_ANSWERS, { n: 22 }, 'pl')).toBe('22 poprawne odpowiedzi');
    expect(f(PL_ANSWERS, { n: 1.5 }, 'pl')).toBe('1,5 odpowiedzi');
  });

  it('prefers exact matches and applies offsets', () => {
    const msg =
      '{n, plural, offset:1 =0 {nobody} =1 {only you} one {you and # other} other {you and # others}}';
    expect(f(msg, { n: 0 })).toBe('nobody');
    expect(f(msg, { n: 1 })).toBe('only you');
    expect(f(msg, { n: 2 })).toBe('you and 1 other');
    expect(f(msg, { n: 4 })).toBe('you and 3 others');
  });

  it('supports select, selectordinal and nesting', () => {
    const msg =
      '{state, select, correct {Dobrze!} partial {Prawie. {left, plural, one {# luka} few {# luki} other {# luk}} do poprawy.} other {Spróbuj jeszcze raz}}';
    expect(f(msg, { state: 'correct' }, 'pl')).toBe('Dobrze!');
    expect(f(msg, { state: 'partial', left: 2 }, 'pl')).toBe('Prawie. 2 luki do poprawy.');
    expect(f(msg, { state: 'x' }, 'pl')).toBe('Spróbuj jeszcze raz');
    expect(f('{n, selectordinal, one {#st} two {#nd} few {#rd} other {#th}}', { n: 22 })).toBe('22nd');
  });

  it('formats numbers by locale', () => {
    expect(f('{x, number}', { x: 0.5 }, 'pl')).toBe('0,5');
    expect(f('{x}', { x: 1234.5 }, 'en')).toBe('1,234.5');
    expect(f('{x, number, percent}', { x: 0.7 }, 'pl')).toBe('70%');
  });

  it('handles ICU apostrophe quoting', () => {
    expect(f("It''s {n}", { n: 1 })).toBe("It's 1");
    expect(f("Use '{braces}' literally")).toBe('Use {braces} literally');
    expect(f("don't")).toBe("don't");
    expect(f("{n, plural, other {'#' is # }}", { n: 3 })).toBe('# is 3 ');
  });

  it('never resolves option keys to Object.prototype members', () => {
    const msg = '{child, select, text {loose text} other {<{child}>}}';
    expect(f(msg, { child: 'constructor' })).toBe('<constructor>');
    expect(f(msg, { child: '__proto__' })).toBe('<__proto__>');
    expect(f('{n, plural, other {# x}}', { n: 1 })).toBe('1 x');
    expect(() => parseMessage('{a, select, __proto__ {x} constructor {y} other {z}}')).not.toThrow();
    expect(f('{a, select, __proto__ {x} constructor {y} other {z}}', { a: 'constructor' })).toBe('y');
  });

  it('renders a broken message as raw text instead of throwing', () => {
    expect(f('Oops {name')).toBe('Oops {name');
  });
});

describe('parseMessage', () => {
  it('rejects malformed messages with an offset', () => {
    expect(() => parseMessage('{n, plural, one {x}}')).toThrow(MessageSyntaxError);
    expect(() => parseMessage('{n, plural, lots {x} other {y}}')).toThrow(/Invalid plural key/);
    expect(() => parseMessage('a } b')).toThrow(/Unexpected/);
    expect(() => parseMessage('{n, date}')).toThrow(/Unsupported argument type/);
  });

  it('lists parameters including selectors', () => {
    expect([...messageParams(parseMessage(PL_ANSWERS))]).toEqual(['n']);
    expect([...messageParams(parseMessage('{a} {b, select, x {{c}} other {}}'))].sort()).toEqual([
      'a',
      'b',
      'c',
    ]);
  });
});

describe('pluralCategories', () => {
  it('knows what Polish and English need', () => {
    expect([...pluralCategories('pl')].sort()).toEqual(['few', 'many', 'one', 'other']);
    expect([...pluralCategories('en')].sort()).toEqual(['one', 'other']);
  });
});
