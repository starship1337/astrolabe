import { compareCatalogs } from '@astrolabe/core';
import { leakProbe } from '@astrolabe/engine';
import { describe, expect, it } from 'vitest';
import { CONFORMANCE_SALT, conformanceEngine } from '../testing/fixtures.js';
import { calloutManifest } from './manifest.js';
import { calloutMessages } from './messages.js';

const engine = conformanceEngine();
const PICTURE = 'https://assets.example.org/owl.svg';
const doc = (body: string, lang = 'en') => `<astl-doc lang="${lang}">${body}</astl-doc>`;
const codes = (body: string) => engine.validate(doc(body)).issues.map((i) => `${i.code} ${i.severity}`);

describe('callout validation', () => {
  it('takes rich content of every kind, and a described picture alone', () => {
    for (const kind of ['', ' kind="tip"', ' kind="info"', ' kind="warning"']) {
      expect(
        codes(
          `<astl-callout id="c"${kind}><h4>Note</h4><p>Some <em>text</em>.</p><ul><li>One</li></ul></astl-callout>`,
        ),
      ).toEqual([]);
    }
    expect(codes(`<astl-callout id="c"><p><img src="${PICTURE}" alt="An owl"></p></astl-callout>`)).toEqual(
      [],
    );
  });

  it('warns about a callout that says nothing', () => {
    for (const content of ['', '<p> </p>', `<p><img src="${PICTURE}" alt=""></p>`]) {
      expect(codes(`<astl-callout id="c">${content}</astl-callout>`)).toEqual(['CALLOUT_EMPTY warning']);
    }
  });

  it('refuses an unknown kind, a page break and an exercise inside', () => {
    expect(codes('<astl-callout id="c" kind="note"><p>x</p></astl-callout>')).toEqual([
      'ATTRIBUTE_INVALID error',
    ]);
    expect(
      codes(
        '<astl-page id="p1"><astl-callout id="c"><p>x</p><astl-page id="p2"><p>y</p></astl-page></astl-callout></astl-page>',
      ),
    ).toEqual(['PAGE_NESTED error']);
    expect(
      codes('<astl-callout id="c"><p>A <astl-gap id="g" answer="b"></astl-gap></p></astl-callout>'),
    ).toEqual(['COMPONENT_NESTED error']);
  });
});

describe('callout compile', () => {
  it('keeps its content and kind in the view, with no slots and nothing added to the score', async () => {
    const source = doc(
      '<astl-callout id="c" kind="warning"><p>Hot <strong>plate</strong>!</p></astl-callout><p>x</p>',
    );
    const result = await engine.compile(source, { salt: CONFORMANCE_SALT });
    if (!result.ok) throw new Error(JSON.stringify(result.issues));
    expect(result.view).toMatch(
      /<astl-callout id="k[a-z2-7]{16}" v="1" kind="warning"><p>Hot <strong>plate<\/strong>!<\/p><\/astl-callout>/,
    );
    expect(result.key.slots).toEqual({});
    expect(result.metadata.maxScore).toBe(0);
    expect(leakProbe(source, result.view, engine.manifests)).toEqual([]);
  });
});

describe('callout messages', () => {
  it('are complete in English and Polish', () => {
    const [en, pl] = calloutMessages;
    if (en === undefined || pl === undefined) throw new Error('missing catalog');
    expect(compareCatalogs(en, pl)).toEqual([]);
    for (const code of calloutManifest.issues) expect(pl.messages[code], code).toBeDefined();
    for (const kind of ['tip', 'info', 'warning']) expect(en.messages[`ui.kind.${kind}`]).toBeDefined();
  });
});
