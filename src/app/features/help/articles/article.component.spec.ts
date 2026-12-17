import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { HelpContentService } from '@services/help-content.service';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ArticleComponent } from './article.component';
import { Article } from './article.model';
import { ARTICLES } from './articles';

const SETTLING_UP = ARTICLES.find((a) => a.slug === 'settling-up')!;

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

  it('links back to the hub', async () => {
    const el = await open(SETTLING_UP);

    const back = el.querySelector('[data-testid="article-back-link"]');
    expect(back?.getAttribute('href')).toBe('/help');
    expect(back?.textContent?.trim()).toBe('All help topics');
  });

  it("scrolls the fragment's section into view", async () => {
    const scrollIntoView = vi.fn();
    const getElementById = vi
      .spyOn(document, 'getElementById')
      .mockImplementation((id) =>
        id === 'history' ? ({ scrollIntoView } as unknown as HTMLElement) : null
      );

    await open(SETTLING_UP, '/help/settling-up#history');

    expect(getElementById).toHaveBeenCalledWith('history');
    expect(scrollIntoView).toHaveBeenCalledWith({ block: 'start' });
  });

  it('does not scroll without a fragment', async () => {
    const getElementById = vi.spyOn(document, 'getElementById');

    await open(SETTLING_UP);

    expect(getElementById).not.toHaveBeenCalled();
  });
});
