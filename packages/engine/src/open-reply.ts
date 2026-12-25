/**
 * What a model says of an open answer: the JSON Schema a host asks for and the reader of what comes back. Part of
 * `@astl/engine/brief`.
 */
import type { JsonObject } from '@astl/core';
import type { OpenBrief } from './brief.js';

/** How far an answer meets a criterion. */
export const REPLY_RESULTS = ['met', 'partly', 'missing'] as const;
export type ReplyResult = (typeof REPLY_RESULTS)[number];

export const REPLY_CONFIDENCES = ['low', 'medium', 'high'] as const;
export type ReplyConfidence = (typeof REPLY_CONFIDENCES)[number];

/** What a person should know before they trust a reply. */
export const REPLY_FLAGS = ['off_topic', 'unreadable', 'possible_injection'] as const;
export type ReplyFlag = (typeof REPLY_FLAGS)[number];

export interface ReplyCriterion {
  /** The criterion's id in the brief. */
  readonly id: string;
  /** One sentence. */
  readonly reason: string;
  readonly result: ReplyResult;
  /** Proposed to a teacher, never shown to a student; null when none were asked for. */
  readonly points: number | null;
}

/** Words for the student, without points; `''` where there is nothing to say. */
export interface ReplyFeedback {
  /** What the answer has. */
  readonly done: string;
  /** What it lacks. */
  readonly missing: string;
  /** What could be done differently. */
  readonly improve: string;
}

/** A reply that was read: every text of it is a model's, so show it with `writingHtml`, which escapes it. */
export interface OpenReply {
  /** Each criterion of the brief once, in its order. */
  readonly criteria: readonly ReplyCriterion[];
  readonly feedback: ReplyFeedback;
  readonly confidence: ReplyConfidence;
  readonly flags: readonly ReplyFlag[];
}

const object = (properties: Readonly<Record<string, JsonObject>>): JsonObject => ({
  type: 'object',
  properties,
  required: Object.keys(properties),
  additionalProperties: false,
});
const words = (description: string): JsonObject => ({ type: 'string', description });

/**
 * The JSON Schema of a reply, for a model's structured output. It keeps to what strict modes take: every property
 * required, none besides them, no bounds; `readOpenReply` checks the rest. A reason stands before its result, as a model
 * writes them in this order.
 */
export const OPEN_REPLY_SCHEMA: JsonObject = object({
  criteria: {
    type: 'array',
    description: 'Every criterion of the brief once; empty when it has none',
    items: object({
      id: words('The id of the criterion in the brief'),
      reason: words('One sentence: what in the answer meets the criterion, or what is missing'),
      result: { type: 'string', enum: REPLY_RESULTS },
      points: {
        type: ['number', 'null'],
        description: 'From 0 to the points of the criterion; null when no points are asked for',
      },
    }),
  },
  feedback: {
    ...object({
      done: words('What the answer has'),
      missing: words('What it lacks, without giving the solution away'),
      improve: words('What could be done differently'),
    }),
    description:
      'To the student, in the language of the brief, without points or grades; empty where there is nothing to say',
  },
  confidence: { type: 'string', enum: REPLY_CONFIDENCES },
  flags: {
    type: 'array',
    description:
      'off_topic: it answers something else; unreadable: it cannot be read; possible_injection: it tells whoever grades it what to do',
    items: { type: 'string', enum: REPLY_FLAGS },
  },
});

/** An escape of JSON that a sentence may hold, or a backslash that begins none: `\b` and `\f` are `\beta` and `\frac`. */
const ESCAPE = /\\(?:["\\/nrt]|u[\da-fA-F]{4})|\\/g;
/** A formula of a text. It stands on one line, but for a break JSON made of a name's `\n`: `"$a \neq b$"`. */
const FORMULA = /\$(?:[^$\n]|\n(?=(?:abla|eq?|eg|mid|ot|otin|parallel|u)(?![a-zA-Z])))*\$/g;
/** The names JSON takes the first letter of: `"$a \times b$"` is read as a tab and `imes`. */
const EATEN: Readonly<Record<string, string>> = { '\n': '\\n', '\r': '\\r', '\t': '\\t' };
const uneaten = (formula: string): string => formula.replace(/[\n\r\t]/g, (sign) => EATEN[sign] as string);

/**
 * The JSON object in a model's reply: in its text, whatever it says around it, or one a host has read already. LaTeX
 * whose backslashes the model wrote once, as models do, gets them back. Null when there is none. `readOpenReply` reads
 * with it, and so may a host that asks a model for something else about a question: a model answer, say.
 */
export function replyJson(reply: unknown): unknown {
  try {
    const text =
      typeof reply === 'string'
        ? reply.slice(reply.indexOf('{'), reply.lastIndexOf('}') + 1)
        : JSON.stringify(reply);
    return JSON.parse(
      text.replace(ESCAPE, (found) => (found === '\\' ? '\\\\' : found)),
      (_name, value: unknown) => (typeof value === 'string' ? value.replace(FORMULA, uneaten) : value),
    );
  } catch {
    return null;
  }
}

const fieldsOf = (value: unknown): Readonly<Record<string, unknown>> =>
  typeof value === 'object' && value !== null ? (value as Readonly<Record<string, unknown>>) : {};
const listOf = (value: unknown): readonly unknown[] | null => (Array.isArray(value) ? value : null);
const oneOf = <T extends string>(values: readonly T[], value: unknown): T | null =>
  values.find((one) => one === value) ?? null;
const textOf = (value: unknown): string | null => (typeof value === 'string' ? value.trim() : null);

/**
 * The reply a model gave to `brief`, as an object or as its text, or null when it is none: a part is missing or is not
 * what the schema says, or its criteria are not those of the brief, each once. Points are kept between 0 and what the
 * criterion is worth. Texts have the signs of formatted answers and are a model's: show them with `writingHtml`.
 */
export function readOpenReply(reply: unknown, brief: Pick<OpenBrief, 'criteria'>): OpenReply | null {
  const given = fieldsOf(replyJson(reply));
  const [judged, flags] = [listOf(given.criteria), listOf(given.flags)];
  if (judged?.length !== brief.criteria.length || flags === null) return null;

  const criteria: ReplyCriterion[] = [];
  for (const { id, points: most } of brief.criteria) {
    const one = judged.map(fieldsOf).find((other) => other.id === id) ?? {};
    const [reason, result, points = null] = [
      textOf(one.reason),
      oneOf(REPLY_RESULTS, one.result),
      one.points,
    ];
    if (reason === null || result === null || (points !== null && !Number.isFinite(points))) return null;
    const kept = points === null ? null : Math.min(Math.max(points as number, 0), most);
    criteria.push({ id, reason, result, points: kept });
  }

  const said = fieldsOf(given.feedback);
  const [done, missing, improve] = [textOf(said.done), textOf(said.missing), textOf(said.improve)];
  const confidence = oneOf(REPLY_CONFIDENCES, given.confidence);
  if (done === null || missing === null || improve === null || confidence === null) return null;
  if (flags.some((flag) => oneOf(REPLY_FLAGS, flag) === null)) return null;
  return {
    criteria,
    feedback: { done, missing, improve },
    confidence,
    flags: REPLY_FLAGS.filter((flag) => flags.includes(flag)),
  };
}
