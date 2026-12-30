/**
 * A recording as sound: opened, measured and played without an address of its own, so a page's policy need not allow
 * media from its own memory (`media-src blob:`), as an `<audio>` element would ask of it.
 */

/** Seconds between two levels of a sound. */
export const LEVEL_STEP = 0.05;

/** The rate a sound is opened at: enough for a voice and a flute, in half the memory of the file's own. */
const RATE = 24_000;

export interface Sound {
  readonly seconds: number;
  /** How loud it is, every `LEVEL_STEP` seconds. */
  readonly levels: readonly number[];
  /** What plays; null until the file is opened: a recording just made shows before that. */
  readonly buffer: AudioBuffer | null;
}

/** How loud some samples are, from 0 for silence to 1, in steps the ear hears as even (decibels). */
export function loudness(samples: Float32Array): number {
  let power = 0;
  for (const sample of samples) power += sample * sample;
  const decibels = 10 * Math.log10(power / samples.length);
  return Math.min(1, Math.max(0, 1 + decibels / 50));
}

/** Rejects where the browser cannot play the file. */
export async function openSound(file: Blob): Promise<Sound> {
  const buffer = await new OfflineAudioContext(1, 1, RATE).decodeAudioData(await file.arrayBuffer());
  const channels = Array.from({ length: buffer.numberOfChannels }, (_, i) => buffer.getChannelData(i));
  const step = Math.round(RATE * LEVEL_STEP);
  const levels = Array.from({ length: Math.ceil(buffer.length / step) }, (_, i) =>
    Math.max(...channels.map((samples) => loudness(samples.subarray(i * step, (i + 1) * step)))),
  );
  return { seconds: buffer.duration, levels, buffer };
}

/** Safari's word for what a page's sounds are: unless it plays media, a phone with its ringer off keeps them silent. */
const session = (): { type: string } | undefined =>
  (navigator as { readonly audioSession?: { type: string } }).audioSession;

/**
 * A sound that plays, from `from` seconds of it, until its end or `stop`. It is made in the press that asks for it, when
 * a browser lets a page be heard, and begins with `play`: at once, or when the file is opened.
 */
export class Playback {
  readonly #context = new AudioContext();
  readonly #source: AudioBufferSourceNode;
  readonly #from: number;
  /** When it began, by the clock of its context. */
  #since = 0;

  constructor(from: number, ended: () => void) {
    const kind = session();
    if (kind) kind.type = 'playback';
    this.#from = from;
    this.#source = this.#context.createBufferSource();
    this.#source.connect(this.#context.destination);
    this.#source.onended = ended;
    void this.#context.resume();
  }

  play(buffer: AudioBuffer): void {
    this.#source.buffer = buffer;
    this.#source.start(0, this.#from);
    this.#since = this.#context.currentTime;
  }

  /** Seconds from the start of the sound. */
  get at(): number {
    const end = this.#source.buffer?.duration ?? this.#from;
    return Math.min(end, this.#from + this.#context.currentTime - this.#since);
  }

  stop(): void {
    this.#source.onended = null;
    void this.#context.close();
    const kind = session();
    // A page that plays media may not use the microphone.
    if (kind) kind.type = 'auto';
  }
}
