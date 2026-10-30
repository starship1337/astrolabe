import { element, text } from '@astrolabe/core';
import { describe, expect, it } from 'vitest';
import { hasPicture, label } from './index.js';

const img = (alt?: string) =>
  element('img', alt === undefined ? { src: 'https://a.test/x.svg' } : { src: 'x', alt });

describe('kit.label and kit.hasPicture', () => {
  it('reads text with each picture as its alt, whitespace collapsed', () => {
    const option = element('astl-option', {}, [
      img('A grey cat'),
      text('  sleeps '),
      element('em', {}, [text('on'), img('a mat')]),
    ]);
    expect(label(option)).toBe('A grey cat sleeps on a mat');
    expect(hasPicture(option)).toBe(true);
  });

  it('is empty without text when every picture is decorative or has no alt', () => {
    expect(label(element('astl-card', {}, [img(''), text(' \n ')]))).toBe('');
    expect(label(element('astl-card', {}, [img()]))).toBe('');
    expect(label(element('astl-card', {}, [element('strong', {}, [img('Kot')])]))).toBe('Kot');
  });

  it('finds pictures at any depth, and none in text only', () => {
    expect(hasPicture(element('p', {}, [element('span', {}, [element('em', {}, [img('')])])]))).toBe(true);
    expect(hasPicture(element('p', {}, [text('no picture'), element('em', {}, [text('here')])]))).toBe(false);
  });
});
