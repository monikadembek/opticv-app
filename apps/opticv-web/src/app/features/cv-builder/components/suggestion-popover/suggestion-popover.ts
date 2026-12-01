import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  PLATFORM_ID,
  afterNextRender,
  computed,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import type { Observable, Subscription } from 'rxjs';
import { ButtonModule } from 'primeng/button';
import { Popover, PopoverModule } from 'primeng/popover';
import { Tooltip, TooltipModule } from 'primeng/tooltip';
import { PlanUsageStore } from '../../../../core/stores/plan-usage.store';
import type {
  SuggestionErrorReason,
  SuggestionItem,
  SuggestionResult,
  SuggestionState,
} from './suggestion-popover.types';

export const ASSIST_LIMIT_MESSAGE =
  "You've used all AI assists for this period";
const COPIED_RESET_MS = 2000;

let nextId = 0;

function isQuotaError(error: HttpErrorResponse): boolean {
  const code = (error.error as { code?: unknown } | null)?.code;
  return code === 'QUOTA_EXCEEDED' || code === 'FEATURE_NOT_AVAILABLE';
}

@Component({
  selector: 'app-suggestion-popover',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ButtonModule, PopoverModule, TooltipModule],
  templateUrl: './suggestion-popover.html',
  styleUrl: './suggestion-popover.css',
})
export class SuggestionPopover {
  readonly label = input.required<string>();
  readonly ariaLabel = input.required<string>();
  readonly disabled = input(false);
  readonly disabledReason = input<string | null>(null);
  readonly requestFn = input.required<() => Observable<SuggestionResult>>();

  readonly use = output<string>();
  readonly skillAdded = output<string>();
  readonly allSkillsAdded = output<string[]>();
  readonly closed = output<void>();

  private readonly planUsageStore = inject(PlanUsageStore);
  private readonly destroyRef = inject(DestroyRef);
  private readonly injector = inject(Injector);
  private readonly document = inject(DOCUMENT);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  private readonly popover = viewChild.required(Popover);
  private readonly trigger =
    viewChild.required<ElementRef<HTMLButtonElement>>('trigger');
  private readonly panel = viewChild<ElementRef<HTMLElement>>('panel');
  private readonly blockedTooltip = viewChild(Tooltip);

  readonly id = nextId++;
  readonly panelId = `suggestion-panel-${this.id}`;
  readonly reasonId = `suggestion-reason-${this.id}`;

  readonly state = signal<SuggestionState>({ status: 'idle' });
  readonly isOpen = signal(false);
  readonly copiedIndex = signal<number | null>(null);

  readonly loading = computed(() => this.state().status === 'loading');
  readonly isAtLimit = computed(() => this.planUsageStore.isAtCvAssistLimit());
  readonly isBlocked = computed(() => this.disabled() || this.isAtLimit());
  readonly blockedReason = computed<string | null>(() => {
    if (this.isAtLimit()) return ASSIST_LIMIT_MESSAGE;
    return this.disabled() ? this.disabledReason() : null;
  });
  readonly result = computed<SuggestionResult | null>(() => {
    const state = this.state();
    return state.status === 'ready' ? state.result : null;
  });
  readonly errorReason = computed<SuggestionErrorReason | null>(() => {
    const state = this.state();
    return state.status === 'error' ? state.reason : null;
  });
  readonly statusMessage = computed(() => {
    const state = this.state();
    if (state.status === 'loading') return 'Generating suggestions…';
    if (this.copiedIndex() !== null) return 'Copied to clipboard';
    if (state.status !== 'ready') return '';
    const count =
      state.result.kind === 'variants'
        ? state.result.items.length
        : state.result.skills.length;
    return `${count} ${count === 1 ? 'suggestion' : 'suggestions'} ready`;
  });

  private subscription: Subscription | null = null;
  private copiedTimer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    this.destroyRef.onDestroy(() => {
      if (this.copiedTimer) clearTimeout(this.copiedTimer);
    });
  }

  open(event: Event): void {
    if (this.isBlocked() || this.loading()) return;
    this.popover().show(event, this.trigger().nativeElement);
    if (this.state().status !== 'ready') {
      this.request();
    }
  }

  request(): void {
    this.subscription?.unsubscribe();
    this.copiedIndex.set(null);
    this.state.set({ status: 'loading' });
    this.subscription = this.requestFn()()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (result) => {
          this.state.set({ status: 'ready', result });
          this.planUsageStore.reload();
          this.focusFirstAction();
        },
        error: (error: unknown) => this.handleError(error),
      });
  }

  useItem(item: SuggestionItem): void {
    this.use.emit(item.text);
    this.finish();
  }

  copy(index: number, text: string): void {
    if (!this.isBrowser) return;
    void navigator.clipboard?.writeText(text).then(() => {
      this.copiedIndex.set(index);
      if (this.copiedTimer) clearTimeout(this.copiedTimer);
      this.copiedTimer = setTimeout(
        () => this.copiedIndex.set(null),
        COPIED_RESET_MS,
      );
    });
  }

  dismiss(index: number): void {
    const result = this.result();
    if (result?.kind !== 'variants') return;
    const items = result.items.filter((_, i) => i !== index);
    this.copiedIndex.set(null);
    if (items.length === 0) {
      this.finish();
      return;
    }
    this.state.set({ status: 'ready', result: { kind: 'variants', items } });
    this.focusFirstAction();
  }

  addSkill(skill: string): void {
    const result = this.result();
    if (result?.kind !== 'skills') return;
    this.skillAdded.emit(skill);
    const skills = result.skills.filter((s) => s !== skill);
    if (skills.length === 0) {
      this.finish();
      return;
    }
    this.state.set({ status: 'ready', result: { kind: 'skills', skills } });
    this.focusFirstAction();
  }

  addAllSkills(): void {
    const result = this.result();
    if (result?.kind !== 'skills' || result.skills.length === 0) return;
    this.allSkillsAdded.emit(result.skills);
    this.finish();
  }

  reset(): void {
    this.subscription?.unsubscribe();
    this.subscription = null;
    this.copiedIndex.set(null);
    this.state.set({ status: 'idle' });
    this.popover().hide();
  }

  onShow(): void {
    this.isOpen.set(true);
  }

  onHide(): void {
    this.isOpen.set(false);
    this.copiedIndex.set(null);
    const active = this.document.activeElement;
    if (
      !active ||
      active === this.document.body ||
      this.panel()?.nativeElement.contains(active)
    ) {
      this.trigger().nativeElement.focus();
    }
    this.closed.emit();
  }

  showBlockedTooltip(): void {
    this.blockedTooltip()?.activate();
  }

  hideBlockedTooltip(): void {
    this.blockedTooltip()?.deactivate();
  }

  private finish(): void {
    this.state.set({ status: 'idle' });
    this.popover().hide();
  }

  private handleError(error: unknown): void {
    if (error instanceof HttpErrorResponse) {
      if (error.status === 429) {
        this.state.set({ status: 'error', reason: 'rate-limit' });
        return;
      }
      if (isQuotaError(error)) {
        this.planUsageStore.reload();
        this.finish();
        return;
      }
    }
    this.state.set({ status: 'error', reason: 'generic' });
  }

  private focusFirstAction(): void {
    afterNextRender(
      () => {
        if (!this.isOpen()) return;
        this.panel()
          ?.nativeElement.querySelector<HTMLElement>('button')
          ?.focus();
      },
      { injector: this.injector },
    );
  }
}
