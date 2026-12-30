/**
 * Points a teacher gives the open answers (`GradeResult.openPoints`), in a module of its own: it comes with the first
 * result that has some; without it (or when its chunk fails) a result reads as if there were none.
 *
 * In the result: what was given, beside the counts of the rest, and how many points wait. Under each such answer, right
 * after its element, a line says that it waits and what it is worth, then what it was given: the part `teacher-points`,
 * with `teacher-points-waiting` or `teacher-points-given`. It is no verdict and looks like none: no colour, edge or icon
 * of right and wrong.
 *
 * What a checker sends is read as hostile, like a view: points that are none are left out.
 */
import {
  createI18n,
  directionOf,
  type GradeResult,
  type MessageCatalog,
  type OpenScore,
  type PlayerElementApi,
  roundScore,
  type Translate,
} from '@astl/core';
import { css, html, nothing, render, svg, type TemplateResult } from 'lit';
import type { AttemptController } from '../attempt/controller.js';
import en from '../messages/teacher-points/en.json' with { type: 'json' };
import pl from '../messages/teacher-points/pl.json' with { type: 'json' };
import { PLAYER_NAMESPACE, playerMessages } from '../messages.js';
import { runtime } from '../runtime.js';
import { place } from './place.js';

/** The strings of these points in the player namespace: in this module, so an exercise without any never loads them. */
export const teacherPointsMessages: readonly MessageCatalog[] = [
  { namespace: PLAYER_NAMESPACE, locale: 'en', messages: en },
  { namespace: PLAYER_NAMESPACE, locale: 'pl', messages: pl },
];

/** What the player gives the module: the mounted attempt. */
export interface TeacherPointsHost {
  readonly controller: AttemptController;
  readonly mounted: readonly { readonly element: HTMLElement & PlayerElementApi }[];
  /** The UI locale. */
  readonly locale: string;
  /** The player's shadow root, for the module's stylesheet. */
  readonly root: Node;
}

export interface TeacherPoints {
  /** What a result says of the points a teacher gives; null where it has none. */
  told(result: GradeResult | null): Told | null;
  /** Removes what it drew and stops listening. */
  destroy(): void;
}

interface Told {
  /** The slots that stand for the open answers with points. */
  readonly slots: ReadonlySet<string>;
  /** What was given, for the list of counts. */
  readonly given: TemplateResult | typeof nothing;
  /** The line of the points that wait. */
  readonly waiting: TemplateResult | typeof nothing;
  /** Both, to be said; empty when there is nothing to say. */
  readonly text: string;
}

type State = 'waiting' | 'given';

/** Drawn, not verdict glyphs: a clock while they wait, and a person who gave them. */
const ICONS: Readonly<Record<State, TemplateResult>> = {
  waiting: svg`<circle cx="10" cy="10" r="7"></circle><path d="M10 6v4.25l2.75 1.75"></path>`,
  given: svg`<circle cx="10" cy="6.25" r="3.25"></circle><path d="M3.75 17c.4-3.4 2.8-5 6.25-5s5.85 1.6 6.25 5"></path>`,
};
const icon = (state: State): TemplateResult =>
  html`<svg class="teacher-icon" viewBox="0 0 20 20" aria-hidden="true" focusable="false">${ICONS[state]}</svg>`;

const isPoints = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0;

/** The open answers of a result whose points can be shown, by slot. */
function scoresOf(result: GradeResult | null): ReadonlyMap<string, OpenScore> {
  const slots: unknown = result?.openPoints?.slots;
  const entries = typeof slots === 'object' && slots !== null ? Object.entries(slots) : [];
  return new Map(
    entries.filter(
      ([, points]) => isPoints(points?.max) && (points.score === null || isPoints(points.score)),
    ),
  );
}

