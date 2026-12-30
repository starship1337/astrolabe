import type { ComponentManifest, MessageCatalog } from '@astl/core';
import type { ElementRegistration, FileKind } from '@astl/player';
import {
  type CSSResultGroup,
  css,
  html,
  nothing,
  type PropertyDeclarations,
  type PropertyValues,
  svg,
  type TemplateResult,
} from 'lit';
import { ifDefined } from 'lit/directives/if-defined.js';
import { blockStyles } from '../block-styles.js';
import { FILE_ICONS, FileAnswerElement, type FileFacts, fileAnswerStyles, sizeText } from '../file-answer.js';
import { WidthWatch } from '../width-watch.js';
import { recordingManifest } from './manifest.js';
import { BYTES_A_SECOND, canRecord, noMicrophone, type Recording, record } from './microphone.js';
import { LEVEL_STEP, openSound, Playback, type Sound } from './sound.js';
import { recordingUiMessages } from './ui-messages.js';
import { LINE_STEP, LINE_WIDTH, WAVE_HEIGHT, type Wave, waveOf } from './wave.js';

/** What a second of a chosen file takes at most, in bytes: a WAV file as computers write them, in stereo. */
const WAV_BYTES_A_SECOND = 200_000;

/** How often the time and the wave are drawn while a recording is made or played, in milliseconds. */
const TICK = LEVEL_STEP * 1000;

/** Below this nobody would hear anything (`loudness`). */
const SILENCE = 0.1;

/** What goes on: the microphone is asked for, it records, or a chosen file is opened. */
type Stage = 'asking' | 'recording' | { readonly opening: string };

/** Where a take comes from: the student stopped, the time was up, or it is a file they chose. */
type Source = 'student' | 'limit' | 'chosen';

const icon = (shape: TemplateResult, look = 'icon'): TemplateResult =>
  html`<svg class=${look} viewBox="0 0 20 20" aria-hidden="true" focusable="false">${shape}</svg>`;

const ICONS = {
  record: icon(
    svg`<path d="M10 2.8a2.6 2.6 0 0 1 2.6 2.6v4.4a2.6 2.6 0 0 1-5.2 0V5.4A2.6 2.6 0 0 1 10 2.8zM4.8 9.6a5.2 5.2 0 0 0 10.4 0M10 14.8v2.6M7.2 17.4h5.6"/>`,
  ),
  end: icon(svg`<path d="M5.5 5.5h9v9h-9z"/>`),
  keep: icon(svg`<path d="M4 10.5l4 4 8-9"/>`),
  play: icon(svg`<path d="M6.5 4l9 6-9 6z"/>`, 'icon filled'),
  pause: icon(svg`<path d="M7 4.5v11M13 4.5v11"/>`),
};

