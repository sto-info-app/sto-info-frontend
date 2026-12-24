import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  computed,
  inject,
  OnDestroy,
  OnInit,
  Signal,
  signal,
  ViewChild,
  WritableSignal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { Subject, takeUntil } from 'rxjs';
import { Character } from 'src/app/dashboard/models/character.model';
import { EndeavourSummary } from 'src/app/dashboard/models/endeavour.model';
import { StoAccount } from 'src/app/dashboard/models/sto-account.model';
import { CustomTrackingOwnerPanelComponent } from 'src/app/dashboard/custom-tracking/custom-tracking-owner-panel/custom-tracking-owner-panel.component';
import { CharacterService } from 'src/app/dashboard/services/character.service';
import { EndeavourService } from 'src/app/dashboard/services/endeavour.service';
import { StoAccountService } from 'src/app/dashboard/services/sto-account.service';
import { PrivacyModeService } from 'src/app/dashboard/services/privacy-mode.service';
import { StoSwitcherButtonComponent } from 'src/app/dashboard/switcher/sto-switcher-button.component';
import { CharacterCardComponent } from 'src/app/shared/components/character-card/character-card.component';
import { CharacterCardVm } from 'src/app/shared/components/character-card/character-card.model';
import { ConfirmDialogComponent } from 'src/app/shared/components/confirm-dialog/confirm-dialog.component';
import { EndeavourRankBadgeComponent } from 'src/app/shared/components/endeavour-rank-badge/endeavour-rank-badge.component';
import { LcarsCollapsibleBarComponent } from 'src/app/shared/components/lcars-collapsible-bar/lcars-collapsible-bar.component';
import { LcarsErrorMessageComponent } from 'src/app/shared/components/lcars-error-message/lcars-error-message.component';
import { LcarsMultiSelectComponent } from 'src/app/shared/components/lcars-multi-select/lcars-multi-select.component';
import { LoadingBarComponent } from 'src/app/shared/components/loading-bar/loading-bar.component';
import {
  BASE_CLOUDFLARE_IMAGES_URL,
  CLOUDFLARE_R2_PUBLIC_URL,
  CLOUDFLARE_VARIANT_SQUARE_100PX_NAME,
  CLOUDFLARE_VARIANT_SQUARE_300PX_NAME,
  SRC_PHOTO_UNAVAILABLE_100PX,
} from 'src/app/shared/constants/app-image-assets.constants';
import { APP_ROUTES } from 'src/app/shared/constants/app-routing.constants';
import { HasUnsavedChanges } from 'src/app/shared/guards/unsaved-changes.guard';
import {
  getClassCategory,
  getFactionClass,
  getSexIcon,
} from 'src/app/shared/utils/card-theme.utils';
import { CustomTrackingTargetScope } from 'src/app/models/custom-tracking.models';
import {
  CHARACTER_SORT_OPTIONS,
  CharacterSortBy,
  CharacterSortOrder,
  DEFAULT_CHARACTER_SORT_BY,
  DEFAULT_CHARACTER_SORT_ORDER,
} from 'src/app/shared/utils/character-list.utils';
import {
  decodeStoHandle,
  encodeStoHandle,
} from 'src/app/shared/utils/sto-handle.utils';
import { CollapsibleSectionComponent } from 'src/app/shared/components/collapsible-section/collapsible-section.component';

/** Precomputed display values for a single character card. */
interface CharacterVm {
  id: string;
  character: Character;
  /** Presentation model handed to the shared captain card. */
  card: CharacterCardVm;
}

/** Action keys emitted by the captain cards on this page. */
export const CHARACTER_CARD_PIN = 'pin';
const CHARACTER_CARD_EDIT = 'edit';
const CHARACTER_CARD_DELETE = 'delete';

/** Aggregated, sorted filter options derived from the character list. */
interface CharacterFilterOptionsVm {
  ranks: string[];
  species: string[];
  factions: string[];
  generalFactions: string[];
  sexes: string[];
  classes: string[];
  recruitTypes: string[];
}