/** Draws the points a teacher gives under the open answers of a mounted view, and keeps them in step with its result. */
export function mountTeacherPoints({ controller, mounted, locale, root }: TeacherPointsHost): TeacherPoints {
  const t: Translate = createI18n({
    catalogs: [...playerMessages, ...teacherPointsMessages, ...runtime.catalogs],
  }).translator(locale, PLAYER_NAMESPACE);
  const { styleSheet } = teacherPointsStyles;
  if (styleSheet && root instanceof ShadowRoot && !root.adoptedStyleSheets.includes(styleSheet)) {
    root.adoptedStyleSheets = [...root.adoptedStyleSheets, styleSheet];
  }

  /** Points given, in words, as the player's own score has them: "Od nauczyciela: 1 z 2 punktów". */
  const inWords = (key: string, score: number, max: number): string =>
    t(key, { score: t('result.score', { score: roundScore(score), max: roundScore(max) }) });

  const told = (result: GradeResult | null): Told | null => {
    const scores = scoresOf(result);
    if (scores.size === 0) return null;
    const waits: unknown = result?.openPoints?.waiting;
    let score = 0;
    let max = 0;
    for (const open of scores.values()) {
      if (open.score === null) continue;
      score += open.score;
      max += open.max;
    }
    const given = max === 0 ? '' : inWords('points.given', score, max);
    const waiting = isPoints(waits) && waits > 0 ? t('points.waiting', { points: roundScore(waits) }) : '';
    return {
      slots: new Set(scores.keys()),
      given:
        given === '' ? nothing : html`<li class="teacher-given">${icon('given')}<span>${given}</span></li>`,
      waiting:
        waiting === ''
          ? nothing
          : html`<p class="teacher teacher-waiting">${icon('waiting')}<span>${waiting}</span></p>`,
      text: [given && `${given}.`, waiting].filter(Boolean).join(' '),
    };
  };

  const rows: HTMLElement[] = [];
  const clear = (): void => {
    for (const row of rows.splice(0)) row.remove();
  };
  const draw = (): void => {
    clear();
    const scores = scoresOf(controller.result);
    for (const { element } of mounted) {
      const open = element.slotIds.map((id) => scores.get(id)).find((points) => points !== undefined);
      if (open === undefined) continue;
      const state: State = open.score === null ? 'waiting' : 'given';
      const row = document.createElement('div');
      row.className = 'astl-teacher-points';
      row.lang = locale;
      row.dir = directionOf(locale);
      const text =
        open.score === null
          ? t('points.answer.waiting', { points: roundScore(open.max) })
          : inWords('points.answer.given', open.score, open.max);
      render(
        html`<p part=${`teacher-points teacher-points-${state}`}>${icon(state)}<span>${text}</span></p>`,
        row,
      );
      element.after(row);
      place(row, element);
      rows.push(row);
    }
  };
  const unsubscribe = controller.subscribe((change) => {
    if (change.type === 'result') draw();
  });
  draw();

  return {
    told,
    destroy() {
      unsubscribe();
      clear();
    },
  };
}

// The line under an answer is as wide as its words, close to the answer (half the room a block leaves under itself),
// with the edge of a card: a verdict's edges are its own. Its padding gives way in a narrow room, where large text needs
// the width for its longest word. In the result the icons have the size and the room of the verdicts' beside them.
const teacherPointsStyles = css`
  .canvas .astl-teacher-points {
    margin-block: calc(-1 * var(--astl-space-3)) var(--astl-space-5);
  }
  .canvas .astl-teacher-points > p {
    display: flex;
    box-sizing: border-box;
    inline-size: fit-content;
    max-inline-size: 100%;
    margin: 0;
    padding-block: var(--astl-space-1);
    padding-inline: min(var(--astl-space-3), 5%) min(var(--astl-space-4), 5%);
    border: var(--astl-outline-width) solid var(--astl-line);
    border-radius: 1.25rem;
    background: var(--astl-surface-raised);
    color: var(--astl-ink);
    font-size: var(--astl-size-ui);
    font-weight: 600;
    line-height: 1.4;
    text-align: start;
    text-wrap: balance;
  }
  .teacher-given,
  .teacher-waiting {
    display: flex;
    text-wrap: balance;
  }
  .teacher-given {
    font-weight: 600;
  }
  .teacher-icon {
    flex: none;
    inline-size: 1.1em;
    block-size: 1lh;
    margin-inline-end: var(--astl-space-1);
    fill: none;
    stroke: var(--astl-accent);
    stroke-width: 1.8;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .astl-teacher-points .teacher-icon {
    inline-size: 1.25em;
    margin-inline-end: var(--astl-space-2);
  }
`;
