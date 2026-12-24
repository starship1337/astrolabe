import { describe, expect, it } from 'vitest';
import { unindented } from './rubric.js';

describe('unindented', () => {
  it('drops the space around a text and the margin its lines share, and keeps the lines', () => {
    expect(unindented('  P = 20 cm²  ')).toBe('P = 20 cm²');
    expect(unindented('\n      The core heats up:\n      * steam rises\n        and turns\n    \n    ')).toBe(
      'The core heats up:\n* steam rises\n  and turns',
    );
    expect(unindented('One\n\n  two\n    three')).toBe('One\n\ntwo\n  three');
  });

  it('is empty for a text that says nothing', () => {
    for (const text of ['', '  ', '\n \n\t\n']) expect(unindented(text)).toBe('');
  });

  it('reads the longest source in one pass', () => {
    const started = performance.now();
    expect(unindented(`a${'\n'.repeat(500_000)}b${'\n'.repeat(499_000)}`)).toHaveLength(500_002);
    expect(performance.now() - started).toBeLessThan(1000);
  });
});
