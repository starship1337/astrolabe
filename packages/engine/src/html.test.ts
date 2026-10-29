import { element, text } from '@astrolabe/core';
import { describe, expect, it } from 'vitest';
import { parseHtml, serializeHtml } from './html.js';

/** No-break space by code point: formatters would otherwise leave it invisible in the source. */
const NBSP = String.fromCodePoint(0xa0);

describe('parseHtml', () => {
  it('builds core nodes with lowercase names and decoded values, without comments or doctypes', () => {
    expect(
      parseHtml('<!doctype html><!-- note --><P CLASS="x" Title="a &amp; b">Hi&nbsp;<B>there</B></P>'),
    ).toEqual([
      element('p', { class: 'x', title: 'a & b' }, [text(`Hi${NBSP}`), element('b', {}, [text('there')])]),
    ]);
  });

  it('merges text around removed comments and drops template content', () => {
    expect(parseHtml('a<!-- x -->b<template><p>secret</p></template>')).toEqual([
      text('ab'),
      element('template'),
    ]);
  });

  it('keeps attributes that look like object internals as plain attributes', () => {
    const [p] = parseHtml('<p __proto__="x" constructor="y">z</p>');
    expect(p?.type === 'element' && Object.entries(p.attrs)).toEqual([
      ['__proto__', 'x'],
      ['constructor', 'y'],
    ]);
  });

  it('follows the HTML standard, like a browser', () => {
    // A self-closing custom element stays open and swallows what follows.
    expect(serializeHtml(parseHtml('<p>a <astl-gap id="g"/> b</p>'))).toBe(
      '<p>a <astl-gap id="g"> b</astl-gap></p>',
    );
    // A block element closes an open paragraph.
    expect(serializeHtml(parseHtml('<p>a<ul><li>b</li></ul>'))).toBe('<p>a</p><ul><li>b</li></ul>');
  });
});

describe('serializeHtml', () => {
  it('round-trips an element snippet', () => {
    const snippets = [
      '<astl-gap id="g1" answer="ssak"><astl-alt>ssaki</astl-alt></astl-gap>',
      '<astl-choice id="q1" multiple><astl-option id="a" correct>Wydra</astl-option></astl-choice>',
      '<p lang="en">Line<br>break &amp; &lt;tag&gt; and&nbsp;space</p>',
      '<ol start="3"><li>x</li></ol>',
    ];
    for (const s of snippets) expect(serializeHtml(parseHtml(s))).toBe(s);
  });

  it('escapes text and attribute values deterministically', () => {
    const node = element('span', { title: `a"b & c${NBSP}<d>`, hidden: '' }, [
      text(`1 < 2 & 3 > 2${NBSP}"q"`),
    ]);
    expect(serializeHtml([node])).toBe(
      '<span title="a&quot;b &amp; c&nbsp;<d>" hidden>1 &lt; 2 &amp; 3 &gt; 2&nbsp;"q"</span>',
    );
  });

  it('writes void elements without an end tag and raw-text elements unescaped', () => {
    expect(serializeHtml([element('br'), element('script', {}, [text('a < b && c')])])).toBe(
      '<br><script>a < b && c</script>',
    );
    expect(serializeHtml(parseHtml('<style>p > a { color: red }</style>'))).toBe(
      '<style>p > a { color: red }</style>',
    );
  });

  it('preserves whitespace in text', () => {
    const s = '<p>\n  two  spaces\t</p>\n';
    expect(serializeHtml(parseHtml(s))).toBe(s);
  });
});
