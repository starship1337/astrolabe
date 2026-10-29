/**
 * Inspector models: what an inspector shows for one component element. Fields come from the EditorDescriptor, or
 * are derived from the manifest; controls follow the AttributeSpec types. Plain data, so any UI can render them.
 */
import {
  type AttributeSpec,
  allAttributes,
  type ComponentManifest,
  childElements,
  type EditorDescriptor,
  type ElementNode,
  type InspectorField,
  textContent,
} from '@astrolabe/core';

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

export interface SelectFieldModel extends FieldTexts {
  readonly kind: 'attribute';
  readonly control: 'select';
  readonly name: string;
  /** The written value, else the default; '' (the "not set" option) when neither. */
  readonly value: string;
  readonly options: readonly InspectorOption[];
}

export interface TextListFieldModel extends FieldTexts {
  readonly kind: 'text-list';
  readonly tag: string;
  readonly values: readonly string[];
  /** null = unbounded. */
  readonly max: number | null;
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

export interface ChildChoiceModel {
  /** Position among the children with this tag, from 0 (what `child-choice` changes use). */
  readonly index: number;
  readonly id: string | null;
  /** The child's text, or a placeholder when it is empty. */
  readonly label: string;
  /** The written value; '' when absent. */
  readonly value: string;
  /**
   * The choices of this child. Enum source: the attribute's values, the same for every child (an absent or unknown
   * value matches none). Child source: each option child's id with its text, plus the "not set" option when the
   * value is absent and the written value itself when it names no option (so the control shows what the source says).
   */
  readonly options: readonly InspectorOption[];
}

export interface ChildChoiceFieldModel extends FieldTexts {
  readonly kind: 'child-choice';
  readonly tag: string;
  readonly attribute: string;
  /** Radios for the enum values of the attribute, a select for the ids of other children (`options`). */
  readonly control: 'radios' | 'select';
  readonly children: readonly ChildChoiceModel[];
}

export type InspectorFieldModel =
  | TextFieldModel
  | NumberFieldModel
  | CheckboxFieldModel
  | SelectFieldModel
  | TextListFieldModel
  | ChildFlagFieldModel
  | ChildChoiceFieldModel;

export interface InspectorModel {
  readonly tag: string;
  readonly id: string | null;
  /** Translated menu label of the type (the tag when there is no descriptor). */
  readonly label: string;
  /** Icon name from the descriptor. */
  readonly icon: string | null;
  readonly fields: readonly InspectorFieldModel[];
}

/** Texts the model needs: messages of the manifest namespace (with a fallback) and two kit strings. */
export interface InspectTexts {
  /** A message of the manifest's namespace, or `fallback` when the catalogs lack it. */
  readonly message: (key: string, fallback: string) => string;
  /** Label of the empty option of a select without a default. */
  readonly unset: string;
  /** Placeholder label of an empty child, `n` from 1. */
  readonly untitled: (n: number) => string;
}

const own = (el: ElementNode, name: string): string | null =>
  Object.hasOwn(el.attrs, name) ? (el.attrs[name] ?? '') : null;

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

/**
 * The fields an inspector shows: the descriptor's, else the derived ones. A manifest with variants also gets the
 * variant picker first (label `editor.variant`, values `editor.value.variant.<value>`), unless the fields have one.
 */
export function inspectorFields(
  manifest: ComponentManifest,
  descriptor: EditorDescriptor | null,
): readonly InspectorField[] {
  const fields = descriptor?.fields ?? deriveFields(manifest);
  if (manifest.variants === null || fields.some((f) => f.kind === 'attribute' && f.name === 'variant')) {
    return fields;
  }
  return [{ kind: 'attribute', name: 'variant', label: 'editor.variant' }, ...fields];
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
): InspectorFieldModel | null {
  const spec = allAttributes(manifest).find((s) => s.name === field.name);
  if (spec === undefined) return null;
  const name = spec.name;
  const label = texts.message(field.label, name);
  const help = field.help === undefined ? null : texts.message(field.help, '');
  const base = { kind: 'attribute' as const, name, label, help: help === '' ? null : help };
  const written = own(el, name);
  const required = spec.required === true;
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
  return { ...base, control: 'text', value: written ?? '', required };
}

function fieldModel(
  el: ElementNode,
  manifest: ComponentManifest,
  field: InspectorField,
  texts: InspectTexts,
): InspectorFieldModel | null {
  const help = field.help === undefined ? null : texts.message(field.help, '') || null;
  switch (field.kind) {
    case 'attribute':
      return attributeModel(el, manifest, field, texts);
    case 'text-list':
      return {
        kind: 'text-list',
        tag: field.tag,
        label: texts.message(field.label, field.tag),
        help,
        values: childElements(el, field.tag).map(textContent),
        max: manifest.children.find((c) => c.tag === field.tag)?.max ?? null,
      };
    case 'child-flag':
      return {
        kind: 'child-flag',
        tag: field.tag,
        attribute: field.attribute,
        label: texts.message(field.label, `${field.tag} ${field.attribute}`),
        help,
        children: childElements(el, field.tag).map((child, index) => ({
          index,
          id: own(child, 'id'),
          label: childLabel(child, index, texts),
          checked: own(child, field.attribute) !== null,
        })),
      };
    case 'child-choice': {
      const source = choiceSource(el, manifest, field, texts);
      if (source === null) return null;
      return {
        kind: 'child-choice',
        tag: field.tag,
        attribute: field.attribute,
        label: texts.message(field.label, `${field.tag} ${field.attribute}`),
        help,
        control: source.control,
        children: childElements(el, field.tag).map((child, index) => {
          const value = own(child, field.attribute) ?? '';
          const options = source.options(value);
          return { index, id: own(child, 'id'), label: childLabel(child, index, texts), value, options };
        }),
      };
    }
  }
}

/** A child listed by its text, or a numbered placeholder when it has none. */
function childLabel(child: ElementNode, index: number, texts: InspectTexts): string {
  return textContent(child).replace(/\s+/g, ' ').trim() || texts.untitled(index + 1);
}

/**
 * Where a child choice gets its choices. Without `options`: the attribute's enum values as radios, labelled by
 * `editor.value.<attribute>.<value>` (null when the attribute is no enum). With `options`, a child tag: the ids of
 * those children by their text, as a select that offers "not set" while the value is absent and keeps a written
 * value that names no option.
 */
function choiceSource(
  el: ElementNode,
  manifest: ComponentManifest,
  field: Extract<InspectorField, { kind: 'child-choice' }>,
  texts: InspectTexts,
): { readonly control: 'radios' | 'select'; readonly options: (value: string) => InspectorOption[] } | null {
  if (field.options === undefined) {
    const spec = manifest.children
      .find((c) => c.tag === field.tag)
      ?.attributes.find((a) => a.name === field.attribute);
    if (spec?.type !== 'enum') return null;
    const values = (spec.values ?? []).map((value) => ({
      value,
      label: texts.message(`editor.value.${spec.name}.${value}`, value),
    }));
    return { control: 'radios', options: () => values };
  }
  const choices = childElements(el, field.options).flatMap((option, index): InspectorOption[] => {
    const id = own(option, 'id');
    return id === null || id === '' ? [] : [{ value: id, label: childLabel(option, index, texts) }];
  });
  return {
    control: 'select',
    options: (value) =>
      value === ''
        ? [{ value: '', label: texts.unset }, ...choices]
        : choices.some((o) => o.value === value)
          ? choices
          : [...choices, { value, label: value }],
  };
}

/** The inspector model of a parsed component element. */
export function inspectorModel(
  el: ElementNode,
  manifest: ComponentManifest,
  descriptor: EditorDescriptor | null,
  texts: InspectTexts,
): InspectorModel {
  const fields = inspectorFields(manifest, descriptor);
  return {
    tag: el.tag,
    id: own(el, 'id'),
    label: descriptor === null ? el.tag : texts.message(descriptor.label, el.tag),
    icon: descriptor?.icon ?? null,
    fields: fields.flatMap((f) => fieldModel(el, manifest, f, texts) ?? []),
  };
}
