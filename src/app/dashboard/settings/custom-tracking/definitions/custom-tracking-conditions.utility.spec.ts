import {
  CustomTrackingCondition,
  CustomTrackingConditionAttribute as Attribute,
  CustomTrackingConditionMatch as Match,
} from 'src/app/models/custom-tracking.models';
import { someConditionValues } from 'src/app/shared/custom-tracking/custom-tracking.testing';

import {
  CUSTOM_TRACKING_CONDITION_ATTRIBUTES,
  CustomTrackingLevelComparison as Comparison,
  conditionForm,
  conditionsForm,
  conditionsFromForm,
  describeConditions,
} from './custom-tracking-conditions.utility';

describe('custom tracking conditions', () => {
  const MAXIMUM_LEVEL = 65;

  const level = (
    minimum: number | null,
    maximum: number | null,
  ): CustomTrackingCondition => ({
    attribute: Attribute.LEVEL,
    minimum,
    maximum,
  });

  const problem = (
    condition: CustomTrackingCondition,
    comparison?: Comparison,
  ): unknown => {
    const form = conditionForm(condition, MAXIMUM_LEVEL);

    if (comparison) {
      form.controls.comparison.setValue(comparison);
    }

    return form.getError('condition');
  };

  it('offers every attribute there is', () => {
    expect(
      CUSTOM_TRACKING_CONDITION_ATTRIBUTES.map(({ value }) => value).sort(),
    ).toEqual(Object.values(Attribute).sort());
  });

  describe('the form', () => {
    it('starts with nothing, which stores nothing', () => {
      const form = conditionsForm(null, MAXIMUM_LEVEL);

      expect(form.valid).toBe(true);
      expect(conditionsFromForm(form)).toBeNull();
    });

    it.each([
      [level(50, null), Comparison.AT_LEAST],
      [level(null, 20), Comparison.AT_MOST],
      [level(10, 20), Comparison.BETWEEN],
    ])('reads %j back as %s and stores it unchanged', (condition, expected) => {
      const set = { match: Match.ANY, conditions: [condition] };
      const form = conditionsForm(set, MAXIMUM_LEVEL);

      expect(form.controls.conditions.at(0).controls.comparison.value).toBe(
        expected,
      );
      expect(conditionsFromForm(form)).toEqual(set);
    });

    it('stores a list of values unchanged', () => {
      const set = {
        match: Match.ALL,
        conditions: [
          { attribute: Attribute.CLASS, valueIds: ['tactical', 'science'] },
        ],
      };

      expect(conditionsFromForm(conditionsForm(set, MAXIMUM_LEVEL))).toEqual(
        set,
      );
    });

    // Both ends stay typed in while somebody tries one comparison and then
    // another, so the end that is not drawn must not be stored.
    it('stores only the ends the comparison uses', () => {
      const form = conditionsForm(
        { match: Match.ALL, conditions: [level(10, 20)] },
        MAXIMUM_LEVEL,
      );
      const { comparison } = form.controls.conditions.at(0).controls;

      comparison.setValue(Comparison.AT_LEAST);
      expect(conditionsFromForm(form)?.conditions).toEqual([level(10, null)]);

      comparison.setValue(Comparison.AT_MOST);
      expect(conditionsFromForm(form)?.conditions).toEqual([level(null, 20)]);
    });
  });

  describe('what stops one being saved', () => {
    const outOfRange = 'Enter a whole level from 0 to 65.';

    it.each([null, -1, 66, 10.5])('refuses a level of %s', entered => {
      expect(problem(level(entered, null))).toBe(outOfRange);
      expect(problem(level(null, entered), Comparison.AT_MOST)).toBe(
        outOfRange,
      );
    });

    it('needs both ends of a range', () => {
      expect(problem(level(10, null), Comparison.BETWEEN)).toBe(outOfRange);
    });

    it('refuses a range that is back to front', () => {
      expect(problem(level(20, 10))).toBe(
        'The lowest level cannot be above the highest.',
      );
    });

    it.each([level(0, null), level(null, 65), level(30, 30)])(
      'accepts %j',
      condition => {
        expect(problem(condition)).toBeNull();
      },
    );

    it('needs at least one value for anything but level', () => {
      expect(problem({ attribute: Attribute.RECRUIT_TYPE })).toBe(
        'Tick at least one recruit type.',
      );
      expect(
        problem({ attribute: Attribute.SEX, valueIds: ['female'] }),
      ).toBeNull();
    });
  });

  describe('in words', () => {
    const values = someConditionValues();

    const describeOne = (condition: CustomTrackingCondition): string | null =>
      describeConditions({ match: Match.ALL, conditions: [condition] }, values);

    it('says nothing where there are none', () => {
      expect(describeConditions(null, values)).toBeNull();
      expect(describeConditions(undefined, values)).toBeNull();
    });

    it.each([
      [level(50, null), 'characters with level 50 or higher'],
      [level(null, 20), 'characters with level 20 or lower'],
      [level(10, 20), 'characters with level 10 to 20'],
      [level(65, 65), 'characters with level 65'],
      // Neither bound sent: the server never returns this, but the type allows
      // it, and it should still read as a level rather than fail.
      [
        { attribute: Attribute.LEVEL, minimum: 5 },
        'characters with level 5 or higher',
      ],
      [
        { attribute: Attribute.LEVEL, maximum: 5 },
        'characters with level 5 or lower',
      ],
      [
        { attribute: Attribute.CLASS, valueIds: ['tactical', 'science'] },
        'characters with class Tactical or Science',
      ],
    ])('describes %j', (condition, expected) => {
      expect(describeOne(condition)).toBe(expected);
    });

    it('says whether all or any have to match', () => {
      const conditions = [
        level(50, null),
        { attribute: Attribute.SEX, valueIds: ['female'] },
      ];

      expect(describeConditions({ match: Match.ALL, conditions }, values)).toBe(
        'characters with all of: level 50 or higher; sex Female',
      );
      expect(describeConditions({ match: Match.ANY, conditions }, values)).toBe(
        'characters with any of: level 50 or higher; sex Female',
      );
    });

    it('counts the values until their names have loaded', () => {
      expect(
        describeConditions(
          {
            match: Match.ALL,
            conditions: [
              { attribute: Attribute.CLASS, valueIds: ['tactical', 'science'] },
            ],
          },
          null,
        ),
      ).toBe('characters with class (2 chosen)');
    });

    it('says so where a value no longer exists', () => {
      expect(
        describeOne({ attribute: Attribute.CLASS, valueIds: ['gone'] }),
      ).toBe('characters with class a value that no longer exists');
    });

    it('reads a list that is missing as empty', () => {
      expect(
        describeConditions(
          {
            match: Match.ALL,
            conditions: [{ attribute: Attribute.CLASS }],
          },
          null,
        ),
      ).toBe('characters with class (0 chosen)');
    });
  });
});
