/** One recording with the browser's own recorder: what is heard, how loud it is, and the file it becomes. */
import { LEVEL_STEP, loudness, type Sound } from './sound.js';

/**
 * AAC in an MP4 file first: whatever the teacher opens it with plays it. Not every system lets a browser write it, and
 * then Opus has to do. MP4 with no codec named is what older Safari writes, which is AAC as well.
 */
const FORMATS: readonly (readonly [type: string, extension: string])[] = [
  ['audio/mp4;codecs=mp4a.40.2', 'm4a'],
  ['audio/webm;codecs=opus', 'webm'],
  ['audio/ogg;codecs=opus', 'ogg'],
  ['audio/mp4', 'm4a'],
];

/** Bits a second, one channel: the least the AAC encoder of Windows takes, and plenty for a song. */
const BIT_RATE = 96_000;
/** What a second takes in the file at most, its container included. */
export const BYTES_A_SECOND = 13_000;

const format = (): readonly [type: string, extension: string] | undefined =>
  typeof MediaRecorder === 'function'
    ? FORMATS.find(([type]) => MediaRecorder.isTypeSupported(type))
    : undefined;

/** Whether the browser records at all here: only on a page served over HTTPS. A student may still say no. */
export const canRecord = (): boolean => navigator.mediaDevices !== undefined && format() !== undefined;

export interface Take {
  readonly file: File;
  readonly sound: Sound;
}

/** Why there is no microphone: the student or the page does not allow it, there is none, or it does not work. */
export type NoMicrophone = 'refused' | 'missing' | 'broken';

export const noMicrophone = (error: unknown): NoMicrophone => {
  const name = error instanceof DOMException ? error.name : '';
  if (name === 'NotAllowedError' || name === 'SecurityError') return 'refused';
  return name === 'NotFoundError' ? 'missing' : 'broken';
};

/** Asks for the microphone and records at once. Rejects where there is none (`noMicrophone`). */
export async function record(name: string): Promise<Recording> {
  const stream = await navigator.mediaDevices.getUserMedia({
    // What browsers do to a voice on a call takes a held note and clapping for noise.
    audio: { channelCount: 1, echoCancellation: false, noiseSuppression: false, autoGainControl: true },
  });
  try {
    return new Recording(stream, name);
  } catch (error) {
    for (const track of stream.getTracks()) track.stop();
    throw error;
  }
}

export class Recording {
  readonly #recorder: MediaRecorder;
  readonly #context: AudioContext;
  readonly #analyser: AnalyserNode;
  readonly #samples: Float32Array<ArrayBuffer>;
  readonly #levels: number[] = [];
  readonly #started = performance.now();

  /** The recording once it has stopped, by itself too (a microphone pulled out); null when nothing came of it. */
  readonly taken: Promise<Take | null>;

  constructor(stream: MediaStream, name: string) {
    const [type, extension] = format() ?? ['', ''];
    this.#recorder = new MediaRecorder(stream, { mimeType: type, audioBitsPerSecond: BIT_RATE });
    const parts: Blob[] = [];
    this.#recorder.addEventListener('dataavailable', ({ data }) => parts.push(data));
    this.taken = new Promise((resolve) => {
      this.#recorder.addEventListener('stop', () => {
        // The browser shows that a page listens until the last track is let go.
        for (const track of stream.getTracks()) track.stop();
        void this.#context.close();
        const file = new File(parts, `${name}.${extension}`, { type: type.replace(/;.*/, '') });
        const { seconds, levels } = this;
        resolve(file.size === 0 ? null : { file, sound: { seconds, levels, buffer: null } });
      });
    });
    // It may still refuse: nothing else is open by then.
    this.#recorder.start();
    this.#context = new AudioContext();
    this.#analyser = this.#context.createAnalyser();
    this.#samples = new Float32Array(this.#analyser.fftSize);
    this.#context.createMediaStreamSource(stream).connect(this.#analyser);
  }

  /** Seconds since it started. */
  get seconds(): number {
    return (performance.now() - this.#started) / 1000;
  }

  /** How loud it has been so far, every `LEVEL_STEP` seconds: as far as `listen` was called. */
  get levels(): readonly number[] {
    return this.#levels;
  }

  /** Hears how loud it is now. A page in the background is woken once a second: the steps between get that level. */
  listen(): void {
    this.#analyser.getFloatTimeDomainData(this.#samples);
    const level = loudness(this.#samples);
    const steps = Math.floor(this.seconds / LEVEL_STEP);
    while (this.#levels.length < steps) this.#levels.push(level);
  }

  stop(): void {
    if (this.#recorder.state !== 'inactive') this.#recorder.stop();
  }
}
