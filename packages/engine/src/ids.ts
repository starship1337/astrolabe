/**
 * Opaque ids and keyed permutations. Every view id is derived from HMAC-SHA-256(secret, salt U+001F path), with
 * paths `page:<id>` (implicit page: `page:#0`), `reference:<id>` (a reference sheet), `el:<id>`, `el:<id>/<localId>` and
 * `target:<id>` (what a margin note is about, but for a component, which has its own).
 * Ports in other languages must implement exactly this to produce byte-identical views.
 */

const encoder = new TextEncoder();

/** Bytes of a secret given as a string (UTF-8) or as bytes (copied). */
export function secretBytes(secret: string | Uint8Array): Uint8Array<ArrayBuffer> {
  return typeof secret === 'string' ? encoder.encode(secret) : new Uint8Array(secret);
}

/** HMAC-SHA-256 with a lazily imported key, reused for every call. */
export type Hmac = (message: string) => Promise<Uint8Array>;

export function createHmac(secret: Uint8Array<ArrayBuffer>): Hmac {
  let key: Promise<CryptoKey> | undefined;
  return async (message) => {
    key ??= crypto.subtle.importKey('raw', secret, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
    return new Uint8Array(await crypto.subtle.sign('HMAC', await key, encoder.encode(message)));
  };
}

/** U+001F (unit separator), written as a code point so no formatter turns it into a raw control character. */
const SEPARATOR = String.fromCodePoint(0x1f);

/** The HMAC message for an id path: salt, U+001F, path. */
export function idMessage(salt: string, path: string): string {
  return `${salt}${SEPARATOR}${path}`;
}

export function pagePath(sourceId: string | null): string {
  return `page:${sourceId ?? '#0'}`;
}

export function referencePath(sourceId: string): string {
  return `reference:${sourceId}`;
}

export function elementPath(sourceId: string, localId?: string): string {
  return localId === undefined ? `el:${sourceId}` : `el:${sourceId}/${localId}`;
}

export function targetPath(sourceId: string): string {
  return `target:${sourceId}`;
}

const BASE32 = 'abcdefghijklmnopqrstuvwxyz234567';

/** RFC 4648 base32, lowercase, without padding. */
export function base32(bytes: Uint8Array): string {
  let out = '';
  let buffer = 0;
  let bits = 0;
  for (const byte of bytes) {
    buffer = ((buffer << 8) | byte) & 0xffff;
    bits += 8;
    while (bits >= 5) {
      bits -= 5;
      out += BASE32[(buffer >>> bits) & 31];
    }
  }
  if (bits > 0) out += BASE32[(buffer << (5 - bits)) & 31];
  return out;
}

/** `k` + base32 of digest bytes 0..9: 16 characters, 80 bits. */
export function opaqueId(digest: Uint8Array): string {
  return `k${base32(digest.subarray(0, 10))}`;
}

/** Permutation seed: digest bytes 16..31 as four big-endian 32-bit words. */
export function seedWords(digest: Uint8Array): readonly number[] {
  const view = new DataView(digest.buffer, digest.byteOffset + 16, 16);
  return [view.getUint32(0), view.getUint32(4), view.getUint32(8), view.getUint32(12)];
}

/** 32-bit FNV-1a over UTF-8. */
export function fnv1a(value: string): number {
  let hash = 0x811c9dc5;
  for (const byte of encoder.encode(value)) hash = Math.imul(hash ^ byte, 0x01000193);
  return hash >>> 0;
}

/** sfc32 (Chris Doty-Humphrey's Small Fast Counting generator): 32-bit outputs, integer arithmetic only. */
function sfc32(seed: readonly number[]): () => number {
  let a = (seed[0] ?? 0) | 0;
  let b = (seed[1] ?? 0) | 0;
  let c = (seed[2] ?? 0) | 0;
  let d = (seed[3] ?? 0) | 0;
  return () => {
    const t = (((a + b) | 0) + d) | 0;
    d = (d + 1) | 0;
    a = b ^ (b >>> 9);
    b = (c + (c << 3)) | 0;
    c = (c << 21) | (c >>> 11);
    c = (c + t) | 0;
    return t >>> 0;
  };
}

/**
 * Keyed permutation of `n` indices: a pure function of (seed, salt, n). The generator is sfc32 seeded with the four
 * seed words, the first XOR FNV-1a(salt), and warmed up for 12 rounds; then Fisher-Yates from the end with
 * j = floor(r * (i + 1) / 2^32).
 *
 * With `avoidOriginal` and n >= 2, an identity result is drawn again from the same generator, so the result is
 * uniform over the orders that differ from the source. For n = 2 that leaves one order: the swap. (Rotating the
 * identity instead would make one order twice as likely as the others.)
 */
export function permutation(
  seed: readonly number[],
  salt: string,
  n: number,
  avoidOriginal: boolean,
): number[] {
  const next = sfc32([(seed[0] ?? 0) ^ fnv1a(salt), seed[1] ?? 0, seed[2] ?? 0, seed[3] ?? 0]);
  for (let i = 0; i < 12; i++) next();
  const draw = (): number[] => {
    const order = Array.from({ length: n }, (_, i) => i);
    for (let i = n - 1; i > 0; i--) {
      const j = Math.floor((next() * (i + 1)) / 0x100000000);
      const tmp = order[i] as number;
      order[i] = order[j] as number;
      order[j] = tmp;
    }
    return order;
  };
  if (avoidOriginal && n === 2) return [1, 0];
  let order = draw();
  // An identity draw has probability 1/n! <= 1/6 here, so a second draw almost always succeeds; the cap only makes
  // termination certain.
  for (let tries = 0; avoidOriginal && n > 2 && isIdentity(order) && tries < MAX_DRAWS; tries++)
    order = draw();
  if (avoidOriginal && n > 2 && isIdentity(order)) order.push(order.shift() as number);
  return order;
}

const MAX_DRAWS = 64;

function isIdentity(order: readonly number[]): boolean {
  return order.every((v, i) => v === i);
}

/** Lowercase hex SHA-256 of the UTF-8 text. */
export async function sha256Hex(text: string): Promise<string> {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(text)));
  let out = '';
  for (const byte of digest) out += byte.toString(16).padStart(2, '0');
  return out;
}
