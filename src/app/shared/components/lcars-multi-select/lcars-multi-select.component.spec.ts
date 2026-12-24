import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import {
  LcarsMultiSelectComponent,
  LcarsMultiSelectOption,
} from './lcars-multi-select.component';

/** A page with the control, and something else to move on to. */
@Component({
  selector: 'app-multi-select-host',
  standalone: true,
  imports: [LcarsMultiSelectComponent],
  template: `
    <app-lcars-multi-select
      label="Species"
      allText="All Species"
      [options]="options()"
      [(selected)]="selected" />
    <button
      type="button"
      class="next">
      Next
    </button>
  `,
})
class MultiSelectHostComponent {
  readonly options = signal<readonly (string | LcarsMultiSelectOption)[]>([
    'Human',
    'Klingon',
    'Vulcan',
  ]);
  readonly selected = signal<readonly string[]>([]);
}

describe('LcarsMultiSelectComponent', () => {
  let fixture: ComponentFixture<MultiSelectHostComponent>;
  let host: MultiSelectHostComponent;

  /** @returns The button that opens the list. */
  const trigger = (): HTMLButtonElement =>
    fixture.nativeElement.querySelector('button.multi-select__trigger');

  /** @returns What the closed control says is chosen. */
  const summary = (): string | undefined =>
    trigger().querySelector('.multi-select__summary')?.textContent?.trim();

  /** @returns The list, or null while it is closed. */
  const panel = (): HTMLElement | null =>
    document.querySelector('fieldset.multi-select__panel');

  /** @returns The tick boxes on show. */
  const boxes = (): HTMLInputElement[] => [
    ...document.querySelectorAll<HTMLInputElement>(
      'fieldset.multi-select__panel input[type="checkbox"]',
    ),
  ];

  /** Presses the control's button. */
  const press = (): void => {
    trigger().click();
    fixture.detectChanges();
  };

  /**
   * Ticks or unticks a box as the reader would.
   *
   * @param index - The box's position.
   */
  const tick = (index: number): void => {
    boxes()[index].click();
    fixture.detectChanges();
  };

  /**
   * Presses a key on whatever has focus.
   *
   * @param key - The key.
   * @returns The event, to see whether it was handled.
   */
  const pressKey = (key: string): KeyboardEvent => {
    const event = new KeyboardEvent('keydown', {
      key,
      keyCode: key === 'Escape' ? 27 : 0,
      bubbles: true,
      cancelable: true,
    });
    document.activeElement?.dispatchEvent(event);
    fixture.detectChanges();

    return event;
  };

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [MultiSelectHostComponent] });
    fixture = TestBed.createComponent(MultiSelectHostComponent);
    host = fixture.componentInstance;
    document.body.appendChild(fixture.nativeElement);
  });

  afterEach(() => {
    fixture.destroy();
    fixture.nativeElement.remove();
  });

  describe('closed', () => {
    it('is named by its label, and says everything is shown', () => {
      fixture.detectChanges();

      expect(trigger().querySelector('.select-label')?.textContent).toBe(
        'Species',
      );
      expect(summary()).toBe('All Species');
      expect(trigger().getAttribute('aria-expanded')).toBe('false');
      expect(trigger().hasAttribute('aria-controls')).toBe(false);
      expect(trigger().hasAttribute('title')).toBe(false);
      expect(panel()).toBeNull();
    });

    it('names a single choice', () => {
      host.selected.set(['Klingon']);
      fixture.detectChanges();

      expect(summary()).toBe('Klingon');
      expect(trigger().hasAttribute('title')).toBe(false);
    });

    it('counts several choices, and names them in its title', () => {
      host.selected.set(['Human', 'Vulcan']);
      fixture.detectChanges();

      expect(summary()).toBe('2 selected');
      expect(trigger().title).toBe('Human, Vulcan');
    });

    it('shows the label of an option whose value differs from it', () => {
      host.options.set([{ value: 'sp-1', label: 'Andorian' }]);
      host.selected.set(['sp-1']);
      fixture.detectChanges();

      expect(summary()).toBe('Andorian');
    });
  });

  describe('opening and closing', () => {
    it('opens to a named group of tick boxes and moves to the first', () => {
      host.selected.set(['Klingon']);
      fixture.detectChanges();
      press();

      expect(trigger().getAttribute('aria-expanded')).toBe('true');
      expect(trigger().getAttribute('aria-controls')).toBe(panel()?.id);
      expect(
        document.getElementById(
          panel()?.getAttribute('aria-labelledby') as string,
        )?.textContent,
      ).toBe('Species');
      expect(boxes().map(box => box.labels?.[0].textContent?.trim())).toEqual([
        'Human',
        'Klingon',
        'Vulcan',
      ]);
      expect(boxes().map(box => box.checked)).toEqual([false, true, false]);
      expect(document.activeElement).toBe(boxes()[0]);
    });

    it('closes when its button is pressed again', () => {
      fixture.detectChanges();
      press();
      press();

      expect(panel()).toBeNull();
      expect(trigger().getAttribute('aria-expanded')).toBe('false');
    });

    it('opens on the down arrow, without scrolling the page', () => {
      fixture.detectChanges();
      trigger().focus();
      const event = pressKey('ArrowDown');

      expect(event.defaultPrevented).toBe(true);
      expect(document.activeElement).toBe(boxes()[0]);
    });

    it('closes on Escape and returns to its button', () => {
      fixture.detectChanges();
      press();
      pressKey('Escape');

      expect(panel()).toBeNull();
      expect(document.activeElement).toBe(trigger());
    });

    it('stays open for any other key', () => {
      fixture.detectChanges();
      press();
      const event = pressKey('a');

      expect(event.defaultPrevented).toBe(false);
      expect(panel()).not.toBeNull();
      expect(document.activeElement).toBe(boxes()[0]);
    });

    it('closes when the reader presses elsewhere', () => {
      fixture.detectChanges();
      press();
      document.body.click();
      fixture.detectChanges();

      expect(panel()).toBeNull();
    });

    it('closes when focus moves on to another control', () => {
      fixture.detectChanges();
      press();
      fixture.nativeElement.querySelector('.next').focus();
      fixture.detectChanges();

      expect(panel()).toBeNull();
    });

    it('stays open while focus moves back to its button or to nothing', () => {
      fixture.detectChanges();
      press();
      trigger().focus();
      fixture.detectChanges();
      expect(panel()).not.toBeNull();

      trigger().blur();
      fixture.detectChanges();
      expect(panel()).not.toBeNull();
    });

    it('says so when there is nothing to choose from', () => {
      host.options.set([]);
      fixture.detectChanges();
      press();

      expect(boxes()).toEqual([]);
      expect(panel()?.textContent?.trim()).toBe('Nothing to choose from.');
    });

    it('gives each control on a page ids of its own', () => {
      fixture.detectChanges();
      const other = TestBed.createComponent(MultiSelectHostComponent);
      other.detectChanges();

      expect(other.nativeElement.querySelector('.select-label').id).not.toBe(
        trigger().querySelector('.select-label')?.id,
      );
    });
  });

  describe('choosing', () => {
    beforeEach(() => {
      fixture.detectChanges();
      press();
    });

    it('adds and removes values, keeping the order of the list', () => {
      tick(2);
      expect(host.selected()).toEqual(['Vulcan']);

      tick(0);
      expect(host.selected()).toEqual(['Human', 'Vulcan']);
      expect(summary()).toBe('2 selected');
      expect(panel()).not.toBeNull();

      tick(2);
      expect(host.selected()).toEqual(['Human']);
      expect(summary()).toBe('Human');

      tick(0);
      expect(host.selected()).toEqual([]);
      expect(summary()).toBe('All Species');
    });

    it('follows a selection cleared from outside', () => {
      tick(0);
      host.selected.set([]);
      fixture.detectChanges();

      expect(boxes().some(box => box.checked)).toBe(false);
    });

    it('still shows a value no longer offered, and drops it on the next tick', () => {
      host.selected.set(['Gorn']);
      fixture.detectChanges();
      expect(summary()).toBe('Gorn');

      tick(1);
      expect(host.selected()).toEqual(['Klingon']);
    });

    it.each([
      ['ArrowDown', 0, 1],
      ['ArrowDown', 2, 0],
      ['ArrowUp', 1, 0],
      ['ArrowUp', 0, 2],
      ['Home', 2, 0],
      ['End', 0, 2],
    ])('%s moves from box %i to box %i', (key, from, to) => {
      boxes()[from].focus();
      const event = pressKey(key);

      expect(event.defaultPrevented).toBe(true);
      expect(document.activeElement).toBe(boxes()[to]);
      expect(panel()).not.toBeNull();
    });
  });
});