/** A time as players show it: 1:07. */
const clock = (seconds: number): string =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds) % 60).padStart(2, '0')}`;

/** The question that records or plays. */
let active: RecordingElement | null = null;

/**
 * `<astl-recording>`: buttons that record and that choose a file; while it records, the time, how loud it is and a button
 * that stops; then the take, to listen to, which is kept, recorded again or removed; once kept it is sent like any file
 * (`FileAnswerElement`), and can be listened to for good. One question at a time records or plays, and none that nobody
 * sees. One slot, the element id: no verdict and no solution.
 */
export class RecordingElement extends FileAnswerElement {
  static override manifest: ComponentManifest = recordingManifest;
  static override messages: readonly MessageCatalog[] = recordingUiMessages;

  static override properties: PropertyDeclarations = {
    stage: { state: true },
    take: { state: true },
    sound: { state: true },
    lines: { state: true },
  };

  static override styles: CSSResultGroup = [
    // What to do next, as the player's own primary buttons look.
    css`
      button.primary {
        border-color: var(--astl-accent);
        background: var(--astl-accent);
        color: var(--astl-on-accent);
      }
      button.primary:hover {
        background: var(--astl-accent);
        text-decoration: underline;
      }
      .icon.filled {
        fill: currentColor;
      }
      .play {
        inline-size: 3rem;
        block-size: 3rem;
        padding: 0;
        border-radius: 50%;
      }
    `,
    css`
      .line {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: var(--astl-space-2) 0.875rem;
      }
      .line + .row {
        margin-block-start: 0.875rem;
      }
      .now {
        column-gap: 0.625rem;
        font-weight: 600;
      }
      .dot {
        box-sizing: border-box;
        flex: none;
        inline-size: 0.75rem;
        block-size: 0.75rem;
        border: 2px solid var(--astl-outline);
        border-radius: 50%;
      }
      .dot.on {
        border-color: var(--astl-danger);
        background: var(--astl-danger);
      }
      .time {
        margin-inline-start: auto;
        color: var(--astl-ink-muted);
        font-weight: 400;
        font-variant-numeric: tabular-nums;
        white-space: nowrap;
      }
      .time strong {
        color: var(--astl-ink);
        font-weight: 600;
      }
      @media (forced-colors: active) {
        button.primary,
        .dot {
          forced-color-adjust: none;
        }
      }
    `,
    // The drawing of a sound: thick lines for what was heard, thin ones for what comes; while it records, dots for the
    // time that is left. The question whether the page may use the microphone stands in its place, once it takes a while.
    css`
      .wave {
        flex: 1 1 7.5rem;
        min-inline-size: 0;
      }
      .wave svg {
        display: block;
        inline-size: 100%;
        block-size: ${WAVE_HEIGHT}px;
      }
      .wave path {
        fill: none;
        stroke: var(--astl-accent);
        stroke-width: ${LINE_WIDTH};
        stroke-linecap: round;
      }
      .wave .ahead {
        stroke: var(--astl-outline);
        stroke-width: 1.5;
      }
      .live {
        display: grid;
        align-items: center;
        min-block-size: ${WAVE_HEIGHT}px;
        margin-block: 0.625rem 0.875rem;
      }
      .live .ahead {
        stroke: var(--astl-line);
        stroke-width: ${LINE_WIDTH};
      }
      @keyframes astl-late {
        from {
          opacity: 0;
        }
      }
      .live p {
        color: var(--astl-ink-muted);
        animation: astl-late var(--astl-duration-fast) 0.6s backwards;
      }
    `,
    fileAnswerStyles,
    blockStyles,
  ];

  declare protected stage: Stage | null;
  /** The recording made or chosen last, until it is kept. */
  declare protected take: File | null;
  /** The take, or else the attached file, as it is heard; null until it is opened, and where the browser cannot play it. */
  declare protected sound: Sound | null;
  /** How many lines the drawing of a sound has room for; 0 until measured. */
  declare protected lines: number;

  /** Counts what the student starts: what ends after something else was started comes to nothing. */
  #turn = 0;
  #recording: Recording | null = null;
  #limit: ReturnType<typeof setTimeout> | undefined;
  #ticking: ReturnType<typeof setInterval> | undefined;
  #playback: Playback | null = null;
  /** Where the sound stands while it does not play, in seconds. */
  #at = 0;
  /** The file of `sound`. */
  #soundOf: Blob | null = null;
  /** There was no microphone when it was asked for last. */
  #deaf = false;
  /** What the player knows of `#unkept`. */
  #told = false;
  readonly #width = new WidthWatch((width) => {
    this.lines = Math.floor((width + LINE_STEP - LINE_WIDTH) / LINE_STEP);
  });

  constructor() {
    super();
    this.stage = null;
    this.take = null;
    this.sound = null;
    this.lines = 0;
  }

  protected override get asked(): readonly FileKind[] {
    return ['audio'];
  }

  protected override get types(): readonly string[] {
    return ['audio/*'];
  }

  /** The longest recording, in seconds: the question's own, or what fits in the largest file the host takes. */
  get #longest(): number {
    const own = this.numberAttribute('max') ?? 0;
    const { maxBytes } = this.context.fileStore ?? {};
    return maxBytes === undefined ? own : Math.min(own, Math.floor(maxBytes / BYTES_A_SECOND));
  }

  /** The student makes a recording, or has one they have not kept. */
  get #unkept(): boolean {
    return this.stage !== null || (this.take !== null && this.take !== this.content);
  }

  override get pending(): 'sending' | 'unkept' | null {
    return super.pending ?? (this.#unkept && !this.disabled ? 'unkept' : null);
  }

  override connectedCallback(): void {
    super.connectedCallback();
    if (this.hasUpdated) this.#watchWidth();
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.#width.stop();
  }

  protected override quit(): void {
    super.quit();
    this.#begin(null);
    this.#pause();
    this.take = null;
    if (active === this) active = null;
  }

  protected override willUpdate(changed: PropertyValues): void {
    super.willUpdate(changed);
    if (changed.has('disabled')) this.#lock();
    // It is the answer now.
    if (this.take === this.content) this.take = null;
    const shown = this.take ?? this.content;
    if (shown !== this.#soundOf) this.#show(shown, null);
  }

  protected override updated(changed: PropertyValues): void {
    super.updated(changed);
    this.#watchWidth();
    const moves = this.#recording !== null || this.#playback !== null;
    if (moves) this.#ticking ??= setInterval(this.#tick, TICK);
    else {
      clearInterval(this.#ticking);
      this.#ticking = undefined;
    }
    if (this.#unkept === this.#told) return;
    this.#told = this.#unkept;
    this.emitChange({});
  }

  #watchWidth(): void {
    this.#width.watch(this.renderRoot.querySelector('.astl-width-mark'));
  }

  readonly #tick = (): void => {
    this.#recording?.listen();
    // The page was turned.
    if (!this.checkVisibility()) this.#hush();
    this.requestUpdate();
  };

  /** Handed in: what was not kept is no part of it. The take is there again when handing in fails. */
  #lock(): void {
    if (this.disabled) {
      this.#hush();
      if (this.#unkept) this.problem ??= { words: this.t('ui.unkept') };
    } else if (this.take !== null) this.problem = null;
  }

  /** Records and plays no longer. What was recorded so far is a take; a microphone not given yet is not waited for. */
  #hush(): void {
    if (this.stage === 'asking') this.#begin(null);
    this.#recording?.stop();
    this.#pause();
  }

  /** What went on is over and comes to nothing; `stage` begins. The number of the turn. */
  #begin(stage: Stage | null): number {
    this.#turn += 1;
    clearTimeout(this.#limit);
    this.#recording?.stop();
    this.#recording = null;
    this.stage = stage;
    if (stage !== null) {
      this.problem = null;
      this.#takeOver();
    }
    return this.#turn;
  }

  /** The only question that records or plays. */
  #takeOver(): void {
    this.#pause();
    if (active !== null && active !== this) active.#hush();
    active = this;
  }

  readonly #record = async (): Promise<void> => {
    const turn = this.#begin('asking');
    this.announce(`${this.t('ui.asking')}. ${this.t('ui.allow')}`);
    // The button that stops it. In Safari a press leaves the focus where it was, so none goes on to it there.
    void this.updateComplete.then(() => this.reveal());
    let recording: Recording;
    try {
      recording = await record(this.t('ui.file'));
    } catch (error) {
      if (turn !== this.#turn) return;
      this.#begin(null);
      this.#deaf = true;
      this.explain({ words: this.t('ui.microphone', { why: noMicrophone(error) }) });
      return;
    }
    this.#deaf = false;
    // The page was turned while the browser asked.
    if (!this.checkVisibility()) this.#hush();
    if (turn !== this.#turn) return recording.stop();
    this.#recording = recording;
    this.stage = 'recording';
    this.announce(this.t('ui.recording'));
    let source: Source = 'student';
    this.#limit = setTimeout(() => {
      source = 'limit';
      recording.stop();
    }, this.#longest * 1000);
    const taken = await recording.taken;
    if (turn !== this.#turn) return;
    this.#begin(null);
    if (taken === null) this.explain({ words: this.t('ui.broken') });
    else this.#hear(taken.file, taken.sound, source);
  };

  readonly #cancel = (): void => {
    this.#begin(null);
    this.announce(this.t('ui.cancelled'));
  };

  readonly #end = (): void => {
    this.#recording?.stop();
  };

  protected override refusal(file: File): string | null {
    const { name, size, type } = file;
    if (!type.startsWith('audio/')) return this.t('ui.wrongType', { name });
    if (size === 0) return this.t('ui.empty', { name });
    const limit = Math.min(
      this.#longest * WAV_BYTES_A_SECOND,
      this.context.fileStore?.maxBytes ?? Number.POSITIVE_INFINITY,
    );
    if (size <= limit) return null;
    const { locale } = this.context;
    return this.t('ui.tooLarge', {
      name,
      size: sizeText(size, locale, 'file'),
      limit: sizeText(limit, locale, 'limit'),
    });
  }

  /** A chosen file is listened to before it is kept, too: the names of recordings say little. */
  protected override async chosen(file: File): Promise<void> {
    const { name } = file;
    const turn = this.#begin({ opening: name });
    this.announce(this.t('ui.opening', { name }));
    const sound = await openSound(file).catch(() => null);
    if (turn !== this.#turn) return;
    this.#begin(null);
    if (this.disabled) return;
    const longest = this.#longest;
    if (sound === null) this.explain({ words: this.t('ui.unreadable', { name }) });
    // Up to a second over is how it was cut.
    else if (sound.seconds > longest + 1) {
      const [length, limit] = [this.#length(sound.seconds), this.#length(longest)];
      this.explain({ words: this.t('ui.tooLong', { name, length, limit }) });
    } else this.#hear(file, sound, 'chosen');
  }

  /** `file` is the take now, to listen to. */
  #hear(file: File, sound: Sound, source: Source): void {
    this.take = file;
    this.#show(file, sound);
    // Handed in meanwhile: the question says why the recording is not there.
    if (this.disabled) return;
    const heard = sound.levels.some((level) => level >= SILENCE);
    this.problem = heard ? null : { words: this.t('ui.silent', { why: source }) };
    const length = this.t('ui.taken', { why: source, length: this.#length(sound.seconds) });
    this.announce(`${length} ${this.problem?.words ?? this.t('ui.next')}`);
  }

  /** `file` is the one that can be listened to, from its start; what is not known of it is found out. */
  #show(file: Blob | null, sound: Sound | null): void {
    this.#pause();
    this.#at = 0;
    this.#soundOf = file;
    this.sound = sound;
    if (file === null || sound?.buffer) return;
    // One the browser cannot play has its name to go by.
    void openSound(file)
      .catch(() => null)
      .then((opened) => {
        if (file !== this.#soundOf) return;
        // The lines of a recording stay as they were drawn while it was made.
        this.sound = opened && { ...opened, levels: sound?.levels ?? opened.levels };
        if (opened === null) this.#pause();
        else this.#play();
      });
  }

  readonly #keep = (): void => {
    this.#pause();
    if (this.take !== null) this.send(this.take);
  };

  readonly #remove = (): void => {
    this.take = null;
    this.problem = null;
    this.announce(this.t(this.value === '' ? 'ui.removed' : 'ui.former'));
  };

  readonly #toggle = (): void => {
    if (this.#playback !== null) {
      this.#pause();
      this.announce(this.t('ui.paused'));
      return;
    }
    this.#takeOver();
    this.#playback = new Playback(this.#at, () => {
      this.#pause();
      this.#at = 0;
      this.announce(this.t('ui.over'));
    });
    this.#play();
    this.requestUpdate();
    this.announce(this.t('ui.playing'));
  };

  /** Lets what the student asked for be heard, once the browser has opened it. */
  #play(): void {
    const { buffer } = this.sound ?? {};
    if (buffer) this.#playback?.play(buffer);
  }

  #pause(): void {
    if (this.#playback === null) return;
    this.#at = this.#playback.at;
    this.#playback.stop();
    this.#playback = null;
    this.requestUpdate();
  }

  protected override attachedText(): string {
    return this.t('ui.attached');
  }

  /** A length in words, in seconds alone up to two minutes. */
  #length(seconds: number): string {
    const whole = Math.max(1, Math.round(seconds));
    const minutes = whole < 120 ? 0 : Math.floor(whole / 60);
    const rest = whole - minutes * 60;
    return this.t('ui.length', { minutes, seconds: rest, both: minutes > 0 && rest > 0 ? 'yes' : 'no' });
  }

  protected override render(): TemplateResult {
    const { model } = this.context;
    if (model !== undefined) return this.renderModel(model);
    return html`<fieldset part="recording">
      <legend part="prompt"><slot></slot></legend>
      ${this.renderZone(this.#renderUnkept())}
    </fieldset>`;
  }

  /** The recording under way, or the take; null without one, and where it no longer matters. */
  #renderUnkept(): TemplateResult | null {
    if (this.disabled || this.off || this.sending !== null) return null;
    if (this.stage === 'asking' || this.stage === 'recording') return this.#renderLive();
    if (this.take === null) return null;
    const note = ifDefined(this.noted ? 'note' : undefined);
    return html`${this.#renderSound(this.take)}
      <div class="row">
        <button type="button" class="primary" aria-describedby=${note} @click=${once(this.#keep)}>
          ${ICONS.keep}${this.t('ui.keep')}
        </button>
        ${this.renderReplace()}
        <button type="button" @click=${once(this.#remove)}>${FILE_ICONS.remove}${this.t('ui.remove')}</button>
      </div>
      ${this.renderNote()}`;
  }

  /** The microphone is asked for, or it records: the same lines and one button, so nothing moves when it begins. */
  #renderLive(): TemplateResult {
    const recording = this.#recording;
    const longest = this.#longest;
    const seconds = Math.min(longest, recording?.seconds ?? 0);
    return html`<div class="line now">
        <span class=${recording ? 'dot on' : 'dot'}></span>
        <span>${this.t(recording ? 'ui.recording' : 'ui.asking')}</span>
        ${this.#renderTime(seconds, longest)}
      </div>
      <div class="live">
        ${
          recording
            ? this.#renderWave(waveOf(recording.levels, longest, seconds, this.lines, true))
            : html`<p>${this.t('ui.allow')}</p>`
        }
      </div>
      <button type="button" @click=${recording ? this.#end : this.#cancel}>
        ${recording ? ICONS.end : nothing}${this.t(recording ? 'ui.end' : 'ui.cancel')}
      </button>`;
  }

  /** A recording to listen to; one that cannot be played, by its name. */
  #renderSound(facts: FileFacts | null): TemplateResult | typeof nothing {
    const { sound } = this;
    if (sound === null) return this.renderFacts(facts);
    const playing = this.#playback !== null;
    const at = this.#playback?.at ?? this.#at;
    return html`<div class="line">
      <button
        type="button"
        class="primary play"
        part="play"
        aria-label=${this.t(playing ? 'ui.pause' : 'ui.play')}
        @click=${this.#toggle}
      >
        ${playing ? ICONS.pause : ICONS.play}
      </button>
      ${this.#renderWave(waveOf(sound.levels, sound.seconds, at, this.lines, false))}
      ${this.#renderTime(at, sound.seconds)}
    </div>`;
  }

  #renderWave({ heard, ahead }: Wave): TemplateResult {
    const width = Math.max(1, this.lines) * LINE_STEP - LINE_STEP + LINE_WIDTH;
    return html`<div class="wave" part="wave">
      <div class="astl-width-mark"></div>
      <svg viewBox="0 0 ${width} ${WAVE_HEIGHT}" preserveAspectRatio="xMinYMid" aria-hidden="true" focusable="false">
        <path class="ahead" d=${ahead} /><path d=${heard} />
      </svg>
    </div>`;
  }

  #renderTime(at: number, seconds: number): TemplateResult {
    const length = clock(Math.max(1, Math.round(seconds)));
    return html`<span class="time"><strong>${clock(at)}</strong> ${this.t('ui.of', { length })}</span>`;
  }

  protected override renderStart(): TemplateResult {
    const can = canRecord();
    const length = this.#length(this.#longest);
    return html`<div class="row">
        ${
          !can
            ? nothing
            : this.#deaf
              ? this.#renderRecord('ui.retry', ICONS.record)
              : this.#renderRecord('ui.record', ICONS.record, 'primary')
        }
        ${this.#renderChoose()}
      </div>
      ${this.renderNote(
        html`<p class="note" id="note">${this.t('ui.limit', { length, can: can ? 'yes' : 'no' })}</p>`,
      )}`;
  }

  #renderRecord(label: string, sign: TemplateResult, look = ''): TemplateResult {
    const note = ifDefined(this.noted ? 'note' : undefined);
    return html`<button type="button" class=${look} aria-describedby=${note} @click=${once(this.#record)}>
      ${sign}${this.t(label)}
    </button>`;
  }

  #renderChoose(): TemplateResult {
    return this.renderPicker(html`${FILE_ICONS.file}${this.t('ui.choose')}`, this.types.join());
  }

  /** Recorded again; another file chosen where there is no microphone. */
  protected override renderReplace(): TemplateResult {
    if (!canRecord()) return super.renderReplace();
    return html`${this.#renderRecord('ui.again', FILE_ICONS.again)}${this.#deaf ? this.#renderChoose() : nothing}`;
  }

  /** With a take there is a line under the buttons only when something is wrong with it. */
  protected override get noted(): boolean {
    return super.noted && (this.take === null || this.problem !== null);
  }

  protected override renderNote(note?: TemplateResult | typeof nothing): TemplateResult | typeof nothing {
    const { stage } = this;
    return stage !== null && typeof stage === 'object'
      ? html`<p class="note" id="note">${this.t('ui.opening', { name: stage.opening })}</p>`
      : super.renderNote(note);
  }

  protected override renderThumbnail(): typeof nothing {
    return nothing;
  }

  protected override renderAttached(buttons: TemplateResult | typeof nothing): TemplateResult {
    return html`${this.#renderSound(this.facts)} ${this.renderDone()} ${buttons} ${this.renderNote()}`;
  }
}

/** The second press of a double one, on what the first one brought up, is no answer. */
function once(act: () => unknown): (event: MouseEvent) => void {
  return (event) => {
    if (event.detail < 2) act();
  };
}

export const recordingElement: ElementRegistration = {
  manifest: recordingManifest,
  element: RecordingElement,
  messages: recordingUiMessages,
};
