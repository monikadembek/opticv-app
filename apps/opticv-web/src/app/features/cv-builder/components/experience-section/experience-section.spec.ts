import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import type { CvExperienceItem } from '@opticv/datatypes';
import { CvAssistApiService } from '../../../../core/services/cv-assist-api.service';
import { PlanUsageStore } from '../../../../core/stores/plan-usage.store';
import { SuggestionPopover } from '../suggestion-popover/suggestion-popover';
import { ExperienceSection } from './experience-section';

const mockItem: CvExperienceItem = {
  title: 'Engineer',
  company: 'Acme',
  location: null,
  startDate: null,
  endDate: null,
  current: false,
  bullets: ['Did a thing'],
};

describe('ExperienceSection', () => {
  let fixture: ComponentFixture<ExperienceSection>;
  let component: ExperienceSection;
  let assist: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    assist = vi.fn();
    await TestBed.configureTestingModule({
      imports: [ExperienceSection],
      providers: [
        { provide: CvAssistApiService, useValue: { assist } },
        {
          provide: PlanUsageStore,
          useValue: { isAtCvAssistLimit: signal(false), reload: vi.fn() },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ExperienceSection);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('items', [mockItem]);
    fixture.detectChanges();
  });

  it('creates', () => {
    expect(component).toBeTruthy();
  });

  it('adds a new empty experience item', () => {
    component.addItem();
    expect(component.items().length).toBe(2);
    expect(component.items()[1].title).toBeNull();
  });

  it('removes an experience item by index', () => {
    component.removeItem(0);
    expect(component.items().length).toBe(0);
  });

  it('updates a field on an experience item', () => {
    component.updateField(0, 'title', 'Senior Engineer');
    expect(component.items()[0].title).toBe('Senior Engineer');
  });

  it('adds a bullet to an experience item', () => {
    component.addBullet(0);
    expect(component.items()[0].bullets.length).toBe(2);
  });

  it('updates a bullet', () => {
    component.updateBullet(0, 0, 'Updated bullet');
    expect(component.items()[0].bullets[0]).toBe('Updated bullet');
  });

  it('removes a bullet', () => {
    component.removeBullet(0, 0);
    expect(component.items()[0].bullets.length).toBe(0);
  });

  describe('when bullets is missing on the item (malformed/legacy data)', () => {
    beforeEach(() => {
      fixture.componentRef.setInput('items', [
        { ...mockItem, bullets: undefined } as unknown as CvExperienceItem,
      ]);
      fixture.detectChanges();
    });

    it('addBullet does not throw and results in a single bullet', () => {
      expect(() => component.addBullet(0)).not.toThrow();
      expect(component.items()[0].bullets).toEqual(['']);
    });

    it('updateBullet does not throw', () => {
      expect(() => component.updateBullet(0, 0, 'text')).not.toThrow();
    });

    it('removeBullet does not throw', () => {
      expect(() => component.removeBullet(0, 0)).not.toThrow();
    });
  });
  describe('bullet hints', () => {
    function bulletInput(): HTMLInputElement {
      return fixture.nativeElement.querySelector('#exp-0-bullet-0');
    }

    it('gives each bullet input a stable id', () => {
      expect(bulletInput()).not.toBeNull();
      expect(bulletInput().getAttribute('aria-label')).toBe('Bullet point 1');
    });

    it('shows no hint and no aria-describedby without hints', () => {
      expect(
        fixture.nativeElement.querySelector('#exp-0-bullet-0-hint'),
      ).toBeNull();
      expect(bulletInput().hasAttribute('aria-describedby')).toBe(false);
    });

    it('renders the word count and badges and links them to the input', () => {
      fixture.componentRef.setInput('bulletHints', {
        'exp-0-bullet-0': { wordCount: 3, badges: ['no-metric', 'too-short'] },
      });
      fixture.detectChanges();

      const hint: HTMLElement = fixture.nativeElement.querySelector(
        '#exp-0-bullet-0-hint',
      );
      expect(hint.textContent).toContain('3 words');
      const badges = Array.from(hint.querySelectorAll('.bullet-badge')).map(
        (badge) => badge.textContent?.trim(),
      );
      expect(badges).toEqual(['No metric', 'Too short']);
      expect(bulletInput().getAttribute('aria-describedby')).toBe(
        'exp-0-bullet-0-hint',
      );
    });

    it('uses the singular for a one-word bullet', () => {
      fixture.componentRef.setInput('bulletHints', {
        'exp-0-bullet-0': { wordCount: 1, badges: [] },
      });
      fixture.detectChanges();
      const hint: HTMLElement = fixture.nativeElement.querySelector(
        '#exp-0-bullet-0-hint',
      );
      expect(hint.textContent?.trim()).toBe('1 word');
    });
  });

  describe('AI bullet assist', () => {
    const withBullets = (
      bullets: string[],
      title: string | null = 'Engineer',
    ) => {
      fixture.componentRef.setInput('items', [{ ...mockItem, title, bullets }]);
      fixture.detectChanges();
    };
    const popover = () =>
      fixture.debugElement.query(
        (el) => el.componentInstance instanceof SuggestionPopover,
      ).componentInstance as SuggestionPopover;
    const undoButton = (): HTMLButtonElement | null =>
      fixture.nativeElement.querySelector('.undo-link');

    it('labels the button "Add impact" for a bullet without a metric', () => {
      fixture.componentRef.setInput('bulletHints', {
        'exp-0-bullet-0': { wordCount: 3, badges: ['no-metric'] },
      });
      fixture.detectChanges();

      expect(popover().label()).toBe('Add impact');
      expect(popover().ariaLabel()).toBe(
        'Add impact to bullet point 1 of Engineer',
      );
    });

    it('labels the button "Improve" otherwise', () => {
      expect(popover().label()).toBe('Improve');
      expect(popover().ariaLabel()).toBe('Improve bullet point 1 of Engineer');
    });

    it('names the experience by position when it has no title', () => {
      withBullets(['Did a thing'], null);
      expect(popover().ariaLabel()).toBe(
        'Improve bullet point 1 of experience 1',
      );
    });

    it('is disabled below three words', () => {
      withBullets(['Two words']);
      expect(popover().disabled()).toBe(true);

      withBullets(['Now three words']);
      expect(popover().disabled()).toBe(false);
    });

    it('sends only the bullet, role fields and sibling bullets', () => {
      withBullets(['Built the design system', 'Worked on checkout page']);
      assist.mockReturnValue(of({ variants: [] }));

      component.bulletRequestFn(0, 1)().subscribe();

      expect(assist).toHaveBeenCalledWith('bullet', {
        bullet: 'Worked on checkout page',
        roleTitle: 'Engineer',
        company: 'Acme',
        siblingBullets: ['Built the design system'],
      });
    });

    it('keeps a stable request function per bullet', () => {
      expect(component.bulletRequestFn(0, 0)).toBe(
        component.bulletRequestFn(0, 0),
      );
    });

    it('applies a suggestion with undo, and undo restores the previous value', () => {
      component.applyBulletSuggestion(0, 0, 'Shipped a thing');
      fixture.detectChanges();

      expect(component.items()[0].bullets[0]).toBe('Shipped a thing');
      expect(undoButton()?.getAttribute('aria-label')).toBe(
        'Undo AI change to bullet point 1',
      );

      undoButton()?.click();
      fixture.detectChanges();

      expect(component.items()[0].bullets[0]).toBe('Did a thing');
      expect(undoButton()).toBeNull();
    });

    it('hides undo after a manual edit', () => {
      component.applyBulletSuggestion(0, 0, 'Shipped a thing');
      component.updateBullet(0, 0, 'Typed by hand');
      fixture.detectChanges();

      expect(undoButton()).toBeNull();
      expect(component.items()[0].bullets[0]).toBe('Typed by hand');
    });

    it('resets popovers and clears undo when a bullet is removed', () => {
      withBullets(['First bullet here', 'Second bullet here']);
      component.applyBulletSuggestion(0, 1, 'Improved second bullet');
      const reset = vi.spyOn(popover(), 'reset');

      component.removeBullet(0, 0);
      fixture.detectChanges();

      expect(reset).toHaveBeenCalled();
      expect(component.bulletUndo()).toEqual({});
    });
  });
});
