import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  signal,
} from '@angular/core';

import {
  emblemOf,
  FLEET_EMBLEM_SIZES,
  FleetPicture,
} from 'src/app/fleet/fleet-artwork';
import { ArmadaFleetRef } from 'src/app/models/fleet-armada.models';

/**
 * A Fleet's emblem, small, before its name in an Armada tree or the list of
 * Fleets in no Armada (sc-1548).
 *
 * Always the same square, so names line up down a list whether or not each
 * Fleet has an emblem. Without one, for a Fleet the reader may not see, or
 * when the picture cannot be fetched, the square is left blank. The emblem
 * only repeats the name beside it, so it carries empty alt text and a screen
 * reader passes over it.
 */
@Component({
  selector: 'app-armada-fleet-emblem',
  templateUrl: './armada-fleet-emblem.component.html',
  styleUrls: ['./armada-fleet-emblem.component.scss'],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ArmadaFleetEmblemComponent {
  /** The Fleet. */
  readonly fleet = input.required<ArmadaFleetRef>();

  /**
   * The address that failed to load, if one has. Kept by address rather than
   * as a flag, so a row reused for another Fleet draws that Fleet's emblem.
   */
  private readonly _failedUrl = signal<string | null>(null);

  /** The emblem to draw, at the listing size, or null for a blank square. */
  readonly emblem = computed<FleetPicture | null>(() => {
    const emblem = emblemOf(this.fleet(), FLEET_EMBLEM_SIZES.CARD);

    return emblem?.url === this._failedUrl() ? null : emblem;
  });

  /**
   * Leaves the square blank when the emblem cannot be fetched.
   *
   * @param url - The address that failed.
   */
  onError(url: string): void {
    this._failedUrl.set(url);
  }
}
