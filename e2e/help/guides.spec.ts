import { expect, test } from '../fixtures';
import { textBlocksOffEdge } from '../utils/layout';

// The scenario guides (/guides/<slug>/, src/app/features/help/articles/guides)
// and the Help page that lists them. Guides are public pages: these tests
// read no seeded data and sign nobody in.
test.use({ reducedMotion: 'reduce' });

const GUIDES = [
  { slug: 'split-bills-with-roommates', images: 2 },
  { slug: 'split-group-trip-costs', images: 1 },
  { slug: 'split-restaurant-bill', images: 2 },
];

test.describe('Guides', { tag: ['@help'] }, () => {
  test('should open a guide from the hub and follow its call to action', async ({
    page,
  }) => {
    await page.goto('/help');
    await expect(page.getByTestId('help-guides-heading')).toBeVisible();
    await expect(
      page.getByTestId('help-guide-list').getByRole('link')
    ).toHaveText([
      'How to split household bills with roommates or a partner',
      'How to split costs on a group trip',
      'How to split a restaurant bill',
    ]);

    await page.getByTestId('help-guide-link-split-restaurant-bill').click();

    await expect(page).toHaveURL(/\/guides\/split-restaurant-bill$/);
    await expect(page.getByTestId('article-title')).toHaveText(
      'How to split a restaurant bill'
    );
    await expect(page).toHaveTitle('PipSplit | How to split a restaurant bill');
    await expect(
      page.getByRole('table', { name: 'What each person pays' })
    ).toBeVisible();

    await page.getByTestId('article-cta-link').click();

    await expect(page).toHaveURL(/\/split$/);
    await expect(page).toHaveTitle(/PipSplit.*Split Expense/);
  });

  test('should load every screenshot at its stated size', async ({ page }) => {
    for (const guide of GUIDES) {
      await page.goto(`/guides/${guide.slug}/`);
      const images = page.getByTestId('article').locator('img');
      await expect(images).toHaveCount(guide.images);

      for (const image of await images.all()) {
        // The screenshots load lazily, so bring each into view first.
        await image.scrollIntoViewIfNeeded();
        const width = Number(await image.getAttribute('width'));
        const height = Number(await image.getAttribute('height'));
        await expect
          .poll(() =>
            image.evaluate((img: HTMLImageElement) => [
              img.naturalWidth,
              img.naturalHeight,
            ])
          )
          .toEqual([width, height]);
      }
    }
  });

  // The app's data tables drop cell borders with an !important rule; a
  // guide's example tables keep a rule under every row, across all columns.
  test('should rule every table row across all its columns', async ({
    page,
  }) => {
    for (const guide of GUIDES) {
      await page.goto(`/guides/${guide.slug}/`);
      const cells = page
        .getByTestId('article')
        .locator('table tbody tr > *');
      await expect(cells.first()).toBeVisible();

      const widths = await cells.evaluateAll((els) =>
        els.map((el) => getComputedStyle(el).borderBottomWidth)
      );
      expect(widths.length, guide.slug).toBeGreaterThan(0);
      expect(new Set(widths), guide.slug).toEqual(new Set(['1px']));
    }
  });

  // Headings, lists and the related links line up with the paragraphs, as
  // on the topic pages (owner, 2026-12-18). On its own, a short block
  // shrinks to its text and the page's .container centres it.
  test('should line up headings, lists and paragraphs on one left edge', async ({
    page,
  }) => {
    for (const viewport of [
      { width: 1280, height: 900 },
      { width: 390, height: 844 },
    ]) {
      await page.setViewportSize(viewport);
      for (const guide of GUIDES) {
        await page.goto(`/guides/${guide.slug}/`);
        const article = page.getByTestId('article');
        await expect(article.locator(':scope > h2').first()).toBeVisible();

        expect(
          await textBlocksOffEdge(article),
          `${guide.slug} at ${viewport.width}px`
        ).toEqual([]);
      }
    }
  });

  test("should go from a guide's related links to the help topic", async ({
    page,
  }) => {
    await page.goto('/guides/split-group-trip-costs/');

    await page.getByTestId('article-related-link-vacation-rentals').click();

    await expect(page.getByTestId('article-title')).toHaveText(
      'Vacation rentals'
    );
    await expect(page).toHaveURL(/\/help\/vacation-rentals$/);
  });

  // The trip guide's whole-trip table has six columns: on a phone it must
  // scroll inside its own wrapper, not make the page scroll sideways.
  test('should keep wide tables inside the page on a phone', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/guides/split-group-trip-costs/');
    await expect(page.getByTestId('article-title')).toBeVisible();

    const outlet = page.getByTestId('main-content');
    const [scrollWidth, clientWidth] = await outlet.evaluate((el) => [
      el.scrollWidth,
      el.clientWidth,
    ]);
    expect(scrollWidth).toBeLessThanOrEqual(clientWidth);
    const [docScrollWidth, innerWidth] = await page.evaluate(() => [
      document.documentElement.scrollWidth,
      window.innerWidth,
    ]);
    expect(docScrollWidth).toBeLessThanOrEqual(innerWidth);
  });
});
