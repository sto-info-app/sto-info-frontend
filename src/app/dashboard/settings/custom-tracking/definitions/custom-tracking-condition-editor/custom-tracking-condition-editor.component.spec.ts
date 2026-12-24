import { ComponentFixture, TestBed } from '@angular/core/testing';

import {
  CustomTrackingConditionAttribute as Attribute,
  CustomTrackingConditionMatch as Match,
  CustomTrackingConditionSet,
  CustomTrackingConditionValues,
} from 'src/app/models/custom-tracking.models';
import {
  aConfiguration,
  someConditionValues,
} from 'src/app/shared/custom-tracking/custom-tracking.testing';

import {
  conditionsForm,
  conditionsFromForm,
} from '../custom-tracking-conditions.utility';
import { CustomTrackingConditionEditorComponent } from './custom-tracking-condition-editor.component';

describe('CustomTrackingConditionEditorComponent', () => {
  const { limits } = aConfiguration();

  let fixture: ComponentFixture<CustomTrackingConditionEditorComponent>;
  let component: CustomTrackingConditionEditorComponent;

  const host = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const text = (): string => host().textContent ?? '';
  const stored = (): CustomTrackingConditionSet | null =>
    conditionsFromForm(component.form);

  const button = (label: string): HTMLButtonElement | undefined =>
    [...host().querySelectorAll('button')].find(
      candidate =>
        (candidate.getAttribute('aria-label') ??
          candidate.textContent?.trim()) === label,
    );

  /** The control a label with this text points at. */
  const labelled = <T extends HTMLElement>(label: string, index = 0): T => {
    const labels = [...host().querySelectorAll('label')].filter(
      candidate => candidate.textContent?.trim() === label,
    );

    return (labels[index].control ??
      host().querySelector(`#${labels[index].htmlFor}`)) as T;
  };

  const tick = (label: string): void => {
    const box = [...host().querySelectorAll('label')]
      .find(candidate => candidate.textContent?.trim() === label)
      ?.querySelector('input');

    box?.click();
    fixture.detectChanges();
  };

  const press = (label: string): void => {
    button(label)?.click();
    fixture.detectChanges();
  };

  const choose = (label: string, value: string): void => {
    const select = labelled<HTMLSelectElement>(label);

    select.value = value;
    select.dispatchEvent(new Event('change'));
    fixture.detectChanges();
  };

  const type = (label: string, value: string): void => {
    const input = labelled<HTMLInputElement>(label);

    input.value = value;
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  };

  const build = (
    set: CustomTrackingConditionSet | null = null,
    values: CustomTrackingConditionValues | null = someConditionValues(),
    valuesFailed = false,
  ): void => {
    fixture = TestBed.createComponent(CustomTrackingConditionEditorComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput(
      'form',
      conditionsForm(set, limits.MAX_CONDITION_LEVEL),
    );
    fixture.componentRef.setInput('kind', 'tab');
    fixture.componentRef.setInput('limits', limits);
    fixture.componentRef.setInput('values', values);
    fixture.componentRef.setInput('valuesFailed', valuesFailed);
    document.body.appendChild(host());
    fixture.detectChanges();
  };

  const classes = (...valueIds: string[]): CustomTrackingConditionSet => ({
    match: Match.ALL,
    conditions: [{ attribute: Attribute.CLASS, valueIds }],
  });

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CustomTrackingConditionEditorComponent],
    }).compileComponents();
  });

  it('says an item without conditions is for every character', () => {
    build();

    expect(text()).toContain('Which characters this tab appears on');
    expect(text()).toContain('All of them.');
    expect(stored()).toBeNull();
  });

  it('adds a condition on level and moves the keyboard to it', () => {
    build();

    press('Add a condition');

    expect(document.activeElement).toBe(labelled('Check the character’s'));

    type('Lowest level', '50');

    expect(stored()).toEqual({
      match: Match.ALL,
      conditions: [{ attribute: Attribute.LEVEL, minimum: 50, maximum: null }],
    });
  });

  it('asks for the ends the comparison uses', () => {
    build({
      match: Match.ALL,
      conditions: [{ attribute: Attribute.LEVEL, minimum: 10 }],
    });

    expect(text()).toContain('Lowest level');
    expect(text()).not.toContain('Highest level');

    choose('Level is', 'AT_MOST');
    expect(text()).not.toContain('Lowest level');

    choose('Level is', 'BETWEEN');
    type('Highest level', '5');
    expect(text()).toContain('The lowest level cannot be above the highest.');

    type('Highest level', '20');
    expect(stored()?.conditions[0]).toEqual({
      attribute: Attribute.LEVEL,
      minimum: 10,
      maximum: 20,
    });
  });

  it('ticks and unticks several values', () => {
    build(classes('tactical'));

    tick('Science');
    expect(stored()).toEqual(classes('tactical', 'science'));
    expect(component.form.dirty).toBe(true);

    tick('Tactical');
    expect(stored()).toEqual(classes('science'));

    tick('Science');
    expect(text()).toContain('Tick at least one class.');
    expect(component.form.invalid).toBe(true);
  });

  // The values of one attribute mean nothing to another.
  it('clears the values when the attribute changes', () => {
    build(classes('tactical'));

    choose('Check the character’s', Attribute.SEX);

    expect(text()).toContain('Female');
    expect(text()).not.toContain('Tactical');
    expect(stored()?.conditions).toEqual([
      { attribute: Attribute.SEX, valueIds: [] },
    ]);
  });

  it('offers all or any only once there are two conditions', () => {
    build(classes('tactical'));

    expect(text()).not.toContain('Show this tab when');

    press('Add a condition');
    choose('Show this tab when', Match.ANY);

    expect(stored()?.match).toBe(Match.ANY);
  });

  it('removes the condition asked for and moves the keyboard to Add', () => {
    build({
      match: Match.ALL,
      conditions: [
        { attribute: Attribute.LEVEL, minimum: 10, maximum: null },
        ...classes('tactical').conditions,
      ],
    });

    press('Remove condition 1');

    expect(stored()).toEqual(classes('tactical'));
    expect(document.activeElement).toBe(button('Add a condition'));
  });

  it('stops offering more at the ceiling', () => {
    build();

    for (let added = 0; added < limits.MAX_CONDITIONS_PER_ITEM; added++) {
      press('Add a condition');
    }

    expect(button('Add a condition')).toBeUndefined();
    expect(text()).toContain('already has as many conditions as it may');
  });

  // No box to untick and refused by the server, so keeping one would make the
  // form impossible to save.
  it('drops a value that is no longer offered', () => {
    build(classes('tactical', 'gone'));

    expect(stored()).toEqual(classes('tactical'));
  });

  it('keeps what is chosen until the lists arrive', () => {
    build(classes('tactical'), null);

    expect(text()).toContain('Loading the list to choose from.');
    expect(stored()).toEqual(classes('tactical'));
  });

  it('says when the lists could not be loaded', () => {
    build(classes('tactical'), null, true);

    expect(text()).toContain('could not be loaded');
  });
});
