import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  Input,
  OnChanges,
  computed,
  inject,
  signal,
} from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';

import { Observable, Subscription, catchError, map, of, switchMap } from 'rxjs';

import { HelpLinkComponent } from 'src/app/shared/components/help-link/help-link.component';
import { LcarsPanelComponent } from 'src/app/shared/components/lcars-panel/lcars-panel.component';
import { LcarsErrorMessageComponent } from 'src/app/shared/components/lcars-error-message/lcars-error-message.component';
import { LoadingBarComponent } from 'src/app/shared/components/loading-bar/loading-bar.component';
import { AppDatePipe } from 'src/app/shared/pipes/app-date.pipe';
import {
  CharacterFleetMembership,
  CharacterFleetProposal,
  CharacterFleetProposalState,
  FleetAudience,
  StoFleetCard,
} from 'src/app/models/fleet.models';

import {
  FLEET_AUDIENCE_CHOICES,
  FLEET_AUDIENCE_LABELS,
} from '../../constants/fleet-scope.constants';
import { CharacterFleetService } from '../../character-fleet.service';
import { FleetScopeCardComponent } from '../../components/fleet-scope-card/fleet-scope-card.component';
import { FleetScopeCardVm } from '../../components/fleet-scope-card/fleet-scope-card.model';
import {
  buildCharacterFleetCardVm,
  buildFleetCardVm,
} from '../../fleet-card.builders';
import { RECRUITED_BY_LINES } from '../../recruitment/recruitment.constants';
import { FleetDirectoryService } from '../../fleet-directory.service';
import { APP_ROUTES } from 'src/app/shared/constants/app-routing.constants';
import { SettingsLinkComponent } from 'src/app/shared/components/settings-link/settings-link.component';
import { SETTINGS_LINKS } from 'src/app/shared/constants/settings-links.constants';

/** How many Fleets the picker offers at once. */
const PICKER_RESULTS = 8;

/** What each source is called where a history entry says where it came from. */
export const CHARACTER_FLEET_SOURCE_LABELS: Readonly<Record<string, string>> = {
  MANUAL: 'You recorded this',
  APPLICATION: 'From an approved application',
  CONFIRMED_IMPORT: 'You confirmed this from a Fleet roster',
};

/** What a roster match asks. */
export const PROPOSALS_ROSTER_NOTE =
  "A Fleet's roster has a Captain on it by this name. Only you can say " +
  'whether it is this one. Answering one of these leaves the others alone.';

/** What a proposal raised by recruitment asks. */
export const PROPOSALS_RECRUITED_NOTE =
  'Only you can say whether this Character is in the Fleet in game. ' +
  'Answering one of these leaves the others alone.';

/** What both kinds ask, when both are waiting. */
export const PROPOSALS_MIXED_NOTE =
  "A Fleet's roster has a Captain on it by this name, or a Fleet has " +
  'accepted you. Only you can say whether this Character is in it in ' +
  'game. Answering one of these leaves the others alone.';

/**
 * What a user says about one Character's Fleet, on the Character's own page.
 *
 * It belongs here rather than on a Fleet's page because it is the owner's
 * record about their own Character — the middle of ADR-0002's three facts, and
 * the only one they control outright. A Fleet's page says what the Fleet is; a
 * Character's page is where somebody answers what their Character is doing.
 *
 * ## Everything starts private
 *
 * Recording a Fleet must not publish it, so the form opens on "Only me" and
 * widening is a deliberate act on a row at a time. That per-row choice matters:
 * somebody may well want the Fleet they are in now to be visible and the one
 * before it to be nobody's business.
 *
 * ## Two ways to remove, and the difference is the point
 *
 * "I have left" closes the entry and keeps it, because leaving a Fleet is a
 * fact with a date on it. "Remove" takes it out of the history, for the entry
 * that should never have been recorded. A single button for both would make
 * one of the two impossible to say.
 *
 * ## Proposals are answered one at a time
 *
 * Two Fleets may be asking at once, and accepting one leaves the other where
 * it is. A Character genuinely may have been in both at different times, and
 * tidying the rest away would be the site deciding which Fleet somebody is in.
 */
