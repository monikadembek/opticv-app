import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Location } from '@angular/common';
import { signal, type ResourceStatus } from '@angular/core';
import { ActivatedRoute, convertToParamMap, Router } from '@angular/router';
import { MessageService } from 'primeng/api';
import { of } from 'rxjs';
import type {
  CvExperienceItem,
  CvStructuredData,
  UsageStatus,
} from '@opticv/datatypes';
import { CvBuilder } from './cv-builder';
import { CvApiService } from '../../core/services/cv-api.service';
import { CvAssistApiService } from '../../core/services/cv-assist-api.service';
import { UserSettingsApiService } from '../../core/services/user-settings-api.service';
import { CvExportService } from '../cv-optimization/services/cv-export.service';

const experienceItem = (
  overrides: Partial<CvExperienceItem> = {},
): CvExperienceItem => ({
  title: 'Engineer',
  company: 'Acme',
  location: null,
  startDate: null,
  endDate: null,
  current: false,
  bullets: [],
  ...overrides,
});

const structuredData: CvStructuredData = {
  contact: {
    name: 'Jane Doe',
    position: null,
    email: null,
    phone: null,
    location: null,
    linkedin: null,
    website: null,
  },
  summary: 'Saved summary',
  experience: [experienceItem({ bullets: ['Built the design system'] })],
  education: [],
  skills: ['Angular'],
  certifications: [],
  projects: [],
  languages: [],
  other: null,
  gdprClause: null,
};

const usage: UsageStatus = {
  quotas: [
    {
      feature: 'CV_BUILDER',
      used: 0,
      limit: 5,
      remaining: 5,
      resetsAt: null,
    },
  ],
  storedCvs: { used: 0, limit: 30 },
};

