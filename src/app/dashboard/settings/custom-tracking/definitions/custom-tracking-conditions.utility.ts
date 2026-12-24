import {
  AbstractControl,
  FormArray,
  FormControl,
  FormGroup,
  ValidationErrors,
} from '@angular/forms';

import {
  CustomTrackingCondition,
  CustomTrackingConditionAttribute,
  CustomTrackingConditionMatch,
  CustomTrackingConditionSet,
  CustomTrackingConditionValues,
} from 'src/app/models/custom-tracking.models';

/** The ways a level can be tested. */
export enum CustomTrackingLevelComparison {
  AT_LEAST = 'AT_LEAST',
  AT_MOST = 'AT_MOST',
  BETWEEN = 'BETWEEN',
}

/** What each thing that can be tested is called. */
const ATTRIBUTE_LABELS: Record<CustomTrackingConditionAttribute, string> = {
  LEVEL: 'Level',
  CLASS: 'Class',
  ALLEGIANCE: 'Allegiance',
  FACTION: 'Faction',
  SPECIES: 'Species',
  SEX: 'Sex',
  RECRUIT_TYPE: 'Recruit type',
};

/** Everything that can be tested, in the order it is offered. */
export const CUSTOM_TRACKING_CONDITION_ATTRIBUTES: readonly {
  value: CustomTrackingConditionAttribute;
  label: string;
}[] = [
  CustomTrackingConditionAttribute.LEVEL,
  CustomTrackingConditionAttribute.CLASS,
  CustomTrackingConditionAttribute.ALLEGIANCE,
  CustomTrackingConditionAttribute.FACTION,
  CustomTrackingConditionAttribute.SPECIES,
  CustomTrackingConditionAttribute.SEX,
  CustomTrackingConditionAttribute.RECRUIT_TYPE,
].map(value => ({ value, label: ATTRIBUTE_LABELS[value] }));

/** The ways a level can be tested, as they are offered. */
export const CUSTOM_TRACKING_LEVEL_COMPARISONS: readonly {
  value: CustomTrackingLevelComparison;
  label: string;
}[] = [
  { value: CustomTrackingLevelComparison.AT_LEAST, label: 'At least' },
  { value: CustomTrackingLevelComparison.AT_MOST, label: 'At most' },
  { value: CustomTrackingLevelComparison.BETWEEN, label: 'Between' },
];

/** The controls behind one condition. */
export type CustomTrackingConditionForm = FormGroup<{
  attribute: FormControl<CustomTrackingConditionAttribute>;
  comparison: FormControl<CustomTrackingLevelComparison>;
  minimum: FormControl<number | null>;
  maximum: FormControl<number | null>;
  valueIds: FormControl<string[]>;
}>;

/** The controls behind an item's whole set of conditions. */
export type CustomTrackingConditionsForm = FormGroup<{
  match: FormControl<CustomTrackingConditionMatch>;
  conditions: FormArray<CustomTrackingConditionForm>;
}>;

/**
 * Builds the controls for an item's conditions.
 *
 * @param set - What is stored, or null where the item always shows.
 * @param maximumLevel - The highest level the server accepts.
 * @returns The controls, filled in.
 */
export function conditionsForm(
  set: CustomTrackingConditionSet | null | undefined,
  maximumLevel: number,
): CustomTrackingConditionsForm {
  return new FormGroup({
    match: new FormControl(set?.match ?? CustomTrackingConditionMatch.ALL, {
      nonNullable: true,
    }),
    conditions: new FormArray(
      (set?.conditions ?? []).map(condition =>
        conditionForm(condition, maximumLevel),
      ),
    ),
  });
}

/**
 * Builds the controls for one condition.
 *
 * Every control exists whichever attribute is chosen. Only the ones the
 * attribute uses are drawn, checked and sent.
 *
 * @param condition - The condition.
 * @param maximumLevel - The highest level the server accepts.
 * @returns The controls, filled in.
 */
export function conditionForm(
  condition: CustomTrackingCondition,
  maximumLevel: number,
): CustomTrackingConditionForm {
  const minimum = condition.minimum ?? null;
  const maximum = condition.maximum ?? null;

  return new FormGroup(
    {
      attribute: new FormControl(condition.attribute, { nonNullable: true }),
      comparison: new FormControl(comparisonOf(minimum, maximum), {
        nonNullable: true,
      }),
      minimum: new FormControl(minimum),
      maximum: new FormControl(maximum),
      valueIds: new FormControl(condition.valueIds ?? [], {
        nonNullable: true,
      }),
    },
    {
      validators: (control: AbstractControl): ValidationErrors | null => {
        const problem = conditionProblem(
          control as CustomTrackingConditionForm,
          maximumLevel,
        );

        return problem ? { condition: problem } : null;
      },
    },
  );
}

/**
 * Reads what to store back out of the controls.
 *
 * @param form - The controls.
 * @returns The conditions, or null where there are none.
 */
