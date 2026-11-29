import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
} from '@angular/core';
import {
  ringCircumference,
  ringDash,
  type CvHealthBand,
  type CvHealthIssue,
  type CvHealthReport,
  type CvHealthSection,
  type CvHealthSeverity,
} from '../../utils/cv-health';

const RING_RADIUS = 22;

const SECTION_GROUPS: readonly { section: CvHealthSection; label: string }[] = [
  { section: 'contact', label: 'Contact' },
  { section: 'summary', label: 'Summary' },
  { section: 'experience', label: 'Experience' },
  { section: 'education', label: 'Education' },
  { section: 'skills', label: 'Skills' },
  { section: 'format', label: 'Format' },
];

const BAND_LABELS: Record<CvHealthBand, string> = {
  'needs-work': 'Needs work',
  'good-start': 'Good start',
  strong: 'Strong',
};

const BAND_TEXT_CLASSES: Record<CvHealthBand, string> = {
  'needs-work': 'text-red-700',
  'good-start': 'text-amber-700',
  strong: 'text-emerald-700',
};

const BAND_STROKES: Record<CvHealthBand, string> = {
  'needs-work': 'var(--critical)',
  'good-start': 'var(--warning)',
  strong: 'var(--success)',
};

const SEVERITY_LABELS: Record<CvHealthSeverity, string> = {
  critical: 'Critical',
  warning: 'Warning',
  tip: 'Tip',
};

const SEVERITY_ICONS: Record<CvHealthSeverity, string> = {
  critical: 'pi-times-circle text-red-700',
  warning: 'pi-exclamation-triangle text-amber-700',
  tip: 'pi-lightbulb text-sky-700',
};

@Component({
  selector: 'app-cv-health-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './cv-health-panel.html',
  styleUrl: './cv-health-panel.css',
})
export class CvHealthPanel {
  readonly report = input.required<CvHealthReport>();
  readonly issueSelected = output<CvHealthIssue>();

  readonly ringRadius = RING_RADIUS;
  readonly ringCircumference = ringCircumference(RING_RADIUS);
  readonly severityLabels = SEVERITY_LABELS;
  readonly severityIcons = SEVERITY_ICONS;

  readonly ringDash = computed(() =>
    ringDash(this.report().score, RING_RADIUS),
  );
  readonly bandLabel = computed(() => BAND_LABELS[this.report().band]);
  readonly bandClass = computed(() => BAND_TEXT_CLASSES[this.report().band]);
  readonly ringStroke = computed(() => BAND_STROKES[this.report().band]);

  readonly groups = computed(() => {
    const issues = this.report().issues;
    return SECTION_GROUPS.map((group) => ({
      ...group,
      issues: issues.filter((issue) => issue.section === group.section),
    })).filter((group) => group.issues.length > 0);
  });

  selectIssue(issue: CvHealthIssue): void {
    this.issueSelected.emit(issue);
  }
}
