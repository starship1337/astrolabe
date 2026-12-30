/**
 * The attempt state machine, without DOM: answers, pages, checks and submission over a Checker.
 * The player renders it; hosts and tests can drive it directly.
 */
import {
  type Answers,
  type AttemptPolicy,
  type AttemptState,
  type Checker,
  CheckerError,
  type CheckResponse,
  type GradeResult,
  helpPolicy,
  isSnapshot,
  type JsonValue,
  MAX_REQUEST_BYTES,
  ProblemCode,
  type ProblemCodeValue,
  type Scratchpads,
  SNAPSHOT_FORMAT,
  type Snapshot,
  type Solution,
  type SubmitRequest,
  type SubmitResponse,
} from '@astl/core';

export interface AttemptPage {
  /** View page id. */
  readonly id: string;
  /** Slots answered on this page, in reading order. */
  readonly slotIds: readonly string[];
  /** Those of them no check grades (a long answer, a drawing): they are sent with the hand-in alone. */
  readonly ungraded?: readonly string[];
}

export interface AttemptControllerOptions {
  readonly policy: AttemptPolicy;
  readonly checker: Checker;
  readonly pages: readonly AttemptPage[];
  /** Restored when it is valid and its `viewHash` is null or equals `viewHash`. */
  readonly snapshot?: Snapshot | null;
  /** What handing the attempt in brought, when it was: it is over from the start. */
  readonly response?: SubmitResponse | null;
  /** Hash of the view the attempt runs on; written into snapshots. */
  readonly viewHash?: string | null;
  /** What is on the scratchpads of the tasks, asked for as the answers are handed in. */
  readonly scratchpads?: () => Scratchpads;
  /** Clock in milliseconds, for deadlines and `savedAt`. Default `Date.now`. */
  readonly now?: () => number;
}

export type AttemptChange =
  | { readonly type: 'state'; readonly state: AttemptState; readonly previous: AttemptState }
  /** Only the slots that changed; `''` = cleared. */
  | { readonly type: 'answers'; readonly answers: Answers }
  | { readonly type: 'page'; readonly index: number; readonly previous: number }
  /** A check of everything or the hand-in; `given`: what a hand-in brought, from the host (`receive`). */
  | {
      readonly type: 'result';
      readonly response: CheckResponse | SubmitResponse;
      readonly given?: true;
    }
  /** A check of one interaction (`checkElement`): its result only, the last whole result stays. */
  | { readonly type: 'element'; readonly id: string; readonly response: CheckResponse }
  /** A check of a Check element's questions (`checkElements`): their result only, the last whole result stays. */
  | { readonly type: 'elements'; readonly ids: readonly string[]; readonly response: CheckResponse }
  /** A check of one view page (`check(page)`): its result only, the last whole result stays. */
  | { readonly type: 'page-check'; readonly id: string; readonly response: CheckResponse }
  | { readonly type: 'reset' };

export type AttemptListener = (change: AttemptChange) => void;

/** A refusal decided locally, shaped like the protocol's problem documents. */
function refusal(code: ProblemCodeValue, status: number, detail?: string): CheckerError {
  return new CheckerError({
    type: `urn:astrolabe:problem:${code}`,
    title: code,
    status,
    code,
    ...(detail === undefined ? {} : { detail }),
  });
}

function asCheckerError(error: unknown): CheckerError {
  if (error instanceof CheckerError) return error;
  return refusal(ProblemCode.internal, 500, error instanceof Error ? error.message : String(error));
}

const jsonBytes = (value: unknown): number => new TextEncoder().encode(JSON.stringify(value)).length;

/**
 * A hand-in with as many scratchpads as fit into the largest request beside the answers, those of the first tasks
 * first: a full page of handwriting on every task must never keep the answers from arriving.
 */
function handIn(answers: Answers, scratchpads: Scratchpads = {}): SubmitRequest {
  // Each takes what it has between its own braces and a comma, but for the last one, which has none after it.
  let room = MAX_REQUEST_BYTES - jsonBytes({ answers, scratchpads: {} }) + 1;
  const kept = Object.entries(scratchpads).filter(([place, value]) => {
    const size = jsonBytes({ [place]: value }) - 1;
    if (size > room) return false;
    room -= size;
    return true;
  });
  return kept.length === 0 ? { answers } : { answers, scratchpads: Object.fromEntries(kept) };
}

