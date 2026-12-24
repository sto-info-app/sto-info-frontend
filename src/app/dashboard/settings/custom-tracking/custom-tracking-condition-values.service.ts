import { Injectable, inject } from '@angular/core';
import {
  Observable,
  catchError,
  forkJoin,
  shareReplay,
  throwError,
} from 'rxjs';

import { CharacterLookupService } from 'src/app/dashboard/services/character-lookup.service';
import {
  CustomTrackingConditionAttribute,
  CustomTrackingConditionValues,
} from 'src/app/models/custom-tracking.models';

/**
 * Every value a condition can name, for every attribute but level.
 *
 * The same lists the character form offers, asked for without its narrowing by
 * faction, because a condition has to be able to name any of them. Fetched
 * once per visit and shared, because the lists describe the game rather than
 * anybody's data.
 */
@Injectable({ providedIn: 'root' })
export class CustomTrackingConditionValuesService {
  private readonly _lookups = inject(CharacterLookupService);

  private _values?: Observable<CustomTrackingConditionValues>;

  /**
   * Reads the lists.
   *
   * A failure is not remembered, so the next caller asks again.
   *
   * @returns An observable of the values, by attribute.
   */
  getValues(): Observable<CustomTrackingConditionValues> {
    this._values ??= forkJoin({
      [CustomTrackingConditionAttribute.CLASS]: this._lookups.getClasses(),
      [CustomTrackingConditionAttribute.ALLEGIANCE]:
        this._lookups.getGeneralFactions(),
      [CustomTrackingConditionAttribute.FACTION]: this._lookups.getFactions(),
      [CustomTrackingConditionAttribute.SPECIES]: this._lookups.getSpecies(),
      [CustomTrackingConditionAttribute.SEX]: this._lookups.getSexes(),
      [CustomTrackingConditionAttribute.RECRUIT_TYPE]:
        this._lookups.getRecruitTypes(),
    }).pipe(
      catchError((error: unknown) => {
        this._values = undefined;

        return throwError(() => error);
      }),
      shareReplay({ bufferSize: 1, refCount: false }),
    );

    return this._values;
  }
}
