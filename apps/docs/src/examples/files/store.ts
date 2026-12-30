/** The page's side of `server.ts`: this site's own server keeps the files students attach. */
import { type FileStore, UploadRefused } from '@astl/astrolabe/player';

export const files: FileStore = {
  maxBytes: 8 * 1024 ** 2,

  upload: (file, { signal, progress }) =>
    new Promise((resolve, reject) => {
      const form = new FormData();
      form.append('file', file);
      // Not fetch(): only XMLHttpRequest says how much of a file has gone.
      const request = new XMLHttpRequest();
      request.open('POST', '/files');
      request.responseType = 'json';
      request.upload.onprogress = ({ loaded, total }) => progress(loaded / total);
      request.onload = () => {
        const { status, response } = request;
        if (status === 201) resolve(response);
        // Words for the student, in the language of the page.
        else if (status === 422) reject(new UploadRefused(response.why));
        else reject(new Error(`POST /files: ${status}`));
      };
      request.onerror = () => reject(new Error('POST /files: no answer'));
      signal.addEventListener('abort', () => request.abort());
      request.send(form);
    }),

  async open(address) {
    const response = await fetch(address);
    if (!response.ok) throw new Error(`GET ${address}: ${response.status}`);
    return response.blob();
  },

  remove: (address) => fetch(address, { method: 'DELETE' }),
};
