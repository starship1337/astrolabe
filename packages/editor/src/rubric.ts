/**
 * The rubric of one open answer, read from and written to its source HTML: the criteria in order, the model answer and
 * the grader's note, in its `<astl-rubric>`. Writing puts one rubric after the question's other children, on lines of
 * its own when those are, with what the criteria add up to; it leaves everything else byte-identical, and a rubric with
 * nothing in it goes. A model answer and a note are text, as the engine reads them (`unindented`).
 *
 * `setRubric` does it in an editor for a host's own tool, with the texts as a brief has them.
 */
import {
  CRITERION_TAG,
  DOC_TAG,
  type EditorAdapter,
  EngineIssue,
  GRADER_NOTE_TAG,
  isSourceId,
  LATEX_TAG,
  MODEL_ANSWER_TAG,
  RUBRIC_TAG,
  SCORING_ATTRIBUTES,
  STYLE_TAG,
  textContent,
  unindented,
} from '@astl/core';
import { readWriting } from '@astl/core/writing';
import { parseHtml } from '@astl/engine';
import type { Authoring } from './authoring.js';
import { contentOf, replaceChildren } from './edit.js';
import { attributeValue, elementTree, escapeAttribute, escapeText, freshId, usedIds } from './scan.js';

export interface RubricCriterion {
  /** Its `id` as written; null when it has none (writing gives it a new one, as it does to one that is taken). */
  readonly id: string | null;
  /** Its content as written. */
  readonly html: string;
  /** Its `points` as written; null when it has none (1). */
  readonly points: string | null;
}

export interface RubricValue {
  readonly criteria: readonly RubricCriterion[];
  /** An answer as the question's slot keeps it; '' for none. */
  readonly modelAnswer: string;
  /** Plain text; '' for none. */
  readonly graderNote: string;
}

const RUBRIC: ReadonlySet<string> = new Set([RUBRIC_TAG]);

const { min = 0, max = Number.MAX_SAFE_INTEGER } =
  SCORING_ATTRIBUTES.find(({ name }) => name === 'points') ?? {};

/** The least and the most points a criterion may be worth. */
export const CRITERION_POINTS: { readonly min: number; readonly max: number } = { min, max };

/** Whether the first element in `html` has a rubric, one it takes or not. */
export function hasRubric(html: string): boolean {
  return elementTree(html)[0]?.children.some((child) => child.name === RUBRIC_TAG) ?? false;
}

/** The rubric of the first element in `html`. What a second one says counts with the first: writing leaves one. */
export function readRubric(html: string): RubricValue {
  const criteria: RubricCriterion[] = [];
  let modelAnswer = '';
  let graderNote = '';
  const text = (content: string): string => unindented(parseHtml(content).map(textContent).join(''));
  for (const rubric of elementTree(html)[0]?.children ?? []) {
    if (rubric.name !== RUBRIC_TAG) continue;
    for (const child of rubric.children) {
      const content = contentOf(html, child);
      if (child.name === CRITERION_TAG) {
        const id = attributeValue(child.startTag, 'id');
        criteria.push({ id, html: content, points: attributeValue(child.startTag, 'points') });
      } else if (child.name === MODEL_ANSWER_TAG) modelAnswer ||= text(content);
      else if (child.name === GRADER_NOTE_TAG) graderNote ||= text(content);
    }
  }
  return { criteria, modelAnswer, graderNote };
}

/** What the criteria add up to, as the engine counts them; null while the points of one are none it takes. */
export function rubricPoints(criteria: readonly RubricCriterion[]): number | null {
  const points = criteria.map((criterion) => Number(criterion.points ?? 1));
  if (!points.every((n) => n >= min && n <= max)) return null;
  return Math.round(points.reduce((sum, n) => sum + n, 0) * 1e6) / 1e6;
}

/** Replaces the rubric of the first element in `html` with `rubric`, after its other children. */
export function writeRubric(html: string, rubric: RubricValue): string {
  const used = usedIds(replaceChildren(html, RUBRIC, () => []));
  const own = rubric.criteria.map(({ id }) => {
    if (id === null || !isSourceId(id) || used.has(id)) return null;
    used.add(id);
    return id;
  });
  const ids = own.map((id) => {
    const given = id ?? freshId('criterion', used);
    used.add(given);
    return given;
  });
  return replaceChildren(html, RUBRIC, (separator) => rubricSource(rubric, ids, separator));
}

