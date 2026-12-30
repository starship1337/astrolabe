import { describe, expect, it } from 'vitest';
import { LEVEL_STEP, loudness } from './sound.js';
import { LINE_STEP, LINE_WIDTH, WAVE_HEIGHT, waveOf } from './wave.js';

/** The lines of a path: where each stands and how long it is, whole pixels. */
const lines = (path: string): [number, number][] =>
  [...path.matchAll(/M([\d.]+) [\d.]+v([\d.]+)/g)].map(([, x, length]) => [
    Math.round(Number(x)),
    Math.round(Number(length)),
  ]);
/** A tone this loud, 1 at most. */
const tone = (loud: number): Float32Array =>
  Float32Array.from({ length: 4800 }, (_, i) => loud * Math.sin(i / 7));

/** One second of sound: silence, then louder and louder. */
const levels = Array.from({ length: 1 / LEVEL_STEP }, (_, i) => i / 19);
const TALLEST = WAVE_HEIGHT - LINE_WIDTH;

describe('how loud a sound is', () => {
  it('goes from nothing to 1 by the ear: a tenth of the loudness is two fifths less', () => {
    expect(loudness(tone(1))).toBeCloseTo(0.94, 2);
    expect(loudness(tone(0.1))).toBeCloseTo(0.54, 2);
    expect(loudness(tone(0.01))).toBeCloseTo(0.14, 2);
    expect(loudness(tone(0.001))).toBe(0);
    expect(loudness(tone(0))).toBe(0);
    expect(loudness(new Float32Array(100).fill(1.5))).toBe(1);
  });
});

describe('the drawing of a sound', () => {
  it('has a line for each part of it, as long as the part is loud at most, one step from the other', () => {
    const { heard, ahead } = waveOf(levels, 1, 0, 4, false);
    expect(heard).toBe('');
    expect(lines(ahead)).toEqual(
      [4, 9, 14, 19].map((loudest, i) => [
        LINE_WIDTH / 2 + i * LINE_STEP,
        Math.round((loudest / 19) * TALLEST),
      ]),
    );
  });

  it('is in the middle of its height, and a silent part is a dot', () => {
    const { ahead } = waveOf([0, 1], 2 * LEVEL_STEP, 0, 2, false);
    expect(ahead).toBe(`M2 ${WAVE_HEIGHT / 2}.0v0.01M9 ${LINE_WIDTH / 2}.0v${TALLEST}.01`);
  });

  it('shows how far it has got: the lines that began before are heard', () => {
    const count = (at: number) =>
      Object.values(waveOf(levels, 1, at, 10, false)).map((path: string) => lines(path).length);
    expect([count(0), count(0.05), count(0.1), count(0.55), count(1)]).toEqual([
      [0, 10],
      [1, 9],
      [1, 9],
      [6, 4],
      [10, 0],
    ]);
  });

  it('while it records moves the last line with the voice, and the time to come is dots', () => {
    const loud = [1, 1, 1, 0.5, 0.25];
    const { heard, ahead } = waveOf(loud, 2, 0.25, 10, true);
    expect(lines(heard).map(([, length]) => length)).toEqual([TALLEST, TALLEST / 4]);
    expect(lines(ahead).map(([, length]) => length)).toEqual(new Array(8).fill(0));
  });

  it('of a sound shorter than its lines takes the same level for more than one', () => {
    const { ahead } = waveOf([1, 0.5], 2 * LEVEL_STEP, 0, 4, false);
    expect(lines(ahead).map(([, length]) => length)).toEqual([TALLEST, TALLEST, TALLEST / 2, TALLEST / 2]);
  });
});