@Component({
  selector: 'app-character-fleet-panel',
  templateUrl: './character-fleet-panel.component.html',
  styleUrls: ['./character-fleet-panel.component.scss'],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    RouterLink,
    HelpLinkComponent,
    LoadingBarComponent,
    LcarsErrorMessageComponent,
    LcarsPanelComponent,
    FleetScopeCardComponent,
    SettingsLinkComponent,
  ],
  providers: [AppDatePipe],
})
export class CharacterFleetPanelComponent implements OnChanges {
  /** The Character this panel is about. */
  @Input({ required: true }) characterId!: string;

  /** The cog beside the proposals, to the switch for their notices. */
  readonly proposalSettingsLink = SETTINGS_LINKS.rosterProposals;

  private readonly _service = inject(CharacterFleetService);
  private readonly _directory = inject(FleetDirectoryService);
  private readonly _formBuilder = inject(FormBuilder);
  private readonly _datePipe = inject(AppDatePipe);

  /** How a proposal recruitment raised says where it came from. */
  readonly recruitedByLines = RECRUITED_BY_LINES;

  /** Where somebody asks for their roster data to be erased (FC-038). */
  readonly contactRoute = APP_ROUTES.CONTACT;

  /** Whether the first read is still in flight. */
  protected loading = signal(true);

  /** What went wrong, where something did. */
  protected errorMessage = signal<string | null>(null);

  /** Whether a write is in flight, which disables every button. */
  protected busy = signal(false);

  /** The Character's own history, newest first. */
  protected memberships = signal<CharacterFleetMembership[]>([]);

  /** Every proposal raised about the Character. */
  protected proposals = signal<CharacterFleetProposal[]>([]);

  /** Whether the "record a Fleet" form is open. */
  protected recording = signal(false);

  /** What the Fleet search last returned. */
  protected pickerResults = signal<StoFleetCard[]>([]);

  /** Whether the picker has been asked and answered with nothing. */
  protected pickerSearched = signal(false);

  /** The Fleet the owner has picked, which the form records against. */
  protected pickedFleet = signal<StoFleetCard | null>(null);

  /** The one that has not ended, where there is one. */
  protected current = computed(
    () => this.memberships().find(entry => entry.validTo === null) ?? null,
  );

  /** Everything that has ended, which is the history proper. */
  protected past = computed(() =>
    this.memberships().filter(entry => entry.validTo !== null),
  );

  /** The proposals still worth putting in front of somebody. */
  protected pending = computed(() =>
    this.proposals().filter(
      proposal => proposal.state === CharacterFleetProposalState.PENDING,
    ),
  );

  /**
   * Each unanswered proposal with its card (13 October 2026), drawn as the
   * directory draws a Fleet: when it was seen on the roster as a detail, and
   * what it asks and by when as the lines beneath.
   */
  protected pendingCards = computed(() =>
    this.pending().map(proposal => ({
      proposal,
      card: buildCharacterFleetCardVm(
        proposal.fleet,
        proposal.observedAt
          ? [
              {
                label: 'Seen on the roster',
                value: this.instant(proposal.observedAt),
              },
            ]
          : [],
        [
          ...(proposal.recruitedBy
            ? [
                `${this.recruitedByLines[proposal.recruitedBy]} Say yes once you have been invited in game.`,
              ]
            : []),
          `${this.deadline(proposal)}.`,
        ],
      ),
    })),
  );

  /**
   * Each search result as the directory draws a Fleet (#1469), with a button
   * to choose it in place of a bare line of text.
   */
  protected pickerCards = computed(() =>
    this.pickerResults().map(result => ({
      result,
      card: {
        ...buildFleetCardVm(result, value => this.instant(value)),
        actions: [
          {
            key: 'choose',
            label: 'Choose',
            colourClass: '',
            ariaLabel: `Choose ${result.exactGameName}`,
          },
        ],
      },
    })),
  );

