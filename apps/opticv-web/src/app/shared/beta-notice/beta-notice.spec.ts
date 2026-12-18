import { TestBed } from '@angular/core/testing';
import { BetaNotice } from './beta-notice';

describe('BetaNotice', () => {
  it('explains that CV Builder is in Beta', async () => {
    await TestBed.configureTestingModule({
      imports: [BetaNotice],
    }).compileComponents();
    const fixture = TestBed.createComponent(BetaNotice);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('[role="note"]')).not.toBeNull();
    expect(el.textContent).toContain('CV Builder is in Beta.');
  });
});
