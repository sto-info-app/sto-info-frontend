import { fakeAsync, tick } from '@angular/core/testing';
import { Subject, of, throwError } from 'rxjs';
import {
  MIN_SEARCH_LENGTH,
  SEARCH_DEBOUNCE_MS,
  searchAsTyped,
} from './search-as-typed.operator';

describe('searchAsTyped', () => {
  let typed: Subject<string | null>;
  let lookup: jest.Mock;
  let results: unknown[][];

  beforeEach(() => {
    typed = new Subject<string | null>();
    lookup = jest.fn((term: string) => of([`match for ${term}`]));
    results = [];
    typed.pipe(searchAsTyped(lookup)).subscribe(found => results.push(found));
  });

  it('searches for the trimmed text once typing pauses', fakeAsync(() => {
    typed.next('  long way ');
    tick(SEARCH_DEBOUNCE_MS - 1);

    expect(lookup).not.toHaveBeenCalled();

    tick(1);

    expect(lookup).toHaveBeenCalledWith('long way');
    expect(results).toEqual([['match for long way']]);
  }));

  it('searches only for the last of several quick keystrokes', fakeAsync(() => {
    typed.next('lo');
    typed.next('lon');
    typed.next('long');
    tick(SEARCH_DEBOUNCE_MS);

    expect(lookup).toHaveBeenCalledTimes(1);
    expect(lookup).toHaveBeenCalledWith('long');
  }));

  // One letter would match most of the site and tell nobody anything.
  it('offers nothing for too short a search, without asking', fakeAsync(() => {
    typed.next('l'.repeat(MIN_SEARCH_LENGTH - 1));
    tick(SEARCH_DEBOUNCE_MS);

    expect(lookup).not.toHaveBeenCalled();
    expect(results).toEqual([[]]);
  }));

  // A reset field can briefly hold null.
  it('treats an emptied field as nothing typed', fakeAsync(() => {
    typed.next(null);
    tick(SEARCH_DEBOUNCE_MS);

    expect(lookup).not.toHaveBeenCalled();
    expect(results).toEqual([[]]);
  }));

  it('offers nothing when the search fails, and keeps listening', fakeAsync(() => {
    lookup.mockReturnValueOnce(throwError(() => new Error('offline')));

    typed.next('long way');
    tick(SEARCH_DEBOUNCE_MS);
    typed.next('long way home');
    tick(SEARCH_DEBOUNCE_MS);

    expect(results).toEqual([[], ['match for long way home']]);
  }));
});
