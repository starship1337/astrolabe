/**
 * Inspector models: what an inspector shows for one component element. Fields come from the EditorDescriptor, or
 * are derived from the manifest; controls follow the AttributeSpec types. Every component also gets `variant` (when
 * its manifest has variants) and `style-template` (when templates are offered for it), after those fields. A Check
 * element (`astl-check`) has a model of its own (`Authoring.inspect`). Plain data, so any UI can render them.
 */
import {
  type AttributeSpec,
  allAttributes,
  type ComponentManifest,
  type EditorDescriptor,
  type ElementNode,
  INLINE_TAGS,
  type InspectorField,
  isUngradedElement,
  type MessageParams,
  type MusicKind,
  type Node,
  PICTURE_TAGS,
  STYLE_TEMPLATE_ATTRIBUTE,
  textContent,
  tokensOf,
} from '@astl/core';
import type { FormulaNotation } from '@astl/core/formula';

export interface InspectorOption {
  readonly value: string;
  readonly label: string;
}

interface FieldTexts {
  /** Translated label. */
  readonly label: string;
  /** Translated help text, or null. */
  readonly help: string | null;
}

export interface TextFieldModel extends FieldTexts {
  readonly kind: 'attribute';
  readonly control: 'text';
  readonly name: string;
  /** The written value; '' when absent. */
  readonly value: string;
  readonly required: boolean;
  /**
   * The files a `url` attribute takes (the field's `accept`), to upload or, for pictures, to pick from the host's
   * library; or null: the address is typed.
   */
  readonly accept: string | null;
  /** The element's attribute an uploaded or picked picture's alt text fills in while it is empty. */
  readonly alt?: string;
  /**
   * The notation of a formula the attribute holds now (the field's `formula`, by the element's attribute it names):
   * typed in the formula field students type in. Absent or null: a text box.
   */
  readonly formula?: FormulaNotation | null;
  /** The text keeps its line breaks: a text area. */
  readonly multiline?: boolean;
  /** What stands for the text while there is none: a figure's description. */
  readonly placeholder?: string;
}

export interface NumberFieldModel extends FieldTexts {
  readonly kind: 'attribute';
  readonly control: 'number';
  readonly name: string;
  /** The written value, else the manifest default; '' when neither. */
  readonly value: string;
  readonly min: number | null;
  readonly max: number | null;
  /** `1` for integers. */
  readonly step: 'any' | '1';
  readonly required: boolean;
}

export interface CheckboxFieldModel extends FieldTexts {
  readonly kind: 'attribute';
  readonly control: 'checkbox';
  readonly name: string;
  readonly checked: boolean;
}

export interface CheckedOption extends InspectorOption {
  readonly checked: boolean;
}

/**
 * A checkbox for each value a `tokens` attribute may list: ticked when it is written, or in the default while nothing
 * is. A change writes the ticked ones, with spaces between them (an attribute change), and with none left takes the
 * attribute away.
 */
export interface CheckboxesFieldModel extends FieldTexts {
  readonly kind: 'attribute';
  readonly control: 'checkboxes';
  readonly name: string;
  readonly options: readonly CheckedOption[];
  /** At least one stays ticked: the attribute is needed, or without it the element has its default. */
  readonly required: boolean;
}

export interface SelectFieldModel extends FieldTexts {
  readonly kind: 'attribute';
  readonly control: 'select';
  readonly name: string;
  /** The written value, else the default; '' (the "not set" option) when neither. */
  readonly value: string;
  readonly options: readonly InspectorOption[];
}

/** The element's own plain text, on one line (a badge's): a change replaces its whole content (`kind: 'text'`). */
export interface ContentTextFieldModel extends FieldTexts {
  readonly kind: 'text';
  /** No attribute's: what the field is named by, as other fields are by theirs. */
  readonly name: 'text';
  readonly value: string;
}

/**
 * The notation of music (`astl-music`), the element's own content, line by line, with the music as students see it under
 * it. A change replaces it whole (`kind: 'text'`). What of it cannot be read is among the element's issues, which say
 * the line, counted as here: from the first one with something in it.
 */
export interface MusicFieldModel extends FieldTexts {
  readonly kind: 'music';
  /** No attribute's: what the field is named by, as other fields are by theirs. */
  readonly name: 'music';
  readonly value: string;
  /** How it is drawn. */
  readonly look: MusicKind;
  /** What it shows, in words: its alt text, else the description made from the notes; `''` with nothing to draw. */
  readonly alt: string;
}

/**
 * A figure's drawing (`astl-figure`), the element's own content: made on a board over the whole window
 * (`<astl-figure-dialog>`), which the field's button opens. A change replaces it whole (`kind: 'text'`).
 */
export interface DrawingFieldModel extends FieldTexts {
  readonly kind: 'drawing';
  /** No attribute's: what the field is named by, as other fields are by theirs. */
  readonly name: 'drawing';
  readonly value: string;
  /** The language of the figure's place, which the numbers on its axes are written in. */
  readonly lang: string;
}

