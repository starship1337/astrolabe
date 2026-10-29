/** Rounds score totals to 6 decimals, so sums such as 0.1 + 0.2 compare and print cleanly. */
export function round6(value: number): number {
  return Math.round(value * 1e6) / 1e6;
}
