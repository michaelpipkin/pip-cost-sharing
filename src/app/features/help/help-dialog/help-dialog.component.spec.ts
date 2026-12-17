import { ComponentFixture, TestBed } from '@angular/core/testing';
import {
  MAT_DIALOG_DATA,
  MatDialogClose,
  MatDialogRef,
} from '@angular/material/dialog';
import { By } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { HelpDialogComponent, HelpDialogData } from './help-dialog.component';

describe('HelpDialogComponent', () => {
  let fixture: ComponentFixture<HelpDialogComponent>;

  async function mount(data: HelpDialogData): Promise<HTMLElement> {
    await TestBed.configureTestingModule({
      imports: [HelpDialogComponent],
      providers: [
        provideRouter([]),
        { provide: MAT_DIALOG_DATA, useValue: data },
        { provide: MatDialogRef, useValue: { close: vi.fn() } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(HelpDialogComponent);
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture.nativeElement;
  }

  const topicLink = (el: HTMLElement) =>
    el.querySelector('[data-testid="help-dialog-topic-link"]');

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("shows the section's title and paragraphs", async () => {
    const el = await mount({ sectionId: 'history' });

    expect(
      el.querySelector('[data-testid="help-dialog-title"]')?.textContent?.trim()
    ).toBe('History Help');
    expect(
      el.querySelector('[data-testid="help-paragraph-0"]')
    ).not.toBeNull();
  });

  it('shows no topic link by default', async () => {
    const el = await mount({ sectionId: 'history' });

    expect(topicLink(el)).toBeNull();
  });

  it('links to the section on its topic page when showTopicLink is set', async () => {
    const el = await mount({ sectionId: 'history', showTopicLink: true });

    const link = topicLink(el);
    expect(link?.getAttribute('href')).toBe('/help/settling-up#history');
    expect(link?.textContent?.trim()).toBe('Open this topic on the Help page');
  });

  it('shows no topic link when the section has no topic', async () => {
    const el = await mount({ sectionId: 'no-such-section', showTopicLink: true });

    expect(topicLink(el)).toBeNull();
  });

  it('closes the dialog when the topic link is followed', async () => {
    await mount({ sectionId: 'history', showTopicLink: true });

    const close = fixture.debugElement
      .query(By.css('[data-testid="help-dialog-topic-link"]'))
      .injector.get(MatDialogClose, null);
    expect(close).not.toBeNull();
  });
});