/** One of the side column's drop-downs, and the captain field it narrows by. */
interface CharacterChoiceFilter {
  label: string;
  /** What the drop-down says with nothing ticked. */
  allText: string;
  options: Signal<string[]>;
  selected: WritableSignal<readonly string[]>;
  /** Reads the field from a captain, undefined where it is not recorded. */
  valueOf: (character: Character) => string | undefined;
}

@Component({
  selector: 'app-account-detail',
  templateUrl: './account-detail.component.html',
  styleUrls: ['./account-detail.component.scss'],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CollapsibleSectionComponent,
    CommonModule,
    FormsModule,
    RouterModule,
    LoadingBarComponent,
    LcarsCollapsibleBarComponent,
    LcarsErrorMessageComponent,
    LcarsMultiSelectComponent,
    MatButtonModule,
    MatDialogModule,
    EndeavourRankBadgeComponent,
    CharacterCardComponent,
    CustomTrackingOwnerPanelComponent,
    StoSwitcherButtonComponent,
  ],
})
export class AccountDetailComponent
  implements OnInit, OnDestroy, HasUnsavedChanges
{
  /** The scope the owner's own tracking is recorded against on this page. */
  readonly accountScope = CustomTrackingTargetScope.ACCOUNT;

  /** The tracked-information block, which is the only thing here that edits. */
  @ViewChild(CustomTrackingOwnerPanelComponent)
  customTracking?: CustomTrackingOwnerPanelComponent;

  /**
   * Whether leaving now would lose something.
   *
   * Nothing else on this page holds unsaved work — the account itself is
   * edited on its own page — so the answer is whatever the tracked-information
   * editor says, and "no" until somebody opens it.
   *
   * @returns True while that editor holds changes nobody has saved.
   */
  hasUnsavedChanges(): boolean {
    return this.customTracking?.hasUnsavedChanges() === true;
  }

  readonly privacyMode = inject(PrivacyModeService);
  // ── Non-signal state (changed infrequently via HTTP callbacks) ────────────
  account: StoAccount | null = null;
  isLoading = true;
  errorMessage = '';

  // ── Signal-based state ────────────────────────────────────────────────────

  /** Loaded character array; drives all filter computed values and the character VM. */
  readonly characters = signal<Character[]>([]);

  /** Set of character IDs whose profile images failed to load. */
  /** Whether the filter panel is collapsed. */
  filtersCollapsed = false;

  /** Free-text search filter. */
  readonly searchText = signal('');
  /** Rank level-range filter. */
  readonly filterRank = signal<readonly string[]>([]);
  /** Species filter. */
  readonly filterSpecies = signal<readonly string[]>([]);
  /** Faction filter. */
  readonly filterFaction = signal<readonly string[]>([]);
  /** General-faction (allegiance) filter. */
  readonly filterGeneralFaction = signal<readonly string[]>([]);
  /** Sex filter. */
  readonly filterSex = signal<readonly string[]>([]);
  /** Career-class filter. */
  readonly filterClass = signal<readonly string[]>([]);
  /** Recruit-type filter. */
  readonly filterRecruitType = signal<readonly string[]>([]);
  /** Whether to show only pinned captains. */
  readonly pinnedOnly = signal(false);

  /** Whether the Sort panel is collapsed. */
  sortCollapsed = false;

  /** The orderings offered for the captain list. */
  readonly sortOptions = CHARACTER_SORT_OPTIONS;

  /** The field the captain list is ordered by. */
  readonly sortBy = signal<CharacterSortBy>(DEFAULT_CHARACTER_SORT_BY);

  /** The direction the captain list is ordered in. */
  readonly sortOrder = signal<CharacterSortOrder>(DEFAULT_CHARACTER_SORT_ORDER);

  // ── Injected services ─────────────────────────────────────────────────────

  readonly endeavourSummary = signal<EndeavourSummary | null>(null);

  /** Router link for the Endeavour Perks page for the current account. */
  endeavoursLink(): string | null {
    return this.account
      ? `/dashboard/accounts/${encodeStoHandle(this.account.handle)}/endeavours`
      : null;
  }

  private readonly _route = inject(ActivatedRoute);
  private readonly _router = inject(Router);
  private readonly _stoAccountService = inject(StoAccountService);
  private readonly _characterService = inject(CharacterService);
  private readonly _endeavourService = inject(EndeavourService);
  private readonly _dialog = inject(MatDialog);
  private readonly _cdr = inject(ChangeDetectorRef);
  private readonly _destroy$ = new Subject<void>();

  // ── Precomputed static links ──────────────────────────────────────────────

  readonly unavailablePhotoSrc = SRC_PHOTO_UNAVAILABLE_100PX;

  /** Router link for the Accounts list page. */
  readonly accountsLink = `/${APP_ROUTES.STO_DASHBOARD_ACCOUNTS}`;
  /** Router link for the Dashboard home. */
  readonly dashboardLink = `/${APP_ROUTES.STO_DASHBOARD}`;

  // ── Computed filter-option lists (update only when characters change) ─────

  /** Sorted unique rank level-ranges derived from the current character list. */
  readonly uniqueRanks = computed(() => this._filterOptions().ranks);

  /** Sorted unique species names derived from the current character list. */
  readonly uniqueSpecies = computed(() => this._filterOptions().species);

  /** Sorted unique faction names derived from the current character list. */
  readonly uniqueFactions = computed(() => this._filterOptions().factions);

  /** Sorted unique general-faction names derived from the current character list. */
  readonly uniqueGeneralFactions = computed(
    () => this._filterOptions().generalFactions,
  );

  /** Sorted unique sex names derived from the current character list. */
  readonly uniqueSexes = computed(() => this._filterOptions().sexes);

  /** Sorted unique class names derived from the current character list. */
  readonly uniqueClasses = computed(() => this._filterOptions().classes);

  /** Sorted unique recruit-type names derived from the current character list. */
  readonly uniqueRecruitTypes = computed(
    () => this._filterOptions().recruitTypes,
  );

  /**
   * Build all filter option lists in one pass to avoid repeating map/filter/sort
   * work for each individual filter category.
   */
  private readonly _filterOptions = computed<CharacterFilterOptionsVm>(() => {
    const ranks = new Set<string>();
    const species = new Set<string>();
    const factions = new Set<string>();
    const generalFactions = new Set<string>();
    const sexes = new Set<string>();
    const classes = new Set<string>();
    const recruitTypes = new Set<string>();

    for (const character of this.characters()) {
      if (character.rank?.levelRange) ranks.add(character.rank.levelRange);
      if (character.species?.name) species.add(character.species.name);
      if (character.faction?.name) factions.add(character.faction.name);
      if (character.generalFaction?.name) {
        generalFactions.add(character.generalFaction.name);
      }
      if (character.sex?.name) sexes.add(character.sex.name);
      if (character.class?.name) classes.add(character.class.name);
      if (character.recruitType?.name) {
        recruitTypes.add(character.recruitType.name);
      }
    }

    const toSortedArray = (values: Set<string>): string[] =>
      [...values].sort((a, b) => a.localeCompare(b));

    return {
      ranks: toSortedArray(ranks),
      species: toSortedArray(species),
      factions: toSortedArray(factions),
      generalFactions: toSortedArray(generalFactions),
      sexes: toSortedArray(sexes),
      classes: toSortedArray(classes),
      recruitTypes: toSortedArray(recruitTypes),
    };
  });

  /**
   * The drop-down filters, in the order they are shown. A captain matches one
   * by having any of its ticked values, and has to match all of them.
   */
  readonly choiceFilters: readonly CharacterChoiceFilter[] = [
    {
      label: 'Level Range',
      allText: 'All Levels',
      options: this.uniqueRanks,
      selected: this.filterRank,
      valueOf: character => character.rank?.levelRange,
    },
    {
      label: 'Species',
      allText: 'All Species',
      options: this.uniqueSpecies,
      selected: this.filterSpecies,
      valueOf: character => character.species?.name,
    },
    {
      label: 'Allegiance',
      allText: 'All Allegiances',
      options: this.uniqueGeneralFactions,
      selected: this.filterGeneralFaction,
      valueOf: character => character.generalFaction?.name,
    },
    {
      label: 'Faction',
      allText: 'All Factions',
      options: this.uniqueFactions,
      selected: this.filterFaction,
      valueOf: character => character.faction?.name,
    },
    {
      label: 'Class',
      allText: 'All Classes',
      options: this.uniqueClasses,
      selected: this.filterClass,
      valueOf: character => character.class?.name,
    },
    {
      label: 'Sex',
      allText: 'All Sexes',
      options: this.uniqueSexes,
      selected: this.filterSex,
      valueOf: character => character.sex?.name,
    },
    {
      label: 'Recruit Type',
      allText: 'All Recruit Types',
      options: this.uniqueRecruitTypes,
      selected: this.filterRecruitType,
      valueOf: character => character.recruitType?.name,
    },
  ];

  /** Number of currently active filters, however many values each has. */
  readonly activeFilterCount = computed(() => {
    let count = this.choiceFilters.filter(
      filter => filter.selected().length > 0,
    ).length;
    if (this.searchText()) count++;
    if (this.pinnedOnly()) count++;
    return count;
  });

  /**
   * How many captains are pinned, so the controls that only make sense with a
   * pin in play stay hidden until there is one.
   */
  readonly pinnedCount = computed(
    () => this.characters().filter(character => !!character.pinnedAt).length,
  );

  // ── Computed character view-model and filtered views ─────────────────────

  /**
   * Full list of character view-models, rebuilt whenever the characters array
   * or the set of failed image IDs changes.
   */
  private readonly _characterVms = computed<CharacterVm[]>(() => {
    const chars = this.characters();
    const accountHandle = this.account?.handle ?? '';
    return chars.map(c => ({
      id: c.id,
      character: c,
      card: {
        pinned: !!c.pinnedAt,
        id: c.id,
        handle: c.handle,
        level: c.level ?? null,
        link: ['/dashboard/accounts', encodeStoHandle(accountHandle), c.handle],
        factionClass: getFactionClass(c.generalFaction?.name),
        classCategory: getClassCategory(c.class?.name),
        sexIcon: getSexIcon(c.sex?.name),
        imageUrl: this.getProfileImageUrl(c),
        speciesName: c.species?.name ?? null,
        rankTitle: c.rank?.title ?? null,
        rankIconUrl: c.rank?.iconUrl ?? null,
        factionName: c.faction?.name ?? null,
        factionIconUrl: c.faction?.iconUrl ?? null,
        recruitTypeName: c.recruitType?.name ?? null,
        recruitTypeIconUrl: c.recruitType?.iconUrl ?? null,
        actions: [
          {
            key: CHARACTER_CARD_PIN,
            icon: 'fas fa-thumbtack',
            title: c.pinnedAt ? 'Unpin Captain' : 'Pin Captain to Top',
            active: !!c.pinnedAt,
          },
          {
            key: CHARACTER_CARD_EDIT,
            icon: 'fas fa-user-pen',
            title: 'Edit Character',
          },
          {
            key: CHARACTER_CARD_DELETE,
            icon: 'fas fa-trash',
            title: 'Delete Character',
            destructive: true,
          },
        ],
      },
    }));
  });

  /**
   * Routes a captain card action to the matching handler.
   *
   * @param character - The captain the card represents.
   * @param actionKey - The key emitted by the card.
   */
  onCharacterCardAction(character: Character, actionKey: string): void {
    if (actionKey === CHARACTER_CARD_PIN) {
      this.togglePin(character);
      return;
    }

    if (actionKey === CHARACTER_CARD_EDIT) {
      this.editCharacter(character);
      return;
    }

    if (actionKey === CHARACTER_CARD_DELETE) {
      this.deleteCharacter(character);
    }
  }

  /**
   * Filtered character view-models based on all active filter signals.
   * Used directly by the template to avoid per-card method calls.
   */
  readonly filteredVms = computed<CharacterVm[]>(() =>
    this._characterVms().filter(vm =>
      this._characterMatchesFilters(vm.character),
    ),
  );

  /**
   * Filtered character list (Character[] projection of filteredVms).
   * Kept for test compatibility with specs that check filteredCharacters directly.
   */
  readonly filteredCharacters = computed<Character[]>(() =>
    this.filteredVms().map(vm => vm.character),
  );

  // ── Private filter helpers ────────────────────────────────────────────────

  private _characterMatchesFilters(c: Character): boolean {
    if (this.searchText() && !this._matchesSearch(c)) return false;

    if (this.pinnedOnly() && !c.pinnedAt) return false;

    return this.choiceFilters.every(({ selected, valueOf }) => {
      const wanted = selected();
      const value = valueOf(c);

      return (
        wanted.length === 0 || (value !== undefined && wanted.includes(value))
      );
    });
  }

  private _matchesSearch(c: Character): boolean {
    const term = this.searchText().toLowerCase();
    return [c.handle, c.firstName, c.lastName]
      .filter(Boolean)
      .join(' ')
      .toLowerCase()
      .includes(term);
  }

  // ── Public API ────────────────────────────────────────────────────────────

  /** Resets all active filters to their default empty values. */
  clearFilters(): void {
    this.searchText.set('');
    this.choiceFilters.forEach(filter => filter.selected.set([]));
    this.pinnedOnly.set(false);
  }

  /**
   * Changes the field the captain list is ordered by and reloads it.
   *
   * @param sortBy The field to order by.
   */
  setSortBy(sortBy: CharacterSortBy): void {
    this.sortBy.set(sortBy);
    this._reloadCharacters();
  }

  /**
   * Changes the direction the captain list is ordered in and reloads it.
   *
   * @param sortOrder The direction to order in.
   */
  setSortOrder(sortOrder: CharacterSortOrder): void {
    this.sortOrder.set(sortOrder);
    this._reloadCharacters();
  }

  /**
   * Pins or unpins a captain, then reloads the list so its new position comes
   * from the API rather than being guessed at here.
   *
   * @param character The captain to pin or unpin.
   */
  togglePin(character: Character): void {
    const pinned = !character.pinnedAt;

    this.isLoading = true;
    this._cdr.markForCheck();

    this._characterService
      .setCharacterPinned(character.id, pinned)
      .pipe(takeUntil(this._destroy$))
      .subscribe({
        next: () => this._reloadCharacters(),
        error: err => {
          this.isLoading = false;
          this._cdr.markForCheck();
          console.error('Failed to update the captain pin:', err);
        },
      });
  }

  /** Reloads the captain list for the account currently on screen. */
  private _reloadCharacters(): void {
    if (this.account) {
      this.loadCharacters(this.account.id);
    }
  }

  ngOnInit(): void {
    this.privacyMode.load().subscribe();
    this._route.params.pipe(takeUntil(this._destroy$)).subscribe(params => {
      const handle = decodeStoHandle(params['handle']);
      if (handle) {
        this.loadAccountData(handle);
        return;
      }

      this.isLoading = false;
      this.errorMessage = 'Invalid account link';
      this._cdr.markForCheck();
    });
  }

  /** Fetches the account matching the given handle and then loads its characters. */
  loadAccountData(handle: string): void {
    this.isLoading = true;
    this._stoAccountService
      .getAccounts()
      .pipe(takeUntil(this._destroy$))
      .subscribe({
        next: accounts => {
          this.account = accounts.find(a => a.handle === handle) || null;
          if (this.account) {
            this.loadCharacters(this.account.id);
            this.loadEndeavourSummary(this.account.id);
          } else {
            this.isLoading = false;
            this.errorMessage = 'Account not found';
            this._cdr.detectChanges();
          }
        },
        error: err => {
          this.isLoading = false;
          this.errorMessage = 'Failed to load account details';
          this._cdr.detectChanges();
          console.error(err);
        },
      });
  }

  /** Fetches all characters for the given account ID. */
  loadCharacters(accountId: string): void {
    this._characterService
      .getCharactersByAccount(accountId, this.sortBy(), this.sortOrder())
      .pipe(takeUntil(this._destroy$))
      .subscribe({
        next: characters => {
          this.characters.set(characters);
          this.isLoading = false;
          this._cdr.markForCheck();
        },
        error: err => {
          this.isLoading = false;
          this.errorMessage = 'Failed to load characters';
          this._cdr.detectChanges();
          console.error(err);
        },
      });
  }

  loadEndeavourSummary(accountId: string): void {
    this._endeavourService
      .getSummary(accountId)
      .pipe(takeUntil(this._destroy$))
      .subscribe({
        next: summary => {
          this.endeavourSummary.set(summary);
          this._cdr.detectChanges();
        },
        error: () => {
          // Non-critical — fail silently
        },
      });
  }

  editAccount(): void {
    if (!this.account) return;

    void this._router.navigate([
      '/dashboard/accounts',
      encodeStoHandle(this.account.handle),
      'edit',
    ]);
  }

  addCharacter(): void {
    if (!this.account) return;
    void this._router.navigate([
      '/dashboard/accounts',
      encodeStoHandle(this.account.handle),
      'characters',
      'add',
    ]);
  }

  editCharacter(character: Character): void {
    if (!this.account) return;
    void this._router.navigate([
      '/dashboard/accounts',
      encodeStoHandle(this.account.handle),
      character.handle,
      'edit',
    ]);
  }

  deleteCharacter(character: Character): void {
    const dialogRef = this._dialog.open(ConfirmDialogComponent, {
      data: {
        title: 'Delete Character',
        message: `Are you sure you want to delete ${character.handle}?`,
        confirmText: 'Delete',
        cancelText: 'Cancel',
      },
    });

    dialogRef
      .afterClosed()
      .pipe(takeUntil(this._destroy$))
      .subscribe(result => {
        if (result) {
          this._characterService
            .deleteCharacter(character.id)
            .pipe(takeUntil(this._destroy$))
            .subscribe({
              next: () => {
                if (this.account) this.loadCharacters(this.account.id);
              },
              error: err => {
                console.error('Failed to delete character', err);
              },
            });
        }
      });
  }

  /**
   * Returns the router link segments for navigating to a character detail page.
   * Kept public for test compatibility; the template uses precomputed VM links.
   */
  getCharacterLink(character: Character): string[] {
    return [
      '/dashboard/accounts',
      encodeStoHandle(this.account?.handle || ''),
      character.handle,
    ];
  }

  getRouteLink(route: string): string {
    return `/${route}`;
  }

  /**
   * Returns the resolved profile image URL for a character.
   *
   * Broken images are handled by the shared captain card itself.
   *
   * @param character - The character to resolve an image for.
   * @returns The best available image URL.
   */
  getProfileImageUrl(character: Character): string {
    if (character.profilePicture100) {
      return this._formatImageUrl(
        character.profilePicture100,
        CLOUDFLARE_VARIANT_SQUARE_100PX_NAME,
      );
    }
    if (character.profilePicture300) {
      return this._formatImageUrl(
        character.profilePicture300,
        CLOUDFLARE_VARIANT_SQUARE_300PX_NAME,
      );
    }
    if (character.profilePicture) {
      return this._formatImageUrl(character.profilePicture);
    }
    return this.unavailablePhotoSrc;
  }

  private _formatImageUrl(
    element: string,
    variant: string = CLOUDFLARE_VARIANT_SQUARE_100PX_NAME,
  ): string {
    if (element.startsWith('http')) {
      return element;
    }

    if (element.startsWith('local/')) {
      return `${CLOUDFLARE_R2_PUBLIC_URL}/${element}`;
    }

    return `${BASE_CLOUDFLARE_IMAGES_URL}/${element}/${variant}`;
  }

  /** Cleans up subscriptions when the component is destroyed. */
  ngOnDestroy(): void {
    this._destroy$.next();
    this._destroy$.complete();
  }
}
