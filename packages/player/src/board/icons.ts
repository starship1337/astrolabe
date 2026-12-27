/** The icons of the board and of what its controls serve, 24 by 24: strokes in the button's own colour. */
import { html, type TemplateResult } from 'lit';

const circle = (x: number, y: number, rx: number, ry = rx): string =>
  `M${x - rx} ${y}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0-${2 * rx} 0`;

export type Icon =
  | 'select'
  | 'pen'
  | 'eraser'
  | 'line'
  | 'arrow'
  | 'rect'
  | 'ellipse'
  | 'shapes'
  | 'figures'
  | 'text'
  | 'formula'
  | 'axes'
  | 'enter'
  | 'done'
  | 'undo'
  | 'redo'
  | 'delete'
  | 'copy'
  | 'window'
  | 'zoomIn'
  | 'zoomOut'
  | 'thick'
  | 'large'
  | 'bold'
  | 'dashed'
  | 'fill'
  | 'task';

/** An icon of one's own: its paths, and a stroke's width where it is not 1.9. */
export type OwnIcon = readonly [d: string, width?: number];

const ICONS: Readonly<Record<Icon, OwnIcon>> = {
  select: ['M5.5 3.8l12.7 7.3-5.6 1.6-2.8 5.2z'],
  pen: ['M4.5 19.5l1-4.2L16.6 4.2a1.9 1.9 0 0 1 2.7 0l.5.5a1.9 1.9 0 0 1 0 2.7L8.7 18.5zM14.4 6.4l3.2 3.2'],
  eraser: [
    'M8.2 19.5l-3.6-3.6a1.8 1.8 0 0 1 0-2.6l8.3-8.3a1.8 1.8 0 0 1 2.6 0l4 4a1.8 1.8 0 0 1 0 2.6l-7.9 7.9zM8.9 9.1l6.5 6.5M8.2 19.5h11.3',
  ],
  line: ['M5 19L19 5'],
  arrow: ['M5 19L19 5M10.5 5H19v8.5'],
  rect: ['M4 6h16v12H4z'],
  ellipse: [circle(12, 12, 8.5, 6.7)],
  shapes: [`M4 4h9v9H4z${circle(15.2, 15.2, 5)}`],
  figures: ['M3.5 19h17L9.5 5zM8.2 19a5 5 0 0 0-1.6-4.2'],
  text: ['M5 7V4.8h14V7M12 4.8v14.4M9 19.2h6'],
  formula: ['M3 13.2l2.4-1.2 3.4 7.4L12.6 5H21M14.2 10.6l5.4 6.4M19.6 10.6l-5.4 6.4'],
  axes: ['M5 3.5V19h15.5M2.6 6L5 3.5 7.4 6M18 16.6l2.5 2.4-2.5 2.4M8.3 14.8c4.4-.4 7-3.3 8.4-8.9'],
  enter: ['M19.5 5v6.5a2.5 2.5 0 0 1-2.5 2.5H5M9 10l-4 4 4 4'],
  done: ['M5 12.5l4.5 4.5L19 7.5'],
  undo: ['M9 13.5L4.5 9 9 4.5M4.5 9h9.3a5.2 5.2 0 0 1 0 10.4H10'],
  redo: ['M15 13.5L19.5 9 15 4.5M19.5 9h-9.3a5.2 5.2 0 0 0 0 10.4H14'],
  delete: ['M4.5 7h15M9.2 7V4.5h5.6V7M6.5 7l.9 12.5h9.2L17.5 7M10.3 10.7v5.2M13.7 10.7v5.2'],
  copy: ['M9 9h10.5v10.5H9zM15 9V4.5H4.5V15H9'],
  window: ['M14 4.5h5.5V10M19.5 4.5L13 11M10 19.5H4.5V14M4.5 19.5L11 13'],
  zoomIn: ['M12 5.5v13M5.5 12h13'],
  zoomOut: ['M5.5 12h13'],
  thick: ['M4.5 12h15', 5.5],
  large: ['M3 18.5L7.6 6.5h.8L13 18.5M4.6 14.5h6.8M15 18.5l2.9-7.5h.5l2.9 7.5M16 16h4.3'],
  bold: ['M7.6 5h5.1a3.45 3.45 0 0 1 0 6.9H7.6zM7.6 11.9h5.9a3.55 3.55 0 0 1 0 7.1H7.6z', 2.7],
  dashed: ['M3.5 12h4M10 12h4M16.5 12h4'],
  fill: ['M4 5h16v14H4zM4 14L13 5M4 19L18 5M9.5 19L20 8.5M15 19l5-5'],
  task: ['M6 3.8h12v16.4H6zM9 8.2h6M9 12h6M9 15.8h3.5'],
};

export function drawIcon(icon: Icon | OwnIcon): TemplateResult {
  const [d, width = 1.9] = typeof icon === 'string' ? ICONS[icon] : icon;
  return html`<svg class="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"
    ><path d=${d} stroke-width=${width}></path
  ></svg>`;
}