  /** The current entry with its card, where there is one. */
  protected currentCard = computed(() => {
    const entry = this.current();

    return entry === null
      ? null
      : {
          entry,
          card: buildCharacterFleetCardVm(entry.fleet, [
            { label: 'Since', value: this.instant(entry.validFrom) },
            { label: 'Source', value: this.sourceLabel(entry) },
          ]),
        };
  });

  /** Each entry that has ended with its card. */
  protected pastCards = computed(() =>
    this.past().map(entry => ({
      entry,
      card: this.pastCardOf(entry),
    })),
  );

  /**
   * What the unanswered proposals are asking, by what raised them.
   *
   * A roster match asks whether a Captain listed by this name is this one; a
   * recruited one asks whether the in-game invitation has happened. A console
   * Fleet has no roster at all, so the roster wording would be wrong there.
   */
  protected pendingNote = computed(() => {
    const pending = this.pending();
    const recruited = pending.some(proposal => proposal.recruitedBy !== null);
    const matched = pending.some(proposal => proposal.recruitedBy === null);

    if (recruited && matched) {
      return PROPOSALS_MIXED_NOTE;
    }

    return recruited ? PROPOSALS_RECRUITED_NOTE : PROPOSALS_ROSTER_NOTE;
  });

  /** How each audience is offered on the form. */
  protected audienceChoices = Object.entries(FLEET_AUDIENCE_CHOICES);

  /**
   * The audience chosen for each unanswered proposal, by proposal id.
   *
   * Only those changed from the default are held; the rest read as
   * {@link FleetAudience.PRIVATE} through {@link chosenVisibility}.
   */
  private readonly _proposalVisibility = signal<Record<string, FleetAudience>>(
    {},
  );

  /** The read in flight, which a later one replaces. */
  private _read?: Subscription;

  /** The Fleet search in flight, dropped when its form is cleared. */
  private _search?: Subscription;

  /** The search box, and what the picked Fleet is recorded as. */
  protected form = this._formBuilder.nonNullable.group({
    search: [''],
    validFrom: ['', Validators.required],
    visibility: [FleetAudience.PRIVATE],
  });

  /**
   * Starts afresh for the Character given, the first and any after it.
   *
   * The page keeps this panel when it goes straight from one Character to
   * another, so everything held about the last one is dropped here: what was
   * read, what went wrong, and anything half-typed or half-chosen, which
   * would otherwise be recorded against the wrong Character.
   */
  ngOnChanges(): void {
    this.memberships.set([]);
    this.proposals.set([]);
    this.errorMessage.set(null);
    this.busy.set(false);
    this._proposalVisibility.set({});
    this.setRecording(false);
    this.reload();
  }

  /**
   * Reads both lists again, after a write or for a new Character.
   *
   * A read still in flight is dropped, so a slow answer about the last
   * Character is never drawn as this one's.
   */
  protected reload(): void {
    const characterId = this.characterId;

    this.loading.set(true);
    this._read?.unsubscribe();
    this._read = this._service
      .history(characterId)
      .pipe(
        switchMap(memberships =>
          this._service.proposals(characterId).pipe(
            catchError(() => of([] as CharacterFleetProposal[])),
            map(proposals => ({ memberships, proposals })),
          ),
        ),
        catchError(() => of(null)),
      )
      .subscribe(read => {
        if (read === null) {
          this.errorMessage.set(
            'The Fleet record for this Character could not be read.',
          );
        } else {
          this.memberships.set(read.memberships);
          this.proposals.set(read.proposals);
        }

        this.loading.set(false);
      });
  }

  /**
   * Opens or closes the form, clearing whatever was half-typed in it.
   */
  protected toggleRecording(): void {
    this.setRecording(!this.recording());
  }