function rubricSource(rubric: RubricValue, ids: readonly string[], separator: string): string[] {
  const { criteria, modelAnswer, graderNote } = rubric;
  // Its parts each on a line one step in, when the question's children are on lines of their own.
  const line = /\n[^\n]*$/.exec(separator)?.[0] ?? '';
  const inner = line === '' ? '' : `${line}  `;
  const points = (value: string | null): string =>
    value === null ? '' : ` points="${escapeAttribute(value)}"`;
  // Several lines of text keep their own indents only when each has a line of the source.
  const text = (tag: string, value: string): string[] => {
    const lines = unindented(`\n${value}`).split('\n');
    const indent = inner === '' ? '\n' : `${inner}  `;
    const written =
      lines.length === 1
        ? escapeText(lines[0] ?? '')
        : `${lines.map((one) => (one === '' ? '\n' : indent + escapeText(one))).join('')}${inner}`;
    return written === '' ? [] : [`<${tag}>${written}</${tag}>`];
  };
  const parts = [
    ...criteria.map(
      (criterion, i) =>
        `<${CRITERION_TAG} id="${ids[i]}"${points(criterion.points)}>${criterion.html}</${CRITERION_TAG}>`,
    ),
    ...text(MODEL_ANSWER_TAG, modelAnswer),
    ...text(GRADER_NOTE_TAG, graderNote),
  ];
  if (parts.length === 0) return [];
  const sum = criteria.length === 0 ? null : rubricPoints(criteria);
  const start = `<${RUBRIC_TAG}${points(sum === null ? null : String(sum))}>`;
  return [`${start}${parts.map((part) => inner + part).join('')}${line}</${RUBRIC_TAG}>`];
}

/** What `setRubric` writes. A part left out stays as it is in the question. */
export interface RubricChange {
  /** An answer as the question's slot keeps it: text, or a drawing; '' for none. */
  readonly modelAnswer?: string;
  /** What the points are for, in place of the criteria there are: each a line with the signs of formatted answers. */
  readonly criteria?: readonly { readonly text: string; readonly points: number }[];
  /** Plain text for whoever grades; '' for none. */
  readonly graderNote?: string;
}

const MARKS = [
  ['underline', 'u'],
  ['italic', 'em'],
  ['bold', 'strong'],
] as const;

/** A text with the signs of formatted answers as a criterion holds it: in one line, a formula as `<astl-latex>`. */
const criterionHtml = (text: string): string =>
  readWriting(text)
    .map(({ parts }) =>
      parts
        .map((part) =>
          'latex' in part
            ? `<${LATEX_TAG}>${escapeText(part.latex)}</${LATEX_TAG}>`
            : MARKS.reduce(
                (inner, [mark, tag]) => (part[mark] ? `<${tag}>${inner}</${tag}>` : inner),
                escapeText(part.text),
              ),
        )
        .join(''),
    )
    .join(' ');

/**
 * Writes a model answer, criteria or a note for the grader into the open question `element`, as its form in the
 * inspector does, for a host's own tool that proposes them (the inspector's slot `rubric`): the texts are as a brief has
 * them (`openBrief`). Returns the question's source HTML, or null when the document has no such element any more.
 */
export function setRubric(adapter: EditorAdapter, element: string, change: RubricChange): string | null {
  const html = adapter.getElement(element);
  if (html === null) return null;
  const { criteria, modelAnswer, graderNote } = readRubric(html);
  const next = writeRubric(html, {
    criteria:
      change.criteria?.map(({ text, points }) => ({
        id: null,
        html: criterionHtml(text),
        points: String(points),
      })) ?? criteria,
    modelAnswer: change.modelAnswer ?? modelAnswer,
    graderNote: change.graderNote ?? graderNote,
  });
  if (next !== html) adapter.replaceElement(element, next);
  return next;
}

/** One question out of its document, for the student's own tool and for what the engine says of it. */
export interface QuestionAlone {
  /** The document around it, with its named styles, and the question without its rubric. */
  readonly source: string;
  /** The language of its content. */
  readonly lang: string;
  /** Whether it takes a rubric here: a question of another type takes none, and neither does a worked example. */
  readonly takes: boolean;
  /** The kind of its answers (`SlotKind`), or null while errors in the question keep the engine from saying. */
  readonly kind: string | null;
}

/** A rubric that no question takes, so that the engine says of one why not: no answer of any kind has an element. */
const PROBE = `<${RUBRIC_TAG}><${MODEL_ANSWER_TAG}><b></b></${MODEL_ANSWER_TAG}></${RUBRIC_TAG}>`;

/** The question `html` of the document `source`, alone. */
export function questionAlone(
  authoring: Pick<Authoring, 'descriptor' | 'validate'>,
  source: string,
  html: string,
): QuestionAlone {
  const doc = elementTree(source).find(({ name }) => name === DOC_TAG);
  const styles = doc?.children.filter(({ name, endTag }) => name === STYLE_TAG && endTag !== null) ?? [];
  const head = doc === undefined ? [`<${DOC_TAG} lang="en">`] : [doc.startTag, ...styles];
  const start = head.map((part) => (typeof part === 'string' ? part : source.slice(part.start, part.end)));
  const inline = authoring.descriptor(elementTree(html)[0]?.name ?? '')?.manifest.display === 'inline';
  const alone = (rubric: readonly string[]): string => {
    const question = replaceChildren(html, RUBRIC, () => rubric);
    return `${start.join('')}${inline ? `<p>${question}</p>` : question}</${DOC_TAG}>`;
  };
  const { issues } = authoring.validate(alone([PROBE]));
  const kind = issues.find(({ code }) => code === EngineIssue.MODEL_ANSWER_INVALID)?.params.kind;
  return {
    source: alone([]),
    lang: (doc === undefined ? null : attributeValue(doc.startTag, 'lang')) ?? '',
    takes: !issues.some(({ code }) => code === EngineIssue.RUBRIC_NOT_OPEN),
    kind: typeof kind === 'string' ? kind : null,
  };
}
