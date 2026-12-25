/** Replies to a brief: what the schema asks for is what the reader takes, and nothing past a criterion's points gets through. */
import type { JsonObject, JsonValue } from '@astl/core';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { OPEN_REPLY_SCHEMA, readOpenReply, replyJson } from './open-reply.js';

const brief = {
  criteria: [
    { id: 'k1', text: 'Picks the wooden one', points: 1 },
    { id: 'k2', text: 'Says that metal carries heat faster', points: 2 },
  ],
};
const reply = {
  criteria: [
    { id: 'k1', reason: 'It names the wooden spoon.', result: 'met', points: 1 },
    { id: 'k2', reason: 'It says why only in part.', result: 'partly', points: 1 },
  ],
  feedback: { done: 'You picked the right one.', missing: 'Say what metal does.', improve: '' },
  confidence: 'high',
  flags: [],
};
/** The reply as anything a model could make of it. */
type Loose = Record<string, unknown> & {
  readonly criteria: [Record<string, unknown>, Record<string, unknown>];
};
const changed = (change: (copy: Loose) => void): unknown => {
  const copy = structuredClone(reply) as unknown as Loose;
  change(copy);
  return copy;
};

/** Any value a JSON Schema of the kind `OPEN_REPLY_SCHEMA` is allows. */
function anyOf(schema: JsonObject): fc.Arbitrary<JsonValue> {
  const { type, enum: values, items, properties } = schema;
  if (values !== undefined) return fc.constantFrom(...(values as readonly JsonValue[]));
  if (type === 'array') return fc.array(anyOf(items as JsonObject), { maxLength: 4 });
  if (type === 'object')
    return fc.record(
      Object.fromEntries(
        Object.entries(properties as JsonObject).map(([name, of]) => [name, anyOf(of as JsonObject)]),
      ),
    );
  return type === 'string'
    ? fc.string()
    : fc.oneof(fc.constant(null), fc.double({ noNaN: true, min: -9, max: 9 }));
}

describe('readOpenReply', () => {
  it('gives a reply back, from an object, its JSON, or JSON among other words', () => {
    expect(readOpenReply(reply, brief)).toEqual(reply);
    expect(readOpenReply(JSON.stringify(reply), brief)).toEqual(reply);
    expect(
      readOpenReply(`Here it is:\n\`\`\`json\n${JSON.stringify(reply, null, 2)}\n\`\`\``, brief),
    ).toEqual(reply);
  });

  it('keeps points between 0 and what the criterion is worth, and the reason with them', () => {
    const three = readOpenReply(
      changed(({ criteria }) => {
        criteria[0].points = 3;
        criteria[1].points = -1;
      }),
      brief,
    );
    expect(three?.criteria).toEqual([
      { id: 'k1', reason: 'It names the wooden spoon.', result: 'met', points: 1 },
      { id: 'k2', reason: 'It says why only in part.', result: 'partly', points: 0 },
    ]);
  });

  it('takes words without points, for a student', () => {
    const words = changed(({ criteria }) => {
      criteria[0].points = null;
      delete criteria[1].points;
    });
    expect(readOpenReply(words, brief)?.criteria.map(({ points }) => points)).toEqual([null, null]);
  });

  it("gives the criteria in the brief's order, and none of what the schema does not have", () => {
    const loose = changed((copy) => {
      copy.criteria.reverse();
      copy.criteria[0].note = 'x';
      copy.score = 100;
      copy.flags = ['off_topic', 'possible_injection', 'off_topic'];
    });
    expect(readOpenReply(loose, brief)).toEqual({ ...reply, flags: ['off_topic', 'possible_injection'] });
  });

  it('is null for what is no reply to this brief', () => {
    const broken: readonly (readonly [string, unknown])[] = [
      ['nothing', undefined],
      ['no JSON', 'The answer is good.'],
      ['cut off', JSON.stringify(reply).slice(0, -20)],
      ['a list', [reply]],
      ['a criterion missing', changed(({ criteria }) => criteria.pop())],
      ['a criterion twice', changed(({ criteria }) => (criteria[1].id = 'k1'))],
      ['a criterion of another brief', changed(({ criteria }) => (criteria[1].id = 'k3'))],
      ['one criterion too many', changed(({ criteria }) => criteria.push({ ...criteria[0], id: 'k3' }))],
      ['an unknown result', changed(({ criteria }) => (criteria[0].result = 'good'))],
      ['no reason', changed(({ criteria }) => delete criteria[0].reason)],
      ['points as text', changed(({ criteria }) => (criteria[0].points = '1'))],
      ['no feedback', changed((copy) => delete copy.feedback)],
      ['feedback without a part', changed((copy) => (copy.feedback = { done: '', improve: '' }))],
      ['an unknown confidence', changed((copy) => (copy.confidence = 0.9))],
      ['an unknown flag', changed((copy) => (copy.flags = ['fine']))],
      ['flags that are no list', changed((copy) => (copy.flags = 'off_topic'))],
    ];
    for (const [name, value] of broken) expect(readOpenReply(value, brief), name).toBeNull();
  });

  it('takes whatever the schema allows, once its criteria are those of the brief', () => {
    fc.assert(
      fc.property(anyOf(OPEN_REPLY_SCHEMA), fc.boolean(), (value, asText) => {
        const given = value as { readonly criteria: readonly JsonObject[] };
        const criteria = given.criteria.map((one, i) => ({ ...one, id: `k${i}` }));
        const worth = { criteria: criteria.map(({ id }) => ({ id, text: '', points: 2 })) };
        const whole = { ...given, criteria };
        const read = readOpenReply(asText ? JSON.stringify(whole) : whole, worth);
        expect(read?.criteria.map(({ id }) => id)).toEqual(criteria.map(({ id }) => id));
        for (const { points } of read?.criteria ?? []) expect(points ?? 0).toSatisfy((n) => n >= 0 && n <= 2);
      }),
    );
  });
});

