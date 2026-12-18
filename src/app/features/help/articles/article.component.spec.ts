import { TestBed } from '@angular/core/testing';
import { MatSnackBar } from '@angular/material/snack-bar';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { LoadingService } from '@components/loading/loading.service';
import { AnalyticsService } from '@services/analytics.service';
import { HelpContentService } from '@services/help-content.service';
import { HelpService } from '@services/help.service';
import {
  createMockAnalyticsService,
  createMockLoadingService,
  createMockSnackBar,
} from '@testing/test-helpers';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ArticleComponent } from './article.component';
import { Article } from './article.model';
import { ARTICLES } from './articles';

const SETTLING_UP = ARTICLES.find((a) => a.slug === 'settling-up')!;
const TROUBLESHOOTING = ARTICLES.find((a) => a.slug === 'troubleshooting')!;

const WITH_MISSING_SECTION: Article = {
  kind: 'topic',
  slug: 'test-missing',
  title: 'Missing',
  summary: 's',
  description: 'd',
  blocks: [
    { type: 'helpSection', sectionId: 'no-such-section' },
    { type: 'helpSection', sectionId: 'history' },
  ],
};

// One block of each type a guide uses. Block indexes (the N in each
// article-*-N test id) are noted beside each block.
const ALL_BLOCKS: Article = {
  kind: 'guide',
  slug: 'test-all-blocks',
  title: 'All blocks',
  summary: 's',
  description: 'd',
  blocks: [
    { type: 'paragraph', text: [{ strong: 'Lead.' }, ' Rest of it.'] }, // 0
    { type: 'heading', text: 'A heading' }, // 1
    { type: 'list', items: ['One', 'Two'] }, // 2
    { type: 'list', ordered: true, items: ['First', 'Second', 'Third'] }, // 3
    {
      type: 'table', // 4
      caption: 'Who stayed',
      columns: [
        { label: 'Night', numeric: false },
        { label: 'Who', numeric: false },
        { label: 'Cost', numeric: true },
      ],
      rows: [
        { cells: ['1', 'Ana', '$100.00'] },
        { cells: ['Total', '', '$100.00'], total: true },
      ],
    },
    {
      type: 'image', // 5
      name: 'settle-up',
      width: 540,
      height: 744,
      alt: 'A',
      caption: 'C',
    },
    {
      type: 'callToAction', // 6
      text: 'T',
      label: 'Split a bill now',
      path: '/split',
    },
    {
      type: 'related', // 7
      topics: ['settling-up', 'no-such-topic', 'quick-split'],
      guides: [],
    },
  ],
};

async function open(article: Article, url = `/help/${article.slug}`) {
  TestBed.configureTestingModule({
    providers: [
      provideRouter([
        {
          path: `help/${article.slug}`,
          component: ArticleComponent,
          data: { article },
        },
      ]),
      // The Report an Issue form's dependencies (the troubleshooting topic).
      { provide: HelpService, useValue: { submitIssue: vi.fn() } },
      { provide: LoadingService, useValue: createMockLoadingService() },
      { provide: MatSnackBar, useValue: createMockSnackBar() },
      { provide: AnalyticsService, useValue: createMockAnalyticsService() },
    ],
  });
  const harness = await RouterTestingHarness.create();
  await harness.navigateByUrl(url);
  await harness.fixture.whenStable();
  harness.detectChanges();
  return harness.routeNativeElement as HTMLElement;
}

