import {
  CdkConnectedOverlay,
  CdkOverlayOrigin,
  ConnectedPosition,
} from '@angular/cdk/overlay';
import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  Injector,
  input,
  model,
  signal,
  viewChild,
  viewChildren,
} from '@angular/core';

/** One choice in the list: what is stored, and what the reader sees. */
export interface LcarsMultiSelectOption {
  value: string;
  label: string;
}

/** Distinguishes one control's list from another's, for the ARIA wiring. */
let nextMultiSelectId = 0;

/**
 * Lets a caller whose values are already readable pass them as plain strings.
 *
 * @param options - The choices, as strings or value and label pairs.
 * @returns The choices as value and label pairs.
 */
function toOptions(
  options: readonly (string | LcarsMultiSelectOption)[],
): readonly LcarsMultiSelectOption[] {
  return options.map(option =>
    typeof option === 'string' ? { value: option, label: option } : option,
  );
}

/**
 * A chooser that takes several values: a compact drop-down the size of a
 * native one, opening to a list of tick boxes.
 *
 * Built as a button that shows or hides a named group of native tick boxes,
 * rather than as an ARIA listbox, so a screen reader announces each box and
 * its state without any help. Opening moves to the first box. The arrow keys,
 * Home and End move between boxes, Space ticks, and Escape closes and returns
 * to the button. Tabbing away or pressing elsewhere closes it too.
 *
 * Each tick takes effect at once. What an empty selection means is for the
 * caller, who names it in `allText`.
 */
@Component({
  selector: 'app-lcars-multi-select',
  templateUrl: './lcars-multi-select.component.html',
  styleUrls: ['./lcars-multi-select.component.scss'],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CdkConnectedOverlay, CdkOverlayOrigin],
})
export class LcarsMultiSelectComponent {
  /** What is being chosen, such as “Species”. */
  readonly label = input.required<string>();

  /** What the closed control says with nothing ticked, such as “All Species”. */
  readonly allText = input.required<string>();

  /** The choices, in the order to list them. */
  readonly options = input.required<
    readonly LcarsMultiSelectOption[],
    readonly (string | LcarsMultiSelectOption)[]
  >({ transform: toOptions });

  /** The values ticked. */
  readonly selected = model<readonly string[]>([]);

  /** Whether the list is showing. */
  readonly isOpen = signal(false);

  /** The names of the values ticked; a value no longer offered names itself. */
  private readonly _selectedLabels = computed(() => {
    const labels = new Map(
      this.options().map(option => [option.value, option.label]),
    );

    return this.selected().map(value => labels.get(value) ?? value);
  });

  /** What the closed control shows: the one choice, or how many. */
  readonly summary = computed(() => {
    const labels = this._selectedLabels();

    if (labels.length === 0) return this.allText();

    return labels.length === 1 ? labels[0] : `${labels.length} selected`;
  });

  /** Every choice by name, where the closed control only counts them. */
  readonly chosenNames = computed(() => {
    const labels = this._selectedLabels();

    return labels.length > 1 ? labels.join(', ') : null;
  });

  private readonly _id = `lcars-multi-select-${nextMultiSelectId++}`;

  /** The id of the label, which names the list as well as the button. */
  readonly labelId = `${this._id}-label`;

  /** The id of the list, for the button's `aria-controls`. */
  readonly panelId = `${this._id}-panel`;

  /** Below the control, or above it where there is no room. */
  readonly positions: ConnectedPosition[] = [
    {
      originX: 'start',
      originY: 'bottom',
      overlayX: 'start',
      overlayY: 'top',
      offsetY: 4,
    },
    {
      originX: 'start',
      originY: 'top',
      overlayX: 'start',
      overlayY: 'bottom',
      offsetY: -4,
    },
  ];

  private readonly _injector = inject(Injector);
  private readonly _trigger =
    viewChild.required<ElementRef<HTMLButtonElement>>('trigger');
  private readonly _panel = viewChild<ElementRef<HTMLElement>>('panel');
  private readonly _boxes = viewChildren<ElementRef<HTMLInputElement>>('box');

  /**
   * Whether a value is ticked.
   *
   * @param value - The option's value.
   * @returns True while it is among those selected.
   */
  isSelected(value: string): boolean {
    return this.selected().includes(value);
  }

  /** Opens the list if it is closed, or closes it. */
  toggle(): void {
    if (this.isOpen()) {
      this.close();
    } else {
      this._open();
    }
  }

  /** Closes the list, leaving focus where it is. */
  close(): void {
    this.isOpen.set(false);
  }

  /**
   * Opens the list, or moves into it if it is open already, as the down arrow
   * does on a native drop-down.
   *
   * @param event - The key press, stopped from scrolling the page.
   */
  openFromArrow(event: Event): void {
    event.preventDefault();
    this._open();
  }

  /**
   * Ticks a value, or unticks it.
   *
   * The selection is kept in the order of the list, and a value the list no
   * longer offers is dropped, since there is no box left to untick it with.
   *
   * @param value - The option's value.
   */
  toggleOption(value: string): void {
    const wasSelected = this.isSelected(value);

    this.selected.set(
      this.options()
        .map(option => option.value)
        .filter(candidate =>
          candidate === value ? !wasSelected : this.isSelected(candidate),
        ),
    );
  }

  /**
   * Moves between the boxes with the arrow keys, Home and End.
   *
   * @param event - The key press.
   * @param index - The position of the box it was pressed on.
   */
  onBoxKeydown(event: KeyboardEvent, index: number): void {
    const boxes = this._boxes();
    const targets = new Map([
      ['ArrowDown', (index + 1) % boxes.length],
      ['ArrowUp', (index - 1 + boxes.length) % boxes.length],
      ['Home', 0],
      ['End', boxes.length - 1],
    ]);
    const target = targets.get(event.key);

    if (target === undefined) return;

    event.preventDefault();
    boxes[target].nativeElement.focus();
  }

  /**
   * Returns to the button on Escape. The overlay closes itself.
   *
   * @param event - A key pressed while the list is open.
   */
  onOverlayKeydown(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      this._trigger().nativeElement.focus();
    }
  }

  /**
   * Closes the list once focus has moved on to something else.
   *
   * Nothing receiving focus is not moving on: it is a press on the list's own
   * edge, or the reader looking at another window.
   *
   * @param event - Focus leaving the button or a box.
   */
  onFocusOut(event: FocusEvent): void {
    const next = event.relatedTarget as Node | null;

    if (
      next &&
      next !== this._trigger().nativeElement &&
      !this._panel()?.nativeElement.contains(next)
    ) {
      this.close();
    }
  }

  /** Shows the list and moves to its first box once it is drawn. */
  private _open(): void {
    this.isOpen.set(true);
    afterNextRender(
      () => this._boxes().at(0)?.nativeElement.focus({ preventScroll: true }),
      { injector: this._injector },
    );
  }
}