export interface TextListFieldModel extends FieldTexts {
  readonly kind: 'text-list';
  readonly tag: string;
  readonly values: readonly string[];
  /** null = unbounded. */
  readonly max: number | null;
  /** Each value in a text area that keeps its line breaks. */
  readonly multiline: boolean;
}

export interface ChildFlagModel {
  /** Position among the children with this tag, from 0 (what `child-flag` changes use). */
  readonly index: number;
  readonly id: string | null;
  /** The child's text, or a placeholder when it is empty. */
  readonly label: string;
  readonly checked: boolean;
}

export interface ChildFlagFieldModel extends FieldTexts {
  readonly kind: 'child-flag';
  readonly tag: string;
  readonly attribute: string;
  readonly children: readonly ChildFlagModel[];
}

export interface ChildTextModel {
  /** Position among the children with this tag, from 0 (what `child-attributes` changes use). */
  readonly index: number;
  readonly id: string | null;
  /** The child's text, or a placeholder when it is empty. */
  readonly label: string;
  /** The written value; '' when absent. */
  readonly value: string;
}

export interface ChildTextFieldModel extends FieldTexts {
  readonly kind: 'child-text';
  readonly tag: string;
  readonly attribute: string;
  readonly children: readonly ChildTextModel[];
}

export interface ChildChoiceModel {
  /** Position among the children with this tag, from 0 (what `child-choice` changes use). */
  readonly index: number;
  readonly id: string | null;
  /** The child's text, or a placeholder when it is empty. */
  readonly label: string;
  /** The written value; '' when absent. */
  readonly value: string;
  /**
   * The choices of this child. Radios: the values of the attribute's enum, the same for every child (an absent or
   * unknown value matches none). A select or checkboxes: those values or each option child's id with its text, plus the
   * "not set" option when the value is absent (never for checkboxes; always, in the field's own words, where a child
   * may take `none`) and the written value itself, or each written id, that names no option (so the control shows what
   * the source says).
   */
  readonly options: readonly InspectorOption[];
}

export interface ChildChoiceFieldModel extends FieldTexts {
  readonly kind: 'child-choice';
  readonly tag: string;
  readonly attribute: string;
  /**
   * Radios for the enum values of the attribute, a select for them where a child may take `none` and for the ids of
   * other children (`options`), and a checkbox for each while a child takes several (`multiple`): the values are then
   * the ids with spaces between them, `''` for none.
   */
  readonly control: 'radios' | 'select' | 'checkboxes';
  readonly children: readonly ChildChoiceModel[];
}

/**
 * A column of a `child-table` field: one child attribute, its control picked by the attribute's type, or a select of
 * other children's ids (`options`).
 */
export interface ChildTableColumnModel {
  readonly attribute: string;
  /** Translated label. */
  readonly label: string;
  readonly control: 'text' | 'number' | 'select';
  /**
   * The choices of a select: the enum's values, or the ids of the children of the column's `options` tag by their
   * text (a row whose value is none of them shows it, or "not set").
   */
  readonly options: readonly InspectorOption[];
  readonly min: number | null;
  readonly max: number | null;
  /** `1` for integers. */
  readonly step: 'any' | '1';
  /** A required attribute is written empty rather than removed. */
  readonly required: boolean;
}

export interface ChildTableRowModel {
  /** Position among the children with this tag, from 0 (what `child-attributes` and `child-remove` use). */
  readonly index: number;
  readonly id: string | null;
  /** The child's text, or a placeholder when it is empty. */
  readonly label: string;
  /** The written value of each column, '' when absent. */
  readonly values: readonly string[];
  /**
   * With a `palette` column (1 to 8): the slot of the group palette the child shows, its own, else the next that no
   * other child names.
   */
  readonly palette?: number;
}

export interface ChildTableFieldModel extends FieldTexts {
  readonly kind: 'child-table';
  readonly tag: string;
  readonly columns: readonly ChildTableColumnModel[];
  readonly rows: readonly ChildTableRowModel[];
  /**
   * The attributes of a new row (`child-add`): a fresh local id, `<tag without astl->-<n>`, and for each required
   * attribute its first enum value, its minimum or ''.
   */
  readonly added: Readonly<Record<string, string>>;
  /** The manifest's bounds on the number of children; null = unbounded. */
  readonly min: number;
  readonly max: number | null;
}

export type PictureShape = 'rect' | 'circle' | 'polygon';

/** One zone of a `picture-regions` field, in percent of the picture (absent or invalid numbers read as 0). */
export interface PictureRegionModel {
  /** Position among the children with the field's tag, from 0 (what `child-*` changes use). */
  readonly index: number;
  readonly id: string;
  readonly shape: PictureShape;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly r: number;
  readonly points: readonly (readonly [number, number])[];
  readonly label: string;
  /** Whether the zone has the field's `flag` (a right place): drawn solid, the others dashed. */
  readonly flagged: boolean;
}

/** One pin of a `picture-points` field, in percent of the picture. */
export interface PicturePointModel {
  readonly index: number;
  readonly id: string;
  readonly x: number;
  readonly y: number;
  readonly label: string;
}

