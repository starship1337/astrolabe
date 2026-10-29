/**
 * Attempt storage for the grading handler. The handler only needs three operations, so any database can back it;
 * `createMemoryAttemptStore` is the reference implementation for examples, tests and single-process servers.
 */
import {
  type AnswerKey,
  type Answers,
  type AttemptPolicy,
  isAnswerKey,
  isAttemptPolicy,
  type SubmitResponse,
} from '@astrolabe/core';

/** One attempt as the grading handler sees it. The key never leaves the server. */
export interface AttemptRecord {
  readonly id: string;
  readonly key: AnswerKey;
  readonly policy: AttemptPolicy;
  /** Checks counted so far. */
  readonly checksUsed: number;
  readonly submitted: boolean;
  /** ISO 8601. */
  readonly createdAt: string;
}

/**
 * What a submit stores: the final answers and the response the student got (re-grade the answers to release more
 * later). The answers are those within their slot kind's length limit, open answers (for the teacher) included:
 * `Metadata.open` lists their slot ids.
 */
export interface Submission {
  readonly answers: Answers;
  readonly response: SubmitResponse;
}

/**
 * Storage the grading handler needs. Both writes must be atomic per attempt (for example `UPDATE ... RETURNING` or a
 * conditional update), so parallel requests can neither exceed `maxChecks` nor submit twice.
 */
export interface AttemptStore {
  /** null for an unknown attempt. */
  get(id: string): Promise<AttemptRecord | null>;
  /** Counts one check; resolves to the record after counting, or null for an unknown attempt. */
  recordCheck(id: string): Promise<AttemptRecord | null>;
  /** Closes the attempt with its submission; resolves false when it was already submitted (or is unknown). */
  recordSubmit(id: string, submission: Submission): Promise<boolean>;
}

export interface NewAttempt {
  readonly key: AnswerKey;
  readonly policy: AttemptPolicy;
}

export interface MemoryAttemptStore extends AttemptStore {
  /** Starts an attempt with a random id. Throws a TypeError for an invalid key or policy. */
  create(attempt: NewAttempt): Promise<AttemptRecord>;
  /** The stored submission of an attempt, or null. */
  submission(id: string): Promise<Submission | null>;
}

interface Entry {
  record: AttemptRecord;
  submission: Submission | null;
}

/** An AttemptStore in a Map: fine for one process; attempts are lost on restart. */
export function createMemoryAttemptStore(): MemoryAttemptStore {
  const entries = new Map<string, Entry>();
  return {
    async create({ key, policy }) {
      if (!isAnswerKey(key)) throw new TypeError('createMemoryAttemptStore: invalid answer key');
      if (!isAttemptPolicy(policy)) throw new TypeError('createMemoryAttemptStore: invalid attempt policy');
      const record: AttemptRecord = {
        id: crypto.randomUUID(),
        key,
        policy,
        checksUsed: 0,
        submitted: false,
        createdAt: new Date().toISOString(),
      };
      entries.set(record.id, { record, submission: null });
      return record;
    },
    async get(id) {
      return entries.get(id)?.record ?? null;
    },
    async recordCheck(id) {
      const entry = entries.get(id);
      if (entry === undefined) return null;
      entry.record = { ...entry.record, checksUsed: entry.record.checksUsed + 1 };
      return entry.record;
    },
    async recordSubmit(id, submission) {
      const entry = entries.get(id);
      if (entry === undefined || entry.record.submitted) return false;
      entry.record = { ...entry.record, submitted: true };
      entry.submission = submission;
      return true;
    },
    async submission(id) {
      return entries.get(id)?.submission ?? null;
    },
  };
}
