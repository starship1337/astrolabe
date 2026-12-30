/**
 * Where a host keeps the files its students attach to their answers: a photo of a page, a PDF, a recording. The player
 * keeps none and knows no address to send one to: the host takes each file (`AstlPlayer.fileStore`) and gives it an
 * address, which is the answer. Without a store files are off, and a question that asks for one says so.
 */
import type { ElementContext } from '@astl/core';

/** What a file is: a picture, a PDF document or a recording of a sound. */
export type FileKind = 'image' | 'pdf' | 'audio';

export interface FileUploadOptions {
  /** View element id of the question the file answers. */
  readonly element: string;
  /** Aborts when the student gives up or hands in, and when the host was silent for too long: stop sending then. */
  readonly signal: AbortSignal;
  /**
   * How much of the file is sent, from 0 to 1, for the student to see. The player waits for a host that says something:
   * a minute more after each word of it, and at first a minute besides the time the file takes at 50 kB a second.
   */
  readonly progress: (fraction: number) => void;
}

export interface FileStore {
  /**
   * What the host takes; default pictures and PDF documents. A recording is a student's voice, often a child's, which
   * asks for a consent of its own: name `audio` to take them. For a question that asks for none of these files are off.
   */
  readonly kinds?: readonly FileKind[];
  /** The largest file the host takes, in bytes. A question's own limit counts where it is lower. */
  readonly maxBytes?: number;
  /**
   * Keeps a file and resolves with its address, the answer from then on: any text of up to 2000 characters by which the
   * host knows the file. The player never opens it itself. Rejects with an `UploadRefused` to tell the student why
   * the file is not taken; after any other error the student is asked to try again.
   */
  upload(file: File, options: FileUploadOptions): Promise<{ readonly address: string }>;
  /**
   * The file behind an address, to show it when the page was loaded again; of a picture a smaller copy will do. Without
   * it, or when it rejects, the question says that a file is attached and shows its name.
   */
  open?(address: string): Promise<Blob>;
  /**
   * The student took this file out of the answer, or put another in its place. Not called for an attempt that starts
   * over: what was handed in before may still name its files.
   */
  remove?(address: string): unknown;
}

/** What the player gives each element: `ElementContext`, and what only a browser has. */
export interface PlayerContext extends ElementContext {
  /** The host's place for files; null where there is none. Read it at each render: a host may set it later. */
  readonly fileStore?: FileStore | null;
}