interface PictureFieldBase extends FieldTexts {
  readonly tag: string;
  /** The tag of the element with the picture: the URL policy is asked for its `srcAttribute`, as the engine does. */
  readonly elementTag: string;
  /** The element's attribute with the picture's address, and its value ('' when absent). */
  readonly srcAttribute: string;
  readonly src: string;
  /**
   * The element's attribute with the picture's alt text, which a picture from the host fills in while it is empty
   * (null: none), and its value ('' when absent).
   */
  readonly altAttribute: string | null;
  readonly alt: string;
}

export interface PictureRegionsFieldModel extends PictureFieldBase {
  readonly kind: 'picture-regions';
  /**
   * The shapes a zone may take: the values of the child's `shape` enum, or rectangles only when it has no `shape`
   * (then no `shape` is written).
   */
  readonly shapes: readonly PictureShape[];
  /**
   * The boolean attribute of a `child-flag` field on the same child tag (a hotspot's right places), whose zones are
   * drawn solid and the others dashed; null without one (every zone solid).
   */
  readonly flag: string | null;
  readonly regions: readonly PictureRegionModel[];
}

export interface PicturePointsFieldModel extends PictureFieldBase {
  readonly kind: 'picture-points';
  readonly points: readonly PicturePointModel[];
}

/** A question a Check element can check, in its `check-targets` field. */
export interface CheckTargetModel {
  /** Its source id. */
  readonly id: string;
  /** How authors know it on its page: its type and number ("Gap 2"). */
  readonly label: string;
  /** Whether this Check element checks it. */
  readonly checked: boolean;
  /** The name of another Check element of the page that checks it ("Check button 2"), or null. */
  readonly other: string | null;
}

/**
 * The questions a Check element checks (`for`): the graded questions of its page in order, each ticked when it checks
 * it; one another Check element has says which. A change writes `for` with the ticked ones in this order (empty for
 * none: it then checks nothing).
 */
export interface CheckTargetsFieldModel extends FieldTexts {
  readonly kind: 'check-targets';
  /** The attribute it writes: `for`. */
  readonly name: string;
  readonly targets: readonly CheckTargetModel[];
}

export type InspectorFieldModel =
  | TextFieldModel
  | ContentTextFieldModel
  | DrawingFieldModel
  | MusicFieldModel
  | NumberFieldModel
  | CheckboxFieldModel
  | CheckboxesFieldModel
  | SelectFieldModel
  | TextListFieldModel
  | ChildFlagFieldModel
  | ChildTextFieldModel
  | ChildChoiceFieldModel
  | ChildTableFieldModel
  | PictureRegionsFieldModel
  | PicturePointsFieldModel
  | CheckTargetsFieldModel;

export interface InspectorModel {
  readonly tag: string;
  readonly id: string | null;
  /** Translated menu label of the type (the tag when there is no descriptor). */
  readonly label: string;
  /** Icon name from the descriptor. */
  readonly icon: string | null;
  readonly fields: readonly InspectorFieldModel[];
  /**
   * The Check element that checks this question (`OutlineComponent.check`): its source id and its name ("Check button
   * 1"); absent or null when none does, or without the document (`Authoring.inspect` without `source`).
   */
  readonly checkedBy?: { readonly id: string; readonly name: string } | null;
  /**
   * True for an element of a graded type that one of its `ungraded` attributes leaves ungraded (a choice asking for an
   * opinion): it has no points, no Check and no help for students. Absent otherwise.
   */
  readonly ungraded?: boolean;
}

/** Texts the model needs: messages of the manifest namespace (with a fallback) and kit strings. */
export interface InspectTexts {
  /** A message of the manifest's namespace, or `fallback` when the catalogs lack it. */
  readonly message: (key: string, fallback: string, params?: MessageParams) => string;
  /** Label of the empty option of a select without a default. */
  readonly unset: string;
  /** Placeholder label of an empty child, `n` from 1. */
  readonly untitled: (n: number) => string;
  /** How picture fields number their zones and pins ("Zone 2", "Pin 2"), for a child of theirs without a label. */
  readonly region: (n: number) => string;
  readonly point: (n: number) => string;
  /** Kit labels of the variant and style template fields, used when the manifest's catalogs have none. */
  readonly variant: string;
  readonly styleTemplate: string;
  /** The style template option that writes nothing: the look around the element. */
  readonly sameAsDocument: string;
  /** What a picture shows, in words: its alt text, for a figure its author drew or music else the one made from it. */
  readonly picture: (picture: ElementNode) => string;
}

const own = (el: ElementNode, name: string): string | null =>
  Object.hasOwn(el.attrs, name) ? (el.attrs[name] ?? '') : null;

/**
 * The children with `tag` in document order, wherever they are in the element: a rich block's inline children sit in
 * its text (`updateElement` counts them the same way).
 */
const childrenOf = (el: ElementNode, tag: string): ElementNode[] =>
  el.children.flatMap((n) => (n.type !== 'element' ? [] : n.tag === tag ? [n] : childrenOf(n, tag)));

