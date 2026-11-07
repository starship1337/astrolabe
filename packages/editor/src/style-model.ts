/**
 * What the first load of the kit reads: the declarations of a style as a map, the host's fonts and the layouts. A
 * layout's source goes through the format's rules like any other.
 */

/** The declarations of a `style` value as a map, read as they are written (they come from the allow-list). */
export const styleMapOf = (style: string): ReadonlyMap<string, string> =>
  new Map(
    style.split(';').flatMap((part): [string, string][] => {
      const at = part.indexOf(':');
      return at < 0
        ? []
        : [
            [
              part.slice(0, at).trim().toLowerCase(),
              part
                .slice(at + 1)
                .trim()
                .toLowerCase(),
            ],
          ];
    }),
  );

/** A font a host offers (`defineEditor({ fonts })`): its name in the menus, and its CSS stack. */
export interface EditorFont {
  readonly name: string;
  readonly stack: string;
}

/** The default list: stacks every system has, nothing to download or license. */
export const DEFAULT_FONTS: readonly EditorFont[] = [
  { name: 'Arial', stack: 'Arial, Helvetica, sans-serif' },
  { name: 'Verdana', stack: 'Verdana, Geneva, sans-serif' },
  { name: 'Georgia', stack: 'Georgia, serif' },
  { name: 'Times New Roman', stack: '"Times New Roman", Times, serif' },
  { name: 'Courier New', stack: '"Courier New", Courier, monospace' },
];

/** The theme's colours an author can pick, by number: `var(--astl-palette-<n>)`. */
export const PALETTE_SIZE = 8;

/** The layouts of the insert menu's "Layout" group. */
export type LayoutName = 'two' | 'three' | 'wide-narrow' | 'narrow-wide' | 'picture-text';

export const LAYOUTS: readonly LayoutName[] = ['two', 'three', 'wide-narrow', 'narrow-wide', 'picture-text'];

const column = (content = '<p></p>', grow?: number) =>
  `<astl-column${grow === undefined ? '' : ` style="flex-grow: ${grow}"`}>${content}</astl-column>`;

/** The source of a layout; `picture-text` takes the source of its picture. */
export function layoutHtml(name: LayoutName, picture = ''): string {
  const columns =
    name === 'two'
      ? column() + column()
      : name === 'three'
        ? column() + column() + column()
        : name === 'wide-narrow'
          ? column('<p></p>', 2) + column()
          : name === 'narrow-wide'
            ? column() + column('<p></p>', 2)
            : column(picture.startsWith('<figure') ? picture : `<p>${picture}</p>`) + column();
  const shape = name === 'picture-text' ? ' style="align-items: start"' : '';
  return `<astl-columns${shape}>${columns}</astl-columns>`;
}