describe('ArticleComponent', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders the title in an h1', async () => {
    const el = await open(SETTLING_UP);

    const h1 = el.querySelector('h1');
    expect(h1?.textContent?.trim()).toBe('Settling up');
    expect(h1?.getAttribute('data-testid')).toBe('article-title');
  });

  it('renders the intro paragraph', async () => {
    const el = await open(SETTLING_UP);
    const intro = SETTLING_UP.blocks[0] as { text: string };

    expect(el.querySelector('[data-testid="article-paragraph-0"]')?.textContent?.trim()).toBe(
      intro.text
    );
  });

  it('renders each help section under an h2 with the section id', async () => {
    const el = await open(SETTLING_UP);
    const help = TestBed.inject(HelpContentService);

    const headings = [...el.querySelectorAll('h2')];
    expect(headings.map((h) => h.id)).toEqual([
      'summary',
      'history',
      'history-detail',
    ]);
    for (const id of ['summary', 'history', 'history-detail']) {
      const section = help.getHelpSection(id)!;
      const rendered = el.querySelector(`[data-testid="article-section-${id}"]`)!;
      expect(rendered.querySelector('h2')?.textContent?.trim()).toBe(section.title);
      expect(rendered.querySelectorAll('p')).toHaveLength(section.content.length);
    }
  });

  it('skips a helpSection block whose section does not exist', async () => {
    const el = await open(WITH_MISSING_SECTION);

    expect([...el.querySelectorAll('h2')].map((h) => h.id)).toEqual([
      'history',
    ]);
  });

  it('renders the report form for a reportIssue block, after the sections', async () => {
    const el = await open(TROUBLESHOOTING);

    const section = el.querySelector(
      '[data-testid="article-section-cant-verify-device"]'
    );
    const form = el.querySelector('[data-testid="report-issue-form"]');
    expect(section).not.toBeNull();
    expect(form).not.toBeNull();
    expect(
      section!.compareDocumentPosition(form!) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
  });

  it('renders no report form for an article without a reportIssue block', async () => {
    const el = await open(SETTLING_UP);

    expect(el.querySelector('[data-testid="report-issue-form"]')).toBeNull();
  });

  it('links back to the hub', async () => {
    const el = await open(SETTLING_UP);

    const back = el.querySelector('[data-testid="article-back-link"]');
    expect(back?.getAttribute('href')).toBe('/help');
    expect(back?.textContent?.trim()).toBe('All help topics');
  });

  describe('guide blocks', () => {
    const blockAt = (el: HTMLElement, testId: string): HTMLElement =>
      el.querySelector(`[data-testid="${testId}"]`) as HTMLElement;
    const text = (node: Element | null | undefined): string =>
      (node?.textContent ?? '').replace(/\s+/g, ' ').trim();

    it('renders a heading block as an h2', async () => {
      const el = await open(ALL_BLOCKS);

      const heading = blockAt(el, 'article-heading-1');
      expect(heading.tagName).toBe('H2');
      expect(text(heading)).toBe('A heading');
    });

    it("renders a paragraph's inline segments", async () => {
      const el = await open(ALL_BLOCKS);

      const paragraph = blockAt(el, 'article-paragraph-0');
      expect(paragraph.querySelector('strong')?.textContent).toBe('Lead.');
      expect(text(paragraph)).toBe('Lead. Rest of it.');
    });

    it('renders an ordered list as ol and an unordered one as ul', async () => {
      const el = await open(ALL_BLOCKS);

      const unordered = blockAt(el, 'article-list-2');
      const ordered = blockAt(el, 'article-list-3');
      expect(unordered.tagName).toBe('UL');
      expect([...unordered.querySelectorAll('li')].map(text)).toEqual([
        'One',
        'Two',
      ]);
      expect(ordered.tagName).toBe('OL');
      expect([...ordered.querySelectorAll('li')].map(text)).toEqual([
        'First',
        'Second',
        'Third',
      ]);
    });

    it('renders a table with its caption, column headers, row headers and total rows', async () => {
      const el = await open(ALL_BLOCKS);

      const table = blockAt(el, 'article-table-4').querySelector('table')!;
      expect(text(table.querySelector('caption'))).toBe('Who stayed');
      const headers = [...table.querySelectorAll('thead th[scope="col"]')];
      expect(headers.map(text)).toEqual(['Night', 'Who', 'Cost']);
      expect(headers.map((th) => th.classList.contains('numeric'))).toEqual([
        false,
        false,
        true,
      ]);
      const rows = [...table.querySelectorAll('tbody tr')];
      expect(rows.map((row) => [...row.children].map(text))).toEqual([
        ['1', 'Ana', '$100.00'],
        ['Total', '', '$100.00'],
      ]);
      for (const row of rows) {
        expect(row.firstElementChild?.matches('th[scope="row"]')).toBe(true);
      }
      expect(rows.map((row) => row.classList.contains('total'))).toEqual([
        false,
        true,
      ]);
      const [, who, cost] = [...rows[0]!.children];
      expect(cost?.classList.contains('numeric')).toBe(true);
      expect(who?.classList.contains('numeric')).toBe(false);
    });

    it('renders an image lazily at its stated size', async () => {
      const el = await open(ALL_BLOCKS);

      const figure = blockAt(el, 'article-image-5');
      const img = figure.querySelector('img')!;
      expect(img.getAttribute('src')).toMatch(
        /\/assets\/images\/feature-tour\/settle-up-desktop\.png$/
      );
      expect(img.getAttribute('width')).toBe('540');
      expect(img.getAttribute('height')).toBe('744');
      expect(img.getAttribute('loading')).toBe('lazy');
      expect(img.getAttribute('alt')).toBe('A');
      expect(text(figure.querySelector('figcaption'))).toBe('C');
    });

    it('renders a call to action linking to its route', async () => {
      const el = await open(ALL_BLOCKS);

      const cta = blockAt(el, 'article-cta');
      const link = cta.querySelector('[data-testid="article-cta-link"]');
      expect(text(cta.querySelector('p'))).toBe('T');
      expect(text(link)).toBe('Split a bill now');
      expect(link?.getAttribute('href')).toBe('/split');
    });

    it('links related topics by their titles and skips unknown slugs', async () => {
      const el = await open(ALL_BLOCKS);

      const related = blockAt(el, 'article-related');
      const links = [...related.querySelectorAll('a')];
      expect(links.map((a) => a.getAttribute('data-testid'))).toEqual([
        'article-related-link-settling-up',
        'article-related-link-quick-split',
      ]);
      expect(links.map((a) => a.getAttribute('href'))).toEqual([
        '/help/settling-up',
        '/help/quick-split',
      ]);
      expect([...related.querySelectorAll('p')].map(text)).toEqual([
        'Related help: Settling up · Quick split, no account needed',
      ]);
    });

    it('labels the back link for a guide', async () => {
      const el = await open(ALL_BLOCKS);

      expect(text(blockAt(el, 'article-back-link'))).toBe(
        'All guides and help topics'
      );
    });
  });

  // #outlet (the app's scroll container) outlives navigation, so it still
  // holds the previous page's position when an article opens.
  function scrolledOutlet(elements: Record<string, object> = {}) {
    const outlet = { scrollTop: 480 };
    vi.spyOn(document, 'getElementById').mockImplementation(
      (id) =>
        ((id === 'outlet' ? outlet : elements[id]) ?? null) as HTMLElement | null
    );
    return outlet;
  }

  it("scrolls the fragment's section into view", async () => {
    const scrollIntoView = vi.fn();
    const outlet = scrolledOutlet({ history: { scrollIntoView } });

    await open(SETTLING_UP, '/help/settling-up#history');

    expect(scrollIntoView).toHaveBeenCalledWith({ block: 'start' });
    expect(outlet.scrollTop).toBe(480);
  });

  it('opens at the top without a fragment', async () => {
    const outlet = scrolledOutlet();

    await open(SETTLING_UP);

    expect(outlet.scrollTop).toBe(0);
  });

  it('opens at the top when the fragment names no section on the page', async () => {
    const outlet = scrolledOutlet();

    await open(SETTLING_UP, '/help/settling-up#no-such-section');

    expect(outlet.scrollTop).toBe(0);
  });
});
