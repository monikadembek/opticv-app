import { ChangeDetectionStrategy, Component } from '@angular/core';
import { BadgeModule } from 'primeng/badge';

/** Informational banner explaining that the CV Builder is in Beta. */
@Component({
  selector: 'app-beta-notice',
  imports: [BadgeModule],
  template: `
    <div
      role="note"
      aria-label="CV Builder beta notice"
      class="flex items-start gap-3 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-surface-700"
    >
      <p-badge value="BETA" severity="danger" class="mt-0.5 shrink-0" />
      <p class="m-0">
        <strong>CV Builder is in Beta.</strong>
        We're still improving it and your feedback helps us make it better.
      </p>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BetaNotice {}
