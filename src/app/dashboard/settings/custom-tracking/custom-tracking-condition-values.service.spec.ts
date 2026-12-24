import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';

import { CharacterLookupService } from 'src/app/dashboard/services/character-lookup.service';
import { someConditionValues } from 'src/app/shared/custom-tracking/custom-tracking.testing';

import { CustomTrackingConditionValuesService } from './custom-tracking-condition-values.service';

describe('CustomTrackingConditionValuesService', () => {
  const values = someConditionValues();

  let lookups: Record<string, jest.Mock>;
  let service: CustomTrackingConditionValuesService;

  beforeEach(() => {
    lookups = {
      getClasses: jest.fn(() => of(values.CLASS)),
      getGeneralFactions: jest.fn(() => of(values.ALLEGIANCE)),
      getFactions: jest.fn(() => of(values.FACTION)),
      getSpecies: jest.fn(() => of(values.SPECIES)),
      getSexes: jest.fn(() => of(values.SEX)),
      getRecruitTypes: jest.fn(() => of(values.RECRUIT_TYPE)),
    };

    TestBed.configureTestingModule({
      providers: [{ provide: CharacterLookupService, useValue: lookups }],
    });
    service = TestBed.inject(CustomTrackingConditionValuesService);
  });

  it('reads every list, unnarrowed, once however often it is asked', () => {
    const received: unknown[] = [];

    service.getValues().subscribe(result => received.push(result));
    service.getValues().subscribe(result => received.push(result));

    expect(received).toEqual([values, values]);

    for (const lookup of Object.values(lookups)) {
      expect(lookup).toHaveBeenCalledTimes(1);
      expect(lookup).toHaveBeenCalledWith();
    }
  });

  it('asks again after a failure', () => {
    const failed = jest.fn();
    const received = jest.fn();

    lookups['getSpecies'].mockReturnValueOnce(
      throwError(() => new Error('offline')),
    );

    service.getValues().subscribe({ error: failed });
    service.getValues().subscribe(received);

    expect(failed).toHaveBeenCalledTimes(1);
    expect(received).toHaveBeenCalledWith(values);
  });
});
