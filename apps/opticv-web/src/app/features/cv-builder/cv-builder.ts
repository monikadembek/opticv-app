import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { DOCUMENT, DatePipe, Location } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import {
  takeUntilDestroyed,
  toObservable,
  toSignal,
} from '@angular/core/rxjs-interop';
import { debounceTime, map, of, switchMap, type Observable } from 'rxjs';
import { FormsModule } from '@angular/forms';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { TextareaModule } from 'primeng/textarea';
import { TabsModule } from 'primeng/tabs';
import posthog from 'posthog-js';
import {
  CV_NAME_MAX_LENGTH,
  DEFAULT_CV_NAME,
  type CvCertification,
  type CvContactInfo,
  type CvDocument,
  type CvDocumentListItem,
  type CvEducationItem,
  type CvExperienceItem,
  type CvLanguage,
  type CvProject,
  type CvStructuredData,
  type QuotaStatus,
  type UsageStatus,
} from '@opticv/datatypes';
import { CvApiService } from '../../core/services/cv-api.service';
import { CvAssistApiService } from '../../core/services/cv-assist-api.service';
import { CvStore } from '../../core/stores/cv.store';
import { UserSettingsApiService } from '../../core/services/user-settings-api.service';
import { PlanUsageStore } from '../../core/stores/plan-usage.store';
import { UsageMeter } from '../../shared/usage-meter/usage-meter';
import { BadgeModule } from 'primeng/badge';
import { BetaNotice } from '../../shared/beta-notice/beta-notice';
import { SectionCard } from '../cv-optimization/components/section-card/section-card';
import { CvA4Preview } from '../cv-optimization/components/cv-a4-preview/cv-a4-preview';
import { CvExportDialog } from '../cv-optimization/components/cv-export-dialog/cv-export-dialog';
import { CvExportService } from '../cv-optimization/services/cv-export.service';
import {
  CvTemplateId,
  DEFAULT_ACCENT_COLOR,
  DEFAULT_GDPR_CLAUSE,
  getAllowedTemplateIds,
} from '../cv-optimization/cv-templates';
import { ExperienceSection } from './components/experience-section/experience-section';
import { EducationSection } from './components/education-section/education-section';
import { CvHealthPanel } from './components/cv-health-panel/cv-health-panel';
import { SuggestionPopover } from './components/suggestion-popover/suggestion-popover';
import type { SuggestionResult } from './components/suggestion-popover/suggestion-popover.types';
import {
  appendSkills,
  buildSkillsRequest,
  buildSummaryRequest,
  canSuggestSkills,
  canWriteSummary,
} from './utils/cv-assist';
import {
  SUMMARY_HINT_ID,
  SUMMARY_MAX_WORDS,
  SUMMARY_MIN_WORDS,
  analyzeCv,
  toYearMonth,
  type BuilderSectionId,
  type CvHealthIssue,
} from './utils/cv-health';
import {
  getErrorMessage,
  toExportFileName,
  validateCvName,
} from '../../shared/utils';
import type { HasUnsavedChanges } from '../../core/guards/unsaved-changes.guard';

const EMPTY_CONTACT: CvContactInfo = {
  name: null,
  position: null,
  email: null,
  phone: null,
  location: null,
  linkedin: null,
  website: null,
};

const HEALTH_DEBOUNCE_MS = 300;

const EXPANDED_SECTIONS: Record<BuilderSectionId, boolean> = {
  contact: false,
  summary: false,
  experience: false,
  education: false,
  skills: false,
  certifications: false,
  projects: false,
  languages: false,
  other: false,
};

type SideTab = 'preview' | 'checks';

type EntryLimitBlock =
  | { reason: 'CV_BUILDER'; quota: QuotaStatus }
  | { reason: 'STORED_CVS'; storedCvs: UsageStatus['storedCvs'] };

