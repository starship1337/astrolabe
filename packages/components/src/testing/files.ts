/**
 * A host's place for files, for tests and the gallery (`AstlPlayer.fileStore`): it takes every file, recordings too, and
 * keeps it in memory under `files/<name>`, and opens any such address, a fixture's too, with a picture it draws, a tune it
 * plays or an empty PDF, by the ending of the name. Nothing leaves the page. Test-only (excluded from the build).
 */
import type { PlayerElementApi } from '@astl/core';
import type { FileStore } from '@astl/player';

export interface TestFiles extends FileStore {
  /** The files it took, by address. */
  readonly kept: ReadonlyMap<string, File>;
  /** The addresses it was told to forget, in order. */
  readonly removed: readonly string[];
}

const TYPES: Readonly<Record<string, string>> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  pdf: 'application/pdf',
  wav: 'audio/wav',
};

/** The Sun's planets, in their order: a colour and a size. */
const PLANETS: readonly (readonly [color: string, radius: number])[] = [
  ['#b7a28a', 13],
  ['#e3c27a', 20],
  ['#4e8fd6', 21],
  ['#d4623d', 16],
  ['#dba672', 44],
  ['#e8d9a8', 38],
  ['#9fd6dc', 28],
  ['#4a64d6', 27],
];

/** Paper planets on strings in a box; upright for an address of an odd length, so that both ways are seen. */
async function photo(address: string, type: string): Promise<Blob> {
  const [width, height] = address.length % 2 === 1 ? [600, 800] : [800, 600];
  const canvas = new OffscreenCanvas(width, height);
  const g = canvas.getContext('2d') as OffscreenCanvasRenderingContext2D;
  g.fillStyle = '#b98d5e';
  g.fillRect(0, 0, width, height);
  g.fillStyle = '#20294f';
  g.fillRect(40, 40, width - 80, height - 130);
  g.strokeStyle = '#e8e6df';
  g.lineWidth = 3;
  PLANETS.forEach(([color, radius], i) => {
    const x = 40 + ((i + 0.75) * (width - 80)) / 8.5;
    const y = 130 + ((i * 163) % (height - 320));
    g.beginPath();
    g.moveTo(x, 40);
    g.lineTo(x, y);
    g.stroke();
    g.fillStyle = color;
    g.beginPath();
    g.arc(x, y, radius, 0, 2 * Math.PI);
    g.fill();
  });
  return canvas.convertToBlob({ type });
}

/** Notes a second, and samples. */
const [NOTES, RATE] = [4, 8000];

/** A tune on a glockenspiel, a WAV file: a note for each sign of the address, high and loud by its code. */
function tune(address: string): ArrayBuffer {
  const samples = Int16Array.from({ length: (address.length * RATE) / NOTES }, (_, i) => {
    const [note, t] = [Math.floor((i * NOTES) / RATE), (i % (RATE / NOTES)) / RATE];
    const code = address.charCodeAt(note);
    const frequency = 440 * 2 ** (([0, 2, 4, 7, 9][code % 5] ?? 0) / 12);
    return 30_000 * ((code % 7) / 7) ** 2 * Math.exp(-9 * t) * Math.sin(2 * Math.PI * frequency * t);
  });
  const file = new DataView(new ArrayBuffer(44 + samples.byteLength));
  const word = (at: number, letters: string) => {
    for (const [i, letter] of [...letters].entries()) file.setUint8(at + i, letter.charCodeAt(0));
  };
  word(0, 'RIFF');
  file.setUint32(4, file.byteLength - 8, true);
  word(8, 'WAVEfmt ');
  file.setUint32(16, 16, true);
  // Plain samples, one channel, two bytes each.
  file.setUint16(20, 1, true);
  file.setUint16(22, 1, true);
  file.setUint32(24, RATE, true);
  file.setUint32(28, 2 * RATE, true);
  file.setUint16(32, 2, true);
  file.setUint16(34, 16, true);
  word(36, 'data');
  file.setUint32(40, samples.byteLength, true);
  new Int16Array(file.buffer, 44).set(samples);
  return file.buffer as ArrayBuffer;
}

/** The questions answered with a file show it: the host has opened it, and a picture is drawn, a recording can be played. */
export async function filesShown(elements: Iterable<Element>): Promise<void> {
  const missing = (element: Element): boolean => {
    const { slotIds, getAnswers } = element as Partial<PlayerElementApi>;
    const recording = element.localName === 'astl-recording';
    if (!(recording || element.localName === 'astl-upload') || slotIds === undefined) return false;
    if (Object.keys(getAnswers?.call(element as never) ?? {}).length === 0) return false;
    if (element.shadowRoot?.querySelector('canvas, [part~="play"]') != null) return false;
    const name = element.shadowRoot?.querySelector('strong')?.textContent ?? null;
    // Any other file has only its name.
    return name === null || (recording ? name.endsWith('.wav') : !name.endsWith('.pdf'));
  };
  const all = [...elements];
  for (let frame = 0; frame < 300 && all.some(missing); frame++)
    await new Promise((resolve) => requestAnimationFrame(resolve));
}

export function testFiles({
  kinds = ['image', 'pdf', 'audio'],
  ...limits
}: Pick<FileStore, 'kinds' | 'maxBytes'> = {}): TestFiles {
  const kept = new Map<string, File>();
  const removed: string[] = [];
  return {
    ...limits,
    kinds,
    kept,
    removed,
    async upload(file) {
      const address = `files/${file.name}`;
      kept.set(address, file);
      return { address };
    },
    async open(address) {
      const file = kept.get(address);
      if (file !== undefined) return file;
      const name = address.slice(address.lastIndexOf('/') + 1);
      const type = TYPES[name.slice(name.lastIndexOf('.') + 1)];
      if (type === undefined) throw new Error(`no file at ${address}`);
      const [kind] = type.split('/');
      const content =
        kind === 'image' ? await photo(address, type) : kind === 'audio' ? tune(address) : '%PDF-1.7\n';
      return new File([content], name, { type });
    },
    remove(address) {
      kept.delete(address);
      removed.push(address);
    },
  };
}
