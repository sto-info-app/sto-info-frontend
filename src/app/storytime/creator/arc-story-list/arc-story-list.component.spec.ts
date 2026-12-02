import { HttpErrorResponse } from '@angular/common/http';
import {
  ComponentFixture,
  TestBed,
  fakeAsync,
  tick,
} from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import {
  ArcMembership,
  ArcMembershipStatus,
  InvitableStory,
  ManagedStory,
  Story,
} from 'src/app/models/storytime.models';
import { PERMISSIONS } from 'src/app/models/access-control.models';
import { AccessControlService } from 'src/app/shared/services/access-control.service';
import { ArcService } from '../../arc.service';
import { StoryService } from '../../story.service';
import { ArcStoryListComponent } from './arc-story-list.component';
import {
  ConfirmPromptDouble,
  stubConfirmPrompt,
} from 'src/app/shared/actions/confirm-prompt.testing';

describe('ArcStoryListComponent', () => {
  let confirm: ConfirmPromptDouble;
  let fixture: ComponentFixture<ArcStoryListComponent>;
  let arcService: {
    getArcStories: jest.Mock;
    inviteStory: jest.Mock;
    reorderArcStories: jest.Mock;
    approveMembership: jest.Mock;
    declineMembership: jest.Mock;
    leaveArc: jest.Mock;
    findInvitableStories: jest.Mock;
  };
  let storyService: { getMyStories: jest.Mock };
  let accessControlService: { hasPermission: jest.Mock };
  let routeParams: Map<string, string>;

  /**
   * Builds a membership.
   *
   * @param overrides - Fields to change.
   * @returns The membership.
   */
  const buildMembership = (
    overrides: Partial<ArcMembership> = {},
  ): ArcMembership =>
    ({
      id: 'membership-1',
      arcId: 'arc-1',
      storyId: 'story-1',
      orderIndex: 1000,
      membershipStatus: ArcMembershipStatus.APPROVED,
      introductoryNote: null,
      story: { id: 'story-1', title: 'First Contact' },
      ...overrides,
    }) as ArcMembership;

  /**
   * Builds and renders the component.
   *
   * @returns The rendered element.
   */
  const render = (): HTMLElement => {
    fixture = TestBed.createComponent(ArcStoryListComponent);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  };

  beforeEach(() => {
    routeParams = new Map([['arcId', 'arc-1']]);
    arcService = {
      getArcStories: jest.fn().mockReturnValue(of([buildMembership()])),
      inviteStory: jest.fn().mockReturnValue(of([])),
      reorderArcStories: jest.fn().mockReturnValue(of([])),
      approveMembership: jest.fn().mockReturnValue(of([])),
      declineMembership: jest.fn().mockReturnValue(of([])),
      leaveArc: jest.fn().mockReturnValue(of([])),
      findInvitableStories: jest.fn().mockReturnValue(of([])),
    };
    storyService = {
      getMyStories: jest
        .fn()
        .mockReturnValue(
          of([{ id: 'story-9', title: 'Mine' } as ManagedStory]),
        ),
    };

    accessControlService = {
      hasPermission: jest.fn().mockReturnValue(of(true)),
    };

    confirm = stubConfirmPrompt();

    TestBed.configureTestingModule({
      imports: [ArcStoryListComponent],
      providers: [
        confirm.provider,
        provideRouter([]),
        { provide: ArcService, useValue: arcService },
        { provide: StoryService, useValue: storyService },
        { provide: AccessControlService, useValue: accessControlService },
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: routeParams } },
        },
      ],
    });
  });

  // An Arc is often the reason a Story gets written at all, so writing one
  // starts from the Arc rather than from the list of somebody's own work.
  describe('writing a Story for the Arc', () => {
    /**
     * The link that starts a Story for this Arc, if it is offered.
     *
     * @param element - The rendered page.
     * @returns The link, or null when it is not offered.
     */
    const writeLink = (element: HTMLElement): HTMLAnchorElement | null =>
      [...element.querySelectorAll('a')].find(link =>
        link.textContent?.includes('Write a Story for this Arc'),
      ) ?? null;

    it('carries the Arc, so the Story joins it on its first save', () => {
      const link = writeLink(render());

      expect(link?.getAttribute('href')).toBe(
        '/storytime/manage/stories/new?arc=arc-1',
      );
      expect(accessControlService.hasPermission).toHaveBeenCalledWith(
        PERMISSIONS.STORYTIME_STORY_CREATE,
      );
    });

    // Curating an Arc needs no writing permission, so somebody who cannot
    // create a Story is not invited to try.
    it('is not offered to a curator who cannot write Stories', () => {
      accessControlService.hasPermission.mockReturnValue(of(false));

      expect(writeLink(render())).toBeNull();
    });
  });

  it('lists what is in the Arc', () => {
    const element = render();

    expect(element.textContent).toContain('First Contact');
    expect(arcService.getArcStories).toHaveBeenCalledWith('arc-1');
  });

  // The route always carries one, but asking for an empty Arc beats asking
  // for "undefined".
  it('asks for an empty Arc when the route names none', () => {
    routeParams.clear();

    render();

    expect(arcService.getArcStories).toHaveBeenCalledWith('');
  });

  // Only agreed Stories are in the reading order; the rest are still waiting.
  it('separates the reading order from what is waiting', () => {
    arcService.getArcStories.mockReturnValue(
      of([
        buildMembership(),
        buildMembership({
          id: 'membership-2',
          membershipStatus: ArcMembershipStatus.INVITED,
        }),
      ]),
    );

    render();

    expect(fixture.componentInstance.approved).toHaveLength(1);
    expect(fixture.componentInstance.pending).toHaveLength(1);
  });

  it('says so when nothing has joined yet', () => {
    arcService.getArcStories.mockReturnValue(of([]));

    const element = render();

    expect(element.textContent).toContain('Nothing has joined this Arc yet');
  });

  // A Story can be unpublished or made private after joining, and a blank line
  // would leave the curator unable to act on it.
  it('describes a Story it can no longer see', () => {
    render();

    expect(
      fixture.componentInstance.describe(buildMembership({ story: null })),
    ).toContain('no longer see');
  });

  describe('inviting', () => {
    it('offers the caller’s own Stories directly', () => {
      const element = render();

      expect(element.textContent).toContain('Mine');
    });

    // Offering to add something already there would only produce an error.
    it('leaves out a Story already in the Arc', () => {
      storyService.getMyStories.mockReturnValue(
        of([{ id: 'story-1', title: 'First Contact' } as ManagedStory]),
      );

      render();

      expect(fixture.componentInstance.invitableStories).toHaveLength(0);
    });

    // A Story that declined can be asked again, so it belongs back on offer.
    it('offers a Story again after it declined', () => {
      arcService.getArcStories.mockReturnValue(
        of([
          buildMembership({
            storyId: 'story-9',
            membershipStatus: ArcMembershipStatus.DECLINED,
          }),
        ]),
      );

      render();

      expect(fixture.componentInstance.invitableStories).toHaveLength(1);
    });

    it('refuses to invite nothing, and says what is missing', () => {
      const element = render();
      fixture.componentInstance.invite();
      fixture.detectChanges();

      expect(arcService.inviteStory).not.toHaveBeenCalled();
      expect(element.textContent).toContain(
        'Name the Story you want to invite.',
      );
    });

    it('invites one of the caller’s own in a single click', () => {
      render();
      fixture.componentInstance.inviteStory('story-9');

      expect(arcService.inviteStory).toHaveBeenCalledWith('arc-1', 'story-9');
    });

    // A convenience failing must not stop the curator using the Arc.
    it('carries on when the caller’s own Stories cannot be loaded', () => {
      storyService.getMyStories.mockReturnValue(
        throwError(() => new HttpErrorResponse({ status: 500 })),
      );

      render();

      expect(fixture.componentInstance.myStories).toEqual([]);
      expect(fixture.componentInstance.errorMessage).toBe('');
    });
  });

  describe('answering', () => {
    beforeEach(() => {
      arcService.getArcStories.mockReturnValue(
        of([
          buildMembership({
            membershipStatus: ArcMembershipStatus.REQUESTED,
          }),
        ]),
      );
    });

    // Which status a membership holds says which side is still waiting.
    it('knows a request waits on the curator', () => {
      render();

      expect(
        fixture.componentInstance.awaitsCurator(
          buildMembership({ membershipStatus: ArcMembershipStatus.REQUESTED }),
        ),
      ).toBe(true);
      expect(
        fixture.componentInstance.awaitsCurator(
          buildMembership({ membershipStatus: ArcMembershipStatus.INVITED }),
        ),
      ).toBe(false);
    });

    it('agrees to a Story that asked to join', () => {
      render();
      fixture.componentInstance.approve(buildMembership());

      expect(arcService.approveMembership).toHaveBeenCalledWith('membership-1');
    });

    it('turns down a Story that asked to join', () => {
      render();
      fixture.componentInstance.decline(buildMembership());

      expect(arcService.declineMembership).toHaveBeenCalledWith('membership-1');
    });

    it('takes a Story back out', () => {
      render();
      fixture.componentInstance.remove(buildMembership());

      expect(arcService.leaveArc).toHaveBeenCalledWith('membership-1');
    });

    // A curator removing somebody else's writing from their reading order
    // should not have to wonder what they have just done to it.
    it('asks first, and says the Story itself is kept', () => {
      render();
      fixture.componentInstance.remove(buildMembership());

      expect(confirm.lastAsked()?.title).toBe('Remove from Arc');
      expect(confirm.lastAsked()?.message).toContain('Story itself is kept');
    });

    // Withdrawing an invitation takes away something nobody accepted; removing
    // an agreed Story takes it out of a reading order people may be following.
    it('words a withdrawn invitation differently', () => {
      render();
      fixture.componentInstance.remove(
        buildMembership({
          membershipStatus: ArcMembershipStatus.INVITED,
        }),
      );

      expect(confirm.lastAsked()?.title).toBe('Withdraw invitation');
    });

    it('treats a Story that asked to join as pending too', () => {
      render();
      fixture.componentInstance.remove(
        buildMembership({
          membershipStatus: ArcMembershipStatus.REQUESTED,
        }),
      );

      expect(confirm.lastAsked()?.title).toBe('Withdraw invitation');
    });

    it('leaves the Story in the Arc when the curator says no', () => {
      confirm.answer(false);
      render();
      fixture.componentInstance.remove(buildMembership());

      expect(arcService.leaveArc).not.toHaveBeenCalled();
    });
  });

  describe('ordering', () => {
    beforeEach(() => {
      arcService.getArcStories.mockReturnValue(
        of([
          buildMembership({ id: 'membership-1' }),
          buildMembership({ id: 'membership-2', storyId: 'story-2' }),
          buildMembership({ id: 'membership-3', storyId: 'story-3' }),
        ]),
      );
    });

    // The whole order is sent because the server settles the positions itself.
    it('sends the whole order when something moves', () => {
      render();
      fixture.componentInstance.moveDown(0);

      expect(arcService.reorderArcStories).toHaveBeenCalledWith('arc-1', [
        'membership-2',
        'membership-1',
        'membership-3',
      ]);
    });

    it('moves a Story earlier', () => {
      render();
      fixture.componentInstance.moveUp(2);

      expect(arcService.reorderArcStories).toHaveBeenCalledWith('arc-1', [
        'membership-1',
        'membership-3',
        'membership-2',
      ]);
    });

    it.each([
      ['above the first', 0, 'moveUp'],
      ['below the last', 2, 'moveDown'],
    ])('refuses to move a Story %s', (_name, index, method) => {
      render();
      fixture.componentInstance[method as 'moveUp' | 'moveDown'](index);

      expect(arcService.reorderArcStories).not.toHaveBeenCalled();
    });
  });

  describe('failures', () => {
    it('explains a refused change in the server’s words', () => {
      arcService.inviteStory.mockReturnValue(
        throwError(
          () =>
            new HttpErrorResponse({
              status: 400,
              error: { message: 'That Story is already in this Arc.' },
            }),
        ),
      );

      render();
      fixture.componentInstance.inviteStory('story-9');

      expect(fixture.componentInstance.errorMessage).toContain('already in');
    });

    it('falls back to a generic message when the server gives none', () => {
      arcService.inviteStory.mockReturnValue(
        throwError(() => new HttpErrorResponse({ status: 500 })),
      );

      render();
      fixture.componentInstance.inviteStory('story-9');

      expect(fixture.componentInstance.errorMessage).toContain(
        'could not be saved',
      );
    });

    it('says plainly when the caller does not curate the Arc', () => {
      arcService.getArcStories.mockReturnValue(
        throwError(() => new HttpErrorResponse({ status: 403 })),
      );

      render();

      expect(fixture.componentInstance.errorMessage).toContain(
        'do not curate this Arc',
      );
    });

    it('reports any other failure to load', () => {
      arcService.getArcStories.mockReturnValue(
        throwError(() => new HttpErrorResponse({ status: 500 })),
      );

      render();

      expect(fixture.componentInstance.errorMessage).toContain(
        'could not be loaded',
      );
    });
  });
  // Nobody can know a Story's identifier, so somebody else's Story is found
  // by its title or link and then chosen (sc-1526).
  describe('inviting somebody else’s Story', () => {
    const PAST_THE_DEBOUNCE_MS = 301;

    /**
     * Builds a Story the search could find.
     *
     * @param overrides - Fields to change.
     * @returns The Story found, and whether it is in the Arc.
     */
    const buildFound = (
      overrides: Partial<Story> = {},
      isInArc = false,
    ): InvitableStory => ({
      story: {
        id: 'story-2',
        title: 'The Long Way Home',
        author: { username: 'captain.picard', publiclyVisible: true },
        ...overrides,
      } as Story,
      isInArc,
    });

    /**
     * Types into the Story field and lets the search run.
     *
     * @param text - What to type.
     */
    const type = (text: string): void => {
      fixture.componentInstance.form.controls.story.setValue(text);
      tick(PAST_THE_DEBOUNCE_MS);
      fixture.detectChanges();
    };

    it('searches by what was typed once there is enough of it', fakeAsync(() => {
      arcService.findInvitableStories.mockReturnValue(of([buildFound()]));
      render();

      type('long way');

      expect(arcService.findInvitableStories).toHaveBeenCalledWith(
        'arc-1',
        'long way',
      );
      expect(fixture.componentInstance.storyMatches).toEqual([
        {
          key: 'story-2',
          label: 'The Long Way Home',
          detail: 'by captain.picard',
          badge: null,
          disabled: false,
        },
      ]);
    }));

    it('labels the field by what it takes', () => {
      const element = render();

      expect(
        element
          .querySelector('label[for="arc-story-search"]')
          ?.textContent?.trim(),
      ).toBe('Story');
      expect(element.textContent).not.toContain('Story ID');
    });

    it('does not search on a single letter', fakeAsync(() => {
      render();

      type('l');

      expect(arcService.findInvitableStories).not.toHaveBeenCalled();
      expect(fixture.componentInstance.foundNothing).toBe(false);
    }));

    it('says so when nothing published matches', fakeAsync(() => {
      const element = render();

      type('nothing like it');

      expect(fixture.componentInstance.foundNothing).toBe(true);
      expect(element.querySelector('.field-hint output')?.textContent).toBe(
        'No published Story matches that title or link.',
      );
    }));

    it('names no writer when there is nobody to name', fakeAsync(() => {
      arcService.findInvitableStories.mockReturnValue(
        of([buildFound({ author: null })]),
      );
      render();

      type('long way');

      expect(fixture.componentInstance.storyMatches[0].detail).toBeNull();
    }));

    // Offering something already there would only produce an error.
    it('offers a Story already in the Arc as unavailable', fakeAsync(() => {
      arcService.findInvitableStories.mockReturnValue(
        of([buildFound({}, true)]),
      );
      render();

      type('long way');

      expect(fixture.componentInstance.storyMatches[0]).toEqual(
        expect.objectContaining({ badge: 'In this Arc', disabled: true }),
      );
    }));

    it('invites the Story chosen', fakeAsync(() => {
      arcService.findInvitableStories.mockReturnValue(of([buildFound()]));
      const element = render();
      type('long way');

      element
        .querySelector<HTMLButtonElement>(
          'ul[aria-label="Stories matching what you typed"] button',
        )
        ?.click();
      tick(PAST_THE_DEBOUNCE_MS);
      fixture.detectChanges();

      expect(fixture.componentInstance.form.getRawValue().story).toBe(
        'The Long Way Home',
      );
      expect(fixture.componentInstance.storyMatches).toEqual([]);

      fixture.componentInstance.invite();

      expect(arcService.inviteStory).toHaveBeenCalledWith('arc-1', 'story-2');
      expect(fixture.componentInstance.chosenStory).toBeNull();
      expect(fixture.componentInstance.form.getRawValue().story).toBe('');
      tick(PAST_THE_DEBOUNCE_MS);
    }));

    it('ignores a choice the search did not offer', () => {
      render();

      fixture.componentInstance.chooseStory('story-unknown');

      expect(fixture.componentInstance.chosenStory).toBeNull();
    });

    // What is invited must always be what the field says.
    it('forgets the choice as soon as the field changes', fakeAsync(() => {
      arcService.findInvitableStories.mockReturnValue(of([buildFound()]));
      render();
      type('long way');
      fixture.componentInstance.chooseStory('story-2');
      tick(PAST_THE_DEBOUNCE_MS);

      fixture.componentInstance.form.controls.story.setValue('The Long Way');

      expect(fixture.componentInstance.chosenStory).toBeNull();
      tick(PAST_THE_DEBOUNCE_MS);
    }));

    it('asks for a choice when a title was typed but not chosen', fakeAsync(() => {
      const element = render();
      type('long way');

      element
        .querySelector<HTMLInputElement>('#arc-story-search')
        ?.closest('form')
        ?.querySelector<HTMLButtonElement>('button[type="submit"]')
        ?.click();
      fixture.detectChanges();

      expect(arcService.inviteStory).not.toHaveBeenCalled();
      expect(element.textContent).toContain(
        'Choose the Story from the list below.',
      );
    }));
  });
});
