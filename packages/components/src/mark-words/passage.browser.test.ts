/**
 * How a passage is read (`passage.ts`), without the element: what of it is a word to select and what a letter or a part
 * of one, which words stay whole on a line, and what the copy keeps.
 */
import { describe, expect, it } from 'vitest';
import { copyOf } from './passage.js';

const read = (content: string) => {
  const passage = document.createElement('astl-mark-words');
  passage.innerHTML = content;
  const before = passage.innerHTML;
  const copy = copyOf(passage);
  // The words of the page stay where they are.
  expect(passage.innerHTML).toBe(before);
  // Each word to select back in its place, to read the copy as a student does.
  for (const { place, content: nodes } of copy.words) place.append(...nodes);
  return copy;
};
const mark = (id: string, text: string) => `<astl-mark-word id="${id}">${text}</astl-mark-word>`;
const letters = (word: string) => [...word].map((letter, i) => mark(`${word}${i}`, letter)).join('');
const boxes = (text: HTMLElement) => [...text.querySelectorAll('.whole')].map((box) => box.textContent);

describe('what is marked', () => {
  it('Given words to select, Then each is a whole word, and nothing in the text is kept together', () => {
    const { words, marks, text, plain } = read(`<p>A ${mark('a', 'cat')}, ${mark('b', 'a big dog')}.</p>`);
    expect(words.map(({ around }) => around)).toEqual([null, null]);
    expect(words.map(({ start, end }) => plain.slice(start, end))).toEqual(['cat', 'a big dog']);
    expect(marks).toBe('words');
    expect(boxes(text)).toEqual([]);
    expect(text.innerHTML).toBe(
      '<p>A <span class="place">cat</span>, <span class="place">a big dog</span>.</p>',
    );
  });

  it('Given every letter of a word, Then the word around them is found, split into them', () => {
    const { words, marks, text, plain } = read(`<p>${letters('ship')} ${letters('łódź')}</p>`);
    expect(marks).toBe('letters');
    expect(words.map(({ around }) => around && plain.slice(around.from, around.to))).toEqual([
      ...Array(4).fill('ship'),
      ...Array(4).fill('łódź'),
    ]);
    expect(words.every(({ place }) => place.className === 'place inside split')).toBe(true);
    expect([...text.querySelectorAll('.whole')].map((box) => box.className)).toEqual([
      'whole apart',
      'whole apart',
    ]);
  });

  it('Given letters among plain ones, Then the word is not split: they keep its spacing', () => {
    const { words, marks, text } = read(`<p>The ${mark('k', 'k')}ni${mark('gh', 'gh')}t, he said.</p>`);
    expect(words.map(({ place }) => place.className)).toEqual(['place inside', 'place inside']);
    // One letter of two: no more letters than longer parts.
    expect(marks).toBe('parts');
    expect(boxes(text)).toEqual(['knight,']);
    expect(text.querySelector('.whole')?.className).toBe('whole');
  });

  it('Given a letter written with a combining mark, Then it counts as one letter', () => {
    expect(read(`<p>s${mark('o', 'o\u0301')}l</p>`).marks).toBe('letters');
    expect(read(`<p>s${mark('ol', 'ol')}</p>`).marks).toBe('parts');
  });

  it('Given whole words and letters in one text, Then what is marked are words', () => {
    const { marks, words } = read(`<p>${mark('a', 'cat')} sh${mark('i', 'i')}p</p>`);
    expect([marks, words.map(({ around }) => around === null)]).toEqual(['words', [true, false]]);
  });
});

describe('where a word ends', () => {
  it.each([
    [
      'formatting runs through it',
      `<p>${mark('a', 'k')}<strong>ni<em>${mark('b', 'gh')}</em></strong>t</p>`,
      ['knight'],
    ],
    [
      'punctuation is glued to it',
      `<p>(${mark('a', 'k')}nife), “${mark('b', 'k')}not”!</p>`,
      ['(knife),', '“knot”!'],
    ],
    [
      'a no-break space holds two words',
      `<p>${mark('a', 'w')}\u00a0dom${mark('b', 'u')} był</p>`,
      ['w\u00a0domu'],
    ],
    ['a line break stands between', `<p>${mark('a', 's')}ea<br>${mark('b', 't')}ea</p>`, ['sea', 'tea']],
    [
      'the next one is in another block',
      `<p>${mark('a', 's')}ea</p><p>${mark('b', 't')}ea</p>`,
      ['sea', 'tea'],
    ],
    [
      'formatting covers several words',
      `<p><em>${mark('a', 's')}ea and ${mark('b', 't')}ea</em></p>`,
      ['sea', 'tea'],
    ],
  ])('stays whole where %s', (_, content, whole) => {
    expect(boxes(read(content).text)).toEqual(whole);
  });

  it('is not joined across a picture or a line break', () => {
    for (const between of ['<img src="data:," alt="">', '<astl-figure alt=""></astl-figure>', '<br>']) {
      const { words, plain } = read(`<p>${mark('a', 's')}ea${between}${mark('b', 't')}ea</p>`);
      expect(words.map(({ around }) => around && plain.slice(around.from, around.to))).toEqual([
        'sea',
        'tea',
      ]);
    }
  });
});

describe('the copy', () => {
  it('leaves out the prompt and the colours, and a word without an id is plain text', () => {
    const { text, words } = read(
      '<astl-prompt>Mark.</astl-prompt><astl-mark-category id="c1">one</astl-mark-category>' +
        `<p>A ${mark('a', 'cat')} <astl-mark-word>dog</astl-mark-word></p>`,
    );
    expect(text.textContent).toBe('A cat dog');
    expect(words.map(({ id }) => id)).toEqual(['a']);
  });
});
