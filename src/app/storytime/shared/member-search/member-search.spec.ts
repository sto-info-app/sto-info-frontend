import { ChangeDetectorRef, DestroyRef, Injector, NgZone } from '@angular/core';
import { TestBed, fakeAsync, tick } from '@angular/core/testing';
import { FormControl } from '@angular/forms';
import { Subject, of } from 'rxjs';
import { CreditableMember } from 'src/app/models/storytime.models';
import { SEARCH_DEBOUNCE_MS } from '../search-as-typed/search-as-typed.operator';
import { MemberSearch } from './member-search';

describe('MemberSearch', () => {
  let control: FormControl<string | null>;
  let lookup: jest.Mock;
  let search: MemberSearch;

  /**
   * Builds a member the server could answer with.
   *
   * @param username - Their username.
   * @param isCollaborator - Whether they are already on the work.
   * @returns The member.
   */
  const member = (
    username: string,
    isCollaborator = false,
  ): CreditableMember => ({
    username,
    profilePicture100: null,
    isCollaborator,
  });

  beforeEach(() => {
    control = new FormControl<string | null>('');
    lookup = jest.fn(() => of([]));
    const injector = TestBed.inject(Injector);

    search = new MemberSearch({
      control,
      lookup,
      collaboratorBadge: 'On this Arc',
      destroyRef: injector.get(DestroyRef),
      ngZone: injector.get(NgZone),
      cdr: { detectChanges: jest.fn() } as unknown as ChangeDetectorRef,
    });
  });

  it('offers the members matching what was typed', fakeAsync(() => {
    lookup.mockReturnValue(
      of([member('captain.picard', true), member('captain.janeway')]),
    );

    control.setValue('captain');
    tick(SEARCH_DEBOUNCE_MS);

    expect(lookup).toHaveBeenCalledWith('captain');
    expect(search.matches).toEqual([
      { key: 'captain.picard', label: 'captain.picard', badge: 'On this Arc' },
      { key: 'captain.janeway', label: 'captain.janeway', badge: null },
    ]);
  }));

  // An exact match is what was asked for, not a suggestion to act on.
  it('offers nothing once the username is typed in full', fakeAsync(() => {
    lookup.mockReturnValue(of([member('captain.picard')]));

    control.setValue(' captain.picard ');
    tick(SEARCH_DEBOUNCE_MS);

    expect(search.matches).toEqual([]);
  }));

  it('offers the one match there is while the name is still partial', fakeAsync(() => {
    lookup.mockReturnValue(of([member('captain.picard')]));

    control.setValue('captain.pic');
    tick(SEARCH_DEBOUNCE_MS);

    expect(search.matches).toHaveLength(1);
  }));

  it('treats an emptied field as nothing typed', fakeAsync(() => {
    lookup.mockReturnValue(of([member('captain.picard')]));
    control.setValue('captain');
    tick(SEARCH_DEBOUNCE_MS);

    control.setValue(null);
    tick(SEARCH_DEBOUNCE_MS);

    expect(search.matches).toEqual([]);
  }));

  // The answer to a search can arrive after the field has been emptied; it is
  // still offered until the emptied field's own search replaces it.
  it('copes with an answer arriving after the field was emptied', fakeAsync(() => {
    const answer = new Subject<CreditableMember[]>();
    lookup.mockReturnValue(answer);
    control.setValue('captain');
    tick(SEARCH_DEBOUNCE_MS);

    control.setValue(null);
    answer.next([member('captain.picard')]);

    expect(search.matches).toHaveLength(1);

    tick(SEARCH_DEBOUNCE_MS);

    expect(search.matches).toEqual([]);
  }));

  it('fills the field with the member chosen', fakeAsync(() => {
    search.matches = [{ key: 'captain.picard', label: 'captain.picard' }];

    search.choose('captain.picard');
    tick(SEARCH_DEBOUNCE_MS);

    expect(control.value).toBe('captain.picard');
    expect(search.matches).toEqual([]);
  }));

  it('forgets what it offered once cleared', () => {
    search.matches = [{ key: 'captain.picard', label: 'captain.picard' }];

    search.clear();

    expect(search.matches).toEqual([]);
  });
});
