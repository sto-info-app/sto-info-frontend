import { ComponentFixture, TestBed } from '@angular/core/testing';
import {
  SearchMatch,
  SearchMatchesComponent,
} from './search-matches.component';

describe('SearchMatchesComponent', () => {
  let fixture: ComponentFixture<SearchMatchesComponent>;

  /**
   * Renders the list with some matches.
   *
   * @param matches - What matched.
   * @returns The rendered element.
   */
  const render = (matches: SearchMatch[]): HTMLElement => {
    fixture = TestBed.createComponent(SearchMatchesComponent);
    fixture.componentRef.setInput('matches', matches);
    fixture.componentRef.setInput('label', 'Stories matching what you typed');
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  };

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [SearchMatchesComponent] });
  });

  it('shows nothing when nothing matched', () => {
    expect(render([]).querySelector('ul')).toBeNull();
  });

  it('offers each match as a button, under the list’s label', () => {
    const element = render([
      {
        key: 'story-1',
        label: 'The Long Way Home',
        detail: 'by captain.picard',
        badge: 'In this Arc',
        disabled: true,
      },
      { key: 'story-2', label: 'The Long Night' },
    ]);

    const list = element.querySelector('ul');
    const buttons = element.querySelectorAll('button');

    expect(list?.getAttribute('aria-label')).toBe(
      'Stories matching what you typed',
    );
    expect(buttons).toHaveLength(2);
    expect(buttons[0].textContent).toContain('The Long Way Home');
    expect(buttons[0].textContent).toContain('by captain.picard');
    expect(buttons[0].textContent).toContain('In this Arc');
    expect(buttons[0].disabled).toBe(true);
    expect(buttons[1].textContent?.trim()).toBe('The Long Night');
    expect(buttons[1].disabled).toBe(false);
  });

  it('says which match was chosen, by its key', () => {
    const element = render([{ key: 'story-2', label: 'The Long Night' }]);
    const chosen: string[] = [];
    fixture.componentInstance.chosen.subscribe(key => chosen.push(key));

    element.querySelector('button')?.click();

    expect(chosen).toEqual(['story-2']);
  });
});
