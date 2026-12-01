import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { Tooltip } from 'primeng/tooltip';
import posthog from 'posthog-js';
import { provideRouter } from '@angular/router';
import { ConfirmationService, MessageService } from 'primeng/api';
import { of, throwError } from 'rxjs';
import type {
  CvDocument,
  CvDocumentListItem,
  JobApplicationListItem,
  QuotaStatus,
} from '@opticv/datatypes';
import { Dashboard } from './dashboard';
import { CvApiService } from '../../core/services/cv-api.service';
import { JobApplicationApiService } from '../../core/services/job-application-api.service';
import { CvStore } from '../../core/stores/cv.store';
import { Supabase } from '../../core/auth/services/supabase';
import { PlanUsageStore } from '../../core/stores/plan-usage.store';

const mockCvBuilderQuota: QuotaStatus = {
  feature: 'CV_BUILDER',
  used: 1,
  limit: 5,
  remaining: 4,
  resetsAt: '2026-12-01T12:00:00.000Z',
};

const mockOptimizationQuota: QuotaStatus = {
  feature: 'CV_OPTIMIZATION',
  used: 8,
  limit: 10,
  remaining: 2,
  resetsAt: '2026-12-01T12:00:00.000Z',
};

const mockCvAssistQuota: QuotaStatus = {
  feature: 'CV_ASSIST',
  used: 4,
  limit: 15,
  remaining: 11,
  resetsAt: '2026-12-01T12:00:00.000Z',
};

function createPlanUsageStoreMock() {
  return {
    optimizationQuota: signal<QuotaStatus | null>(null),
    storedCvs: signal<{ used: number; limit: number } | null>(null),
    cvBuilderQuota: signal<QuotaStatus | null>(null),
    cvAssistQuota: signal<QuotaStatus | null>(null),
    cvBuilderBlockReason: signal<'CV_BUILDER' | 'STORED_CVS' | null>(null),
    isCvBuilderBlocked: signal(false),
    canUpgrade: signal(true),
    resetLabel: signal('Resets'),
    reload: vi.fn(),
  };
}

const mockCvFiles: CvDocumentListItem[] = [
  {
    id: 'id-1',
    name: 'cv1',
    fileName: 'cv1.pdf',
    fileSize: 1024,
    mimeType: 'application/pdf',
    storageKey: 'uploads/user-id/uuid.pdf',
    createdAt: '2024-01-01T00:00:00.000Z',
    updatedAt: '2024-01-01T00:00:00.000Z',
    parsedText: null,
    parseStatus: 'COMPLETED',
    extractionStatus: 'COMPLETED',
    manuallyEdited: false,
  },
  {
    id: 'id-2',
    name: 'Other CV',
    fileName: null,
    fileSize: null,
    mimeType: null,
    storageKey: null,
    createdAt: '2024-01-02T00:00:00.000Z',
    updatedAt: '2024-01-02T00:00:00.000Z',
    parsedText: null,
    parseStatus: 'COMPLETED',
    extractionStatus: 'COMPLETED',
    manuallyEdited: true,
  },
];

const renamedDoc = {
  id: 'id-1',
  name: 'Renamed CV',
  updatedAt: '2024-05-01T00:00:00.000Z',
} as CvDocument;

const mockOptimizations: JobApplicationListItem[] = [
  {
    id: 'app-id-1',
    userId: 'user-1',
    cvDocumentId: 'cv-id-1',
    jobTitle: 'Frontend Developer',
    companyName: 'Acme Corp',
    atsScore: 85,
    createdAt: '2024-01-05T00:00:00.000Z',
    updatedAt: '2024-01-06T00:00:00.000Z',
    cvDocument: { id: 'cv-id-1', name: 'cv' },
  },
];

