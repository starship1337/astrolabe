/**
 * Advice by score (content format 1, additive): what to do next, by how many of the points a student has. It stands
 * where a page's help stands, directly on a page or in a document without pages, and shows with the result:
 *
 *     <astl-score-bands>
 *       <astl-score-band max="49"><p>Go over lessons 1 to 3 and try again.</p></astl-score-band>
 *       <astl-score-band min="50" max="84"><p>Most of it is there. Look at what went wrong.</p></astl-score-band>
 *       <astl-score-band min="85"><p>Well done, you can go on.</p></astl-score-band>
 *     </astl-score-bands>
 *
 * It may say what the answers are, so like help (help.ts) it is key-side data: compile moves it into the answer key
 * (`AnswerKey.scoreBands`), and the view keeps only that there is some (`SCORE_BANDS_ATTRIBUTE`, help.ts). A student gets
 * the one text for the points with the result they come with (`ResultHelp.advice`).
 */
import type { Score } from './result.js';

/** `score`: whose points its bands go by, one of `SCORE_BANDS_SCOPES`; at most one of each on a page or in a document. */
export const SCORE_BANDS_TAG = 'astl-score-bands';
/**
 * The text for a band of scores, rich content: `min` and `max`, whole percentages of the points, both in the band
 * (0 and 100 without them). The bands of one `astl-score-bands` share no percentage, and leave none out.
 */
export const SCORE_BAND_TAG = 'astl-score-band';
export const SCORE_BANDS_TAGS: ReadonlySet<string> = new Set([SCORE_BANDS_TAG, SCORE_BAND_TAG]);

/** Whose points: the whole document's (the default), or those of the page the bands stand on. */
export const SCORE_BANDS_SCOPES = ['document', 'page'] as const;
export type ScoreBandsScope = (typeof SCORE_BANDS_SCOPES)[number];

/** A band of scores: whole percentages, both in it. */
export interface ScoreBand {
  readonly min: number;
  readonly max: number;
}

/** What is wrong with a set of bands, as ranges of percentages from the lowest: those in several bands, those in none. */
export interface ScoreBandFaults {
  readonly overlaps: readonly ScoreBand[];
  readonly gaps: readonly ScoreBand[];
}

export function scoreBandFaults(bands: readonly ScoreBand[]): ScoreBandFaults {
  const ranges = (faulty: (count: number) => boolean): ScoreBand[] => {
    const out: { min: number; max: number }[] = [];
    for (let percent = 0; percent <= 100; percent++) {
      if (!faulty(bands.filter((band) => inBand(band, percent)).length)) continue;
      const last = out.at(-1);
      if (last?.max === percent - 1) last.max = percent;
      else out.push({ min: percent, max: percent });
    }
    return out;
  };
  return { overlaps: ranges((count) => count > 1), gaps: ranges((count) => count === 0) };
}

const inBand = ({ min, max }: ScoreBand, percent: number): boolean => min <= percent && percent <= max;

/**
 * The band a score is in, by the whole percentages it has reached (49.9% is 49); null when no band has it, or there
 * were no points to get.
 */
export function scoreBandOf<T extends ScoreBand>(bands: readonly T[], { score, max }: Score): T | null {
  if (max <= 0) return null;
  // Rounded before it is cut: 0.29 of 1 is 29%, not the 28.999999999999996 it comes out as.
  const percent = Math.floor(Math.round((score / max) * 1e8) / 1e6);
  return bands.find((band) => inBand(band, percent)) ?? null;
}
