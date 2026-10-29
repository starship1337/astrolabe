/**
 * Sources in a URL: UTF-8, deflate-raw (CompressionStream), base64url. A shared link carries the whole exercise and
 * nothing is stored anywhere.
 */

function base64url(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64url(text: string): Uint8Array<ArrayBuffer> {
  const binary = atob(text.replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(binary, (c) => c.charCodeAt(0));
}

async function pipe(bytes: Uint8Array<ArrayBuffer>, transform: CompressionStream | DecompressionStream) {
  const stream = new Blob([bytes]).stream().pipeThrough(transform);
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

export async function encodeSource(source: string): Promise<string> {
  return base64url(await pipe(new TextEncoder().encode(source), new CompressionStream('deflate-raw')));
}

/** Rejects for anything that is not an encoded source. */
export async function decodeSource(encoded: string): Promise<string> {
  const bytes = await pipe(fromBase64url(encoded), new DecompressionStream('deflate-raw'));
  return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
}