export class AttemptController {
  readonly policy: AttemptPolicy;
  readonly pages: readonly AttemptPage[];
  readonly viewHash: string | null;
  /** Whether the snapshot passed in was applied. */
  readonly restored: boolean;
  /** The checker can be swapped at any time (e.g. a host sets it after the view). */
  checker: Checker;
  #now: () => number;
  #state: AttemptState;
  #answers: Record<string, string> = {};
  #page = 0;
  #checks = 0;
  #checksLeft: number | null;
  #result: GradeResult | null = null;
  #solution: Solution | null = null;
  #response: CheckResponse | SubmitResponse | null = null;
  #pendingCheck: Promise<CheckResponse> | null = null;
  #pendingSubmit: Promise<SubmitResponse> | null = null;
  #listeners = new Set<AttemptListener>();
  #slots: ReadonlySet<string>;
  #ungraded: ReadonlySet<string>;
  #scratchpads: (() => Scratchpads) | undefined;

  constructor(options: AttemptControllerOptions) {
    this.policy = options.policy;
    this.checker = options.checker;
    this.pages = options.pages;
    this.viewHash = options.viewHash ?? null;
    this.#now = options.now ?? Date.now;
    this.#scratchpads = options.scratchpads;
    this.#slots = new Set(this.pages.flatMap((p) => p.slotIds));
    this.#ungraded = new Set(this.pages.flatMap((p) => p.ungraded ?? []));
    const snapshot = this.#restorable(options.snapshot ?? null);
    this.restored = snapshot !== null;
    if (snapshot) {
      for (const [id, value] of Object.entries(snapshot.answers)) {
        if (this.#slots.has(id) && value !== '') this.#answers[id] = value;
      }
      this.#page = Math.min(snapshot.page, Math.max(0, this.pages.length - 1));
      this.#checks = snapshot.checks;
    }
    this.#checksLeft =
      this.policy.maxChecks === null ? null : Math.max(0, this.policy.maxChecks - this.#checks);
    const response = options.response ?? null;
    if (response !== null) this.#take(response);
    if (this.policy.mode === 'review') this.#state = 'review';
    else if (snapshot?.submitted || response !== null) this.#state = 'submitted';
    else if (snapshot && (Object.keys(this.#answers).length > 0 || this.#checks > 0)) this.#state = 'active';
    else this.#state = 'ready';
  }

  /** The snapshot when it is valid and belongs to the view (`viewHash` null or equal), else null. */
  static restorable(snapshot: unknown, viewHash: string | null): Snapshot | null {
    if (!isSnapshot(snapshot)) return null;
    return snapshot.viewHash === null || snapshot.viewHash === viewHash ? snapshot : null;
  }

  get state(): AttemptState {
    return this.#state;
  }

  get answers(): Answers {
    return { ...this.#answers };
  }

  /** 0-based index of the current page. */
  get page(): number {
    return this.#page;
  }

  get pageCount(): number {
    return this.pages.length;
  }

  get checks(): number {
    return this.#checks;
  }

  /** null = unlimited. */
  get checksLeft(): number | null {
    return this.#checksLeft;
  }

  /** The last result (practice keeps it while the student goes on). */
  get result(): GradeResult | null {
    return this.#result;
  }

  get solution(): Solution | null {
    return this.#solution;
  }

  /** The last CheckResponse or SubmitResponse. */
  get response(): CheckResponse | SubmitResponse | null {
    return this.#response;
  }

  /** Answers cannot change: review, submitting or submitted. */
  get readOnly(): boolean {
    return this.#state === 'review' || this.#state === 'submitting' || this.#state === 'submitted';
  }

  canCheck(): boolean {
    return (
      this.policy.mode === 'practice' &&
      (this.#state === 'ready' || this.#state === 'active') &&
      this.#checksLeft !== 0
    );
  }

  canSubmit(): boolean {
    return this.policy.mode !== 'review' && (this.#state === 'ready' || this.#state === 'active');
  }

  canGoTo(index: number): boolean {
    if (!Number.isInteger(index) || index < 0 || index >= this.pages.length) return false;
    if (index >= this.#page) return true;
    // Linear attempts never return to earlier pages while answers can still change.
    return this.policy.navigation === 'free' || this.readOnly;
  }

  subscribe(listener: AttemptListener): () => void {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  }

  /** `ready -> active`. Called implicitly by the first answer, check or submit. */
  start(): void {
    if (this.#state === 'ready') this.#setState('active');
  }

  /** Applies a partial update (`''` deletes) and returns the slots that actually changed. Unknown ids are ignored. */
  setAnswers(partial: Answers): Answers {
    if (this.readOnly) return {};
    const changed: Record<string, string> = {};
    for (const [id, value] of Object.entries(partial)) {
      if (!this.#slots.has(id) || (this.#answers[id] ?? '') === value) continue;
      if (value === '') delete this.#answers[id];
      else this.#answers[id] = value;
      changed[id] = value;
    }
    if (Object.keys(changed).length === 0) return changed;
    this.start();
    this.#emit({ type: 'answers', answers: changed });
    return changed;
  }

  goTo(index: number): boolean {
    if (index === this.#page || !this.canGoTo(index)) return false;
    const previous = this.#page;
    this.#page = index;
    this.#emit({ type: 'page', index, previous });
    return true;
  }

  next(): boolean {
    return this.goTo(this.#page + 1);
  }

  previous(): boolean {
    return this.goTo(this.#page - 1);
  }

  /**
   * Practice only. Grades everything (a `result` change), or one view page: then a `page-check` change, and `result`
   * and `response` keep the last whole check, so one page's score never stands for the attempt's. A second call while
   * checking joins the first.
   */
  check(page?: string): Promise<CheckResponse> {
    return this.#check(page);
  }

  /**
   * Practice with `checkScope: 'interaction'` only: grades one interaction (a view element id), counted like any
   * check. The response comes as an `element` change; `result` and `response` keep the last whole check.
   */
  checkElement(id: string): Promise<CheckResponse> {
    return this.#check(undefined, id);
  }

  /**
   * Practice with `checkScope: 'interaction'` only: grades several interactions at once (a Check element's questions,
   * view element ids), as one check. The response comes as an `elements` change; `result` and `response` keep the
   * last whole check.
   */
  checkElements(ids: readonly string[]): Promise<CheckResponse> {
    return this.#check(undefined, undefined, [...ids]);
  }

  #check(page: string | undefined, element?: string, elements?: readonly string[]): Promise<CheckResponse> {
    if (this.#pendingCheck) return this.#pendingCheck;
    const refused = this.#checkRefusal(page, element ?? elements);
    if (refused) return Promise.reject(refused);
    const run = this.#runCheck(page, element, elements).finally(() => {
      this.#pendingCheck = null;
    });
    this.#pendingCheck = run;
    return run;
  }

  /** Final. Waits for a running check first; a second call while submitting joins the first. */
  submit(): Promise<SubmitResponse> {
    if (this.#pendingSubmit) return this.#pendingSubmit;
    if (this.policy.mode === 'review' || this.#state === 'submitted') {
      return Promise.reject(refusal(ProblemCode.attemptClosed, 409));
    }
    const run = this.#runSubmit().finally(() => {
      this.#pendingSubmit = null;
    });
    this.#pendingSubmit = run;
    return run;
  }

  /**
   * What handing the attempt in brought, from the host: kept from another visit, or made again since, with the points a
   * teacher gave. The attempt is over with it; a `result` change with `given` says so, of the same response too.
   */
  receive(response: SubmitResponse): void {
    this.#take(response);
    if (this.policy.mode !== 'review') this.#setState('submitted');
    this.#emit({ type: 'result', response, given: true });
  }

  /** Clears answers and the last result and goes back to the first page. Not after submitting. */
  reset(): boolean {
    if (this.#state !== 'ready' && this.#state !== 'active') return false;
    this.#answers = {};
    this.#result = null;
    this.#solution = null;
    this.#response = null;
    const previous = this.#page;
    this.#page = 0;
    this.#emit({ type: 'reset' });
    if (previous !== 0) this.#emit({ type: 'page', index: 0, previous });
    return true;
  }

  snapshot(ui: Readonly<Record<string, JsonValue>> = {}): Snapshot {
    return {
      format: SNAPSHOT_FORMAT,
      viewHash: this.viewHash,
      answers: this.answers,
      page: this.#page,
      checks: this.#checks,
      submitted: this.#state === 'submitted',
      ui,
      savedAt: new Date(this.#now()).toISOString(),
    };
  }

  /** Slot ids without an answer, on one page or on all of them. */
  emptySlots(page?: number): string[] {
    const pages = page === undefined ? this.pages : this.pages.slice(page, page + 1);
    return pages.flatMap((p) => p.slotIds).filter((id) => (this.#answers[id] ?? '') === '');
  }

  /** Milliseconds to the policy deadline (0 when past it); null without a deadline. */
  timeLeft(): number | null {
    if (this.policy.deadline === null) return null;
    return Math.max(0, Date.parse(this.policy.deadline) - this.#now());
  }

  #checkRefusal(
    page: string | undefined,
    element: string | readonly string[] | undefined,
  ): CheckerError | null {
    if (this.policy.mode !== 'practice') return refusal(ProblemCode.checkNotAllowed, 403);
    if (Array.isArray(element) && element.length === 0) return refusal(ProblemCode.notFound, 404);
    if (element !== undefined && helpPolicy(this.policy).checkScope !== 'interaction') {
      return refusal(ProblemCode.checkNotAllowed, 403);
    }
    if (this.#state === 'submitting' || this.#state === 'submitted' || this.#state === 'review') {
      return refusal(ProblemCode.attemptClosed, 409);
    }
    if (this.#checksLeft === 0) return refusal(ProblemCode.checksExhausted, 403);
    if (page !== undefined && !this.pages.some((p) => p.id === page))
      return refusal(ProblemCode.notFound, 404);
    return null;
  }

  async #runCheck(
    page: string | undefined,
    element: string | undefined,
    elements: readonly string[] | undefined,
  ): Promise<CheckResponse> {
    this.start();
    this.#setState('checking');
    try {
      const graded = Object.entries(this.#answers).filter(([id]) => !this.#ungraded.has(id));
      const answers = Object.fromEntries(graded);
      const scope =
        page !== undefined
          ? { page }
          : element !== undefined
            ? { element }
            : elements !== undefined
              ? { elements }
              : {};
      const response = await this.checker.check({ answers, ...scope });
      this.#checks++;
      this.#checksLeft =
        response.checksLeft ??
        (this.policy.maxChecks === null ? null : Math.max(0, this.policy.maxChecks - this.#checks));
      if (element === undefined && elements === undefined && page === undefined) {
        this.#result = response.result;
        this.#response = response;
      }
      this.#setState('active');
      this.#emit(
        element !== undefined
          ? { type: 'element', id: element, response }
          : elements !== undefined
            ? { type: 'elements', ids: elements, response }
            : page !== undefined
              ? { type: 'page-check', id: page, response }
              : { type: 'result', response },
      );
      return response;
    } catch (error) {
      const problem = asCheckerError(error);
      if (problem.problem.code === ProblemCode.checksExhausted) this.#checksLeft = 0;
      this.#setState(problem.problem.code === ProblemCode.attemptClosed ? 'submitted' : 'active');
      throw problem;
    }
  }

  async #runSubmit(): Promise<SubmitResponse> {
    if (this.#pendingCheck) await this.#pendingCheck.catch(() => undefined);
    if (this.#state === 'submitted') throw refusal(ProblemCode.attemptClosed, 409);
    this.start();
    this.#setState('submitting');
    try {
      const response = await this.checker.submit(handIn(this.answers, this.#scratchpads?.()));
      this.#take(response);
      this.#setState('submitted');
      this.#emit({ type: 'result', response });
      return response;
    } catch (error) {
      const problem = asCheckerError(error);
      this.#setState(problem.problem.code === ProblemCode.attemptClosed ? 'submitted' : 'active');
      throw problem;
    }
  }

  #take(response: SubmitResponse): void {
    this.#response = response;
    this.#result = response.result;
    this.#solution = response.solution;
  }

  #restorable(snapshot: Snapshot | null): Snapshot | null {
    return AttemptController.restorable(snapshot, this.viewHash);
  }

  #setState(state: AttemptState): void {
    const previous = this.#state;
    if (state === previous) return;
    this.#state = state;
    this.#emit({ type: 'state', state, previous });
  }

  #emit(change: AttemptChange): void {
    for (const listener of [...this.#listeners]) listener(change);
  }
}
