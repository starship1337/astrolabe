import { defineConfig } from 'vite';

// Two pages. The author page is served as built; the student page is a template the server fills with an exercise's
// view (server/page.ts). Element chunks and TipTap load on demand, from dist/assets/ like the rest.
export default defineConfig({
  build: {
    rolldownOptions: { input: { author: 'author.html', student: 'student.html' } },
    // The author page carries the editor, the engine for its preview and every built-in: fine for authors.
    chunkSizeWarningLimit: 1500,
  },
});