/**
 * Fields for a manifest without descriptor fields: type attributes, then private text children (text lists),
 * boolean and enum child attributes (child flags, child choices), then scoring and points. `id`, `v` and derived
 * attributes are left out.
 */
export function deriveFields(manifest: ComponentManifest): InspectorField[] {
  const attribute = (spec: AttributeSpec): InspectorField => ({
    kind: 'attribute',
    name: spec.name,
    label: `editor.${spec.name}`,
  });
  const editable = (spec: AttributeSpec) => spec.visibility !== 'derived';
  const scoring = manifest.scoring === null ? [] : ['scoring', 'points'];
  const common = allAttributes(manifest).filter((s) => scoring.includes(s.name));
  return [
    ...manifest.attributes.filter(editable).map(attribute),
    ...manifest.children
      .filter((c) => c.visibility === 'private' && c.content === 'text')
      .map((c): InspectorField => ({ kind: 'text-list', tag: c.tag, label: `editor.${c.tag}` })),
    ...manifest.children.flatMap((c) =>
      c.attributes
        .filter((a) => (a.type === 'boolean' || a.type === 'enum') && editable(a))
        .map(
          (a): InspectorField => ({
            kind: a.type === 'boolean' ? 'child-flag' : 'child-choice',
            tag: c.tag,
            attribute: a.name,
            label: `editor.${c.tag}.${a.name}`,
          }),
        ),
    ),
    ...common.map(attribute),
  ];
}

function selectOptions(
  manifest: ComponentManifest,
  spec: AttributeSpec,
  texts: InspectTexts,
): InspectorOption[] {
  const values =
    spec.name === 'scoring' && manifest.scoring !== null
      ? Object.keys(manifest.scoring.modes)
      : [...(spec.values ?? [])];
  return values.map((value) => ({
    value,
    label: texts.message(`editor.value.${spec.name}.${value}`, value),
  }));
}

function defaultOf(manifest: ComponentManifest, spec: AttributeSpec): string | null {
  if (spec.name === 'scoring' && manifest.scoring !== null) return manifest.scoring.default;
  return spec.default === undefined ? null : String(spec.default);
}

function attributeModel(
  el: ElementNode,
  manifest: ComponentManifest,
  field: Extract<InspectorField, { kind: 'attribute' }>,
  texts: InspectTexts,
  fallbackLabel: string = field.name,
  find: (id: string) => ElementNode | null = () => null,
): InspectorFieldModel | null {
  const spec = allAttributes(manifest).find((s) => s.name === field.name);
  if (spec === undefined) return null;
  const name = spec.name;
  const label = texts.message(field.label, fallbackLabel);
  const help = field.help === undefined ? null : texts.message(field.help, '');
  const base = { kind: 'attribute' as const, name, label, help: help === '' ? null : help };
  const written = own(el, name);
  const required = spec.required === true;
  // What another element of the document holds (the words of a drop's bank), when the document has it; or the element.
  const from =
    field.options === undefined
      ? null
      : field.options.from === undefined
        ? el
        : find(own(el, field.options.from) ?? '');
  if (from !== null && field.options !== undefined) {
    const value = written ?? '';
    return {
      ...base,
      control: 'select',
      value,
      options: optionsOf(choicesOf(from, field.options.tag, texts), texts)(value),
    };
  }
  const isScoring = name === 'scoring' && manifest.scoring !== null;
  if (spec.type === 'enum' || isScoring) {
    const options = selectOptions(manifest, spec, texts);
    const value = written ?? defaultOf(manifest, spec) ?? '';
    if (value === '' && !options.some((o) => o.value === ''))
      options.unshift({ value: '', label: texts.unset });
    else if (!options.some((o) => o.value === value)) options.push({ value, label: value });
    return { ...base, control: 'select', value, options };
  }
  if (spec.type === 'number' || spec.type === 'integer') {
    return {
      ...base,
      control: 'number',
      value: written ?? defaultOf(manifest, spec) ?? '',
      min: spec.min ?? null,
      max: spec.max ?? null,
      step: spec.type === 'integer' ? '1' : 'any',
      required,
    };
  }
  if (spec.type === 'boolean') return { ...base, control: 'checkbox', checked: written !== null };
  if (spec.type === 'tokens') {
    const ticked = tokensOf(written ?? defaultOf(manifest, spec));
    const options = selectOptions(manifest, spec, texts);
    return {
      ...base,
      control: 'checkboxes',
      options: options.map((option) => ({ ...option, checked: ticked.includes(option.value) })),
      required: required || defaultOf(manifest, spec) !== null,
    };
  }
  const accept = spec.type === 'url' ? (field.accept ?? null) : null;
  const kind = field.formula?.values[own(el, field.formula.by) ?? ''];
  const formula = kind === 'maths' || kind === 'chemistry' ? kind : null;
  const multiline = field.multiline === true ? { multiline: true } : {};
  const alt = accept === null || field.alt === undefined ? {} : { alt: field.alt };
  return { ...base, control: 'text', value: written ?? '', required, accept, formula, ...alt, ...multiline };
}