describe('replyJson', () => {
  it('is the object in a text, whatever stands around it, or the object itself', () => {
    const object = { modelAnswer: 'Pole = 20 {cm²}', criteria: [{ points: 1 }] };
    expect(replyJson(object)).toEqual(object);
    expect(replyJson(JSON.stringify(object))).toEqual(object);
    expect(
      replyJson(`Sure!\n\`\`\`json\n${JSON.stringify(object, null, 2)}\n\`\`\`\nAnything else?`),
    ).toEqual(object);
  });

  it('gives JSON back as it was, LaTeX and all', () => {
    fc.assert(
      fc.property(fc.dictionary(fc.string(), fc.jsonValue({ stringUnit: 'grapheme-ascii' })), (object) => {
        const plain = JSON.parse(JSON.stringify(object));
        expect(replyJson(JSON.stringify(object))).toEqual(plain);
      }),
    );
    const said = { missing: 'Add $\\frac{1}{2} \\cdot 3 \\neq \\nu$ and \\$5.\r\n\tThen $a$\nu.' };
    expect(replyJson(JSON.stringify(said))).toEqual(said);
    expect(replyJson('{"done":"\\u017Bółw \\u007b\\/\\"\\u007D"}')).toEqual({ done: 'Żółw {/"}' });
  });

  it('puts back the backslashes of LaTeX that a model wrote once', () => {
    const names =
      '\\frac \\forall \\beta \\binom \\times \\text \\theta \\to \\right \\rightarrow \\rho \\ne \\neq \\neg \\nu \\not \\notin \\nabla \\nmid \\nparallel \\cdot \\sqrt \\alpha \\left \\leq \\pi \\Delta \\uparrow \\underline \\% \\{ \\,';
    for (const name of names.split(' ')) {
      const formula = `Add $a ${name} b ${name}$, then $c$.`;
      expect(replyJson(`{"missing":"${formula}"}`), name).toEqual({ missing: formula });
    }
    expect(replyJson('{"missing":"Add \\frac{1}{2} and \\beta."}')).toEqual({
      missing: 'Add \\frac{1}{2} and \\beta.',
    });
    // Between formulas, a line break and a tab are what they are.
    const lines = '{"missing":"It costs 5$\\nunder 6$, as $a$\\nu\\tis more."}';
    expect(replyJson(lines)).toEqual({ missing: 'It costs 5$\nunder 6$, as $a$\nu\tis more.' });
  });

  it('is null when there is no JSON', () => {
    const cyclic: Record<string, unknown> = {};
    cyclic.self = cyclic;
    for (const none of [undefined, '', 'Good.', '{', '} {', '{"a": tak}', cyclic])
      expect(replyJson(none)).toBeNull();
  });
});

describe('OPEN_REPLY_SCHEMA', () => {
  it('is one strict modes take: every property required, none besides them, only what they know', () => {
    const known = ['type', 'properties', 'required', 'additionalProperties', 'items', 'enum', 'description'];
    const check = (schema: JsonObject): void => {
      expect(known).toEqual(expect.arrayContaining(Object.keys(schema)));
      if (schema.type === 'object') {
        expect(schema.additionalProperties).toBe(false);
        expect(schema.required).toEqual(Object.keys(schema.properties as JsonObject));
        for (const of of Object.values(schema.properties as JsonObject)) check(of as JsonObject);
      }
      if (schema.type === 'array') check(schema.items as JsonObject);
    };
    check(OPEN_REPLY_SCHEMA);
    expect(JSON.parse(JSON.stringify(OPEN_REPLY_SCHEMA))).toEqual(OPEN_REPLY_SCHEMA);
  });
});
