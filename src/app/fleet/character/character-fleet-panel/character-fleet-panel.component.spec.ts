import { ComponentFixture, TestBed } from '@angular/core/testing';
import { AppDatePipe } from 'src/app/shared/pipes/app-date.pipe';
import { provideRouter } from '@angular/router';

import { Subject, of, throwError } from 'rxjs';

import { CharacterFleetService } from 'src/app/fleet/character-fleet.service';
import { FleetDirectoryService } from 'src/app/fleet/fleet-directory.service';
import {
  chooseFrom,
  pressButton,
} from 'src/app/fleet/recruitment/recruitment.testing';
import {
  CharacterFleetMembership,
  CharacterFleetMembershipSource,
  CharacterFleetProposal,
  CharacterFleetProposalState,
  FleetAudience,
  FleetDirectoryPage,
  FleetRecruitmentState,
  FleetScopeStatus,
  StoFleetCard,
} from 'src/app/models/fleet.models';
import { FleetApplicationRoute } from 'src/app/models/fleet-recruitment.models';

import {
  CharacterFleetPanelComponent,
  PROPOSALS_MIXED_NOTE,
  PROPOSALS_RECRUITED_NOTE,
  PROPOSALS_ROSTER_NOTE,
} from './character-fleet-panel.component';

/**
 * Builds the Fleet a record names.
 *
 * @param overrides - Fields to override.
 * @returns The Fleet summary.
 */
function summary(
  overrides: Partial<CharacterFleetMembership['fleet']> = {},
): CharacterFleetMembership['fleet'] {
  return {
    id: 'fleet-1',
    exactGameName: 'Starfleet Command',
    slug: 'starfleet-command',
    platformName: 'Windows',
    platformSegment: 'windows',
    communityName: 'United Federation Alliance',
    communitySlug: 'united-federation-alliance',
    emblemImageAlt: null,
    emblemImageUrls: null,
    ...overrides,
  };
}

/**
 * Builds a history entry.
 *
 * @param overrides - Fields to override.
 * @returns The membership.
 */
