/** A sound drawn as upright lines, one beside the other: how loud it is, and how far it has got. */
import { LEVEL_STEP } from './sound.js';

/** From one line to the next, and the height of the drawing, in pixels. */
export const LINE_STEP = 7;
export const WAVE_HEIGHT = 48;
/** The line of what was heard; the round ends of the lines stand out by half of it. */
export const LINE_WIDTH = 4;

export interface Wave {
  /** Paths of the lines before and after the place it has got to. */
  readonly heard: string;
  readonly ahead: string;
}

/**
 * `count` lines for `seconds` of sound that has got to `at`, each as long as its part is loud at most; a silent one is a
 * dot. While it records (`live`) the last one is as long as it is loud now: it moves with the voice.
 */
export function waveOf(
  levels: readonly number[],
  seconds: number,
  at: number,
  count: number,
  live: boolean,
): Wave {
  const paths = { heard: '', ahead: '' };
  const part = seconds / count;
  for (let line = 0; line < count; line++) {
    const begins = line * part;
    const from = Math.floor(begins / LEVEL_STEP);
    const to = Math.max(from + 1, Math.ceil((begins + part) / LEVEL_STEP));
    const now = live && at > begins && at <= begins + part;
    const half =
      (Math.max(0, ...levels.slice(...(now ? [-1] : [from, to]))) * (WAVE_HEIGHT - LINE_WIDTH)) / 2;
    // A line of no length has its round ends in some browsers only.
    paths[begins < at ? 'heard' : 'ahead'] +=
      `M${line * LINE_STEP + LINE_WIDTH / 2} ${(WAVE_HEIGHT / 2 - half).toFixed(1)}v${(2 * half + 0.01).toFixed(2)}`;
  }
  return paths;
}
