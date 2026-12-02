import {
  Observable,
  OperatorFunction,
  catchError,
  debounceTime,
  of,
  switchMap,
} from 'rxjs';

/** How long to wait after a keystroke before searching. */
export const SEARCH_DEBOUNCE_MS = 300;

/** The shortest search worth sending: one letter matches most of the site. */
export const MIN_SEARCH_LENGTH = 2;

/**
 * Turns what somebody is typing into what it matches, once they pause.
 *
 * Shared by every Storytime field that finds something by name rather than by
 * identifier — a member to credit or invite, a Story to invite into an Arc —
 * so they all wait the same, ignore the same too-short input, and fail the
 * same quiet way: a search that failed offers nothing, and the field still
 * says what to type.
 *
 * @param lookup - Asks the server for matches to a trimmed search term.
 * @returns An operator from typed text to its matches.
 */
export function searchAsTyped<T>(
  lookup: (term: string) => Observable<T[]>,
): OperatorFunction<string | null, T[]> {
  return typed$ =>
    typed$.pipe(
      debounceTime(SEARCH_DEBOUNCE_MS),
      switchMap(typed => {
        const term = (typed ?? '').trim();

        if (term.length < MIN_SEARCH_LENGTH) {
          return of([]);
        }

        return lookup(term).pipe(catchError(() => of([])));
      }),
    );
}
