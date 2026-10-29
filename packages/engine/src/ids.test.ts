import { OPAQUE_ID_PATTERN } from '@astrolabe/core';
import { describe, expect, it } from 'vitest';
import { base32, createHmac, fnv1a, idMessage, opaqueId, permutation, seedWords, sha256Hex } from './ids.js';

const encoder = new TextEncoder();
const hex = (bytes: Uint8Array) => [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');

describe('primitives', () => {
  it('encodes base32 per RFC 4648 (lowercase, no padding)', () => {
    const vectors: [string, string][] = [
      ['', ''],
      ['f', 'my'],
      ['fo', 'mzxq'],
      ['foo', 'mzxw6'],
      ['foob', 'mzxw6yq'],
      ['fooba', 'mzxw6ytb'],
      ['foobar', 'mzxw6ytboi'],
    ];
    for (const [input, output] of vectors) expect(base32(encoder.encode(input))).toBe(output);
  });

  it('computes HMAC-SHA-256 (RFC 4231 case 2), SHA-256 and FNV-1a', async () => {
    const hmac = createHmac(encoder.encode('Jefe'));
    expect(hex(await hmac('what do ya want for nothing?'))).toBe(
      '5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843',
    );
    expect(await sha256Hex('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
    expect(fnv1a('')).toBe(0x811c9dc5);
    expect(fnv1a('a')).toBe(0xe40c292c);
  });

  it('derives opaque ids and seeds from separate digest bytes', async () => {
    const digest = await createHmac(encoder.encode('0123456789abcdef'))(idMessage('salt', 'el:g1'));
    const id = opaqueId(digest);
    expect(id).toMatch(OPAQUE_ID_PATTERN);
    expect(id).toBe(`k${base32(digest.subarray(0, 10))}`);
    const view = new DataView(digest.buffer, digest.byteOffset);
    expect(seedWords(digest)).toEqual([16, 20, 24, 28].map((o) => view.getUint32(o)));
  });
});

describe('permutation', () => {
  const seed = [0x12345678, 0x9abcdef0, 0x0fedcba9, 0x87654321];
  const isPermutation = (order: number[], n: number) =>
    order.length === n && [...order].sort((a, b) => a - b).every((v, i) => v === i);

  it('is a pure function of seed, salt and length', () => {
    const a = permutation(seed, 'options', 8, false);
    expect(isPermutation(a, 8)).toBe(true);
    expect(permutation(seed, 'options', 8, false)).toEqual(a);
    expect(permutation(seed, 'other', 8, false)).not.toEqual(a);
    expect(permutation([seed[0] ?? 0, 1, 2, 3], 'options', 8, false)).not.toEqual(a);
    expect(permutation(seed, '', 0, true)).toEqual([]);
    expect(permutation(seed, '', 1, true)).toEqual([0]);
  });

  it('with avoidOriginal, is uniform over the orders that differ from the source', () => {
    const counts = new Map<string, number>();
    const draws = 6000;
    for (let s = 0; s < draws; s++) {
      const key = permutation([s, s * 7, s * 13, s * 31], 'x', 3, true).join('');
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    // Five non-identity orders of three items, about 1200 draws each (a rotation fallback would give one of
    // them about 2000).
    expect([...counts.keys()].sort()).toEqual(['021', '102', '120', '201', '210']);
    for (const [order, n] of counts) expect(Math.abs(n - draws / 5), order).toBeLessThan(draws / 5 / 6);
  });

  it('with avoidOriginal, always swaps two items', () => {
    for (let s = 0; s < 50; s++) expect(permutation([s, 1, 2, 3], `salt${s}`, 2, true)).toEqual([1, 0]);
  });

  it('never returns the source order with avoidOriginal', () => {
    for (let s = 0; s < 300; s++) {
      for (const n of [2, 3, 4]) {
        const order = permutation([s, s * 7, s * 13, s * 31], 'x', n, true);
        expect(isPermutation(order, n)).toBe(true);
        expect(order.every((v, i) => v === i)).toBe(false);
      }
    }
  });

  it('spreads items over positions', () => {
    const firsts = new Set<number>();
    for (let s = 0; s < 50; s++) firsts.add(permutation([s, 0, 0, 0], 'x', 4, false)[0] ?? -1);
    expect(firsts).toEqual(new Set([0, 1, 2, 3]));
  });
});
