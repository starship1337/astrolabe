/**
 * A chart's value axis, from its values and what its source writes (`min`, `max`, `step`): pure, so the engine checks
 * what the player draws.
 */

/** Where a chart's value axis starts and ends, the step of its ticks and grid lines, and the ticks. */
export interface ChartScale {
  readonly min: number;
  readonly max: number;
  readonly step: number;
  /** From `min` to `max`, one `step` apart. */
  readonly ticks: readonly number[];
}

/** What a source writes for the axis, and whether it starts at zero (bars and pictograms do). */
export interface ChartScaleOptions {
  readonly min?: number | undefined;
  readonly max?: number | undefined;
  readonly step?: number | undefined;
  readonly zero?: boolean | undefined;
}

/** The most intervals an axis gets from a step of its own: about five, as a page's charts have them. */
const INTERVALS = 5;

/** A number rounded to the decimal places of `step` and a few more, so 0.1 + 0.2 reads 0.3. */
function tidy(value: number, step: number): number {
  const places = Math.max(0, -Math.floor(Math.log10(step)) + 3);
  const factor = 10 ** Math.min(places, 12);
  const rounded = Math.round(value * factor) / factor;
  return Object.is(rounded, -0) ? 0 : rounded;
}

/** 1, 2 or 5 times a power of ten: the smallest of them that cuts `range` into at most INTERVALS parts. */
function niceStep(range: number): number {
  const raw = range / INTERVALS;
  const power = 10 ** Math.floor(Math.log10(raw));
  for (const m of [1, 2, 5, 10]) if (m * power >= raw * (1 - 1e-9)) return m * power;
  return 10 * power;
}

/**
 * The value axis for these values (nulls, a student's values not yet typed, left aside): the source's `min`, `max` and
 * `step` where it writes them (valid ones: `min` below `max`, a `step` above zero that divides the range), the rest
 * from the data. With `zero` the axis holds zero; without values it goes from zero to ten. The step is the written one,
 * else 1, 2 or 5 times a power of ten, at most five intervals; an end not written is the nearest multiple of the step
 * past the data, so zero is a tick whenever the data cross it.
 */
export function chartScale(values: readonly (number | null)[], options: ChartScaleOptions = {}): ChartScale {
  const data = values.filter((v): v is number => v !== null && Number.isFinite(v));
  let lo = data.length > 0 ? Math.min(...data) : 0;
  let hi = data.length > 0 ? Math.max(...data) : 10;
  if (options.zero === true || data.length === 0) {
    lo = Math.min(lo, 0);
    hi = Math.max(hi, 0);
  }
  if (options.min !== undefined) lo = options.min;
  if (options.max !== undefined) hi = options.max;
  if (hi <= lo && options.max !== undefined && options.min === undefined) lo = hi - 10;
  else if (hi - lo < 1e-9) {
    // One value only: the axis from zero to it, or from zero to ten where it is zero.
    lo = options.min ?? Math.min(lo, 0);
    hi = Math.max(hi, 0);
    if (hi - lo < 1e-9) hi = lo + 10;
  }
  const step = options.step !== undefined && options.step > 0 ? options.step : niceStep(hi - lo);
  const min = options.min ?? tidy(Math.floor(lo / step + 1e-9) * step, step);
  let max = options.max ?? tidy(Math.ceil(hi / step - 1e-9) * step, step);
  if (max <= min) max = tidy(min + step, step);
  const ticks: number[] = [];
  const count = Math.round((max - min) / step);
  for (let i = 0; i <= count && i <= 200; i++) ticks.push(tidy(min + i * step, step));
  return { min, max, step, ticks };
}

/**
 * Whether a written range is valid: `min` below `max`, a `step` above zero, and where both ends are written, a step
 * that divides the range into whole steps.
 */
export function chartRangeValid(options: ChartScaleOptions): boolean {
  const { min, max, step } = options;
  if (min !== undefined && max !== undefined && !(min < max)) return false;
  if (step !== undefined && !(step > 0)) return false;
  if (min !== undefined && max !== undefined && step !== undefined) {
    const steps = (max - min) / step;
    if (Math.abs(steps - Math.round(steps)) > 1e-6 || steps > 200) return false;
  }
  return true;
}