describe('Dashboard', () => {
  let fixture: ComponentFixture<Dashboard>;
  let component: Dashboard;
  let cvApiService: {
    getUserCvs: ReturnType<typeof vi.fn>;
    downloadCv: ReturnType<typeof vi.fn>;
    deleteCv: ReturnType<typeof vi.fn>;
    renameCv: ReturnType<typeof vi.fn>;
  };
  let jobApplicationApiService: {
    getJobApplications: ReturnType<typeof vi.fn>;
    deleteJobApplication: ReturnType<typeof vi.fn>;
  };
  let messageService: { add: ReturnType<typeof vi.fn> };
  let planUsageStore: ReturnType<typeof createPlanUsageStoreMock>;

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  beforeEach(async () => {
    vi.stubGlobal(
      'ResizeObserver',
      vi.fn(function () {
        return { observe: vi.fn(), unobserve: vi.fn(), disconnect: vi.fn() };
      }),
    );
    TestBed.resetTestingModule();

    cvApiService = {
      getUserCvs: vi.fn().mockReturnValue(of(mockCvFiles)),
      downloadCv: vi.fn().mockReturnValue(of({ url: 'https://signed.url' })),
      deleteCv: vi.fn().mockReturnValue(of(undefined)),
      renameCv: vi.fn().mockReturnValue(of(renamedDoc)),
    };
    jobApplicationApiService = {
      getJobApplications: vi
        .fn()
        .mockReturnValue(of({ data: mockOptimizations, total: 1 })),
      deleteJobApplication: vi.fn().mockReturnValue(of(undefined)),
    };
    messageService = { add: vi.fn() };
    planUsageStore = createPlanUsageStoreMock();

    await TestBed.configureTestingModule({
      imports: [Dashboard],
      providers: [
        { provide: CvApiService, useValue: cvApiService },
        {
          provide: JobApplicationApiService,

          useValue: jobApplicationApiService,
        },
        { provide: MessageService, useValue: messageService },
        {
          provide: Supabase,
          useValue: { currentUser: vi.fn().mockReturnValue(null) },
        },
        { provide: PlanUsageStore, useValue: planUsageStore },
        ConfirmationService,
        provideRouter([]),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(Dashboard);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should render the page heading', () => {
    const heading: HTMLElement = fixture.nativeElement.querySelector('h1');
    expect(heading.textContent?.trim()).toBe('Dashboard');
  });

  it('should render a Create CV button linking to /cv-builder', () => {
    const link: HTMLElement | null = fixture.nativeElement.querySelector(
      '[routerLink="/cv-builder"]',
    );
    expect(link).toBeTruthy();
  });

  it('should render the My CVs tab', () => {
    const tabs = fixture.nativeElement.querySelectorAll('p-tab');
    const labels = Array.from(tabs as NodeListOf<Element>).map((t) =>
      t.textContent?.trim(),
    );
    expect(labels).toContain('My CVs');
  });

  it('should render the My Optimizations tab', () => {
    const tabs = fixture.nativeElement.querySelectorAll('p-tab');
    const labels = Array.from(tabs as NodeListOf<Element>).map((t) =>
      t.textContent?.trim(),
    );
    expect(labels).toContain('My Optimizations');
  });

  it('should include the cv-file-list component', () => {
    const el = fixture.nativeElement.querySelector('app-cv-file-list');
    expect(el).toBeTruthy();
  });

  it('should include the optimization-list component', () => {
    const el = fixture.nativeElement.querySelector('app-optimization-list');
    expect(el).toBeTruthy();
  });

  describe('ngOnInit', () => {
    it('loads optimizations on init', () => {
      expect(jobApplicationApiService.getJobApplications).toHaveBeenCalled();
      expect(component.optimizationsItems()).toEqual(mockOptimizations);
      expect(component.isLoadingOptimizations()).toBe(false);
    });

    it('reloads usage on init', () => {
      expect(planUsageStore.reload).toHaveBeenCalledOnce();
    });
  });

  describe('loadOptimizations', () => {
    it('sets optimizationsError on failure', () => {
      jobApplicationApiService.getJobApplications.mockReturnValue(
        throwError(() => ({ error: { message: 'Load error' } })),
      );
      component.loadOptimizations();
      expect(component.optimizationsError()).toBe('Load error');
      expect(component.isLoadingOptimizations()).toBe(false);
    });

    it('uses fallback error message when error has no message', () => {
      jobApplicationApiService.getJobApplications.mockReturnValue(
        throwError(() => ({})),
      );
      component.loadOptimizations();
      expect(component.optimizationsError()).toBe(
        'Failed to load optimizations. Please try again.',
      );
    });
  });

  describe('loadUserCvs', () => {
    it('forces a reload of the CV store', () => {
      const cvStore = TestBed.inject(CvStore);
      const loadSpy = vi.spyOn(cvStore, 'loadUserCVs');

      component.loadUserCvs();

      expect(loadSpy).toHaveBeenCalledWith(true);
    });
  });

  describe('downloadCv', () => {
    it('calls downloadCv with the file id', () => {
      component.downloadCv(mockCvFiles[0]);
      expect(cvApiService.downloadCv).toHaveBeenCalledWith(mockCvFiles[0].id);
    });

    it('shows an error toast when download fails', () => {
      cvApiService.downloadCv.mockReturnValue(
        throwError(() => ({ error: { message: 'Download failed' } })),
      );
      component.downloadCv(mockCvFiles[0]);
      expect(messageService.add).toHaveBeenCalledWith(
        expect.objectContaining({
          severity: 'error',
          summary: 'Download failed',
        }),
      );
    });

    it('uses fallback message when download error has no message', () => {
      cvApiService.downloadCv.mockReturnValue(throwError(() => ({})));
      component.downloadCv(mockCvFiles[0]);
      expect(messageService.add).toHaveBeenCalledWith(
        expect.objectContaining({
          detail: 'Downloading CV failed. Please try again.',
        }),
      );
    });
  });

  describe('deleteCv', () => {
    it('removes the file from the CV store after successful deletion', () => {
      const confirmationService =
        fixture.debugElement.injector.get(ConfirmationService);
      vi.spyOn(confirmationService, 'confirm').mockImplementation((opts) => {
        opts.accept?.();
        return confirmationService;
      });

      component.deleteCv(mockCvFiles[0]);

      expect(cvApiService.deleteCv).toHaveBeenCalledWith(mockCvFiles[0].id);
      expect(component.cvFiles()).not.toContain(mockCvFiles[0]);
    });

    it('reloads usage after successful deletion', () => {
      const confirmationService =
        fixture.debugElement.injector.get(ConfirmationService);
      vi.spyOn(confirmationService, 'confirm').mockImplementation((opts) => {
        opts.accept?.();
        return confirmationService;
      });
      planUsageStore.reload.mockClear();

      component.deleteCv(mockCvFiles[0]);

      expect(planUsageStore.reload).toHaveBeenCalledOnce();
    });

    it('does not reload usage when deletion fails', () => {
      cvApiService.deleteCv.mockReturnValue(throwError(() => ({})));
      const confirmationService =
        fixture.debugElement.injector.get(ConfirmationService);
      vi.spyOn(confirmationService, 'confirm').mockImplementation((opts) => {
        opts.accept?.();
        return confirmationService;
      });
      planUsageStore.reload.mockClear();

      component.deleteCv(mockCvFiles[0]);

      expect(planUsageStore.reload).not.toHaveBeenCalled();
    });

    it('shows a success toast after deletion', () => {
      const confirmationService =
        fixture.debugElement.injector.get(ConfirmationService);
      vi.spyOn(confirmationService, 'confirm').mockImplementation((opts) => {
        opts.accept?.();
        return confirmationService;
      });

      component.deleteCv(mockCvFiles[0]);

      expect(messageService.add).toHaveBeenCalledWith(
        expect.objectContaining({ severity: 'success' }),
      );
    });

    it('shows an error toast when deletion fails', () => {
      cvApiService.deleteCv.mockReturnValue(
        throwError(() => ({ error: { message: 'Delete error' } })),
      );
      const confirmationService =
        fixture.debugElement.injector.get(ConfirmationService);
      vi.spyOn(confirmationService, 'confirm').mockImplementation((opts) => {
        opts.accept?.();
        return confirmationService;
      });

      component.deleteCv(mockCvFiles[0]);

      expect(messageService.add).toHaveBeenCalledWith(
        expect.objectContaining({
          severity: 'error',
          summary: 'Delete failed',
        }),
      );
    });

    it('does not call deleteCv when confirmation is rejected', () => {
      const confirmationService =
        fixture.debugElement.injector.get(ConfirmationService);
      vi.spyOn(confirmationService, 'confirm').mockImplementation(
        () => confirmationService,
      );

      component.deleteCv(mockCvFiles[0]);

      expect(cvApiService.deleteCv).not.toHaveBeenCalled();
    });
  });

  describe('rename', () => {
    let cvStore: InstanceType<typeof CvStore>;

    beforeEach(() => {
      cvStore = TestBed.inject(CvStore);
      cvStore.updateCvList(mockCvFiles);
    });

    it('opens the dialog for the chosen file', () => {
      component.openRenameDialog(mockCvFiles[0]);
      expect(component.renameTarget()).toEqual(mockCvFiles[0]);
    });

    it('updates only the renamed row in the store on success', () => {
      component.openRenameDialog(mockCvFiles[0]);

      component.renameCv('Renamed CV');

      expect(cvApiService.renameCv).toHaveBeenCalledWith('id-1', 'Renamed CV');
      const [first, second] = cvStore.cvList();
      expect(first.name).toBe('Renamed CV');
      expect(first.updatedAt).toBe('2024-05-01T00:00:00.000Z');
      expect(second).toEqual(mockCvFiles[1]);
    });

    it('closes the dialog, resets saving and shows a success toast', () => {
      component.openRenameDialog(mockCvFiles[0]);

      component.renameCv('Renamed CV');

      expect(component.renameTarget()).toBeNull();
      expect(component.renaming()).toBe(false);
      expect(messageService.add).toHaveBeenCalledWith({
        severity: 'success',
        summary: 'Success',
        detail: 'CV renamed successfully.',
      });
    });

    it('keeps the dialog open and shows the backend message on failure', () => {
      cvApiService.renameCv.mockReturnValue(
        throwError(() => ({ error: { message: 'CV document not found.' } })),
      );
      component.openRenameDialog(mockCvFiles[0]);

      component.renameCv('Renamed CV');

      expect(messageService.add).toHaveBeenCalledWith({
        severity: 'error',
        summary: 'Rename failed',
        detail: 'CV document not found.',
      });
      expect(component.renameTarget()).toEqual(mockCvFiles[0]);
      expect(component.renaming()).toBe(false);
      expect(cvStore.cvList()).toEqual(mockCvFiles);
    });

    it('uses the fallback message when the error has none', () => {
      cvApiService.renameCv.mockReturnValue(throwError(() => ({})));
      component.openRenameDialog(mockCvFiles[0]);

      component.renameCv('Renamed CV');

      expect(messageService.add).toHaveBeenCalledWith(
        expect.objectContaining({
          detail: 'Renaming CV failed. Please try again.',
        }),
      );
    });

    it('does nothing without a target', () => {
      component.renameCv('Renamed CV');
      expect(cvApiService.renameCv).not.toHaveBeenCalled();
    });

    it('ignores closeRenameDialog while renaming', () => {
      component.openRenameDialog(mockCvFiles[0]);
      component.renaming.set(true);

      component.closeRenameDialog();

      expect(component.renameTarget()).toEqual(mockCvFiles[0]);
    });

    it('closes the dialog when not renaming', () => {
      component.openRenameDialog(mockCvFiles[0]);

      component.closeRenameDialog();

      expect(component.renameTarget()).toBeNull();
    });
  });

  describe('analytics', () => {
    it('captures cv_source and no file_name on download', () => {
      const captureSpy = vi.spyOn(posthog, 'capture');

      component.downloadCv(mockCvFiles[0]);

      expect(captureSpy).toHaveBeenCalledWith('original_cv_downloaded', {
        page: 'dashboard',
        button_icon: 'download',
        file_id: 'id-1',
        cv_source: 'pdf',
      });
    });

    it('captures cv_source and no file_name on delete', () => {
      const captureSpy = vi.spyOn(posthog, 'capture');
      const confirmationService =
        fixture.debugElement.injector.get(ConfirmationService);
      vi.spyOn(confirmationService, 'confirm').mockImplementation((opts) => {
        opts.accept?.();
        return confirmationService;
      });

      component.deleteCv(mockCvFiles[0]);

      expect(captureSpy).toHaveBeenCalledWith('cv_deleted', {
        page: 'dashboard',
        button_icon: 'trash',
        file_id: 'id-1',
        cv_source: 'pdf',
      });
    });
  });

  describe('onDeleteOptimizations', () => {
    it('removes the item from optimizationsItems after successful deletion', () => {
      const confirmationService =
        fixture.debugElement.injector.get(ConfirmationService);
      vi.spyOn(confirmationService, 'confirm').mockImplementation((opts) => {
        opts.accept?.();
        return confirmationService;
      });

      component.onDeleteOptimizations(mockOptimizations[0]);

      expect(
        jobApplicationApiService.deleteJobApplication,
      ).toHaveBeenCalledWith(mockOptimizations[0].id);
      expect(component.optimizationsItems()).not.toContain(
        mockOptimizations[0],
      );
    });

    it('shows a success toast after deletion', () => {
      const confirmationService =
        fixture.debugElement.injector.get(ConfirmationService);
      vi.spyOn(confirmationService, 'confirm').mockImplementation((opts) => {
        opts.accept?.();
        return confirmationService;
      });

      component.onDeleteOptimizations(mockOptimizations[0]);

      expect(messageService.add).toHaveBeenCalledWith(
        expect.objectContaining({ severity: 'success' }),
      );
    });

    it('shows an error toast when deletion fails', () => {
      jobApplicationApiService.deleteJobApplication.mockReturnValue(
        throwError(() => ({ error: { message: 'Delete error' } })),
      );
      const confirmationService =
        fixture.debugElement.injector.get(ConfirmationService);
      vi.spyOn(confirmationService, 'confirm').mockImplementation((opts) => {
        opts.accept?.();
        return confirmationService;
      });

      component.onDeleteOptimizations(mockOptimizations[0]);

      expect(messageService.add).toHaveBeenCalledWith(
        expect.objectContaining({
          severity: 'error',
          summary: 'Delete failed',
        }),
      );
    });

    it('does not call deleteJobApplication when confirmation is rejected', () => {
      const confirmationService =
        fixture.debugElement.injector.get(ConfirmationService);
      vi.spyOn(confirmationService, 'confirm').mockImplementation(
        () => confirmationService,
      );

      component.onDeleteOptimizations(mockOptimizations[0]);

      expect(
        jobApplicationApiService.deleteJobApplication,
      ).not.toHaveBeenCalled();
    });
  });

  describe('stats', () => {
    const storedCvsCard = () =>
      (fixture.nativeElement as HTMLElement)
        .querySelector('.pi-file')
        ?.closest('div.flex-1') as HTMLElement | null;

    it('shows the number of stored CVs while usage is not loaded', () => {
      expect(storedCvsCard()?.textContent).toContain(
        `${component.cvStore.cvList().length}`,
      );
      expect(storedCvsCard()?.textContent).not.toContain('/');
    });

    it('shows stored CVs against the plan limit when usage is loaded', () => {
      planUsageStore.storedCvs.set({ used: 3, limit: 30 });
      fixture.detectChanges();

      expect(storedCvsCard()?.textContent).toContain('3 / 30');
    });

    it('shows the number of optimizations', () => {
      expect(fixture.nativeElement.textContent).toContain(
        `${mockOptimizations.length}`,
      );
    });

    it('shows the latest activity date when activity exists', () => {
      expect(component.lastActivityTime()).not.toBeNull();
    });
  });

  describe('Create CV button', () => {
    const createButton = () =>
      (fixture.nativeElement as HTMLElement).querySelector(
        'p-button[routerLink="/cv-builder"] button',
      ) as HTMLButtonElement | null;
    const blockedReason = () =>
      (fixture.nativeElement as HTMLElement).querySelector(
        '#create-cv-blocked-reason',
      );

    it('is enabled when no limit is reached', () => {
      expect(createButton()?.disabled).toBe(false);
      expect(blockedReason()).toBeNull();
    });

    it('is disabled with a CV builder reason when the quota is reached', () => {
      planUsageStore.cvBuilderBlockReason.set('CV_BUILDER');
      planUsageStore.isCvBuilderBlocked.set(true);
      fixture.detectChanges();

      expect(createButton()?.disabled).toBe(true);
      expect(blockedReason()?.textContent).toContain(
        "You've reached your CV builder limit for this billing period.",
      );
    });

    it('is disabled with a stored CVs reason when the stored CV limit is reached', () => {
      planUsageStore.cvBuilderBlockReason.set('STORED_CVS');
      planUsageStore.isCvBuilderBlocked.set(true);
      fixture.detectChanges();

      expect(createButton()?.disabled).toBe(true);
      expect(blockedReason()?.textContent).toContain(
        "You've reached your limit of stored CVs. Delete a CV to create a new one.",
      );
    });

    it('links the focusable wrapper to the reason only while blocked', () => {
      const wrapper = () =>
        createButton()?.closest('span[aria-describedby], span[ptooltip]') ??
        null;
      expect(wrapper()?.getAttribute('aria-describedby') ?? null).toBeNull();

      planUsageStore.cvBuilderBlockReason.set('CV_BUILDER');
      planUsageStore.isCvBuilderBlocked.set(true);
      fixture.detectChanges();

      expect(wrapper()?.getAttribute('aria-describedby')).toBe(
        'create-cv-blocked-reason',
      );
      expect(wrapper()?.getAttribute('tabindex')).toBe('0');
      expect(wrapper()?.getAttribute('role')).toBe('group');
      expect(wrapper()?.getAttribute('aria-label')).toBe(
        'Create CV (unavailable)',
      );
    });

    it('shows the tooltip on wrapper focus and hides it on blur', () => {
      planUsageStore.cvBuilderBlockReason.set('CV_BUILDER');
      planUsageStore.isCvBuilderBlocked.set(true);
      fixture.detectChanges();

      const tooltip = fixture.debugElement
        .query(By.directive(Tooltip))
        .injector.get(Tooltip);
      const activate = vi.spyOn(tooltip, 'activate');
      const deactivate = vi.spyOn(tooltip, 'deactivate');
      const wrapper = createButton()?.closest('span[aria-describedby]');

      wrapper?.dispatchEvent(new FocusEvent('focus'));
      expect(activate).toHaveBeenCalledTimes(1);

      wrapper?.dispatchEvent(new FocusEvent('blur'));
      expect(deactivate).toHaveBeenCalledTimes(1);
    });
  });

  describe('usage panel', () => {
    const usageSection = () =>
      fixture.nativeElement.querySelector('section[aria-label="Usage"]');

    it('is hidden while usage is not loaded', () => {
      expect(usageSection()).toBeNull();
    });

    it('shows optimization and CV builder usage', () => {
      planUsageStore.optimizationQuota.set(mockOptimizationQuota);
      planUsageStore.cvBuilderQuota.set(mockCvBuilderQuota);
      fixture.detectChanges();

      const text = usageSection()?.textContent ?? '';
      expect(text).toContain('Current billing period');
      expect(text).not.toContain('Usage this month');
      expect(text).toContain('8 of 10 optimizations used');
      expect(text).toContain('Resets Dec 1, 2026');
      expect(text).toContain('1 of 5 CVs built');
      expect(text).not.toContain('CVs stored');
      expect(usageSection()?.querySelectorAll('app-usage-meter').length).toBe(
        2,
      );
    });

    it('shows only CV builder usage when the optimization quota is missing', () => {
      planUsageStore.cvBuilderQuota.set(mockCvBuilderQuota);
      fixture.detectChanges();

      const text = usageSection()?.textContent ?? '';
      expect(text).not.toContain('optimizations used');
      expect(text).toContain('1 of 5 CVs built');
    });

    it('shows AI assist usage after the CV builder meter', () => {
      planUsageStore.cvBuilderQuota.set(mockCvBuilderQuota);
      planUsageStore.cvAssistQuota.set(mockCvAssistQuota);
      fixture.detectChanges();

      const meters = usageSection()?.querySelectorAll('app-usage-meter');
      expect(meters?.length).toBe(2);
      expect(meters?.[1].textContent).toContain('4 of 15 AI assists used');
    });

    it('shows the panel when only the AI assist quota is loaded', () => {
      planUsageStore.cvAssistQuota.set(mockCvAssistQuota);
      fixture.detectChanges();

      expect(usageSection()?.textContent).toContain('4 of 15 AI assists used');
    });

    it('shows an upgrade link only for meters near the limit', () => {
      planUsageStore.optimizationQuota.set(mockOptimizationQuota);
      planUsageStore.cvBuilderQuota.set(mockCvBuilderQuota);
      fixture.detectChanges();

      expect(
        usageSection()?.querySelectorAll('button[routerlink="/pricing"]')
          .length,
      ).toBe(1);
    });

    it('tracks upgrade clicks', () => {
      const captureSpy = vi.spyOn(posthog, 'capture');

      component.onUpgradeClicked('usage_meter_cv_builder');

      expect(captureSpy).toHaveBeenCalledWith('upgrade_cta_clicked', {
        page: 'dashboard',
        place: 'usage_meter_cv_builder',
      });
    });
  });
});
