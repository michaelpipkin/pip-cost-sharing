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

  it('hides the Guides heading while there are no guides', () => {
    expect(query('help-guides-heading')).toBeNull();
    expect(query('help-guide-list')).toBeNull();
  });

  it('shows the Report an Issue form after the topics', () => {
    const topicList = query('help-topic-list');
    const form = query('report-issue-form');

    expect(form).not.toBeNull();
    expect(
      topicList!.compareDocumentPosition(form!) &
        Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
  });
});
