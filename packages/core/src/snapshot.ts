/**
 * Snapshot: everything needed to restore an attempt in the player after a reload. Hosts store it
 * (localStorage, server draft); the player emits it and accepts it back.
 */
import { type Answers, isAnswers, type Scratchpads } from './answers.js';
import type { JsonValue } from './json.js';

export const SNAPSHOT_FORMAT = 1;

export interface Snapshot {
  readonly format: typeof SNAPSHOT_FORMAT;
  /** View the snapshot was taken on. A player ignores snapshots of another view. */
  readonly viewHash: string | null;
  readonly answers: Answers;
  /** 0-based page index. */
  readonly page: number;
  readonly checks: number;
  readonly submitted: boolean;
  /**
   * Non-answer UI state per element id (e.g. a flashcard index); under `astl:rubrics`, the criteria the student ticked
   * while comparing open answers, by element id.
   */
  readonly ui: Readonly<Record<string, JsonValue>>;
  /**
   * What is on the one scratchpad of an exercise without numbered tasks, as a drawing (`@astl/core/drawing`): never an
   * answer, and never handed in. Absent while it is empty.
   */
  readonly scratchpad?: string;
  /** What is on the scratchpads of its numbered tasks, those with something on them. Absent while all are empty. */
  readonly scratchpads?: Scratchpads;
  /**
   * The seed of the order the student saw (options, cards, rows): the attempt that goes on with the snapshot shows the
   * same one, whatever seed its own policy has. Absent in a snapshot that says nothing of it: the policy's then.
   */
  readonly seed?: string | null;
  /** ISO 8601. */
  readonly savedAt: string;
}

export function isSnapshot(value: unknown): value is Snapshot {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Partial<Snapshot>;
  return (
    v.format === SNAPSHOT_FORMAT &&
    (v.viewHash === null || typeof v.viewHash === 'string') &&
    isAnswers(v.answers) &&
    Number.isInteger(v.page) &&
    (v.page ?? -1) >= 0 &&
    Number.isInteger(v.checks) &&
    typeof v.submitted === 'boolean' &&
    typeof v.ui === 'object' &&
    v.ui !== null &&
    (v.scratchpad === undefined || typeof v.scratchpad === 'string') &&
    (v.scratchpads === undefined || isAnswers(v.scratchpads)) &&
    (v.seed === undefined || v.seed === null || typeof v.seed === 'string') &&
    typeof v.savedAt === 'string'
  );
}
