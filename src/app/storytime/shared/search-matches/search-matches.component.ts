import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, Output } from '@angular/core';

/** One thing a search turned up, as it is offered. */
export interface SearchMatch {
  /** What identifies it to whoever offered it. Never shown. */
  key: string;

  /** Its name. */
  label: string;

  /** A line telling it apart from others with the same name, if any. */
  detail?: string | null;

  /** A short note on where it stands, such as "On this Story", if any. */
  badge?: string | null;

  /** Whether it cannot be chosen, because it is already where it would go. */
  disabled?: boolean;
}

/**
 * What a search-as-you-type field has matched, offered as buttons.
 *
 * Buttons rather than links, because choosing one fills the field rather than
 * going anywhere. Shown under the field it belongs to and nowhere else, and
 * not at all when nothing matched.
 */
@Component({
  selector: 'app-search-matches',
  templateUrl: './search-matches.component.html',
  standalone: true,
  imports: [CommonModule],
})
export class SearchMatchesComponent {
  /** What matched. */
  @Input({ required: true }) matches: readonly SearchMatch[] = [];

  /** What the list is, for somebody using a screen reader. */
  @Input({ required: true }) label!: string;

  /** Says which match was chosen, by its key. */
  @Output() readonly chosen = new EventEmitter<string>();
}