/** How a child that says nothing is listed: by the message its table names it with, or as a zone or a pin. */
interface Naming {
  readonly item?: string | undefined;
  readonly picture?: 'picture-regions' | 'picture-points' | undefined;
}

/** How the fields of a type name its `tag` children that say nothing, shown now or not. */
function namingOf(fields: readonly InspectorField[], tag: string): Naming {
  const naming: { item?: string; picture?: 'picture-regions' | 'picture-points' } = {};
  for (const field of fields) {
    if (!('tag' in field) || field.tag !== tag) continue;
    if (field.kind === 'picture-regions' || field.kind === 'picture-points') naming.picture = field.kind;
    else if (field.kind === 'child-table' && field.item !== undefined) naming.item = field.item;
  }
  return naming;
}

/** The shapes the zones of `tag` take: their `shape` enum's values, or rectangles only without one. */
function shapesOf(manifest: ComponentManifest, tag: string): PictureShape[] {
  const spec = manifest.children.find((c) => c.tag === tag)?.attributes.find((a) => a.name === 'shape');
  if (spec === undefined) return ['rect'];
  const shapes = (['rect', 'circle', 'polygon'] as const).filter((shape) => spec.values?.includes(shape));
  return shapes.length > 0 ? shapes : ['rect'];
}

function fieldModel(
  el: ElementNode,
  manifest: ComponentManifest,
  field: InspectorField,
  texts: InspectTexts,
  fields: readonly InspectorField[] = [field],
  find: (id: string) => ElementNode | null = () => null,
): InspectorFieldModel | null {
  const help = field.help === undefined ? null : texts.message(field.help, '') || null;
  const naming = 'tag' in field ? namingOf(fields, field.tag) : {};
  const words = 'tag' in field && manifest.content === 'flow' ? wordsAround(el, field.tag) : null;
  const childLabel = (child: ElementNode, index: number): string => {
    const word = words?.get(child);
    return labelOf(child, index, texts, naming) + (word === undefined ? '' : ` (${word})`);
  };
  switch (field.kind) {
    case 'attribute':
      return attributeModel(el, manifest, field, texts, field.name, find);
    case 'text-list':
      return {
        kind: 'text-list',
        tag: field.tag,
        label: texts.message(field.label, field.tag),
        help,
        values: childrenOf(el, field.tag).map(textContent),
        max: manifest.children.find((c) => c.tag === field.tag)?.max ?? null,
        multiline: field.multiline === true,
      };
    case 'child-flag': {
      const children = childrenOf(el, field.tag).map((child, index) => ({
        index,
        id: own(child, 'id'),
        label: childLabel(child, index),
        checked: own(child, field.attribute) !== null,
      }));
      // How many children there are and how many have the flag, for messages that say so ("2 of 3 correct").
      const counts = { count: children.length, checked: children.filter((c) => c.checked).length };
      const fallback = `${field.tag} ${field.attribute}`;
      const described = field.help === undefined ? null : texts.message(field.help, '', counts) || null;
      return {
        kind: 'child-flag',
        tag: field.tag,
        attribute: field.attribute,
        label: texts.message(field.label, fallback, counts),
        help: described,
        children,
      };
    }
    case 'child-text':
      return {
        kind: 'child-text',
        tag: field.tag,
        attribute: field.attribute,
        label: texts.message(field.label, `${field.tag} ${field.attribute}`),
        help,
        children: childrenOf(el, field.tag).map((child, index) => ({
          index,
          id: own(child, 'id'),
          label: childLabel(child, index),
          value: own(child, field.attribute) ?? '',
        })),
      };
    case 'child-choice': {
      const source = choiceSource(el, manifest, field, texts, fields);
      if (source === null) return null;
      return {
        kind: 'child-choice',
        tag: field.tag,
        attribute: field.attribute,
        label: texts.message(field.label, `${field.tag} ${field.attribute}`),
        help,
        control: source.control,
        children: childrenOf(el, field.tag).map((child, index) => {
          const value = own(child, field.attribute) ?? '';
          const options = source.options(value);
          return { index, id: own(child, 'id'), label: childLabel(child, index), value, options };
        }),
      };
    }
    case 'child-table':
      return childTable(el, manifest, field, texts, help, fields);
    case 'picture-regions':
    case 'picture-points': {
      const base = {
        tag: field.tag,
        label: texts.message(field.label, field.tag),
        help,
        elementTag: el.tag,
        srcAttribute: field.src,
        src: own(el, field.src) ?? '',
        altAttribute: field.alt ?? null,
        alt: field.alt === undefined ? '' : (own(el, field.alt) ?? ''),
      };
      const children = childrenOf(el, field.tag);
      if (field.kind === 'picture-points') {
        return {
          ...base,
          kind: 'picture-points',
          points: children.map((child, index) => ({
            index,
            id: own(child, 'id') ?? '',
            x: percent(own(child, 'x')),
            y: percent(own(child, 'y')),
            label: own(child, 'label') ?? '',
          })),
        };
      }
      const flag = fields.find((f) => f.kind === 'child-flag' && f.tag === field.tag);
      const flagName = flag !== undefined && 'attribute' in flag ? flag.attribute : null;
      return {
        ...base,
        kind: 'picture-regions',
        shapes: shapesOf(manifest, field.tag),
        flag: flagName,
        regions: children.map((child, index) => {
          const shape = own(child, 'shape');
          return {
            index,
            id: own(child, 'id') ?? '',
            shape: shape === 'circle' || shape === 'polygon' ? shape : 'rect',
            x: percent(own(child, 'x')),
            y: percent(own(child, 'y')),
            width: percent(own(child, 'width')),
            height: percent(own(child, 'height')),
            r: percent(own(child, 'r')),
            points: pointsOf(own(child, 'points')),
            label: own(child, 'label') ?? '',
            flagged: flagName !== null && own(child, flagName) !== null,
          };
        }),
      };
    }
  }
}

