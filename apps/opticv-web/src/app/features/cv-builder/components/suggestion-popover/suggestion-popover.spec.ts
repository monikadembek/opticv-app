import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { Subject, of, throwError } from 'rxjs';
import { PlanUsageStore } from '../../../../core/stores/plan-usage.store';
import { ASSIST_LIMIT_MESSAGE, SuggestionPopover } from './suggestion-popover';
import type {
  SuggestionItem,
  SuggestionResult,
} from './suggestion-popover.types';

const ITEMS: SuggestionItem[] = [
  { text: 'Cut load time by [X%]', label: 'Impact', hasPlaceholder: true },
  { text: 'Rebuilt checkout', label: null, hasPlaceholder: false },
];

const VARIANTS: SuggestionResult = { kind: 'variants', items: ITEMS };

const SKILLS: SuggestionResult = { kind: 'skills', skills: ['Docker', 'Go'] };

describe('SuggestionPopover', () => {
  let fixture: ComponentFixture<SuggestionPopover>;
  let component: SuggestionPopover;
  let isAtCvAssistLimit: ReturnType<typeof signal<boolean>>;
  let reload: ReturnType<typeof vi.fn>;
  let requestFn: ReturnType<typeof vi.fn>;

  const clickEvent = () => new MouseEvent('click');
  const body = () => document.body;
  const trigger = () =>
    fixture.nativeElement.querySelector('.assist-trigger') as HTMLButtonElement;

  function setup(result: SuggestionResult | HttpErrorResponse = VARIANTS) {
    requestFn = vi.fn(() =>
      result instanceof HttpErrorResponse
        ? throwError(() => result)
        : of(result),
    );
    fixture.componentRef.setInput('requestFn', requestFn);
    fixture.detectChanges();
  }

  beforeEach(async () => {
    isAtCvAssistLimit = signal(false);
    reload = vi.fn();

    await TestBed.configureTestingModule({
      imports: [SuggestionPopover],
      providers: [
        { provide: PlanUsageStore, useValue: { isAtCvAssistLimit, reload } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(SuggestionPopover);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('label', 'Improve');
    fixture.componentRef.setInput('ariaLabel', 'Improve bullet point 1');
  });

  afterEach(() => {
    component.reset();
    fixture.destroy();
  });

  it('renders the trigger with its label and aria attributes', () => {
    setup();
    expect(trigger().textContent).toContain('Improve');
    expect(trigger().getAttribute('aria-label')).toBe('Improve bullet point 1');
    expect(trigger().getAttribute('aria-haspopup')).toBe('dialog');
    expect(trigger().getAttribute('aria-expanded')).toBe('false');
  });

  it('requests suggestions on open and reloads usage on success', () => {
    setup();
    component.open(clickEvent());
    fixture.detectChanges();

    expect(requestFn).toHaveBeenCalledOnce();
    expect(component.state()).toEqual({ status: 'ready', result: VARIANTS });
    expect(reload).toHaveBeenCalledOnce();
    expect(component.statusMessage()).toBe('2 suggestions ready');
  });

  it('shows the loading state with a live region while the request is pending', () => {
    const pending = new Subject<SuggestionResult>();
    requestFn = vi.fn(() => pending.asObservable());
    fixture.componentRef.setInput('requestFn', requestFn);
    fixture.detectChanges();

    component.open(clickEvent());
    fixture.detectChanges();

    expect(component.loading()).toBe(true);
    expect(component.statusMessage()).toBe('Generating suggestions…');
    expect(trigger().disabled).toBe(true);
    expect(trigger().getAttribute('aria-busy')).toBe('true');
  });

  it('renders variants with angle labels and the placeholder marker', async () => {
    setup();
    component.open(clickEvent());
    fixture.detectChanges();
    await fixture.whenStable();

    expect(body().textContent).toContain('Cut load time by [X%]');
    expect(body().textContent).toContain('Impact');
    expect(body().textContent).toContain('Fill in the placeholder');
  });

  it('emits use with the variant text and resets to idle', () => {
    setup();
    const used = vi.fn();
    component.use.subscribe(used);
    component.open(clickEvent());

    component.useItem(ITEMS[1]);

    expect(used).toHaveBeenCalledWith('Rebuilt checkout');
    expect(component.state()).toEqual({ status: 'idle' });
  });

  it('copies a variant and shows the copied state', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    const original = Object.getOwnPropertyDescriptor(navigator, 'clipboard');
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
      writable: true,
    });
    onTestFinished(() => {
      if (original) {
        Object.defineProperty(navigator, 'clipboard', original);
      } else {
        delete (navigator as { clipboard?: unknown }).clipboard;
      }
    });
    setup();
    component.open(clickEvent());

    component.copy(0, 'Cut load time by [X%]');
    await Promise.resolve();

    expect(writeText).toHaveBeenCalledWith('Cut load time by [X%]');
    expect(component.copiedIndex()).toBe(0);
    expect(component.statusMessage()).toBe('Copied to clipboard');
  });

  it('dismisses variants and closes after the last one', () => {
    setup();
    component.open(clickEvent());

    component.dismiss(0);
    expect(component.result()).toEqual({
      kind: 'variants',
      items: [ITEMS[1]],
    });

    component.dismiss(0);
    expect(component.state()).toEqual({ status: 'idle' });
  });

  it('emits skillAdded and removes the chip', () => {
    setup(SKILLS);
    const added = vi.fn();
    component.skillAdded.subscribe(added);
    component.open(clickEvent());

    component.addSkill('Docker');

    expect(added).toHaveBeenCalledWith('Docker');
    expect(component.result()).toEqual({ kind: 'skills', skills: ['Go'] });
  });

  it('emits all remaining skills on add all and closes', () => {
    setup(SKILLS);
    const addedAll = vi.fn();
    component.allSkillsAdded.subscribe(addedAll);
    component.open(clickEvent());

    component.addAllSkills();

    expect(addedAll).toHaveBeenCalledWith(['Docker', 'Go']);
    expect(component.state()).toEqual({ status: 'idle' });
  });

  it('shows the empty skills message', async () => {
    setup({ kind: 'skills', skills: [] });
    component.open(clickEvent());
    fixture.detectChanges();
    await fixture.whenStable();

    expect(body().textContent).toContain(
      'No new skills to suggest — your list looks complete',
    );
  });

  it('shows a generic error and retries with a new request', async () => {
    setup(new HttpErrorResponse({ status: 502 }));
    component.open(clickEvent());
    fixture.detectChanges();
    await fixture.whenStable();

    expect(component.state()).toEqual({ status: 'error', reason: 'generic' });
    expect(body().textContent).toContain(
      "Couldn't generate suggestions. Your credit was not used.",
    );

    component.request();
    expect(requestFn).toHaveBeenCalledTimes(2);
  });

  it('shows the rate-limit message on 429', () => {
    setup(new HttpErrorResponse({ status: 429 }));
    component.open(clickEvent());

    expect(component.state()).toEqual({
      status: 'error',
      reason: 'rate-limit',
    });
  });

  it('closes and reloads usage on a quota error', () => {
    setup(
      new HttpErrorResponse({
        status: 403,
        error: { code: 'QUOTA_EXCEEDED', feature: 'CV_ASSIST' },
      }),
    );
    component.open(clickEvent());

    expect(component.state()).toEqual({ status: 'idle' });
    expect(reload).toHaveBeenCalledOnce();
  });

  it('is disabled with the given reason', () => {
    setup();
    fixture.componentRef.setInput('disabled', true);
    fixture.componentRef.setInput('disabledReason', 'Write a few words first');
    fixture.detectChanges();

    expect(trigger().disabled).toBe(true);
    expect(component.blockedReason()).toBe('Write a few words first');
    expect(fixture.nativeElement.textContent).toContain(
      'Write a few words first',
    );

    component.open(clickEvent());
    expect(requestFn).not.toHaveBeenCalled();
  });

  it('is disabled with the limit message at the CV_ASSIST limit', () => {
    setup();
    isAtCvAssistLimit.set(true);
    fixture.detectChanges();

    expect(trigger().disabled).toBe(true);
    expect(component.blockedReason()).toBe(ASSIST_LIMIT_MESSAGE);
  });

  it('reopens cached results without a new request', () => {
    setup();
    component.open(clickEvent());
    component.onHide();

    component.open(clickEvent());

    expect(requestFn).toHaveBeenCalledOnce();
    expect(component.state().status).toBe('ready');
  });

  it('reset clears the state', () => {
    setup();
    component.open(clickEvent());

    component.reset();

    expect(component.state()).toEqual({ status: 'idle' });
  });

  it('emits closed when the popover hides', () => {
    setup();
    const closed = vi.fn();
    component.closed.subscribe(closed);

    component.onHide();

    expect(closed).toHaveBeenCalledOnce();
  });
});