  /**
   * Opens or closes the form, empty either way.
   *
   * @param open - Whether it should be open.
   */
  private setRecording(open: boolean): void {
    this._search?.unsubscribe();
    this.recording.set(open);
    this.pickedFleet.set(null);
    this.pickerResults.set([]);
    this.pickerSearched.set(false);
    this.form.reset({
      search: '',
      validFrom: '',
      visibility: FleetAudience.PRIVATE,
    });
  }

  /**
   * Looks for the Fleet by name.
   *
   * Only records that exist here can be picked, because the entry is a
   * reference to one rather than a name somebody typed. Where a Fleet is not
   * listed, the registration pages are the way to give it a record — which the
   * empty result says rather than leaving somebody to guess.
   */
  protected search(): void {
    const term = this.form.controls.search.value.trim();

    if (term.length === 0) {
      return;
    }

    this._search?.unsubscribe();
    this._search = this._directory
      .listFleets({ search: term, pageSize: PICKER_RESULTS })
      .pipe(catchError(() => of(null)))
      .subscribe(page => {
        this.pickerSearched.set(true);
        this.pickerResults.set(page?.items ?? []);
      });
  }

  /**
   * Picks one of the search results.
   *
   * @param fleet - The Fleet chosen.
   */
  protected pick(fleet: StoFleetCard): void {
    this.pickedFleet.set(fleet);
    this.pickerResults.set([]);
  }

  /**
   * Records the picked Fleet as the Character's current one.
   */
  protected submit(): void {
    const fleet = this.pickedFleet();

    if (fleet === null || this.form.controls.validFrom.invalid) {
      this.form.controls.validFrom.markAsTouched();

      return;
    }

    this.write(
      this._service.record(this.characterId, {
        fleetId: fleet.id,
        validFrom: new Date(this.form.controls.validFrom.value).toISOString(),
        visibility: this.form.controls.visibility.value,
      }),
      'That Fleet could not be recorded.',
      () => this.toggleRecording(),
    );
  }

  /**
   * Records that the Character has left their current Fleet.
   *
   * The entry stays, closed, at the audience it already had. Leaving a Fleet
   * is not a retraction of having been in it.
   */
  protected leave(): void {
    this.write(
      this._service.leave(this.characterId),
      'That departure could not be recorded.',
    );
  }

  /**
   * Takes an entry out of the history, for one recorded in error.
   *
   * @param membership - The entry to withdraw.
   */
  protected withdraw(membership: CharacterFleetMembership): void {
    this.write(
      this._service.retract(this.characterId, membership.id),
      'That entry could not be withdrawn.',
    );
  }

  /**
   * Changes who may see one entry.
   *
   * @param membership - The entry being changed.
   * @param visibility - The audience chosen.
   */
  protected changeVisibility(
    membership: CharacterFleetMembership,
    visibility: string,
  ): void {
    this.write(
      this._service.setVisibility(
        this.characterId,
        membership.id,
        visibility as FleetAudience,
      ),
      'That visibility could not be changed.',
    );
  }

  /**
   * The audience a proposal will be accepted with.
   *
   * @param proposal - The proposal.
   * @returns What was chosen beside it, or private when nothing was.
   */
  protected chosenVisibility(proposal: CharacterFleetProposal): FleetAudience {
    return this._proposalVisibility()[proposal.id] ?? FleetAudience.PRIVATE;
  }

  /**
   * Remembers the audience chosen beside a proposal, for when it is accepted.
   *
   * @param proposal - The proposal.
   * @param visibility - The audience chosen.
   */
  protected chooseVisibility(
    proposal: CharacterFleetProposal,
    visibility: string,
  ): void {
    this._proposalVisibility.update(chosen => ({
      ...chosen,
      [proposal.id]: visibility as FleetAudience,
    }));
  }