@Component({
  selector: 'app-cv-builder',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FormsModule,
    RouterLink,
    ButtonModule,
    InputTextModule,
    TextareaModule,
    SectionCard,
    CvA4Preview,
    ExperienceSection,
    EducationSection,
    ConfirmDialogModule,
    CvExportDialog,
    UsageMeter,
    DatePipe,
    TabsModule,
    CvHealthPanel,
    SuggestionPopover,
    BadgeModule,
    BetaNotice,
  ],
  templateUrl: './cv-builder.html',
  styleUrl: './cv-builder.css',
  providers: [ConfirmationService],
  host: {
    '(window:beforeunload)': 'onBeforeUnload($event)',
  },
})
export class CvBuilder implements HasUnsavedChanges {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly location = inject(Location);
  private readonly destroyRef = inject(DestroyRef);
  private readonly cvApiService = inject(CvApiService);
  private readonly cvAssistApi = inject(CvAssistApiService);
  private readonly cvStore = inject(CvStore);
  private readonly messageService = inject(MessageService);
  private readonly confirmationService = inject(ConfirmationService);
  private readonly userSettingsApiService = inject(UserSettingsApiService);
  private readonly cvExportService = inject(CvExportService);
  private readonly injector = inject(Injector);
  private readonly document = inject(DOCUMENT);
  readonly planUsageStore = inject(PlanUsageStore);

  readonly cvId = signal<string | null>(null);

  readonly nameMaxLength = CV_NAME_MAX_LENGTH;
  readonly name = signal<string>(DEFAULT_CV_NAME);
  readonly originalName = signal<string | null>(null);
  readonly trimmedName = computed(() => this.name().trim());
  readonly nameError = computed<string | null>(() => {
    switch (validateCvName(this.name())) {
      case 'required':
        return 'CV name is required.';
      case 'maxlength':
        return `CV name must be ${CV_NAME_MAX_LENGTH} characters or fewer.`;
      default:
        return null;
    }
  });

  readonly contact = signal<CvContactInfo>({ ...EMPTY_CONTACT });
  readonly summary = signal<string | null>(null);
  readonly experience = signal<CvExperienceItem[]>([]);
  readonly education = signal<CvEducationItem[]>([]);
  readonly skillsText = signal<string>('');
  readonly certifications = signal<CvCertification[]>([]);
  readonly projects = signal<CvProject[]>([]);
  readonly languages = signal<CvLanguage[]>([]);
  readonly other = signal<string | null>(null);
  readonly includeGdprClause = signal<boolean>(false);
  readonly originalGdprClause = signal<string | null>(null);

  readonly selectedTemplate = signal<CvTemplateId>('default');
  readonly accentColor = signal<string>(DEFAULT_ACCENT_COLOR);
  readonly allowedTemplateIds = computed<CvTemplateId[]>(() =>
    getAllowedTemplateIds(
      this.userSettingsApiService.userProfile.value()?.subscription,
    ),
  );
  readonly exportDialogVisible = signal<boolean>(false);
  readonly isExportingPdf = signal<boolean>(false);
  readonly isExportingDocx = signal<boolean>(false);

  readonly saving = signal<boolean>(false);
  readonly loading = signal<boolean>(false);
  readonly loadError = signal<string | null>(null);

  readonly entryLimitCheck = signal<'checking' | 'allowed' | 'blocked'>(
    'allowed',
  );
  /**
   * Usage captured when the entry decision is made. The limit panel renders
   * from this snapshot so later usage reloads cannot empty or change it.
   */
  readonly limitBlock = signal<EntryLimitBlock | null>(null);
  readonly blockReason = computed(() => this.limitBlock()?.reason ?? null);

