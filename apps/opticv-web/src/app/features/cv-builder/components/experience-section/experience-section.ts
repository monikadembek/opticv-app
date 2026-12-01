import {
  ChangeDetectionStrategy,
  Component,
  inject,
  input,
  model,
  signal,
  viewChildren,
} from '@angular/core';
import { map, type Observable } from 'rxjs';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { CheckboxModule } from 'primeng/checkbox';
import type { CvExperienceItem } from '@opticv/datatypes';
import { CvAssistApiService } from '../../../../core/services/cv-assist-api.service';
import { buildBulletRequest, canImproveBullet } from '../../utils/cv-assist';
import { SuggestionPopover } from '../suggestion-popover/suggestion-popover';
import type { SuggestionResult } from '../suggestion-popover/suggestion-popover.types';
import {
  bulletFieldId,
  bulletHintId,
  type BulletBadge,
  type BulletHint,
} from '../../utils/cv-health';

const BADGE_LABELS: Record<BulletBadge, string> = {
  'no-metric': 'No metric',
  'weak-opening': 'Weak opening',
  'too-short': 'Too short',
  'too-long': 'Too long',
};

const EMPTY_EXPERIENCE_ITEM: CvExperienceItem = {
  title: null,
  company: null,
  location: null,
  startDate: null,
  endDate: null,
  current: false,
  bullets: [],
};

@Component({
  selector: 'app-experience-section',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FormsModule,
    ButtonModule,
    InputTextModule,
    CheckboxModule,
    SuggestionPopover,
  ],
  templateUrl: './experience-section.html',
  styleUrl: './experience-section.css',
})
export class ExperienceSection {
  readonly items = model.required<CvExperienceItem[]>();
  readonly bulletHints = input<Record<string, BulletHint>>({});

  private readonly cvAssistApi = inject(CvAssistApiService);
  private readonly popovers = viewChildren(SuggestionPopover);
  private readonly bulletRequestFns = new Map<
    string,
    () => Observable<SuggestionResult>
  >();

  readonly badgeLabels = BADGE_LABELS;
  readonly bulletUndo = signal<Record<string, string>>({});
  readonly canImproveBullet = canImproveBullet;

  bulletId(index: number, bulletIndex: number): string {
    return bulletFieldId(index, bulletIndex);
  }

  hintId(index: number, bulletIndex: number): string {
    return bulletHintId(index, bulletIndex);
  }

  hintFor(index: number, bulletIndex: number): BulletHint | null {
    return this.bulletHints()[bulletFieldId(index, bulletIndex)] ?? null;
  }

  assistLabel(index: number, bulletIndex: number): string {
    return this.hintFor(index, bulletIndex)?.badges.includes('no-metric')
      ? 'Add impact'
      : 'Improve';
  }

  assistAriaLabel(
    item: CvExperienceItem,
    index: number,
    bulletIndex: number,
  ): string {
    // The accessible name starts with the visible label (WCAG 2.5.3 Label in Name).
    const role = item.title?.trim() || `experience ${index + 1}`;
    const target = `bullet point ${bulletIndex + 1} of ${role}`;
    return this.assistLabel(index, bulletIndex) === 'Add impact'
      ? `Add impact to ${target}`
      : `Improve ${target}`;
  }

  hasUndo(index: number, bulletIndex: number): boolean {
    return bulletFieldId(index, bulletIndex) in this.bulletUndo();
  }

  /** Memoized so the popover's `requestFn` input keeps a stable reference. */
  bulletRequestFn(
    index: number,
    bulletIndex: number,
  ): () => Observable<SuggestionResult> {
    const key = bulletFieldId(index, bulletIndex);
    let fn = this.bulletRequestFns.get(key);
    if (!fn) {
      fn = () =>
        this.cvAssistApi
          .assist(
            'bullet',
            buildBulletRequest(this.items()[index], bulletIndex),
          )
          .pipe(
            map(
              ({ variants }): SuggestionResult => ({
                kind: 'variants',
                items: variants.map((variant) => ({
                  text: variant.text,
                  label: null,
                  hasPlaceholder: variant.hasPlaceholder,
                })),
              }),
            ),
          );
      this.bulletRequestFns.set(key, fn);
    }
    return fn;
  }

  applyBulletSuggestion(
    index: number,
    bulletIndex: number,
    text: string,
  ): void {
    const previous = this.items()[index]?.bullets?.[bulletIndex] ?? '';
    const key = bulletFieldId(index, bulletIndex);
    this.bulletUndo.update((undo) => ({ ...undo, [key]: previous }));
    this.setBullet(index, bulletIndex, text);
  }

  undoBullet(index: number, bulletIndex: number): void {
    const key = bulletFieldId(index, bulletIndex);
    const previous = this.bulletUndo()[key];
    if (previous === undefined) return;
    this.clearBulletUndo(key);
    this.setBullet(index, bulletIndex, previous);
  }

  addItem(): void {
    this.items.update((list) => [...list, { ...EMPTY_EXPERIENCE_ITEM }]);
  }

  removeItem(index: number): void {
    this.resetAssist();
    this.items.update((list) => list.filter((_, i) => i !== index));
  }

  updateField(
    index: number,
    field: keyof Omit<CvExperienceItem, 'bullets'>,
    value: string | boolean,
  ): void {
    this.items.update((list) =>
      list.map((item, i) => (i === index ? { ...item, [field]: value } : item)),
    );
  }

  addBullet(index: number): void {
    this.items.update((list) =>
      list.map((item, i) =>
        i === index
          ? { ...item, bullets: [...(item.bullets ?? []), ''] }
          : item,
      ),
    );
  }

  updateBullet(index: number, bulletIndex: number, value: string): void {
    this.clearBulletUndo(bulletFieldId(index, bulletIndex));
    this.setBullet(index, bulletIndex, value);
  }

  removeBullet(index: number, bulletIndex: number): void {
    this.resetAssist();
    this.items.update((list) =>
      list.map((item, i) =>
        i === index
          ? {
              ...item,
              bullets: (item.bullets ?? []).filter(
                (_, bi) => bi !== bulletIndex,
              ),
            }
          : item,
      ),
    );
  }

  private setBullet(index: number, bulletIndex: number, value: string): void {
    this.items.update((list) =>
      list.map((item, i) =>
        i === index
          ? {
              ...item,
              bullets: (item.bullets ?? []).map((b, bi) =>
                bi === bulletIndex ? value : b,
              ),
            }
          : item,
      ),
    );
  }

  private clearBulletUndo(key: string): void {
    if (!(key in this.bulletUndo())) return;
    this.bulletUndo.update((undo) => {
      const next = { ...undo };
      delete next[key];
      return next;
    });
  }

  /** Bullet indexes shift on removal, so pending assist state is discarded. */
  private resetAssist(): void {
    for (const popover of this.popovers()) {
      popover.reset();
    }
    this.bulletUndo.set({});
  }
}