function childTable(
  el: ElementNode,
  manifest: ComponentManifest,
  field: Extract<InspectorField, { kind: 'child-table' }>,
  texts: InspectTexts,
  help: string | null,
  fields: readonly InspectorField[],
): ChildTableFieldModel | null {
  const spec = manifest.children.find((c) => c.tag === field.tag);
  if (spec === undefined) return null;
  // Shown only while the element has such a child (with the attribute named): one of a type's ways of answering.
  const present = field.present;
  if (
    present !== undefined &&
    !childrenOf(el, field.tag).some((c) => present === true || own(c, present) !== null)
  )
    return null;
  const columns = field.columns.flatMap((column): ChildTableColumnModel[] => {
    const attr = spec.attributes.find((a) => a.name === column.attribute);
    if (attr === undefined) return [];
    const number = attr.type === 'integer' || attr.type === 'number';
    const choices =
      column.options === undefined
        ? null
        : choicesOf(el, column.options, texts, namingOf(fields, column.options));
    return [
      {
        attribute: attr.name,
        label: texts.message(column.label, attr.name),
        control: attr.type === 'enum' || choices !== null ? 'select' : number ? 'number' : 'text',
        options:
          choices ??
          (attr.values ?? []).map((value) => ({
            value,
            label: texts.message(`editor.value.${attr.name}.${value}`, value),
          })),
        min: attr.min ?? null,
        max: attr.max ?? null,
        step: attr.type === 'integer' ? '1' : 'any',
        required: attr.required === true,
      },
    ];
  });
  const children = childrenOf(el, field.tag);
  const prefix = field.tag.replace(/^astl-/, '');
  const taken = new Set(children.map((child) => own(child, 'id')));
  let n = children.length + 1;
  while (taken.has(`${prefix}-${n}`)) n++;
  const added: Record<string, string> = { id: `${prefix}-${n}` };
  for (const attr of spec.attributes) {
    if (attr.required !== true || attr.name === 'id') continue;
    // Of a list, the first that no other child has: a second colour is another colour.
    const free = attr.values?.find((value) => !children.some((child) => own(child, attr.name) === value));
    added[attr.name] = free ?? attr.values?.[0] ?? (attr.min === undefined ? '' : String(attr.min));
  }
  const slots = columns.some((c) => c.attribute === PALETTE) ? paletteSlots(children) : null;
  return {
    kind: 'child-table',
    tag: field.tag,
    label: texts.message(field.label, field.tag),
    help,
    columns,
    rows: children.map((child, index) => ({
      index,
      id: own(child, 'id'),
      label: labelOf(child, index, texts, { item: field.item }),
      values: columns.map((c) => own(child, c.attribute) ?? ''),
      ...(slots === null ? {} : { palette: slots[index] ?? 1 }),
    })),
    added,
    min: spec.min,
    max: spec.max,
  };
}

const PALETTE = 'palette';

/**
 * The slot (1 to 8) of the group palette each child shows, as the components give them: its own `palette`, else the next
 * that none names, around again past the last.
 */
function paletteSlots(children: readonly ElementNode[]): number[] {
  const named = children.map((child) => Number(own(child, PALETTE)) || null);
  const free = [1, 2, 3, 4, 5, 6, 7, 8].filter((slot) => !named.includes(slot));
  let next = 0;
  return named.map((slot) => slot ?? free[next++ % free.length] ?? 1);
}

/** A coordinate in percent: a number from 0 to 100 (anything else reads as 0; out-of-range values are clamped). */
function percent(value: string | null): number {
  const n = Number.parseFloat(value ?? '');
  return Number.isFinite(n) ? Math.min(100, Math.max(0, n)) : 0;
}

/** Polygon points written as `x,y x,y ...`. */
export function pointsOf(value: string | null): (readonly [number, number])[] {
  return (value ?? '')
    .trim()
    .split(/\s+/)
    .filter((pair) => pair !== '')
    .map((pair) => {
      const [x = '', y = ''] = pair.split(',');
      return [percent(x), percent(y)] as const;
    });
}

/** Text with what its pictures say, as a screen reader reads it: a child may be only a picture (a card). */
function said(node: Node, picture: InspectTexts['picture']): string {
  if (node.type === 'text') return node.value;
  if (PICTURE_TAGS.has(node.tag)) return ` ${picture(node)} `;
  return node.children.map((child) => said(child, picture)).join('');
}