  readonly skills = computed<string[]>(() =>
    this.skillsText()
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s.length > 0),
  );

  readonly mergedCv = computed<CvStructuredData>(() => ({
    contact: this.contact(),
    summary: this.summary(),
    experience: this.experience(),
    education: this.education(),
    skills: this.skills(),
    certifications: this.certifications(),
    projects: this.projects(),
    languages: this.languages(),
    other: this.other(),
    gdprClause: this.computeGdprClause(),
  }));

  private readonly today = toYearMonth(new Date());
  readonly pageCount = signal<number | null>(null);
  private readonly debouncedCv = toSignal(
    toObservable(this.mergedCv).pipe(debounceTime(HEALTH_DEBOUNCE_MS)),
    { initialValue: this.mergedCv() },
  );
  readonly healthReport = computed(() =>
    analyzeCv(this.debouncedCv(), {
      pageCount: this.pageCount(),
      today: this.today,
    }),
  );
  readonly checksTabAriaLabel = computed(() => {
    const report = this.healthReport();
    const issues = report.issues.length;
    return `Checks, score ${report.score} out of 100, ${issues} ${issues === 1 ? 'issue' : 'issues'}`;
  });
  readonly canAssistSummary = computed(() => canWriteSummary(this.mergedCv()));
  readonly canAssistSkills = computed(() => canSuggestSkills(this.mergedCv()));
  readonly summaryAssistLabel = computed(() =>
    this.summary()?.trim() ? 'Improve summary' : 'Write summary',
  );
  // The accessible name starts with the visible label (WCAG 2.5.3 Label in Name).
  readonly summaryAssistAriaLabel = computed(
    () => `${this.summaryAssistLabel()} with AI suggestions`,
  );
  readonly summaryUndo = signal<{ previous: string | null } | null>(null);
  readonly skillsUndo = signal<{ previous: string } | null>(null);
  private readonly skillsSessionOpen = signal(false);

  readonly summaryRequestFn = (): Observable<SuggestionResult> =>
    this.cvAssistApi
      .assist('summary', buildSummaryRequest(this.mergedCv()))
      .pipe(
        map(
          ({ variants }): SuggestionResult => ({
            kind: 'variants',
            items: variants.map((variant) => ({
              text: variant.text,
              label: variant.angle,
              hasPlaceholder: false,
            })),
          }),
        ),
      );

  readonly skillsRequestFn = (): Observable<SuggestionResult> =>
    this.cvAssistApi
      .assist('skills', buildSkillsRequest(this.mergedCv()))
      .pipe(
        map(({ skills }): SuggestionResult => ({ kind: 'skills', skills })),
      );

  readonly summaryHintId = SUMMARY_HINT_ID;
  readonly summaryRange = `${SUMMARY_MIN_WORDS}–${SUMMARY_MAX_WORDS}`;

  readonly activeSideTab = signal<SideTab>('preview');
  readonly collapsedSections = signal<Record<BuilderSectionId, boolean>>({
    ...EXPANDED_SECTIONS,
  });

  /** Snapshot of the last loaded or saved state; null until there is one. */
  private readonly savedSnapshot = signal<string | null>(null);
  private readonly currentSnapshot = computed(() =>
    JSON.stringify({ name: this.trimmedName(), cv: this.mergedCv() }),
  );
  readonly hasUnsavedChanges = computed(() => {
    const saved = this.savedSnapshot();
    return saved !== null && saved !== this.currentSnapshot();
  });

  constructor() {
    effect(() => {
      const allowed = this.allowedTemplateIds();
      if (!allowed.includes(this.selectedTemplate())) {
        this.selectedTemplate.set(allowed[0] ?? 'default');
      }
    });

    effect(() => {
      if (this.entryLimitCheck() !== 'checking') return;
      const status = this.planUsageStore.usageStatusState();
      if (status === 'resolved') {
        const block = this.captureLimitBlock();
        this.limitBlock.set(block);
        this.entryLimitCheck.set(block ? 'blocked' : 'allowed');
      } else if (status === 'error') {
        this.entryLimitCheck.set('allowed');
      }
    });

    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      this.cvId.set(id);
      this.loadExistingCv(id);
    } else {
      this.markAsSaved();
      this.entryLimitCheck.set('checking');
      this.planUsageStore.reload();
    }
  }

  private captureLimitBlock(): EntryLimitBlock | null {
    const quota = this.planUsageStore.cvBuilderQuota();
    const storedCvs = this.planUsageStore.storedCvs();
    switch (this.planUsageStore.cvBuilderBlockReason()) {
      case 'CV_BUILDER':
        return quota ? { reason: 'CV_BUILDER', quota } : null;
      case 'STORED_CVS':
        return storedCvs ? { reason: 'STORED_CVS', storedCvs } : null;
      default:
        return null;
    }
  }

  isCollapsed(section: BuilderSectionId): boolean {
    return this.collapsedSections()[section];
  }

  setCollapsed(section: BuilderSectionId, collapsed: boolean): void {
    this.collapsedSections.update((sections) => ({
      ...sections,
      [section]: collapsed,
    }));
  }

  onSideTabChange(value: string | number | undefined): void {
    this.activeSideTab.set(value === 'checks' ? 'checks' : 'preview');
  }

  onIssueSelected(issue: CvHealthIssue): void {
    const fieldId = issue.fieldId;
    if (!fieldId) return;
    if (issue.focusSection && this.isCollapsed(issue.focusSection)) {
      this.setCollapsed(issue.focusSection, false);
    }
    afterNextRender(
      () => {
        const element = this.document.getElementById(fieldId);
        if (!element) return;
        element.scrollIntoView({ behavior: 'smooth', block: 'center' });
        element.focus({ preventScroll: true });
      },
      { injector: this.injector },
    );
  }

  onUpgradeClicked(): void {
    posthog.capture('upgrade_cta_clicked', {
      page: 'cv_builder',
      place: 'cv_builder_limit_prompt',
    });
  }

  private markAsSaved(): void {
    this.savedSnapshot.set(this.currentSnapshot());
  }

  canDeactivate(): boolean | Promise<boolean> {
    if (!this.hasUnsavedChanges()) return true;
    return new Promise<boolean>((resolve) => {
      this.confirmationService.confirm({
        key: 'unsaved-changes',
        header: 'Discard changes?',
        message:
          'You have unsaved changes to this CV. If you leave now, they will be lost.',
        icon: 'pi pi-exclamation-triangle',
        acceptLabel: 'Discard changes',
        rejectLabel: 'Keep editing',
        acceptButtonStyleClass: 'p-button-danger',
        rejectButtonStyleClass: 'p-button-secondary p-button-outlined',
        defaultFocus: 'reject',
        accept: () => resolve(true),
        reject: () => resolve(false),
      });
    });
  }

  onBeforeUnload(event: BeforeUnloadEvent): void {
    if (this.hasUnsavedChanges()) {
      event.preventDefault();
    }
  }

  private computeGdprClause(): string | null {
    if (!this.includeGdprClause()) return null;
    return this.originalGdprClause() ?? DEFAULT_GDPR_CLAUSE;
  }

  private loadExistingCv(id: string): void {
    this.loading.set(true);
    this.loadError.set(null);
    this.cvApiService
      .getStructuredData(id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ data, name }) => {
          this.name.set(name);
          this.originalName.set(name);
          this.contact.set({ ...EMPTY_CONTACT, ...data.contact });
          this.summary.set(data.summary ?? null);
          this.experience.set(data.experience ?? []);
          this.education.set(data.education ?? []);
          this.skillsText.set((data.skills ?? []).join(', '));
          this.certifications.set(data.certifications ?? []);
          this.projects.set(data.projects ?? []);
          this.languages.set(data.languages ?? []);
          this.other.set(data.other ?? null);
          this.includeGdprClause.set(!!data.gdprClause);
          this.originalGdprClause.set(data.gdprClause ?? null);
          this.markAsSaved();
          this.loading.set(false);
        },
        error: (err) => {
          this.loading.set(false);
          this.loadError.set(
            err?.error?.message ??
              'Could not load this CV. It may not have structured data yet.',
          );
        },
      });
  }

  onSummaryInput(value: string): void {
    this.summaryUndo.set(null);
    this.summary.set(value);
  }

  applySummarySuggestion(text: string): void {
    this.summaryUndo.set({ previous: this.summary() });
    this.summary.set(text);
  }

  undoSummary(): void {
    const undo = this.summaryUndo();
    if (!undo) return;
    this.summaryUndo.set(null);
    this.summary.set(undo.previous);
  }

  onSkillsInput(value: string): void {
    this.skillsUndo.set(null);
    this.skillsSessionOpen.set(false);
    this.skillsText.set(value);
  }

  addSuggestedSkills(skills: string[]): void {
    if (!this.skillsSessionOpen()) {
      this.skillsUndo.set({ previous: this.skillsText() });
      this.skillsSessionOpen.set(true);
    }
    this.skillsText.set(appendSkills(this.skillsText(), skills));
  }

  endSkillsSession(): void {
    this.skillsSessionOpen.set(false);
  }

  undoSkills(): void {
    const undo = this.skillsUndo();
    if (!undo) return;
    this.skillsUndo.set(null);
    this.skillsSessionOpen.set(false);
    this.skillsText.set(undo.previous);
  }

  updateContactField(field: keyof CvContactInfo, value: string): void {
    this.contact.update((c) => ({ ...c, [field]: value || null }));
  }

  addCertification(): void {
    this.certifications.update((list) => [
      ...list,
      { name: '', issuer: null, date: null },
    ]);
  }

  removeCertification(index: number): void {
    this.certifications.update((list) => list.filter((_, i) => i !== index));
  }

  updateCertificationField(
    index: number,
    field: keyof CvCertification,
    value: string,
  ): void {
    this.certifications.update((list) =>
      list.map((item, i) => (i === index ? { ...item, [field]: value } : item)),
    );
  }

  addProject(): void {
    this.projects.update((list) => [
      ...list,
      { name: '', description: null, technologies: [], url: null },
    ]);
  }

  removeProject(index: number): void {
    this.projects.update((list) => list.filter((_, i) => i !== index));
  }

  updateProjectField(
    index: number,
    field: 'name' | 'description' | 'url',
    value: string,
  ): void {
    this.projects.update((list) =>
      list.map((item, i) => (i === index ? { ...item, [field]: value } : item)),
    );
  }

  updateProjectTechnologies(index: number, value: string): void {
    const technologies = value
      .split(',')
      .map((t) => t.trim())
      .filter((t) => t.length > 0);
    this.projects.update((list) =>
      list.map((item, i) => (i === index ? { ...item, technologies } : item)),
    );
  }

  addLanguage(): void {
    this.languages.update((list) => [
      ...list,
      { language: '', proficiency: null },
    ]);
  }

  removeLanguage(index: number): void {
    this.languages.update((list) => list.filter((_, i) => i !== index));
  }

  updateLanguageField(
    index: number,
    field: keyof CvLanguage,
    value: string,
  ): void {
    this.languages.update((list) =>
      list.map((item, i) => (i === index ? { ...item, [field]: value } : item)),
    );
  }

  cancel(): void {
    if (this.saving()) return;
    // Go back only when there is an in-app page to return to; a direct link
    // or a refresh has no previous navigation, so fall back to the dashboard.
    if (this.router.lastSuccessfulNavigation()?.previousNavigation) {
      this.location.back();
    } else {
      this.router.navigate(['/dashboard']);
    }
  }

  save(): void {
    if (this.nameError() || this.saving()) return;
    this.saving.set(true);
    const name = this.trimmedName();
    const payload = this.mergedCv();
    const id = this.cvId();
    const request$ = id
      ? this.cvApiService
          .updateStructuredData(id, payload)
          .pipe(
            switchMap((doc) =>
              name !== this.originalName()
                ? this.cvApiService.renameCv(id, name)
                : of(doc),
            ),
          )
      : this.cvApiService.createManualCv({ ...payload, name });

    request$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (doc) => {
        this.saving.set(false);
        this.markAsSaved();
        this.syncCvStore(doc);
        this.messageService.add({
          severity: 'success',
          summary: 'Success',
          detail: 'CV saved',
        });
      },
      error: (err) => {
        this.saving.set(false);
        const code = err?.error?.code;
        if (
          code !== 'QUOTA_EXCEEDED' &&
          code !== 'FEATURE_NOT_AVAILABLE' &&
          code !== 'CV_LIMIT_EXCEEDED'
        ) {
          this.messageService.add({
            severity: 'error',
            summary: 'Save failed',
            detail: getErrorMessage(
              err,
              'Could not save CV. Please try again.',
            ),
          });
        }
      },
    });
  }

  exportCvAsPdf(): void {
    if (this.isExportingPdf()) return;
    this.isExportingPdf.set(true);
    this.cvExportService
      .exportToPdf(
        this.mergedCv(),
        this.selectedTemplate(),
        this.accentColor(),
        toExportFileName(this.name()),
      )
      .finally(() => this.isExportingPdf.set(false));
  }

  exportCvAsDocx(): void {
    if (this.isExportingDocx()) return;
    this.isExportingDocx.set(true);
    this.cvExportService
      .exportToDocx(
        this.mergedCv(),
        this.selectedTemplate(),
        this.accentColor(),
        toExportFileName(this.name()),
      )
      .finally(() => this.isExportingDocx.set(false));
  }

  private syncCvStore(doc: CvDocument): void {
    const listItem: CvDocumentListItem = {
      id: doc.id,
      name: doc.name,
      fileName: doc.fileName,
      fileSize: doc.fileSize,
      mimeType: doc.mimeType,
      storageKey: doc.storageKey,
      createdAt: doc.createdAt,
      updatedAt: doc.updatedAt,
      parsedText: doc.parsedText,
      parseStatus: doc.parseStatus,
      extractionStatus: doc.extractionStatus,
      manuallyEdited: doc.manuallyEdited,
    };
    const current = this.cvStore.cvList();
    const exists = current.some((c) => c.id === doc.id);
    const updated = exists
      ? current.map((c) => (c.id === doc.id ? listItem : c))
      : [listItem, ...current];
    this.cvStore.updateCvList(updated);
  }
}