describe('CvBuilder AI assist', () => {
  let fixture: ComponentFixture<CvBuilder>;
  let component: CvBuilder;
  let assist: ReturnType<typeof vi.fn>;

  function setup(routeId: string | null) {
    vi.stubGlobal(
      'ResizeObserver',
      vi.fn(function () {
        return { observe: vi.fn(), unobserve: vi.fn(), disconnect: vi.fn() };
      }),
    );
    TestBed.resetTestingModule();
    assist = vi.fn();

    TestBed.configureTestingModule({
      imports: [CvBuilder],
      providers: [
        {
          provide: CvApiService,
          useValue: {
            getStructuredData: vi
              .fn()
              .mockReturnValue(of({ data: structuredData, name: 'My CV' })),
            createManualCv: vi.fn(),
            updateStructuredData: vi.fn(),
            renameCv: vi.fn(),
          },
        },
        { provide: CvAssistApiService, useValue: { assist } },
        { provide: MessageService, useValue: { add: vi.fn() } },
        {
          provide: Router,
          useValue: {
            navigate: vi.fn(),
            lastSuccessfulNavigation: signal(null),
          },
        },
        { provide: Location, useValue: { back: vi.fn() } },
        {
          provide: UserSettingsApiService,
          useValue: {
            userProfile: { value: signal(null) },
            usageStatus: {
              value: signal<UsageStatus | null>(usage),
              status: signal<ResourceStatus>('resolved'),
            },
            reloadUsageStatus: vi.fn(),
          },
        },
        {
          provide: CvExportService,
          useValue: { exportToPdf: vi.fn(), exportToDocx: vi.fn() },
        },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: convertToParamMap(routeId ? { id: routeId } : {}),
            },
          },
        },
      ],
    });
    TestBed.compileComponents();

    fixture = TestBed.createComponent(CvBuilder);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }

  const undoButton = (label: string): HTMLButtonElement | null =>
    fixture.nativeElement.querySelector(`.undo-link[aria-label="${label}"]`);

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe('summary', () => {
    beforeEach(() => setup(null));

    it('switches the label between "Write summary" and "Improve summary"', () => {
      expect(component.summaryAssistLabel()).toBe('Write summary');
      component.summary.set('  ');
      expect(component.summaryAssistLabel()).toBe('Write summary');
      component.summary.set('Some text');
      expect(component.summaryAssistLabel()).toBe('Improve summary');
    });

    it('starts the accessible name with the visible label', () => {
      expect(component.summaryAssistAriaLabel()).toBe(
        'Write summary with AI suggestions',
      );
      component.summary.set('Some text');
      expect(component.summaryAssistAriaLabel()).toBe(
        'Improve summary with AI suggestions',
      );
    });

    it('is only available with an experience title or skills', () => {
      expect(component.canAssistSummary()).toBe(false);
      component.skillsText.set('Angular');
      expect(component.canAssistSummary()).toBe(true);
    });

    it('applies a suggestion with undo and restores the previous value', () => {
      component.summary.set('Old summary');
      component.applySummarySuggestion('New summary');
      fixture.detectChanges();

      expect(component.summary()).toBe('New summary');
      const undo = undoButton('Undo AI change to summary');
      expect(undo).not.toBeNull();

      undo?.click();
      fixture.detectChanges();

      expect(component.summary()).toBe('Old summary');
      expect(undoButton('Undo AI change to summary')).toBeNull();
    });

    it('hides undo after a manual edit', () => {
      component.applySummarySuggestion('New summary');
      component.onSummaryInput('Typed by hand');
      fixture.detectChanges();

      expect(component.summary()).toBe('Typed by hand');
      expect(undoButton('Undo AI change to summary')).toBeNull();
    });

    it('requests variants from the current CV and maps angles to labels', () => {
      component.skillsText.set('Angular, NestJS');
      assist.mockReturnValue(
        of({ variants: [{ angle: 'Identity-led', text: 'Engineer.' }] }),
      );
      let result: unknown;

      component.summaryRequestFn().subscribe((r) => (result = r));

      expect(assist).toHaveBeenCalledWith('summary', {
        currentSummary: null,
        experience: [],
        skills: ['Angular', 'NestJS'],
      });
      expect(result).toEqual({
        kind: 'variants',
        items: [
          { text: 'Engineer.', label: 'Identity-led', hasPlaceholder: false },
        ],
      });
    });
  });

  describe('skills', () => {
    beforeEach(() => setup(null));

    it('is only available when there is at least one bullet', () => {
      expect(component.canAssistSkills()).toBe(false);
      component.experience.set([experienceItem({ bullets: ['Built X'] })]);
      expect(component.canAssistSkills()).toBe(true);
    });

    it('appends suggested skills without duplicates', () => {
      component.skillsText.set('Angular');
      component.addSuggestedSkills(['angular', 'Docker']);
      component.addSuggestedSkills(['Go']);

      expect(component.skillsText()).toBe('Angular, Docker, Go');
    });

    it('undo restores the value from before the session', () => {
      component.skillsText.set('Angular');
      component.addSuggestedSkills(['Docker']);
      component.addSuggestedSkills(['Go']);
      fixture.detectChanges();

      undoButton('Undo added skills')?.click();
      fixture.detectChanges();

      expect(component.skillsText()).toBe('Angular');
      expect(undoButton('Undo added skills')).toBeNull();
    });

    it('starts a new undo point after the popover closes', () => {
      component.skillsText.set('Angular');
      component.addSuggestedSkills(['Docker']);
      component.endSkillsSession();
      component.addSuggestedSkills(['Go']);

      component.undoSkills();

      expect(component.skillsText()).toBe('Angular, Docker');
    });

    it('hides undo after a manual edit', () => {
      component.addSuggestedSkills(['Docker']);
      component.onSkillsInput('Docker, Rust');
      fixture.detectChanges();

      expect(undoButton('Undo added skills')).toBeNull();
    });

    it('maps the skills response to chips', () => {
      component.experience.set([experienceItem({ bullets: ['Built X'] })]);
      assist.mockReturnValue(of({ skills: ['Docker'] }));
      let result: unknown;

      component.skillsRequestFn().subscribe((r) => (result = r));

      expect(assist).toHaveBeenCalledWith('skills', {
        currentSkills: [],
        roleTitles: ['Engineer'],
        bullets: ['Built X'],
      });
      expect(result).toEqual({ kind: 'skills', skills: ['Docker'] });
    });
  });

  describe('edit mode', () => {
    beforeEach(() => setup('doc-id'));

    it('marks the CV as having unsaved changes after an applied suggestion', () => {
      expect(component.hasUnsavedChanges()).toBe(false);

      component.applySummarySuggestion('AI summary');

      expect(component.hasUnsavedChanges()).toBe(true);

      component.undoSummary();

      expect(component.hasUnsavedChanges()).toBe(false);
    });
  });
});