  /**
   * Accepts a proposal, which records the membership it was proposing.
   *
   * With the audience chosen beside it, and private when none was:
   * confirming that a Fleet's roster has your Character on it is not by
   * itself a decision to publish the fact. Accepting thirty captains one
   * at a time and then opening each to make it public was the longer way
   * round (17 October 2026), so the choice is part of saying yes.
   *
   * @param proposal - The proposal being accepted.
   */
  protected accept(proposal: CharacterFleetProposal): void {
    this.write(
      this._service.accept(
        this.characterId,
        proposal.id,
        this.chosenVisibility(proposal),
      ),
      'That proposal could not be accepted.',
    );
  }

  /**
   * Declines a proposal, and only that proposal.
   *
   * @param proposal - The proposal being declined.
   */
  protected decline(proposal: CharacterFleetProposal): void {
    this.write(
      this._service.decline(this.characterId, proposal.id),
      'That proposal could not be declined.',
    );
  }

  /**
   * How long a proposal has left, or that it has run out.
   *
   * @param proposal - The proposal.
   * @returns The sentence beneath it.
   */
  protected deadline(proposal: CharacterFleetProposal): string {
    return proposal.state === CharacterFleetProposalState.EXPIRED
      ? `Expired ${this.instant(proposal.expiresAt)}`
      : `Answer by ${this.instant(proposal.expiresAt)}`;
  }

  /**
   * The card for an entry that has ended: when it began and ended, where it
   * came from and who may see it.
   *
   * @param entry - The entry.
   * @returns Its card.
   */
  private pastCardOf(entry: CharacterFleetMembership): FleetScopeCardVm {
    return buildCharacterFleetCardVm(entry.fleet, [
      { label: 'From', value: this.instant(entry.validFrom) },
      { label: 'Until', value: this.instant(entry.validTo as string) },
      { label: 'Source', value: this.sourceLabel(entry) },
      { label: 'Seen by', value: this.audienceLabel(entry) },
    ]);
  }

  /**
   * What an entry says about where it came from.
   *
   * @param membership - The entry.
   * @returns The source, in words.
   */
  protected sourceLabel(membership: CharacterFleetMembership): string {
    return CHARACTER_FLEET_SOURCE_LABELS[membership.source];
  }

  /**
   * What an entry says about who can see it.
   *
   * @param membership - The entry.
   * @returns The audience, in words.
   */
  protected audienceLabel(membership: CharacterFleetMembership): string {
    return FLEET_AUDIENCE_LABELS[membership.visibility];
  }

  /**
   * Writes an instant out in the reader's own timezone.
   *
   * @param value - The instant, as the server sent it.
   * @returns The date as the reader would write it.
   */
  protected instant(value: string): string {
    return this._datePipe.transform(value) ?? value;
  }

  /**
   * Runs a write, then reads both lists back.
   *
   * Reading back rather than patching what is held: a record closes another
   * one, an acceptance opens one and answers a proposal, and a panel that
   * guessed at those would eventually guess wrong.
   *
   * A write is never cancelled, but one answered after the page has moved to
   * another Character says nothing here: this panel is no longer about it.
   *
   * @param work - The request.
   * @param failure - What to say if it does not succeed.
   * @param onSuccess - Anything else to do afterwards.
   */
  private write<T>(
    work: Observable<T>,
    failure: string,
    onSuccess?: () => void,
  ): void {
    const characterId = this.characterId;

    this.busy.set(true);
    this.errorMessage.set(null);
    // Success is the request completing, not what it carried back: a
    // withdrawal is answered 204, which reaches here as a null body.
    work
      .pipe(
        map(() => true),
        catchError(() => of(false)),
      )
      .subscribe(succeeded => {
        if (characterId !== this.characterId) {
          return;
        }

        this.busy.set(false);

        if (!succeeded) {
          this.errorMessage.set(failure);

          return;
        }

        onSuccess?.();
        this.reload();
      });
  }
}