/**
 * A child listed by what it says. One that says nothing goes by its name: what its table calls it (`item`), a zone's
 * or a pin's label, else its number on the picture ("Zone 2"), or a numbered placeholder.
 */
function labelOf(child: ElementNode, index: number, texts: InspectTexts, naming: Naming = {}): string {
  const text = said(child, texts.picture).replace(/\s+/g, ' ').trim();
  if (text !== '') return text;
  const n = index + 1;
  if (naming.item !== undefined) return texts.message(naming.item, texts.untitled(n), { ...child.attrs, n });
  if (naming.picture === undefined) return texts.untitled(n);
  const label = (own(child, 'label') ?? '').replace(/\s+/g, ' ').trim();
  return label || (naming.picture === 'picture-regions' ? texts.region(n) : texts.point(n));
}

/**
 * The words that the `tag` children of a rich block are a letter or a part of, by the child: in a list, "o (dog)" says
 * which letter it is.
 */
function wordsAround(el: ElementNode, tag: string): ReadonlyMap<Node, string> {
  const places: { readonly child: Node; readonly from: number; readonly to: number }[] = [];
  let plain = '';
  const read = (node: Node): void => {
    if (node.type === 'text') {
      plain += node.value;
      return;
    }
    const edge = node.tag === tag || (INLINE_TAGS.has(node.tag) && node.children.length > 0) ? '' : '\n';
    plain += edge;
    const from = plain.length;
    node.children.forEach(read);
    if (node.tag === tag) places.push({ child: node, from, to: plain.length });
    plain += edge;
  };
  read(el);
  return new Map(
    places.flatMap(({ child, from, to }) => {
      const before = /[\p{L}\p{M}\p{N}]*$/u.exec(plain.slice(0, from))?.[0] ?? '';
      const after = /^[\p{L}\p{M}\p{N}]*/u.exec(plain.slice(to))?.[0] ?? '';
      return before + after === '' ? [] : [[child, before + plain.slice(from, to) + after] as const];
    }),
  );
}

/**
 * The options of a select showing `value`, from its `choices`: "not set" first while the value is absent (always, as
 * `none`, where that is an answer too), and a written value that names none of them kept at the end.
 */
const optionsOf =
  (choices: readonly InspectorOption[], texts: InspectTexts, none?: string) =>
  (value: string): InspectorOption[] => [
    ...(value === '' || none !== undefined ? [{ value: '', label: none ?? texts.unset }] : []),
    ...choices,
    ...(value === '' || choices.some((o) => o.value === value) ? [] : [{ value, label: value }]),
  ];

/** The ids of the `tag` children of `parent` (those with one), by their text, else by their name. */
function choicesOf(
  parent: ElementNode,
  tag: string,
  texts: InspectTexts,
  naming?: Naming,
): InspectorOption[] {
  return childrenOf(parent, tag).flatMap((option, index): InspectorOption[] => {
    const id = own(option, 'id');
    return id === null || id === '' ? [] : [{ value: id, label: labelOf(option, index, texts, naming) }];
  });
}

/**
 * Where a child choice gets its choices. Without `options`: the attribute's enum values, labelled by
 * `editor.value.<attribute>.<value>`, as radios, or in a select where a child may take `none` (null when the attribute
 * is no enum). With `options`, a child tag: the ids of those children by their text, in a select, or as checkboxes with
 * `multiple`, always or while the element has the attribute it names (a written id that names none kept at the end, so
 * it can be cleared).
 */
function choiceSource(
  el: ElementNode,
  manifest: ComponentManifest,
  field: Extract<InspectorField, { kind: 'child-choice' }>,
  texts: InspectTexts,
  fields: readonly InspectorField[],
):
  | (Pick<ChildChoiceFieldModel, 'control'> & { readonly options: (value: string) => InspectorOption[] })
  | null {
  const none = field.none === undefined ? undefined : texts.message(field.none, texts.unset);
  if (field.options === undefined) {
    const spec = manifest.children
      .find((c) => c.tag === field.tag)
      ?.attributes.find((a) => a.name === field.attribute);
    if (spec?.type !== 'enum') return null;
    const values = (spec.values ?? []).map((value) => ({
      value,
      label: texts.message(`editor.value.${spec.name}.${value}`, value),
    }));
    return none === undefined
      ? { control: 'radios', options: () => values }
      : { control: 'select', options: optionsOf(values, texts, none) };
  }
  const choices = choicesOf(el, field.options, texts, namingOf(fields, field.options));
  const { multiple } = field;
  if (multiple !== true && (multiple === undefined || own(el, multiple) === null))
    return { control: 'select', options: optionsOf(choices, texts, none) };
  const unknown = (value: string) => tokensOf(value).filter((id) => !choices.some((o) => o.value === id));
  return {
    control: 'checkboxes',
    options: (value) => [...choices, ...unknown(value).map((id) => ({ value: id, label: id }))],
  };
}

/**
 * A `style-template` select: `unset` (writes nothing), then the offered templates; a written value that is not
 * offered stays visible, so it can be seen and removed.
 */
