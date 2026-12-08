/**
 * `astl-timeline` on the engine side: the axis and its checks, the fields and their events, the slots along the axis,
 * a view without answers, grading per field and all at once.
 */
import { checkCatalog, compareCatalogs, type ElementNode, isElement, type Node } from '@astl/core';
import { createEngine, leakProbe, parseHtml, refResolver } from '@astl/engine';
import { describe, expect, it } from 'vitest';
import { builtInDefinitions } from '../definitions.js';
import { CONFORMANCE_SALT, CONFORMANCE_SECRET } from '../testing/fixtures.js';
import { timelineManifest } from './manifest.js';
import { timelineMessages } from './messages.js';

const engine = createEngine({ components: builtInDefinitions, secret: CONFORMANCE_SECRET });
const ref = refResolver(CONFORMANCE_SECRET, CONFORMANCE_SALT);

const EVENTS =
  '<astl-timeline-event id="koronacja">Koronacja Bolesława Chrobrego</astl-timeline-event>' +
  '<astl-timeline-event id="chrzest">Chrzest Mieszka I</astl-timeline-event>' +
  '<astl-timeline-event id="zjazd">Zjazd w Gnieźnie</astl-timeline-event>';
const slot = (id: string, at: string, answer: string) =>
  `<astl-timeline-slot id="${id}" at="${at}" answer="${answer}"></astl-timeline-slot>`;
const timeline = (attrs: string, body: string, lang = 'pl') =>
  `<astl-doc lang="${lang}"><astl-timeline id="t" ${attrs}>${body}</astl-timeline></astl-doc>`;
const PIASTS = timeline(
  'kind="year" min="950" max="1050" step="10" labels="2"',
  `<astl-timeline-span id="chrobry" from="992" to="1025" palette="3">Panowanie Bolesława Chrobrego</astl-timeline-span>${EVENTS}` +
    slot('s3', '1025', 'koronacja') +
    slot('s1', '966', 'chrzest') +
    slot('s2', '1000', 'zjazd'),
);
const codes = (source: string) => engine.validate(source).issues.map((i) => i.code);
const found = (source: string, code: string) => engine.validate(source).issues.find((i) => i.code === code);

function timelineOf(view: string): ElementNode {
  const walk = (nodes: readonly Node[]): ElementNode | null => {
    for (const node of nodes) {
      if (!isElement(node)) continue;
      if (node.tag === 'astl-timeline') return node;
      const inner = walk(node.children);
      if (inner !== null) return inner;
    }
    return null;
  };
  return walk(parseHtml(view)) as ElementNode;
}

describe('timeline validation', () => {
  it('accepts years with a stretch and fields on and between ticks, and a number line in quarters', () => {
    expect(codes(PIASTS)).toEqual([]);
    const quarters = timeline(
      'min="0" max="2" step="1/4" labels="4" unit',
      '<astl-timeline-event id="a">trzy czwarte</astl-timeline-event><astl-timeline-event id="b">półtora</astl-timeline-event>' +
        slot('x', '3/4', 'a') +
        slot('y', '1 1/2', 'b'),
    );
    expect(codes(quarters)).toEqual([]);
  });

  it.each([
    ['min not under max', 'min="10" max="10" step="1"', 'TIMELINE_RANGE'],
    ['a step that misses max', 'min="0" max="10" step="3"', 'TIMELINE_STEP'],
    ['a step that is no number', 'min="0" max="10" step="x"', 'TIMELINE_STEP'],
    ['too many ticks', 'min="0" max="1000" step="1"', 'TIMELINE_TICKS'],
    ['a year axis in halves', 'kind="year" min="0" max="10" step="1/2"', 'TIMELINE_YEAR_INTEGER'],
  ])('reports %s', (_name, attrs, code) => {
    expect(codes(timeline(attrs, EVENTS + slot('s', '0', 'chrzest')))).toContain(code);
  });

  it('reports fields off the axis or sharing a place, answers no event has, a field in year 0, stretches off the axis', () => {
    const base = 'kind="year" min="-500" max="500" step="100"';
    expect(codes(timeline(base, EVENTS + slot('a', '150', 'chrzest')))).toEqual([]);
    const off = timeline(base, EVENTS + slot('a', '600', 'chrzest'));
    expect(found(off, 'TIMELINE_SLOT_OFF_AXIS')?.params).toMatchObject({ slot: 'a', at: '600' });
    expect(codes(timeline(base, EVENTS + slot('a', 'soon', 'chrzest')))).toEqual(['TIMELINE_SLOT_OFF_AXIS']);
    expect(codes(timeline(base, EVENTS + slot('a', '150.5', 'chrzest')))).toEqual(['TIMELINE_YEAR_INTEGER']);
    const halfSpan = `<astl-timeline-span id="half" from="1/2" to="100">Pół</astl-timeline-span>${EVENTS}${slot('a', '150', 'chrzest')}`;
    expect(codes(timeline(base, halfSpan))).toEqual(['TIMELINE_YEAR_INTEGER']);
    const shared = timeline(base, EVENTS + slot('a', '100', 'chrzest') + slot('b', '100', 'zjazd'));
    expect(found(shared, 'TIMELINE_SLOT_SHARED')?.params).toMatchObject({ slot: 'b', other: 'a', at: '100' });
    const unknown = timeline(base, EVENTS + slot('a', '100', 'bitwa'));
    expect(found(unknown, 'TIMELINE_SLOT_EVENT_UNKNOWN')?.params).toMatchObject({
      slot: 'a',
      event: 'bitwa',
    });
    expect(codes(timeline(base, EVENTS + slot('a', '0', 'chrzest')))).toEqual(['TIMELINE_YEAR_ZERO']);
    const span = timeline(
      base,
      `<astl-timeline-span id="far" from="400" to="600">Za daleko</astl-timeline-span>${EVENTS}${slot('a', '100', 'chrzest')}`,
    );
    expect(found(span, 'TIMELINE_SPAN')?.params).toMatchObject({ span: 'Za daleko' });
  });

  it('warns about a unit off the axis, a repeated event and an empty prompt; an empty event is an error', () => {
    const unit = found(
      timeline('min="2" max="6" step="1" unit', EVENTS + slot('a', '3', 'chrzest')),
      'TIMELINE_UNIT_OFF_AXIS',
    );
    expect(unit?.severity).toBe('warning');
    const twice = `${EVENTS}<astl-timeline-event id="again">Chrzest  Mieszka I</astl-timeline-event>`;
    expect(
      found(
        timeline('min="0" max="4" step="1"', twice + slot('a', '1', 'chrzest')),
        'TIMELINE_EVENT_DUPLICATE',
      )?.severity,
    ).toBe('warning');
    const empty = `${EVENTS}<astl-timeline-event id="blank"> </astl-timeline-event>`;
    expect(
      found(timeline('min="0" max="4" step="1"', empty + slot('a', '1', 'chrzest')), 'TIMELINE_EVENT_EMPTY')
        ?.severity,
    ).toBe('error');
    const prompt = `<astl-prompt> </astl-prompt>${EVENTS}${slot('a', '1', 'chrzest')}`;
    expect(found(timeline('min="0" max="4" step="1"', prompt), 'TIMELINE_PROMPT_EMPTY')?.severity).toBe(
      'warning',
    );
  });
});

