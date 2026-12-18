import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  OnInit,
  PLATFORM_ID,
  signal,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { TabsModule } from 'primeng/tabs';
import { ButtonModule } from 'primeng/button';
import { Tooltip, TooltipModule } from 'primeng/tooltip';
import { CvFileList } from './components/cv-file-list/cv-file-list';
import { OptimizationList } from './components/optimization-list/optimization-list';
import { CvStore } from '../../core/stores/cv.store';
import { JobApplicationApiService } from '../../core/services/job-application-api.service';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CvDocumentListItem, JobApplicationListItem } from '@opticv/datatypes';
import posthog from 'posthog-js';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { Supabase } from '../../core/auth/services/supabase';
import { DatePipe, isPlatformBrowser } from '@angular/common';
import { CvApiService } from '../../core/services/cv-api.service';
import { PlanUsageStore } from '../../core/stores/plan-usage.store';
import { UsageMeter } from '../../shared/usage-meter/usage-meter';
import { BetaNotice } from '../../shared/beta-notice/beta-notice';
import { RenameCvDialog } from './components/rename-cv-dialog/rename-cv-dialog';
import { getCvSource, getErrorMessage } from '../../shared/utils';

@Component({
  selector: 'app-dashboard',
  imports: [
    RouterLink,
    TabsModule,
    ButtonModule,
    TooltipModule,
    CvFileList,
    OptimizationList,
    ConfirmDialogModule,
    DatePipe,
    UsageMeter,
    RenameCvDialog,
    BetaNotice,
  ],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [ConfirmationService],
})
export class Dashboard implements OnInit {
  readonly cvStore = inject(CvStore);
  readonly planUsageStore = inject(PlanUsageStore);
  private readonly jobApplicationApiService = inject(JobApplicationApiService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly confirmationService = inject(ConfirmationService);
  private readonly messageService = inject(MessageService);
  private readonly supabaseService = inject(Supabase);
  private readonly cvApiService = inject(CvApiService);
  private readonly platformId = inject(PLATFORM_ID);

  readonly cvFiles = this.cvStore.cvList;
  readonly isCvsLoading = this.cvStore.loading;
  readonly cvsError = this.cvStore.error;

  readonly optimizationsItems = signal<JobApplicationListItem[]>([]);
  readonly isLoadingOptimizations = signal(false);
  readonly optimizationsError = signal<string | null>(null);

  lastActivityTime = signal<Date | null>(null);

  readonly createCvBlockedMessage = computed<string | null>(() => {
    switch (this.planUsageStore.cvBuilderBlockReason()) {
      case 'CV_BUILDER':
        return "You've reached your CV builder limit for this billing period.";
      case 'STORED_CVS':
        return "You've reached your limit of stored CVs. Delete a CV to create a new one.";
      default:
        return null;
    }
  });

  private readonly createCvTooltip = viewChild(Tooltip);

  /**
   * PrimeNG only binds focus listeners to an inner `.p-component` (here the
   * disabled button), so the focusable wrapper drives the tooltip manually.
   */
  showCreateCvTooltip(): void {
    this.createCvTooltip()?.activate();
  }

  hideCreateCvTooltip(): void {
    this.createCvTooltip()?.deactivate();
  }

  readonly renameTarget = signal<CvDocumentListItem | null>(null);
  readonly renaming = signal(false);

  constructor() {
    effect(() => {
      const lastActivities = [];

      const lastSignIn = this.supabaseService.currentUser()?.last_sign_in_at;
      if (lastSignIn) {
        lastActivities.push(new Date(lastSignIn));
      }

      if (this.cvStore.hasCv()) {
        lastActivities.push(new Date(this.cvStore.cvList()[0].createdAt));
      }

      if (this.optimizationsItems().length > 0) {
        lastActivities.push(new Date(this.optimizationsItems()[0].updatedAt));
      }

      if (lastActivities.length === 0) {
        return;
      }

      if (lastActivities.length === 1) {
        this.lastActivityTime.set(lastActivities[0]);
      } else {
        lastActivities.sort((a, b) => b.getTime() - a.getTime());
        this.lastActivityTime.set(lastActivities[0]);
      }
    });
  }

  ngOnInit(): void {
    this.planUsageStore.reload();
    this.loadOptimizations();
  }

  loadUserCvs(): void {
    this.cvStore.loadUserCVs(true);
  }

  downloadCv(file: CvDocumentListItem): void {
    this.cvApiService.downloadCv(file.id).subscribe({
      next: ({ url }) => {
        if (isPlatformBrowser(this.platformId)) {
          window.open(url, '_blank');

          posthog.capture('original_cv_downloaded', {
            page: 'dashboard',
            button_icon: 'download',
            file_id: file.id,
            cv_source: getCvSource(file),
          });
        }
      },
      error: (err) => {
        const message =
          err?.error?.message ?? 'Downloading CV failed. Please try again.';
        this.messageService.add({
          severity: 'error',
          summary: 'Download failed',
          detail: message,
        });
      },
    });
  }

  deleteCv(file: CvDocumentListItem): void {
    this.confirmationService.confirm({
      message:
        'Are you sure you want to delete this file? This will also remove all associated optimizations.',
      header: 'Confirm deletion',
      icon: 'pi pi-exclamation-triangle',
      acceptButtonStyleClass: 'p-button-danger',
      accept: () => {
        posthog.capture('cv_deleted', {
          page: 'dashboard',
          button_icon: 'trash',
          file_id: file.id,
          cv_source: getCvSource(file),
        });
        this.cvApiService
          .deleteCv(file.id)
          .pipe(takeUntilDestroyed(this.destroyRef))
          .subscribe({
            next: () => {
              const newCvList = this.cvFiles().filter((f) => f.id !== file.id);
              this.cvStore.updateCvList(newCvList);
              this.planUsageStore.reload();
              this.messageService.add({
                severity: 'success',
                summary: 'Success',
                detail: 'CV file deleted successfully.',
              });
            },
            error: (err) => {
              const message =
                err?.error?.message ?? 'Deleting CV failed. Please try again.';
              this.messageService.add({
                severity: 'error',
                summary: 'Delete failed',
                detail: message,
              });
            },
          });
      },
    });
  }

  openRenameDialog(file: CvDocumentListItem): void {
    this.renameTarget.set(file);
  }

  closeRenameDialog(): void {
    if (this.renaming()) return;
    this.renameTarget.set(null);
  }

  renameCv(name: string): void {
    const target = this.renameTarget();
    if (!target || this.renaming()) return;

    this.renaming.set(true);
    this.cvApiService
      .renameCv(target.id, name)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (doc) => {
          this.cvStore.updateCvList(
            this.cvFiles().map((f) =>
              f.id === doc.id
                ? { ...f, name: doc.name, updatedAt: doc.updatedAt }
                : f,
            ),
          );
          this.messageService.add({
            severity: 'success',
            summary: 'Success',
            detail: 'CV renamed successfully.',
          });
          this.renaming.set(false);
          this.renameTarget.set(null);
        },
        error: (err) => {
          this.messageService.add({
            severity: 'error',
            summary: 'Rename failed',
            detail: getErrorMessage(
              err,
              'Renaming CV failed. Please try again.',
            ),
          });
          this.renaming.set(false);
        },
      });
  }

  onUpgradeClicked(
    place:
      | 'usage_meter_optimizations'
      | 'usage_meter_cv_builder'
      | 'usage_meter_cv_assist',
  ): void {
    posthog.capture('upgrade_cta_clicked', { page: 'dashboard', place });
  }

  loadOptimizations(): void {
    this.isLoadingOptimizations.set(true);
    this.optimizationsError.set(null);
    this.jobApplicationApiService
      .getJobApplications()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ data }) => {
          this.optimizationsItems.set(data);
          this.isLoadingOptimizations.set(false);
        },
        error: (err) => {
          this.optimizationsError.set(
            err?.error?.message ??
              'Failed to load optimizations. Please try again.',
          );
          this.isLoadingOptimizations.set(false);
        },
      });
  }

  onDeleteOptimizations(item: JobApplicationListItem): void {
    this.confirmationService.confirm({
      message:
        'Are you sure you want to delete this optimization? This will permanently remove the job application and all associated results.',
      header: 'Confirm deletion',
      icon: 'pi pi-exclamation-triangle',
      acceptButtonStyleClass: 'p-button-danger',
      accept: () => {
        this.jobApplicationApiService
          .deleteJobApplication(item.id)
          .pipe(takeUntilDestroyed(this.destroyRef))
          .subscribe({
            next: () => {
              this.optimizationsItems.update((list) =>
                list.filter((i) => i.id !== item.id),
              );
              this.messageService.add({
                severity: 'success',
                summary: 'Deleted',
                detail: 'Optimization deleted successfully.',
              });

              posthog.capture('optimization_deleted', {
                page: 'dashboard',
                button_icon: 'trash',
                id: item.id,
              });
            },
            error: (err) => {
              const message =
                err?.error?.message ??
                'Failed to delete optimization. Please try again.';
              this.messageService.add({
                severity: 'error',
                summary: 'Delete failed',
                detail: message,
              });
            },
          });
      },
    });
  }
}