export function styleTemplateField(
  el: ElementNode,
  label: string,
  unset: string,
  templates: readonly InspectorOption[],
): SelectFieldModel {
  const value = own(el, STYLE_TEMPLATE_ATTRIBUTE) ?? '';
  const options = [{ value: '', label: unset }, ...templates];
  if (!options.some((o) => o.value === value)) options.push({ value, label: value });
  return {
    kind: 'attribute',
    control: 'select',
    name: STYLE_TEMPLATE_ATTRIBUTE,
    label,
    help: null,
    value,
    options,
  };
}

/** The variant the element shows: its `variant` when the manifest has that value, else the default; null without variants. */
function variantOf(el: ElementNode, manifest: ComponentManifest): string | null {
  if (manifest.variants === null) return null;
  const written = own(el, 'variant');
  return written !== null && manifest.variants.values.includes(written) ? written : manifest.variants.default;
}

/**
 * Whether an element with these attributes has one of the values that a field's `when` asks for, as written or else by
 * the manifest's default; of a list (`tokens`), one of them in it.
 */
export function holdsWhen(
  when: { readonly attribute: string; readonly values: readonly string[] },
  attributes: Readonly<Record<string, string>>,
  manifest: ComponentManifest,
): boolean {
  const spec = allAttributes(manifest).find((s) => s.name === when.attribute);
  const own = Object.hasOwn(attributes, when.attribute) ? attributes[when.attribute] : undefined;
  const written = own ?? String(spec?.default ?? '');
  const held = spec?.type === 'tokens' ? written.split(/\s+/) : [written];
  return held.some((value) => when.values.includes(value));
}

/**
 * Whether a field applies to the element as written: to the variant it shows (a field with `variants` lists it), not
 * while it has the attribute or a child of the tag the field's `unless` names (an opinion's options have no
 * right one), while the attribute that `when` names has one of its values, and, where a child may take `none` of other
 * children, only with something to choose or a choice to take back.
 */
function applies(field: InspectorField, el: ElementNode, manifest: ComponentManifest): boolean {
  const has = (name: string) => own(el, name) !== null || childrenOf(el, name).length > 0;
  if ('unless' in field && field.unless !== undefined && has(field.unless)) return false;
  if ('variants' in field && field.variants !== undefined)
    if (!field.variants.includes(variantOf(el, manifest) ?? '')) return false;
  if ('when' in field && field.when !== undefined && !holdsWhen(field.when, el.attrs, manifest)) return false;
  if (field.kind !== 'child-choice') return true;
  return (
    field.none === undefined ||
    field.options === undefined ||
    has(field.options) ||
    childrenOf(el, field.tag).some((c) => own(c, field.attribute) !== null)
  );
}

/**
 * The fields every component gets after its own: `variant` and `style-template`, unless its own have them, shown now or
 * not (a match's layout, ruled out by its `multiple`).
 */
function commonFields(
  el: ElementNode,
  manifest: ComponentManifest,
  listed: readonly InspectorField[],
  texts: InspectTexts,
  templates: readonly InspectorOption[],
): InspectorFieldModel[] {
  const has = (name: string) => listed.some((f) => f.kind === 'attribute' && f.name === name);
  const out: InspectorFieldModel[] = [];
  if (manifest.variants !== null && !has('variant')) {
    const field = { kind: 'attribute', name: 'variant', label: 'editor.variant' } as const;
    const variant = attributeModel(el, manifest, field, texts, texts.variant);
    if (variant !== null) out.push(variant);
  }
  const written = own(el, STYLE_TEMPLATE_ATTRIBUTE) !== null;
  if ((templates.length > 0 || written) && !has(STYLE_TEMPLATE_ATTRIBUTE)) {
    const label = texts.message(`editor.${STYLE_TEMPLATE_ATTRIBUTE}`, texts.styleTemplate);
    out.push(styleTemplateField(el, label, texts.sameAsDocument, templates));
  }
  return out;
}

/**
 * The inspector model of a parsed component element. `templates`: the style templates offered for its tag at the
 * component scope, labelled. `find`: another element of the document by its id, for the fields that offer what it
 * holds (none by default).
 */
export function inspectorModel(
  el: ElementNode,
  manifest: ComponentManifest,
  descriptor: EditorDescriptor | null,
  texts: InspectTexts,
  templates: readonly InspectorOption[] = [],
  find: (id: string) => ElementNode | null = () => null,
): InspectorModel {
  const declared = descriptor?.fields ?? deriveFields(manifest);
  const fields = declared
    .filter((f) => applies(f, el, manifest))
    .flatMap((f) => fieldModel(el, manifest, f, texts, declared, find) ?? []);
  return {
    tag: el.tag,
    id: own(el, 'id'),
    label: descriptor === null ? el.tag : texts.message(descriptor.label, el.tag),
    icon: descriptor?.icon ?? null,
    fields: [...fields, ...commonFields(el, manifest, declared, texts, templates)],
    ...(isUngradedElement(manifest, el.attrs) ? { ungraded: true } : {}),
  };
}