describe('timeline slots, view and grading', () => {
  it('grades a choice slot per field along the axis, its answer the opaque id of its event; the view keeps no answer', async () => {
    const compiled = await engine.compile(PIASTS, { salt: CONFORMANCE_SALT });
    if (!compiled.ok) throw new Error(JSON.stringify(compiled.issues));
    // Along the axis: 966, 1000, 1025, whatever the source order.
    const ids = await Promise.all(['t/s1', 't/s2', 't/s3'].map(ref));
    expect(Object.keys(compiled.key.slots)).toEqual(ids);
    expect(Object.values(compiled.key.slots).map((s) => [s.kind, s.key.correct])).toEqual(
      await Promise.all(['t/chrzest', 't/zjazd', 't/koronacja'].map(async (r) => ['choice', await ref(r)])),
    );
    const el = timelineOf(compiled.view);
    const fields = el.children.filter((n): n is ElementNode => isElement(n, 'astl-timeline-slot'));
    expect(fields.map((f) => f.attrs.at)).toEqual(['966', '1000', '1025']);
    expect(fields.every((f) => !Object.hasOwn(f.attrs, 'answer'))).toBe(true);
    expect(leakProbe(PIASTS, compiled.view, engine.manifests)).toEqual([]);
    expect(compiled.metadata.maxScore).toBe(1);
  });

  it('[student] scores per field by default, all at once with scoring all', async () => {
    const compiled = await engine.compile(PIASTS, { salt: CONFORMANCE_SALT });
    if (!compiled.ok) throw new Error('does not compile');
    const answers = {
      [await ref('t/s1')]: await ref('t/chrzest'),
      [await ref('t/s2')]: await ref('t/koronacja'),
    };
    const per = engine.grade(compiled.key, answers);
    // Scores are rounded to millionths.
    expect([per.score, per.max]).toEqual([0.333333, 1]);
    const all = await engine.compile(PIASTS.replace('labels="2"', 'labels="2" scoring="all" points="2"'), {
      salt: CONFORMANCE_SALT,
    });
    if (!all.ok) throw new Error('does not compile');
    expect([engine.grade(all.key, answers).score, all.metadata.maxScore]).toEqual([0, 2]);
  });
});

describe('timeline catalogs', () => {
  it('describe every issue code in English and Polish, with no em dash', () => {
    const [en, pl] = timelineMessages;
    for (const catalog of timelineMessages) expect(checkCatalog(catalog)).toEqual([]);
    expect(compareCatalogs(en as never, pl as never)).toEqual([]);
    for (const code of timelineManifest.issues) {
      expect(en?.messages[code], code).toBeTypeOf('string');
      expect(pl?.messages[code], code).toBeTypeOf('string');
    }
    for (const catalog of timelineMessages)
      for (const text of Object.values(catalog.messages))
        expect(text).not.toContain(String.fromCodePoint(0x2014));
  });
});
