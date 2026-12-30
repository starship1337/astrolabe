/**
 * The icons a frame may show before its title (`icon`) and a margin note before its label (note.ts), 20 by 20, drawn as
 * strokes in the colour of the words. A module of its own: notes take them without the rules of frames (box.ts).
 */
export const BOX_ICON_PATHS: Readonly<Record<string, string>> = {
  info: 'M10 2.5a7.5 7.5 0 1 1 0 15a7.5 7.5 0 1 1 0-15zM10 9v5m0-7.5v.5',
  tip: 'M7.5 15.5h5M8.5 18h3M10 2.5a5 5 0 0 0-3 9c.6.5 1 1.2 1 2v.5h4v-.5c0-.8.4-1.5 1-2a5 5 0 0 0-3-9z',
  warning: 'M10 2.8 18 16.8H2zM10 8v4m0 2.4v.1',
  book: 'M3 4.5c2-1 4.5-1 7 .5 2.5-1.5 5-1.5 7-.5v11c-2-1-4.5-1-7 .5-2.5-1.5-5-1.5-7-.5zM10 5v11',
  pencil: 'M13.5 3.5l3 3-9 9H4.5v-3zM11.5 5.5l3 3',
  checklist: 'M4 6l2 2 3-3.5M4 13l2 2 3-3.5M11 7h5M11 14h5',
  star: 'M10 2.5l2.3 4.7 5.2.8-3.8 3.7.9 5.2-4.6-2.4-4.6 2.4.9-5.2-3.8-3.7 5.2-.8z',
};
