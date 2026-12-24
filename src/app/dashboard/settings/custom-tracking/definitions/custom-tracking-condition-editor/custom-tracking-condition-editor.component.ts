import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  Input,
  OnChanges,
  afterNextRender,
  inject,
} from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';

import {
  CustomTrackingConditionAttribute,
  CustomTrackingConditionMatch,
  CustomTrackingConditionValue,
  CustomTrackingConditionValues,
  CustomTrackingLimits,
} from 'src/app/models/custom-tracking.models';

import {
  CUSTOM_TRACKING_CONDITION_ATTRIBUTES,
  CUSTOM_TRACKING_LEVEL_COMPARISONS,
  CustomTrackingConditionForm,
  CustomTrackingConditionsForm,
  conditionForm,
  usesMaximum,
  usesMinimum,
} from '../custom-tracking-conditions.utility';

/** Distinguishes one editor from another, for label associations. */
let nextConditionEditorId = 0;

/**
 * Which characters a section, tab or field appears on.
 *
 * Part of the form of whatever it describes rather than a form of its own, so
 * the conditions are saved, refused and abandoned with everything else about
 * it. The controls belong to that form; this only draws and arranges them.
 */
@Component({
  selector: 'app-custom-tracking-condition-editor',
  templateUrl: './custom-tracking-condition-editor.component.html',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule],
})
export class CustomTrackingConditionEditorComponent implements OnChanges {
  /** The controls behind the conditions. */
  @Input({ required: true }) form!: CustomTrackingConditionsForm;

  /** What they describe, in prose: "section", "tab" or "field". */
  @Input({ required: true }) kind!: string;

  /** The ceilings the server publishes. */
  @Input({ required: true }) limits!: CustomTrackingLimits;

  /** What each attribute can be, or null until the lists arrive. */
  @Input() values: CustomTrackingConditionValues | null = null;

  /** Whether those lists could not be loaded. */
  @Input() valuesFailed = false;

  /** Identifies this editor, so its labels point at its own controls. */
  readonly editorId = `custom-tracking-condition-editor-${nextConditionEditorId++}`;

  readonly attributes = CUSTOM_TRACKING_CONDITION_ATTRIBUTES;
  readonly comparisons = CUSTOM_TRACKING_LEVEL_COMPARISONS;
  readonly match = CustomTrackingConditionMatch;

  private readonly _host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly _injector = inject(Injector);

  /**
   * Drops chosen values that are no longer offered.
   *
   * They have no box to untick, and the server refuses a condition naming one,
   * so left in place they would make the form impossible to save.
   */
  ngOnChanges(): void {
    for (const condition of this.conditions) {
      const offered = new Set(this.valuesFor(condition).map(({ id }) => id));
      const { valueIds } = condition.controls;
      const kept = valueIds.value.filter(id => offered.has(id));

      if (this.values && kept.length < valueIds.value.length) {
        valueIds.setValue(kept);
      }
    }
  }

  /** The conditions, in order. */
  get conditions(): CustomTrackingConditionForm[] {
    return this.form.controls.conditions.controls;
  }

  /**
   * Whether another condition may be added.
   *
   * @returns True while there are fewer than the published ceiling.
   */
  get canAdd(): boolean {
    return this.conditions.length < this.limits.MAX_CONDITIONS_PER_ITEM;
  }

  /**
   * Whether a condition tests level rather than a list of values.
   *
   * @param condition - The condition.
   * @returns True for level.
   */
  isLevel(condition: CustomTrackingConditionForm): boolean {
    return (
      condition.controls.attribute.value ===
      CustomTrackingConditionAttribute.LEVEL
    );
  }

  /**
   * Whether a condition asks for a lowest level.
   *
   * @param condition - The condition.
   * @returns True for at least and between.
   */
  asksMinimum(condition: CustomTrackingConditionForm): boolean {
    return usesMinimum(condition.controls.comparison.value);
  }

  /**
   * Whether a condition asks for a highest level.
   *
   * @param condition - The condition.
   * @returns True for at most and between.
   */
  asksMaximum(condition: CustomTrackingConditionForm): boolean {
    return usesMaximum(condition.controls.comparison.value);
  }

  /**
   * The values a condition can list.
   *
   * @param condition - The condition.
   * @returns The attribute's values, or none for level or before they load.
   */
  valuesFor(
    condition: CustomTrackingConditionForm,
  ): CustomTrackingConditionValue[] {
    const attribute = condition.controls.attribute.value;

    return attribute === CustomTrackingConditionAttribute.LEVEL
      ? []
      : (this.values?.[attribute] ?? []);
  }

  /**
   * Adds an empty condition and moves the keyboard to it.
   */
  add(): void {
    this.form.controls.conditions.push(
      conditionForm(
        { attribute: CustomTrackingConditionAttribute.LEVEL },
        this.limits.MAX_CONDITION_LEVEL,
      ),
    );
    this.focus(`attribute-${this.conditions.length - 1}`);
  }

  /**
   * Removes a condition.
   *
   * The button that was pressed goes with it, so the keyboard is moved to the
   * one that would put it back rather than lost to the top of the page.
   *
   * @param index - Where the condition is.
   */
  remove(index: number): void {
    this.form.controls.conditions.removeAt(index);
    this.focus('add');
  }

  /**
   * Clears what was chosen for the attribute tested before.
   *
   * @param condition - The condition whose attribute changed.
   */
  onAttributeChange(condition: CustomTrackingConditionForm): void {
    condition.controls.valueIds.setValue([]);
  }

  /**
   * Whether a value is one of those a condition lists.
   *
   * @param condition - The condition.
   * @param id - The value.
   * @returns True when it is chosen.
   */
  isChosen(condition: CustomTrackingConditionForm, id: string): boolean {
    return condition.controls.valueIds.value.includes(id);
  }

  /**
   * Chooses a value, or stops choosing it.
   *
   * @param condition - The condition.
   * @param id - The value.
   */
  toggle(condition: CustomTrackingConditionForm, id: string): void {
    const { valueIds } = condition.controls;

    valueIds.setValue(
      this.isChosen(condition, id)
        ? valueIds.value.filter(chosen => chosen !== id)
        : [...valueIds.value, id],
    );
    valueIds.markAsDirty();
  }

  /**
   * Puts the keyboard on one of this editor's controls once it is drawn.
   *
   * @param control - The end of the control's identifier.
   */
  private focus(control: string): void {
    afterNextRender(
      () =>
        this._host.nativeElement
          .querySelector<HTMLElement>(`#${this.editorId}-${control}`)
          ?.focus(),
      { injector: this._injector },
    );
  }
}
