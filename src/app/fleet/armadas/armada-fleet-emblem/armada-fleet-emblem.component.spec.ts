import { ComponentFixture, TestBed } from '@angular/core/testing';

import {
  armadaFleet,
  HIDDEN_ARMADA_FLEET,
} from 'src/app/fleet/armadas/armada.testing';
import { FLEET_EMBLEM_SIZES } from 'src/app/fleet/fleet-artwork';
import { ArmadaFleetRef } from 'src/app/models/fleet-armada.models';

import { ArmadaFleetEmblemComponent } from './armada-fleet-emblem.component';

const CARD_URL = 'https://cdn.example/emblem-ninth/square100?sig=1';
const PAGE_URL = 'https://cdn.example/emblem-ninth/square300?sig=1';

/** A Fleet with an emblem. */
const NINTH: ArmadaFleetRef = {
  ...armadaFleet('Ninth Fleet'),
  emblemImageAlt: 'A gold delta on blue',
  emblemImageUrls: {
    [FLEET_EMBLEM_SIZES.CARD]: CARD_URL,
    [FLEET_EMBLEM_SIZES.PAGE]: PAGE_URL,
  },
};

describe('ArmadaFleetEmblemComponent', () => {
  let fixture: ComponentFixture<ArmadaFleetEmblemComponent>;

  /**
   * Draws the emblem for a Fleet.
   *
   * @param fleet - The Fleet.
   */
  function render(fleet: ArmadaFleetRef): void {
    TestBed.configureTestingModule({
      imports: [ArmadaFleetEmblemComponent],
    });
    fixture = TestBed.createComponent(ArmadaFleetEmblemComponent);
    fixture.componentRef.setInput('fleet', fleet);
    fixture.detectChanges();
  }

  /**
   * The drawn picture, if any.
   *
   * @returns The image, or null.
   */
  function image(): HTMLImageElement | null {
    return (fixture.nativeElement as HTMLElement).querySelector('img');
  }

  /**
   * The blank square, if drawn.
   *
   * @returns The square, or null.
   */
  function blank(): HTMLElement | null {
    return (fixture.nativeElement as HTMLElement).querySelector(
      '.armada-fleet-emblem--blank',
    );
  }

  it('draws the emblem at listing size, with empty alt text', () => {
    render(NINTH);

    expect(image()?.getAttribute('src')).toBe(CARD_URL);
    expect(image()?.getAttribute('alt')).toBe('');
    expect(image()?.getAttribute('width')).toBe('32');
    expect(image()?.getAttribute('height')).toBe('32');
    expect(blank()).toBeNull();
  });

  it.each([
    ['a Fleet with no emblem', armadaFleet('Tenth Fleet')],
    ['a Fleet the reader may not see', HIDDEN_ARMADA_FLEET],
  ])('leaves a blank square for %s', (_label, fleet) => {
    render(fleet);

    expect(image()).toBeNull();
    expect(blank()?.getAttribute('aria-hidden')).toBe('true');
  });

  it('leaves a blank square when the emblem cannot be fetched', () => {
    render(NINTH);

    image()?.dispatchEvent(new Event('error'));
    fixture.detectChanges();

    expect(image()).toBeNull();
    expect(blank()).not.toBeNull();
  });

  it('draws the next Fleet’s emblem after one failed', () => {
    render(NINTH);
    image()?.dispatchEvent(new Event('error'));
    fixture.detectChanges();

    fixture.componentRef.setInput('fleet', {
      ...NINTH,
      emblemImageUrls: { [FLEET_EMBLEM_SIZES.CARD]: PAGE_URL },
    });
    fixture.detectChanges();

    expect(image()?.getAttribute('src')).toBe(PAGE_URL);
  });
});
