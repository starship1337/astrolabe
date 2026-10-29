import { PACKAGE } from '@astrolabe/player';
import { describe, expect, it } from 'vitest';

describe('toolchain', () => {
  it('runs in a real browser', () => {
    document.body.innerHTML = '<p lang="pl">Zażółć</p>';
    expect(document.querySelector('p')?.lang).toBe('pl');
    expect(PACKAGE).toBe('@astrolabe/player');
  });
});
