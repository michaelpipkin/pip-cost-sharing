import { expect, test } from '../fixtures';
import { MembersPage } from '../pages/members.page';
import { SplitPage } from '../pages/split.page';
import { TourCard } from '../pages/tour';
import { TOURS } from '../seed/datasets/tours';
import { textBlocksOffEdge } from '../utils/layout';
import { signInAs } from '../utils/session';

// Help topic pages (src/app/features/help/articles) and the Help page that
// links to them. The help pages are public: these tests read no seeded data,
// except the list-screen dialog test, which signs in as tours-user read-only,
// the way e2e/tours/tours.spec.ts does (it opens a tour and changes nothing).
// The Report an Issue form is only looked at here, never submitted: each
// submission counts against submitIssue's daily limit (see help.spec.ts).
test.use({ reducedMotion: 'reduce' });

test.describe('Help topics', { tag: ['@help'] }, () => {
  test('should open a topic from the hub', async ({ page }) => {
    await page.goto('/help');
    await expect(page.getByTestId('help-page-title')).toHaveText('Help');

    await page.getByTestId('help-topic-link-settling-up').click();

    await expect(page).toHaveURL(/\/help\/settling-up$/);
    await expect(page.getByTestId('article-title')).toHaveText('Settling up');
    await expect(page).toHaveTitle('PipSplit | Settling up');
    for (const id of ['summary', 'history', 'history-detail']) {
      await expect(page.getByTestId(`article-section-${id}`)).toBeVisible();
    }
  });

  test('should show the right topic after going back and choosing another', async ({
    page,
  }) => {
    await page.goto('/help');
    await page.getByTestId('help-topic-link-settling-up').click();
    await expect(page.getByTestId('article-title')).toHaveText('Settling up');

    await page.goBack();
    await expect(page.getByTestId('help-page-title')).toBeVisible();
    await page.getByTestId('help-topic-link-recurring-expenses').click();

    await expect(page.getByTestId('article-title')).toHaveText(
      'Recurring expenses'
    );
    await expect(
      page.getByTestId('article-section-memorized-expenses')
    ).toBeVisible();
    await expect(page.getByTestId('article-section-history')).toHaveCount(0);
  });

  test('should scroll a deep link to its section', async ({ page }) => {
    // The address a shared link carries: Firebase Hosting serves the topic
    // at its trailing-slash URL.
    await page.goto('/help/settling-up/#history');

    await expect(page.getByTestId('article-title')).toHaveText('Settling up');
    await expect(page.locator('h2#history')).toBeInViewport();
  });

  // The hub's section headings line up with their lists, as headings do on
  // the guides and topics (owner, 2026-12-18).
  test('should line up the hub headings with their lists', async ({ page }) => {
    for (const viewport of [
      { width: 1280, height: 900 },
      { width: 390, height: 844 },
    ]) {
      await page.setViewportSize(viewport);
      await page.goto('/help');
      await expect(page.getByTestId('help-guide-list')).toBeVisible();

      expect(
        await textBlocksOffEdge(page.getByTestId('help-container')),
        `${viewport.width}px`
      ).toEqual([]);
    }
  });

  // The app scrolls inside #outlet (main-content), which keeps its position
  // across navigation. On a phone the hub and a topic are both taller than
  // the screen, so each must reset it.
  test('should open each help page at its top on a phone', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const outlet = page.getByTestId('main-content');
    const scrollTop = () => outlet.evaluate((el) => el.scrollTop);
    const scrollToBottom = async () => {
      await outlet.evaluate((el) => el.scrollTo({ top: el.scrollHeight }));
      // The page is taller than the screen, so this test can tell.
      await expect.poll(scrollTop).toBeGreaterThan(0);
    };

    await page.goto('/help');
    await expect(page.getByTestId('help-page-title')).toBeVisible();
    await scrollToBottom();
    await page.getByTestId('help-topic-link-troubleshooting').click();

    await expect(page.getByTestId('article-title')).toHaveText('Troubleshooting');
    await expect(page.getByTestId('article-title')).toBeInViewport({ ratio: 1 });
    await expect.poll(scrollTop).toBe(0);

    await scrollToBottom();
    await page.getByTestId('article-back-link').click();

    await expect(page.getByTestId('help-page-title')).toBeInViewport({
      ratio: 1,
    });
    await expect.poll(scrollTop).toBe(0);
  });

  test('should show the report form on the troubleshooting topic', async ({
    page,
  }) => {
    await page.goto('/help/troubleshooting/');

    const section = page.getByTestId('article-section-cant-verify-device');
    const form = page.getByTestId('report-issue-form');
    await expect(section).toBeVisible();
    await expect(form).toBeVisible();
    // "Use the Report an Issue form below": the form follows the section.
    const sectionBox = await section.boundingBox();
    const formBox = await form.boundingBox();
    expect(formBox!.y).toBeGreaterThan(sectionBox!.y + sectionBox!.height - 1);
  });

  test(
    "should open the topic from a list screen's full help",
    { tag: ['@members'] },
    async ({ page }) => {
      const members = new MembersPage(page);
      const tour = new TourCard(page);

      await signInAs(page, TOURS.user);
      await members.goto();
      await tour.start(members.helpButton);
      await tour.walkToEnd();
      await tour.fullHelpButton.click();
      await expect(page.getByTestId('help-dialog-title')).toHaveText(
        'Members Help'
      );

      await page.getByTestId('help-dialog-topic-link').click();

      await expect(page).toHaveURL(/\/help\/getting-started#members$/);
      await expect(page.locator('mat-dialog-container')).toHaveCount(0);
      await expect(tour.title).toBeHidden();
      await expect(page.locator('h2#members')).toBeInViewport();
    }
  );

  test(
    "should not link a form screen's full help to the topic page",
    { tag: ['@split'] },
    async ({ page }) => {
      const tour = new TourCard(page);

      await new SplitPage(page).gotoSplit();
      await tour.start(page.getByTestId('split-help-button'));
      await tour.walkToEnd();
      await tour.fullHelpButton.click();

      await expect(page.getByTestId('help-dialog-title')).toBeVisible();
      await expect(page.getByTestId('help-dialog-topic-link')).toHaveCount(0);
    }
  );
});
