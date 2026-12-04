/**
 * Every built-in template as this host's authors insert it, from "Elements" (a type's default template) and
 * "Templates" (its named starters), in English and in Polish: each goes into an empty document and is validated with
 * the authoring kit; a named starter, a whole exercise ready to share, must have no issue and must compile.
 */
import { type Authoring, builtInEditors, createAuthoring, type InspectorField } from '@astl/astrolabe/editor';
import type { Engine } from '@astl/astrolabe/server';

export const LOCALES: readonly string[] = ['en', 'pl'];

/** The picture of a type whose zones or pins sit on one: an address the default URL policy takes, never loaded. */
const PICTURE = 'https://example.com/pictures/map.svg';

export interface TemplateCheck {
  /** Templates placed and validated: default and named, per locale. */
  readonly checked: number;
  /** Of them, named starters that compiled. */
  readonly starters: number;
  /** What went wrong, one line each; empty when all is well. */
  readonly problems: readonly string[];
}

type PictureField = Extract<InspectorField, { readonly kind: 'picture-regions' | 'picture-points' }>;
const isPictureField = (field: InspectorField): field is PictureField =>
  field.kind === 'picture-regions' || field.kind === 'picture-points';

/** `html` with a picture on its `tag` element, as the insert menu asks the author for one before such a type. */
function withPicture(authoring: Authoring, html: string, tag: string): string {
  const descriptor = authoring.descriptor(tag);
  const field = descriptor?.fields?.find(isPictureField);
  const start = html.indexOf(`<${tag} `);
  if (descriptor === null || field === undefined || start < 0) return html;
  const end = html.indexOf(`</${tag}>`, start) + `</${tag}>`.length;
  let element = authoring.update(html.slice(start, end), {
    kind: 'attribute',
    name: field.src,
    value: PICTURE,
  });
  if (descriptor.manifest.attributes.some((attribute) => attribute.name === 'alt'))
    element = authoring.update(element, { kind: 'attribute', name: 'alt', value: 'A map of the town' });
  return html.slice(0, start) + element + html.slice(end);
}

/** Checks every template with `engine`, which needs a secret: the starters are compiled. */
export async function checkTemplates(engine: Engine): Promise<TemplateCheck> {
  const problems: string[] = [];
  let checked = 0;
  let starters = 0;
  for (const locale of LOCALES) {
    const authoring = createAuthoring({ engine, descriptors: builtInEditors, locale });
    for (const descriptor of builtInEditors) {
      const tag = descriptor.manifest.tag;
      for (const template of [undefined, ...(descriptor.templates ?? []).map((t) => t.id)]) {
        const at = `${locale} ${tag} ${template ?? '(default)'}`;
        const empty = `<astl-doc lang="${locale}">\n</astl-doc>`;
        let html: string;
        try {
          html = withPicture(authoring, authoring.instantiate(tag, empty, template), tag);
        } catch (error) {
          problems.push(`${at}: ${error instanceof Error ? error.message : String(error)}`);
          continue;
        }
        // A type in running text (a gap) goes in a paragraph; a block or a starter goes on the page.
        const inline = template === undefined && descriptor.manifest.display === 'inline';
        let source = empty.replace('\n', `\n${inline ? `<p>${html}</p>` : html}\n`);
        // A default template brings what it needs on its page, as the insert menu adds it (a gap's word bank).
        if (template === undefined) source = authoring.withCompanion(tag, source) ?? source;
        const { issues } = authoring.validate(source);
        checked++;
        // Each issue reads as a sentence in the author's language: the code alone means its messages are missing.
        for (const issue of issues) {
          const sentence = authoring.describe(issue, source);
          if (sentence === issue.code || /[{}]/.test(sentence))
            problems.push(`${at}: ${issue.code} reads "${sentence}"`);
        }
        if (template === undefined) continue;
        starters++;
        if (issues.length > 0) problems.push(`${at}: ${issues.map((issue) => issue.code).join(', ')}`);
        const compiled = await engine.compile(source, { salt: at });
        if (!compiled.ok) problems.push(`${at}: does not compile`);
      }
    }
  }
  return { checked, starters, problems };
}