export function conditionsFromForm(
  form: CustomTrackingConditionsForm,
): CustomTrackingConditionSet | null {
  const { match, conditions } = form.getRawValue();

  if (conditions.length === 0) {
    return null;
  }

  return {
    match,
    conditions: conditions.map(entered =>
      entered.attribute === CustomTrackingConditionAttribute.LEVEL
        ? {
            attribute: entered.attribute,
            minimum: usesMinimum(entered.comparison) ? entered.minimum : null,
            maximum: usesMaximum(entered.comparison) ? entered.maximum : null,
          }
        : { attribute: entered.attribute, valueIds: entered.valueIds },
    ),
  };
}

/**
 * Whether a comparison has a lower end.
 *
 * @param comparison - How the level is tested.
 * @returns True for at least and between.
 */
export function usesMinimum(
  comparison: CustomTrackingLevelComparison,
): boolean {
  return comparison !== CustomTrackingLevelComparison.AT_MOST;
}

/**
 * Whether a comparison has an upper end.
 *
 * @param comparison - How the level is tested.
 * @returns True for at most and between.
 */
export function usesMaximum(
  comparison: CustomTrackingLevelComparison,
): boolean {
  return comparison !== CustomTrackingLevelComparison.AT_LEAST;
}

/**
 * What an attribute is called in the middle of a sentence.
 *
 * @param attribute - The attribute.
 * @returns Its name in lower case.
 */
function attributeNoun(attribute: CustomTrackingConditionAttribute): string {
  return ATTRIBUTE_LABELS[attribute].toLowerCase();
}

/**
 * Says which characters an item appears on, to follow "Appears only on".
 *
 * @param set - The item's conditions, or null where it has none.
 * @param values - What the identifiers in them are called, or null until that
 *   is known.
 * @returns The words, or null where the item always shows.
 */
export function describeConditions(
  set: CustomTrackingConditionSet | null | undefined,
  values: CustomTrackingConditionValues | null,
): string | null {
  if (!set) {
    return null;
  }

  const described = set.conditions.map(condition =>
    describeCondition(condition, values),
  );

  if (described.length === 1) {
    return `characters with ${described[0]}`;
  }

  const match =
    set.match === CustomTrackingConditionMatch.ANY ? 'any of' : 'all of';

  return `characters with ${match}: ${described.join('; ')}`;
}

/**
 * Says what one condition asks for.
 *
 * @param condition - The condition.
 * @param values - What its identifiers are called, or null until known.
 * @returns The words.
 */
function describeCondition(
  condition: CustomTrackingCondition,
  values: CustomTrackingConditionValues | null,
): string {
  const { attribute } = condition;

  if (attribute === CustomTrackingConditionAttribute.LEVEL) {
    return describeLevel(condition.minimum ?? null, condition.maximum ?? null);
  }

  const ids = condition.valueIds ?? [];
  const noun = attributeNoun(attribute);

  if (!values) {
    return `${noun} (${ids.length} chosen)`;
  }

  const names = ids.map(
    id =>
      values[attribute].find(value => value.id === id)?.name ??
      'a value that no longer exists',
  );

  return `${noun} ${new Intl.ListFormat('en-GB', { type: 'disjunction' }).format(names)}`;
}

/**
 * Says what a condition on level asks for.
 *
 * @param minimum - The lowest level, or null for no lower end.
 * @param maximum - The highest level, or null for no upper end.
 * @returns The words.
 */
function describeLevel(minimum: number | null, maximum: number | null): string {
  if (maximum === null) {
    return `level ${minimum} or higher`;
  }

  if (minimum === null) {
    return `level ${maximum} or lower`;
  }

  return minimum === maximum
    ? `level ${minimum}`
    : `level ${minimum} to ${maximum}`;
}

/**
 * Which comparison a stored level range was entered as.
 *
 * @param minimum - The lowest level, or null.
 * @param maximum - The highest level, or null.
 * @returns The comparison.
 */
function comparisonOf(
  minimum: number | null,
  maximum: number | null,
): CustomTrackingLevelComparison {
  if (maximum === null) {
    return CustomTrackingLevelComparison.AT_LEAST;
  }

  return minimum === null
    ? CustomTrackingLevelComparison.AT_MOST
    : CustomTrackingLevelComparison.BETWEEN;
}

/**
 * Finds what is stopping a condition from being saved.
 *
 * @param form - The condition's controls.
 * @param maximumLevel - The highest level the server accepts.
 * @returns What to tell the user, or null where nothing is wrong.
 */
function conditionProblem(
  form: CustomTrackingConditionForm,
  maximumLevel: number,
): string | null {
  const { attribute, comparison, minimum, maximum, valueIds } =
    form.getRawValue();

  if (attribute !== CustomTrackingConditionAttribute.LEVEL) {
    return valueIds.length === 0
      ? `Tick at least one ${attributeNoun(attribute)}.`
      : null;
  }

  const isLevel = (level: number | null): level is number =>
    level !== null &&
    Number.isInteger(level) &&
    level >= 0 &&
    level <= maximumLevel;

  if (
    (usesMinimum(comparison) && !isLevel(minimum)) ||
    (usesMaximum(comparison) && !isLevel(maximum))
  ) {
    return `Enter a whole level from 0 to ${maximumLevel}.`;
  }

  return comparison === CustomTrackingLevelComparison.BETWEEN &&
    Number(minimum) > Number(maximum)
    ? 'The lowest level cannot be above the highest.'
    : null;
}