function membership(
  overrides: Partial<CharacterFleetMembership> = {},
): CharacterFleetMembership {
  return {
    id: 'membership-1',
    characterId: 'character-1',
    fleet: summary(),
    validFrom: '2026-01-01T00:00:00.000Z',
    validTo: null,
    source: CharacterFleetMembershipSource.MANUAL,
    visibility: FleetAudience.PRIVATE,
    proposalId: null,
    recordedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

/**
 * Builds a proposal.
 *
 * @param overrides - Fields to override.
 * @returns The proposal.
 */
function proposal(
  overrides: Partial<CharacterFleetProposal> = {},
): CharacterFleetProposal {
  return {
    id: 'proposal-1',
    characterId: 'character-1',
    fleet: summary({ id: 'fleet-2', exactGameName: 'Sol Defence Force' }),
    state: CharacterFleetProposalState.PENDING,
    observedAt: null,
    raisedAt: '2026-01-01T00:00:00.000Z',
    expiresAt: '2026-04-01T00:00:00.000Z',
    answeredAt: null,
    recruitedBy: null,
    ...overrides,
  };
}

/**
 * Builds a directory card, as the picker's search returns one.
 *
 * @returns The card.
 */
function card(): StoFleetCard {
  return {
    id: 'fleet-1',
    name: 'Starfleet Command',
    slug: 'starfleet-command',
    exactGameName: 'Starfleet Command',
    armada: null,
    communityId: 'community-1',
    communityName: 'United Federation Alliance',
    communitySlug: 'united-federation-alliance',
    platformId: 'platform-1',
    platformName: 'Windows',
    platformSegment: 'windows',
    platformProvidesRosterExport: true,
    duplicateCount: 0,
    recruitmentState: FleetRecruitmentState.OPEN,
    allegianceFactionId: null,
    lastEffectiveImportAt: null,
    status: FleetScopeStatus.ACTIVE,
    bannerImageId: null,
    bannerImageAlt: null,
    emblemImageId: null,
    emblemImageAlt: null,
    emblemImageUrls: null,
    createdAt: '2026-01-02T03:04:05.000Z',
  } as StoFleetCard;
}

/**
 * A page of one card.
 *
 * @param items - The cards on it.
 * @returns The page.
 */
function page(items: StoFleetCard[]): FleetDirectoryPage<StoFleetCard> {
  return { items, total: items.length, page: 1, pageSize: 8 };
}

describe('CharacterFleetPanelComponent', () => {
  let fixture: ComponentFixture<CharacterFleetPanelComponent>;
  let component: CharacterFleetPanelComponent;
  let service: {
    history: jest.Mock;
    record: jest.Mock;
    leave: jest.Mock;
    retract: jest.Mock;
    setVisibility: jest.Mock;
    proposals: jest.Mock;
    accept: jest.Mock;
    decline: jest.Mock;
  };
  let directory: { listFleets: jest.Mock };

  /** Anything on the panel, by class. */
  const text = (): string => fixture.nativeElement.textContent as string;

  /**
   * Builds and renders the panel with whatever the mocks are set to.
   */
  const render = (): void => {
    fixture = TestBed.createComponent(CharacterFleetPanelComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('characterId', 'character-1');
    fixture.detectChanges();
  };

  beforeEach(async () => {
    service = {
      history: jest.fn(() => of([] as CharacterFleetMembership[])),
      record: jest.fn(() => of(membership())),
      leave: jest.fn(() => of(membership({ validTo: '2026-06-01Z' }))),
      // A 204 reaches HttpClient's caller as a null body.
      retract: jest.fn(() => of(null)),
      setVisibility: jest.fn(() => of(membership())),
      proposals: jest.fn(() => of([] as CharacterFleetProposal[])),
      accept: jest.fn(() => of(membership())),
      decline: jest.fn(() =>
        of(proposal({ state: CharacterFleetProposalState.DECLINED })),
      ),
    };
    directory = { listFleets: jest.fn(() => of(page([card()]))) };

    await TestBed.configureTestingModule({
      imports: [CharacterFleetPanelComponent],
      providers: [
        provideRouter([]),
        { provide: CharacterFleetService, useValue: service },
        { provide: FleetDirectoryService, useValue: directory },
      ],
    }).compileComponents();
  });

  it('is defined', () => {
    render();

    expect(component).toBeDefined();
  });

  describe('when nothing is recorded', () => {
    /**
     * The absence is said out loud, along with the fact that recording one
     * publishes nothing. A blank space would leave somebody guessing at both.
     */
    it('says so, and that nothing here is published by default', () => {
      render();

      expect(text()).toContain('No Fleet is recorded for this Captain');
      expect(text()).toContain('unless you say so');
    });

    // FC-038: unlinking is not erasure, and the page says where erasure is.
    it('says unlinking changes this page, and how to have roster data erased', () => {
      render();

      expect(text().replace(/\s+/g, ' ')).toContain(
        "A Fleet's roster still lists the name it imported.",
      );
      expect(
        (fixture.nativeElement as HTMLElement)
          .querySelector('.character-fleet__privacy a')
          ?.getAttribute('href'),
      ).toBe('/contact');
    });
  });

  // sc-1564: each card draws the emblem its Fleet has, or the usual
  // placeholder.
  describe("the Fleet's emblem", () => {
    /**
     * Renders a current, a past and a proposed Fleet.
     *
     * @param emblemFor - The emblem fields of each, by its name.
     * @returns The picture drawn on each card, in page order.
     */
    const pictures = (
      emblemFor: (name: string) => Partial<CharacterFleetMembership['fleet']>,
    ): HTMLImageElement[] => {
      const named = (id: string) => summary({ id, ...emblemFor(id) });

      service.history.mockReturnValue(
        of([
          membership({ id: 'now', fleet: named('current') }),
          membership({
            id: 'then',
            fleet: named('past'),
            validTo: '2026-06-01T00:00:00.000Z',
          }),
        ]),
      );
      service.proposals.mockReturnValue(
        of([proposal({ fleet: named('proposed') })]),
      );
      render();

      return Array.from(
        (fixture.nativeElement as HTMLElement).querySelectorAll(
          'img.fleet-scope-card__emblem',
        ),
      );
    };

    it('is drawn on the proposed, current and past cards', () => {
      const drawn = pictures(name => ({
        emblemImageAlt: `${name} badge`,
        emblemImageUrls: { square100: `https://signed.test/${name}?sig=1` },
      }));

      expect(drawn.map(each => [each.src, each.alt])).toEqual([
        ['https://signed.test/proposed?sig=1', 'proposed badge'],
        ['https://signed.test/current?sig=1', 'current badge'],
        ['https://signed.test/past?sig=1', 'past badge'],
      ]);
    });

    it('gives way to the placeholder where none was sent', () => {
      const drawn = pictures(() => ({}));

      expect(drawn).toHaveLength(3);
      expect(
        drawn.every(each =>
          each.classList.contains('fleet-scope-card__emblem--unavailable'),
        ),
      ).toBe(true);
    });
  });

  describe('when the history cannot be read', () => {
    it('says so rather than showing an empty record', () => {
      service.history.mockReturnValue(throwError(() => new Error('nope')));

      render();

      expect(text()).toContain('could not be read');
      expect(service.proposals).not.toHaveBeenCalled();
    });
  });

  describe('the current Fleet', () => {
    it('names it, when it began, and where it came from', () => {
      service.history.mockReturnValue(
        of([
          membership({
            source: CharacterFleetMembershipSource.CONFIRMED_IMPORT,
          }),
        ]),
      );

      render();

      expect(text()).toContain('Starfleet Command');
      expect(text()).toContain('You confirmed this from a Fleet roster');
    });

    /**
     * Leaving keeps the entry. The button says what it does rather than
     * "remove", because the other button next to it is the one that removes.
     */
    it('offers leaving and withdrawing as two different things', () => {
      service.history.mockReturnValue(of([membership()]));

      render();

      expect(text()).toContain('I have left this Fleet');
      expect(text()).toContain('Remove — this was never right');
    });

    it('records a departure without removing anything', () => {
      service.history.mockReturnValue(of([membership()]));
      render();

      component['leave']();

      expect(service.leave).toHaveBeenCalledWith('character-1');
      expect(service.retract).not.toHaveBeenCalled();
    });

    it('withdraws one recorded in error', () => {
      const entry = membership();

      service.history.mockReturnValue(of([entry]));
      render();

      component['withdraw'](entry);

      expect(service.retract).toHaveBeenCalledWith(
        'character-1',
        'membership-1',
      );
    });

    // The server answers a withdrawal with 204 and no body. Success is the
    // request completing, not what it carried back.
    it('treats a withdrawal answered with no body as done', () => {
      const entry = membership();

      service.history.mockReturnValue(of([entry]));
      render();
      service.history.mockClear();

      component['withdraw'](entry);
      fixture.detectChanges();

      expect(text()).not.toContain('could not be withdrawn');
      expect(service.history).toHaveBeenCalledTimes(1);
    });

    // Showing "Anyone" against an entry only its owner sees would tell them
    // it is public when it is not.
    it.each([FleetAudience.PRIVATE, FleetAudience.FLEET_MEMBERS])(
      'shows an entry seen by %s as exactly that',
      visibility => {
        service.history.mockReturnValue(of([membership({ visibility })]));

        render();

        const select = (
          fixture.nativeElement as HTMLElement
        ).querySelector<HTMLSelectElement>('#visibility-membership-1');

        expect(select?.value).toBe(visibility);
      },
    );

    it('changes who may see one entry at a time', () => {
      const entry = membership();

      service.history.mockReturnValue(of([entry]));
      render();

      component['changeVisibility'](entry, FleetAudience.FLEET_MEMBERS);

      expect(service.setVisibility).toHaveBeenCalledWith(
        'character-1',
        'membership-1',
        FleetAudience.FLEET_MEMBERS,
      );
    });

    it('says what went wrong when a write fails', () => {
      service.history.mockReturnValue(of([membership()]));
      service.leave.mockReturnValue(throwError(() => new Error('nope')));
      render();

      component['leave']();
      fixture.detectChanges();

      expect(text()).toContain('That departure could not be recorded');
    });
  });

  describe('the past', () => {
    it('lists what has ended, with its dates and its audience', () => {
      service.history.mockReturnValue(
        of([
          membership({
            id: 'past-1',
            validTo: '2026-05-01T00:00:00.000Z',
            visibility: FleetAudience.PUBLIC,
          }),
        ]),
      );

      render();

      expect(text()).toContain('Previously');
      expect(text()).toContain('Anyone, including signed-out visitors');
    });
  });

  describe('proposals', () => {
    /**
     * They come first because they are the only thing on the panel that
     * somebody else is waiting on an answer to.
     */
    it('puts an unanswered one in front of the record', () => {
      service.proposals.mockReturnValue(of([proposal()]));

      render();

      expect(text()).toContain('Awaiting your answer');
      expect(text()).toContain('Sol Defence Force');
    });

    it('says when the evidence saw the Captain, where it did', () => {
      service.proposals.mockReturnValue(
        of([proposal({ observedAt: '2026-02-01T00:00:00.000Z' })]),
      );

      render();

      expect(text()).toContain('Seen on the roster');
    });

    it.each([
      [FleetApplicationRoute.APPLICATION, 'From your accepted application.'],
      [FleetApplicationRoute.INVITATION, 'From the invitation you accepted.'],
      [FleetApplicationRoute.OPEN_JOIN, 'From joining this Fleet.'],
    ])('says recruitment raised it by %s', (recruitedBy, line) => {
      service.proposals.mockReturnValue(of([proposal({ recruitedBy })]));

      render();

      expect(text()).toContain(
        `${line} Say yes once you have been invited in game.`,
      );
    });

    it('says nothing of recruitment when a roster raised it', () => {
      service.proposals.mockReturnValue(of([proposal()]));

      render();

      expect(text()).not.toContain('Say yes once you have been invited');
    });

    it('asks about the roster when a roster raised it', () => {
      service.proposals.mockReturnValue(of([proposal()]));

      render();

      expect(text()).toContain(PROPOSALS_ROSTER_NOTE);
      expect(text()).toContain('Yes, that is this Captain');
    });

    // A console Fleet has no roster, and an accepted application is not a
    // roster match, so the roster wording would be wrong.
    it('asks about the game when recruitment raised it', () => {
      service.proposals.mockReturnValue(
        of([proposal({ recruitedBy: FleetApplicationRoute.APPLICATION })]),
      );

      render();

      expect(text()).toContain(PROPOSALS_RECRUITED_NOTE);
      expect(text()).not.toContain("A Fleet's roster has a Captain");
      expect(text()).toContain('Yes, I am in this Fleet');
      expect(text()).not.toContain('Yes, that is this Captain');
    });

    it('asks about both when both are waiting', () => {
      service.proposals.mockReturnValue(
        of([
          proposal({ id: 'proposal-1' }),
          proposal({
            id: 'proposal-2',
            recruitedBy: FleetApplicationRoute.INVITATION,
          }),
        ]),
      );

      render();

      expect(text()).toContain(PROPOSALS_MIXED_NOTE);
      expect(text()).toContain('Yes, that is this Captain');
      expect(text()).toContain('Yes, I am in this Fleet');
    });

    it('leaves out one the Fleet membership took back', () => {
      service.proposals.mockReturnValue(
        of([proposal({ state: CharacterFleetProposalState.WITHDRAWN })]),
      );

      render();

      expect(text()).not.toContain('Awaiting your answer');
    });

    // The acceptance criteria ask for the Community as well as the moment. A
    // proposal is only raised to somebody who can see the Fleet, so naming
    // its Community tells them nothing they could not already see.
    it('names the Fleet’s Community, linking to it', () => {
      service.proposals.mockReturnValue(of([proposal()]));

      render();

      const link = (
        fixture.nativeElement as HTMLElement
      ).querySelector<HTMLAnchorElement>('.fleet-scope-card__community a');

      expect(link?.textContent).toBe('United Federation Alliance');
      expect(link?.getAttribute('href')).toBe(
        '/fleets/communities/united-federation-alliance',
      );
    });

    // Drawn as the directory draws a Fleet (13 October 2026): the name on the
    // block, and its platform and Community as details beneath.
    it('sets the Fleet out as the directory does', () => {
      service.proposals.mockReturnValue(of([proposal()]));

      render();

      const card = (fixture.nativeElement as HTMLElement).querySelector(
        'app-fleet-scope-card',
      );
      const details = Array.from(
        card?.querySelectorAll('.fleet-scope-card__detail') ?? [],
        detail => [
          detail.querySelector('dt')?.textContent?.trim(),
          detail.querySelector('dd')?.textContent?.trim(),
        ],
      );

      expect(card?.querySelector('.fleet-exact-name__core')?.textContent).toBe(
        'Sol Defence Force',
      );
      expect(details).toEqual([
        ['Platform', 'Windows'],
        ['Community', 'United Federation Alliance'],
      ]);
    });

    it('names no Community where the Fleet has none', () => {
      service.proposals.mockReturnValue(
        of([
          proposal({
            fleet: summary({ communityName: null, communitySlug: null }),
          }),
        ]),
      );

      render();

      expect(
        (fixture.nativeElement as HTMLElement).querySelector(
          '.fleet-scope-card__community',
        ),
      ).toBeNull();
    });

    it('accepts one privately unless told otherwise, whatever else is on the panel', () => {
      const pending = proposal();

      service.proposals.mockReturnValue(of([pending]));
      render();

      component['accept'](pending);

      expect(service.accept).toHaveBeenCalledWith(
        'character-1',
        'proposal-1',
        FleetAudience.PRIVATE,
      );
    });

    // The audience is part of saying yes, so thirty captains need not each be
    // opened again afterwards to be made public.
    it('offers who can see it beside each question, starting at Only me', () => {
      service.proposals.mockReturnValue(of([proposal()]));
      render();

      const select = (fixture.nativeElement as HTMLElement).querySelector(
        '#proposal-visibility-proposal-1',
      ) as HTMLSelectElement | null;

      expect(select).not.toBeNull();
      expect(select?.value).toBe(FleetAudience.PRIVATE);
      expect(
        Array.from(select?.options ?? []).map(option =>
          option.textContent?.trim(),
        ),
      ).toEqual(['Anyone', 'Community members', 'Fleet members', 'Only me']);
    });

    it('accepts with the audience chosen beside it', () => {
      const pending = proposal();

      service.proposals.mockReturnValue(of([pending]));
      render();
      chooseFrom(
        fixture,
        '#proposal-visibility-proposal-1',
        FleetAudience.PUBLIC,
      );
      pressButton(fixture, 'Yes, that is this Captain');

      expect(service.accept).toHaveBeenCalledWith(
        'character-1',
        'proposal-1',
        FleetAudience.PUBLIC,
      );
    });

    it('keeps each question’s choice to itself', () => {
      const first = proposal();
      const second = proposal({ id: 'proposal-2' });

      service.proposals.mockReturnValue(of([first, second]));
      render();
      chooseFrom(
        fixture,
        '#proposal-visibility-proposal-1',
        FleetAudience.FLEET_MEMBERS,
      );

      component['accept'](second);

      expect(service.accept).toHaveBeenCalledWith(
        'character-1',
        'proposal-2',
        FleetAudience.PRIVATE,
      );
    });

    /**
     * Answering one leaves the rest where they are. A Character may genuinely
     * have been in both Fleets at different times.
     */
    it('answers only the one it was asked about', () => {
      const first = proposal();
      const second = proposal({ id: 'proposal-2' });

      service.proposals.mockReturnValue(of([first, second]));
      render();

      component['decline'](first);

      expect(service.decline).toHaveBeenCalledTimes(1);
      expect(service.decline).toHaveBeenCalledWith('character-1', 'proposal-1');
    });

    it('leaves an answered one off the list', () => {
      service.proposals.mockReturnValue(
        of([proposal({ state: CharacterFleetProposalState.DECLINED })]),
      );

      render();

      expect(text()).not.toContain('Awaiting your answer');
    });

    it('offers the deadline while there is one', () => {
      render();

      expect(component['deadline'](proposal())).toMatch(/^Answer by /);
    });

    it('says a lapsed one has expired rather than asking for an answer', () => {
      render();

      expect(
        component['deadline'](
          proposal({ state: CharacterFleetProposalState.EXPIRED }),
        ),
      ).toMatch(/^Expired /);
    });

    it('carries on when the proposals cannot be read', () => {
      service.history.mockReturnValue(of([membership()]));
      service.proposals.mockReturnValue(throwError(() => new Error('nope')));

      render();

      expect(text()).toContain('Starfleet Command');
      expect(text()).not.toContain('Awaiting your answer');
    });
  });

  describe('recording one', () => {
    it('opens and closes the form', () => {
      render();

      component['toggleRecording']();
      fixture.detectChanges();

      expect(text()).toContain('Find the Fleet');

      component['toggleRecording']();
      fixture.detectChanges();

      expect(text()).not.toContain('Find the Fleet');
    });

    it('asks the directory for the Fleet by name', () => {
      render();
      component['toggleRecording']();
      component['form'].controls.search.setValue('starfleet');

      component['search']();

      expect(directory.listFleets).toHaveBeenCalledWith({
        search: 'starfleet',
        pageSize: 8,
      });
    });

    it('draws each result as a Fleet card, and picks the one chosen', () => {
      directory.listFleets.mockReturnValue(
        of(
          page([{ ...card(), lastEffectiveImportAt: '2026-03-01T10:00:00Z' }]),
        ),
      );
      render();
      component['toggleRecording']();
      component['form'].controls.search.setValue('starfleet');
      component['search']();
      fixture.detectChanges();

      const result = (fixture.nativeElement as HTMLElement).querySelector(
        'app-fleet-scope-card.character-fleet__result',
      );
      const choose = [...(result?.querySelectorAll('button') ?? [])].find(
        button => button.textContent?.trim() === 'Choose',
      );

      // The roster's last import is written out in the reader's own way.
      expect(result?.textContent).toContain(
        fixture.debugElement.injector
          .get(AppDatePipe)
          .transform('2026-03-01T10:00:00Z'),
      );
      expect(choose?.getAttribute('aria-label')).toBe(
        `Choose ${card().exactGameName}`,
      );

      choose?.click();
      fixture.detectChanges();

      expect(component['pickedFleet']()?.id).toBe('fleet-1');
      expect(text()).toContain('Record it');
    });

    it('keeps the way out with the form, in place of Record a Fleet', () => {
      render();
      const buttons = (): string[] =>
        [
          ...(fixture.nativeElement as HTMLElement).querySelectorAll(
            '.character-fleet__actions button',
          ),
        ].map(button => button.textContent?.trim() ?? '');

      expect(buttons()).toContain('Record a Fleet');

      component['toggleRecording']();
      fixture.detectChanges();

      expect(buttons()).not.toContain('Record a Fleet');
      expect(
        (fixture.nativeElement as HTMLElement).querySelector(
          'app-lcars-panel form .character-fleet__actions',
        )?.textContent,
      ).toContain('Cancel');
    });

    it('does not search on an empty box', () => {
      render();
      component['toggleRecording']();

      component['search']();

      expect(directory.listFleets).not.toHaveBeenCalled();
    });

    /**
     * Only records that exist here can be picked, so an empty result says
     * where a record is made rather than leaving somebody to guess.
     */
    it('says where to make a record when the search finds nothing', () => {
      directory.listFleets.mockReturnValue(of(page([])));
      render();
      component['toggleRecording']();
      component['form'].controls.search.setValue('nothing');

      component['search']();
      fixture.detectChanges();

      expect(text()).toContain('has to have a record on this site');
    });

    it('treats a failed search as finding nothing', () => {
      directory.listFleets.mockReturnValue(throwError(() => new Error('nope')));
      render();
      component['toggleRecording']();
      component['form'].controls.search.setValue('starfleet');

      component['search']();
      fixture.detectChanges();

      expect(text()).toContain('has to have a record on this site');
    });

    it('records the Fleet that was picked, from the date given', () => {
      render();
      component['toggleRecording']();
      component['pick'](card());
      component['form'].controls.validFrom.setValue('2026-03-04');

      component['submit']();

      expect(service.record).toHaveBeenCalledWith('character-1', {
        fleetId: 'fleet-1',
        validFrom: new Date('2026-03-04').toISOString(),
        visibility: FleetAudience.PRIVATE,
      });
    });

    it('refuses to record without a date, and says which field', () => {
      render();
      component['toggleRecording']();
      component['pick'](card());

      component['submit']();
      fixture.detectChanges();

      expect(service.record).not.toHaveBeenCalled();
      expect(text()).toContain('Please say when this Captain joined');
    });

    it('refuses to record without a Fleet', () => {
      render();
      component['toggleRecording']();
      component['form'].controls.validFrom.setValue('2026-03-04');

      component['submit']();

      expect(service.record).not.toHaveBeenCalled();
    });

    it('closes the form once the record is written', () => {
      render();
      component['toggleRecording']();
      component['pick'](card());
      component['form'].controls.validFrom.setValue('2026-03-04');

      component['submit']();
      fixture.detectChanges();

      expect(text()).not.toContain('Find the Fleet');
    });
  });

  describe('dates', () => {
    /**
     * A malformed instant is a bad row, not a reason for the panel around it
     * to go blank: the raw value is shown and the rest of the entry still
     * reads.
     */
    it('shows an unformattable instant as it arrived', () => {
      render();

      expect(component['instant']('not an instant')).toBe('not an instant');
    });
  });

  /**
   * The page keeps the panel when it goes straight from one Character to
   * another, as the switcher does.
   */
  describe('when the page moves to another Character', () => {
    /** Shows the panel a second Character. */
    const moveOn = (): void => {
      fixture.componentRef.setInput('characterId', 'character-2');
      fixture.detectChanges();
    };

    /**
     * A history naming one Fleet.
     *
     * @param exactGameName - The Fleet's name.
     * @returns The history.
     */
    const inFleet = (exactGameName: string): CharacterFleetMembership[] => [
      membership({ fleet: summary({ exactGameName }) }),
    ];

    it('reads and draws the new one', () => {
      service.history.mockImplementation((id: string) =>
        of(id === 'character-1' ? inFleet('First Fleet') : []),
      );
      service.proposals.mockImplementation((id: string) =>
        of(id === 'character-1' ? [proposal()] : []),
      );
      render();
      expect(text()).toContain('First Fleet');
      expect(text()).toContain('Sol Defence Force');

      moveOn();

      expect(service.history).toHaveBeenLastCalledWith('character-2');
      expect(service.proposals).toHaveBeenLastCalledWith('character-2');
      expect(text()).not.toContain('First Fleet');
      expect(text()).not.toContain('Sol Defence Force');
      expect(text()).toContain('No Fleet is recorded for this Captain');
    });

    it('shows nothing of the last one where the new one cannot be read', () => {
      service.history.mockReturnValueOnce(of(inFleet('First Fleet')));
      render();
      service.history.mockReturnValue(throwError(() => new Error('nope')));

      moveOn();

      expect(text()).toContain('could not be read');
      expect(text()).not.toContain('First Fleet');
    });

    it('ignores a late answer about the last one', () => {
      const slow = new Subject<CharacterFleetMembership[]>();

      service.history.mockReturnValueOnce(slow);
      render();
      service.history.mockReturnValue(of(inFleet('Second Fleet')));
      moveOn();

      slow.next(inFleet('First Fleet'));
      fixture.detectChanges();

      expect(text()).toContain('Second Fleet');
      expect(text()).not.toContain('First Fleet');
    });

    it('drops what was half-typed, half-chosen and went wrong', () => {
      service.leave.mockReturnValue(throwError(() => new Error('nope')));
      render();
      component['leave']();
      component['chooseVisibility'](proposal(), FleetAudience.PUBLIC);
      component['toggleRecording']();
      component['pick'](card());
      component['form'].controls.validFrom.setValue('2026-03-04');

      moveOn();

      expect(text()).not.toContain('could not be recorded');
      expect(text()).not.toContain('Find the Fleet');
      expect(component['pickedFleet']()).toBeNull();
      expect(component['form'].controls.validFrom.value).toBe('');
      expect(component['chosenVisibility'](proposal())).toBe(
        FleetAudience.PRIVATE,
      );
    });

    it('ignores a Fleet search the last one was waiting on', () => {
      const slow = new Subject<FleetDirectoryPage<StoFleetCard>>();

      directory.listFleets.mockReturnValue(slow);
      render();
      component['form'].controls.search.setValue('starfleet');
      component['search']();

      moveOn();
      slow.next(page([card()]));

      expect(component['pickerResults']()).toEqual([]);
      expect(component['pickerSearched']()).toBe(false);
    });

    it.each([
      ['succeeds', (work: Subject<unknown>) => work.next(membership())],
      ['fails', (work: Subject<unknown>) => work.error(new Error('nope'))],
    ])(
      'lets a write about the last one finish, and says nothing when it %s',
      (_name, answer) => {
        const work = new Subject<unknown>();

        service.leave.mockReturnValue(work);
        render();
        component['leave']();
        moveOn();

        // Still being waited for, so the request itself was not cancelled.
        expect(work.observed).toBe(true);
        expect(component['busy']()).toBe(false);

        component['toggleRecording']();
        service.history.mockClear();
        answer(work);
        fixture.detectChanges();

        expect(service.history).not.toHaveBeenCalled();
        expect(component['errorMessage']()).toBeNull();
        expect(text()).toContain('Find the Fleet');
      },
    );
  });

  describe('reading back', () => {
    /**
     * A record closes another one and an acceptance answers a proposal, so the
     * panel asks rather than patching what it holds and eventually guessing
     * wrong.
     */
    it('reads both lists again after a write', () => {
      service.history.mockReturnValue(of([membership()]));
      render();
      service.history.mockClear();
      service.proposals.mockClear();

      component['leave']();

      expect(service.history).toHaveBeenCalledTimes(1);
      expect(service.proposals).toHaveBeenCalledTimes(1);
    });
  });
});
