/**
 * Leak scan for grading responses (test-only, excluded from the build): finds answer-key data in a JSON body that the
 * student's own request does not already reveal. Shared by the server contract test and the e2e suite.
 */
import { type AnswerKey, type Answers, isOpaqueId } from '@astl/core';

/** What must never reach a student before a revealing submit. */
export interface KeySecrets {
  /** Accepted answers of text slots. */
  readonly texts: readonly string[];
  /** Opaque ids of correct options: single-choice answers and flags that should be selected. */
  readonly correctOptions: readonly string[];
  /** The HTML of hints, explanations and feedback texts: only where the policy lets them through. */
  readonly help: readonly string[];
  /** Model answers and the HTML of criteria: only where the policy lets them through. */
  readonly rubrics: readonly string[];
  /** The HTML of the advice by score: only as the one text for the score a response brings. */
  readonly advice: readonly string[];
  /** Grader's notes: never. */
  readonly notes: readonly string[];
}

export function keySecrets(key: AnswerKey): KeySecrets {
  const texts: string[] = [];
  const correctOptions: string[] = [];
  for (const [id, slot] of Object.entries(key.slots)) {
    const data = slot.key as Readonly<Record<string, unknown>>;
    if (Array.isArray(data.accept))
      texts.push(...data.accept.filter((a): a is string => typeof a === 'string'));
    // Fixed public values (`true` / `false` of a statement) are offered to everyone: only their pairing with a slot
    // is secret, and that travels only in solutions, which `findLeaks` reports by field.
    if (typeof data.correct === 'string' && isOpaqueId(data.correct)) correctOptions.push(data.correct);
    if (data.correct === true) correctOptions.push(id);
  }
  const help = Object.values(key.help ?? {}).flatMap((h) => [
    ...h.hints.map((hint) => hint.html),
    ...(h.explanation === null ? [] : [h.explanation]),
    ...Object.values(h.feedback).filter((f): f is string => typeof f === 'string'),
  ]);
  const found = Object.values(key.rubrics ?? {});
  const rubrics = found.flatMap((r) => [
    ...r.criteria.map((criterion) => criterion.html),
    ...(r.modelAnswer === null ? [] : [r.modelAnswer]),
  ]);
  const notes = found.flatMap((r) => (r.graderNote === null ? [] : [r.graderNote]));
  const { document = [], pages = {} } = key.scoreBands ?? {};
  const advice = [...document, ...Object.values(pages).flat()].map((band) => band.html);
  return { texts, correctOptions, help, rubrics, advice, notes };
}

/**
 * Field names of key slots, and of a rubric what only a grader sees. `correct` is key data too unless it is a
 * GradeResult's `result.correct` or a count.
 */
const KEY_FIELDS: ReadonlySet<string> = new Set([
  'accept',
  'values',
  'tolerance',
  'profile',
  'kind',
  'key',
  'points',
  'graderNote',
]);
/** Protocol words that may equal a short accepted answer by chance. */
const VERDICTS: ReadonlySet<string> = new Set(['correct', 'partial', 'incorrect', 'empty']);

const fold = (text: string) => text.normalize('NFC').trim().toLowerCase();

export interface LeakOptions {
  /** The request's answers: ids the student sent (a selected option) may come back with their verdicts. */
  readonly answers?: Answers;
  /** A top-level `solution` is allowed (a submit under a policy that reveals answers). */
  readonly solution?: boolean;
  /**
   * What this response may carry: a hint's `html` (a hint response), and the `feedback`, `explanations` and `rubrics`
   * fields (when `helpShown` says so for the request). Their text anywhere else is a leak.
   */
  readonly help?: {
    readonly hint?: boolean;
    readonly feedback?: boolean;
    readonly explanations?: boolean;
    readonly rubrics?: boolean;
  };
}

/** Descriptions of key data found in a JSON response body; empty when there is none. */
export function findLeaks(body: string, secrets: KeySecrets, options: LeakOptions = {}): string[] {
  let data: unknown;
  try {
    data = JSON.parse(body);
  } catch {
    return [`not JSON: ${body.slice(0, 80)}`];
  }
  const leaks: string[] = [];
  const texts = new Set(secrets.texts.map(fold));
  const correct = new Set(secrets.correctOptions);
  const known = new Set(Object.entries(options.answers ?? {}).flat());
  const allowed = options.help ?? {};
  const helpAt = (path: string) =>
    (allowed.hint === true && path === 'html') ||
    (allowed.feedback === true && path.startsWith('feedback.')) ||
    (allowed.explanations === true && path.startsWith('explanations.'));
  const scan = (text: string, path: string) => {
    if (correct.has(text) && !known.has(text)) leaks.push(`${path}: correct option id ${text}`);
    if (texts.has(fold(text)) && !VERDICTS.has(text)) leaks.push(`${path}: accepted answer "${text}"`);
    if (!helpAt(path) && secrets.help.some((h) => text.includes(h))) leaks.push(`${path}: help text`);
    if (
      !(allowed.rubrics === true && path.startsWith('rubrics.')) &&
      secrets.rubrics.some((r) => text.includes(r))
    )
      leaks.push(`${path}: text of a rubric`);
    if (!path.startsWith('advice.') && secrets.advice.some((a) => text.includes(a)))
      leaks.push(`${path}: advice by score`);
    if (secrets.notes.some((note) => text.includes(note))) leaks.push(`${path}: a grader's note`);
  };
  const walk = (value: unknown, path: string): void => {
    if (path === 'solution' && options.solution) return;
    // A solution outside a revealing submit, whatever its values look like.
    if (path === 'solution' && value !== null) leaks.push('solution: outside a revealing submit');
    for (const field of ['feedback', 'explanations', 'rubrics'] as const) {
      if (path === field && allowed[field] !== true) leaks.push(`${field}: outside what the policy shows`);
    }
    if (typeof value === 'string') scan(value, path);
    else if (Array.isArray(value)) {
      for (const [i, item] of value.entries()) walk(item, `${path}[${i}]`);
    } else if (typeof value === 'object' && value !== null) {
      for (const [name, item] of Object.entries(value)) {
        const at = path === '' ? name : `${path}.${name}`;
        // Key shapes: `correct: "<option id>"` (choice) and `correct: true | false` (flag).
        const keyCorrect =
          name === 'correct' && typeof item !== 'number' && !(path === 'result' && typeof item === 'boolean');
        if (KEY_FIELDS.has(name) || keyCorrect) leaks.push(`${at}: key field`);
        scan(name, at);
        walk(item, at);
      }
    }
  };
  walk(data, '');
  return leaks;
}
