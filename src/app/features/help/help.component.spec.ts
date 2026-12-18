import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatSnackBar } from '@angular/material/snack-bar';
import { provideRouter } from '@angular/router';
import { LoadingService } from '@components/loading/loading.service';
import { AnalyticsService } from '@services/analytics.service';
import { HelpService } from '@services/help.service';
import {
  createMockAnalyticsService,
  createMockLoadingService,
  createMockSnackBar,
} from '@testing/test-helpers';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ARTICLES } from './articles/articles';
import { HelpComponent } from './help.component';

describe('HelpComponent', () => {
  let fixture: ComponentFixture<HelpComponent>;
  let el: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HelpComponent],
      providers: [
        provideRouter([]),
        { provide: HelpService, useValue: { submitIssue: vi.fn() } },
        { provide: LoadingService, useValue: createMockLoadingService() },
        { provide: MatSnackBar, useValue: createMockSnackBar() },
        { provide: AnalyticsService, useValue: createMockAnalyticsService() },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(HelpComponent);
    el = fixture.nativeElement;
    await fixture.whenStable();
    fixture.detectChanges();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  function query(testId: string): HTMLElement | null {
    return el.querySelector(`[data-testid="${testId}"]`);
  }

  // #outlet (the app's scroll container) outlives navigation, so coming back
  // from the bottom of a long topic would otherwise open the hub part-way down.
  it('opens at the top of the scroll container', async () => {
    const outlet = { scrollTop: 480 };
    vi.spyOn(document, 'getElementById').mockImplementation(
      (id) => (id === 'outlet' ? outlet : null) as HTMLElement | null
    );

    const hub = TestBed.createComponent(HelpComponent);
    await hub.whenStable();

    expect(outlet.scrollTop).toBe(0);
    hub.destroy();
  });

  it('titles the page Help', () => {
    const title = query('help-page-title');
    expect(title?.tagName).toBe('H1');
    expect(title?.textContent?.trim()).toBe('Help');
  });

  it('lists every topic in order, each linking to its page with its summary', () => {
    const topics = ARTICLES.filter((a) => a.kind === 'topic');
    const items = [
      ...el.querySelectorAll('[data-testid="help-topic-list"] li'),
    ];

    expect(items).toHaveLength(topics.length);
    topics.forEach((topic, i) => {
      const link = items[i]!.querySelector(
        `[data-testid="help-topic-link-${topic.slug}"]`
      );
      expect(link?.getAttribute('href')).toBe(`/help/${topic.slug}`);
      expect(link?.textContent?.trim()).toBe(topic.title);
      expect(items[i]!.textContent).toContain(topic.summary);
    });
  });

  // The topics come first: they start with Getting started (owner, 2026-12-18).
  it('lists the guides, with their summaries, after the topics', () => {
    const guides = ARTICLES.filter((a) => a.kind === 'guide');
    const items = [
      ...el.querySelectorAll('[data-testid="help-guide-list"] li'),
    ];

    expect(guides).toHaveLength(3);
    expect(items).toHaveLength(guides.length);
    guides.forEach((guide, i) => {
      const link = items[i]!.querySelector(
        `[data-testid="help-guide-link-${guide.slug}"]`
      );
      expect(link?.getAttribute('href')).toBe(`/guides/${guide.slug}`);
      expect(link?.textContent?.trim()).toBe(guide.title);
      expect(
        items[i]!.querySelector('.link-list-summary')?.textContent?.trim()
      ).toBe(guide.summary);
    });
    expect(
      query('help-topic-list')!.compareDocumentPosition(
        query('help-guides-heading')!
      ) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
  });

  it('shows the Report an Issue form after the guides', () => {
    const guideList = query('help-guide-list');
    const form = query('report-issue-form');

    expect(form).not.toBeNull();
    expect(
      guideList!.compareDocumentPosition(form!) &
        Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
  });
});
