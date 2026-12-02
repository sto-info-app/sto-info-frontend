import { ChangeDetectorRef, DestroyRef, NgZone } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AbstractControl } from '@angular/forms';
import { Observable } from 'rxjs';
import { CreditableMember } from 'src/app/models/storytime.models';
import { observeInZone } from 'src/app/shared/rxjs/observe-in-zone.operator';
import { searchAsTyped } from '../search-as-typed/search-as-typed.operator';
import { SearchMatch } from '../search-matches/search-matches.component';

/** What a {@link MemberSearch} needs from the page it is on. */
export interface MemberSearchOptions {
  /** The field the member's username is typed into. */
  control: AbstractControl<string | null>;

  /** Asks the server for members matching part of a username. */
  lookup: (term: string) => Observable<CreditableMember[]>;

  /** How a member already on the work is marked, such as "On this Story". */
  collaboratorBadge: string;

  /** Ends the search with the page. */
  destroyRef: DestroyRef;

  /** Brings the answers back into Angular's zone. */
  ngZone: NgZone;

  /** Redraws the page once they arrive. */
  cdr: ChangeDetectorRef;
}

/**
 * Finds a member by username as somebody types it.
 *
 * Members are always named rather than identified: the server resolves the
 * username and never hands an identifier back. Crediting somebody and inviting
 * somebody both work this way, so the field behaves the same on each.
 *
 * The username stays what is submitted. Choosing a match only fills it in,
 * which is why somebody can still type the exact username of a member the
 * search would not offer.
 */
export class MemberSearch {
  /** The members matching what has been typed, as they are offered. */
  matches: SearchMatch[] = [];

  private readonly _control: AbstractControl<string | null>;

  /**
   * Starts searching as the field changes.
   *
   * @param options - The field, the lookup and the page it is on.
   */
  constructor(options: MemberSearchOptions) {
    this._control = options.control;

    this._control.valueChanges
      .pipe(
        searchAsTyped(options.lookup),
        takeUntilDestroyed(options.destroyRef),
        observeInZone(options.ngZone, options.cdr),
      )
      .subscribe(members => {
        // An exact match is what was asked for, not a suggestion to act on.
        this.matches =
          members.length === 1 && members[0].username === this.typed()
            ? []
            : members.map(member => ({
                key: member.username,
                label: member.username,
                badge: member.isCollaborator ? options.collaboratorBadge : null,
              }));
      });
  }

  /**
   * Fills the field with the member chosen.
   *
   * @param username - Their username.
   */
  choose(username: string): void {
    this._control.setValue(username);
    this.matches = [];
  }

  /**
   * Forgets what was offered, once the form has been sent or cleared.
   */
  clear(): void {
    this.matches = [];
  }

  /**
   * What is in the field, without surrounding spaces.
   *
   * @returns The typed username.
   */
  private typed(): string {
    return (this._control.value ?? '').trim();
  }
}
