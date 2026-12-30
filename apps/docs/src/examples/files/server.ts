/**
 * The server's side of `store.ts`: `POST /files` keeps a file and answers with its address, `GET` and `DELETE` take that
 * address. Requests and responses are the standard ones, so it runs in Node, on Workers and in Deno.
 */
const MAX_BYTES = 8 * 1024 ** 2;

/** How a file of each type begins: the type a browser sends is only its guess from the file's name. */
const TYPES: readonly (readonly [type: string, start: RegExp])[] = [
  ['image/jpeg', /^\xff\xd8\xff/],
  ['image/png', /^\x89PNG\r\n/],
  ['image/webp', /^RIFF.{4}WEBP/s],
  ['image/gif', /^GIF8[79]a/],
  ['image/avif', /^.{4}ftypavi[fs]/s],
  ['application/pdf', /^%PDF-/],
  // Recordings, for a store that takes them: what browsers and phones make, and a sound file of any other program.
  ['audio/mp4', /^.{4}ftyp(?!hei|mif|msf)/s],
  ['audio/webm', /^.E\xdf\xa3/s],
  ['audio/ogg', /^OggS/],
  ['audio/mpeg', /^(ID3|\xff[\xe2\xe3\xf2\xf3\xfa\xfb])/],
  ['audio/wav', /^RIFF.{4}WAVE/s],
];

interface Kept {
  readonly student: string;
  readonly file: File;
  readonly type: string;
}

const typeOf = async (file: File): Promise<string | undefined> => {
  const start = String.fromCharCode(...new Uint8Array(await file.slice(0, 16).arrayBuffer()));
  return TYPES.find(([, pattern]) => pattern.test(start))?.[0];
};

/** `studentOf` says who sends a request, by your own session; null for nobody you know. */
export function createFiles(studentOf: (request: Request) => string | null) {
  // In memory here. Yours go to a storage for files, and who sent which to your database.
  const kept = new Map<string, Kept>();

  return async (request: Request): Promise<Response> => {
    const student = studentOf(request);
    if (student === null) return new Response(null, { status: 401 });
    const { pathname } = new URL(request.url);
    if (request.method === 'POST' && pathname === '/files') {
      // Before the body is read. The form adds a few lines to the file.
      const size = Number(request.headers.get('content-length') ?? Number.NaN);
      if (!(size <= MAX_BYTES + 2000)) return new Response(null, { status: 413 });
      const file = (await request.formData()).get('file');
      if (!(file instanceof File)) return new Response(null, { status: 400 });
      const type = await typeOf(file);
      if (type === undefined)
        return Response.json({ why: 'This is not a picture, a PDF or a recording.' }, { status: 422 });
      const address = `/files/${crypto.randomUUID()}`;
      kept.set(address, { student, file, type });
      return Response.json({ address }, { status: 201 });
    }
    const found = kept.get(pathname);
    // Another student's file is answered as one that is not there.
    if (found?.student !== student) return new Response(null, { status: 404 });
    if (request.method === 'DELETE') {
      kept.delete(pathname);
      return new Response(null, { status: 204 });
    }
    return new Response(found.file, {
      headers: {
        'content-type': found.type,
        // Whatever a student sends is never opened as a page of this site.
        'content-disposition': `attachment; filename*=UTF-8''${encodeURIComponent(found.file.name)}`,
        'x-content-type-options': 'nosniff',
        'cache-control': 'private, max-age=3600',
      },
    });
  };
}
