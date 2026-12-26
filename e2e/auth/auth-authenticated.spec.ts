import { expect, test } from '../fixtures';
import { AuthPage } from '../pages/auth.page';
import { AUTH } from '../seed/datasets/auth';
import { signInAs } from '../utils/session';

// The seeded auth user (member of "Auth – Home") signs in through the real
// login form. Nothing here mutates data; every test signs in on its own.
const user = AUTH.users.authUser;

test.describe('Authentication - Authenticated User Tests', { tag: '@auth' }, () => {
  test('should sign in and land on the authenticated shell', async ({ page }) => {
    await signInAs(page, user);

    await expect(page).not.toHaveURL(/\/auth\/login/);
    await expect(page.getByTestId('logout-button-desktop')).toBeVisible();
    await expect(page.getByTestId('nav-login-desktop')).toBeHidden();
  });

  test('should redirect authenticated users away from login page', async ({
    page,
  }) => {
    await signInAs(page, user);

    // loggedInGuard resolves asynchronously after auth initialises, so wait
    // for the redirect instead of reading the URL once.
    await page.goto('/auth/login');
    await expect(page).toHaveURL(/\/expenses$/);
    await expect(page.getByTestId('logout-button-desktop')).toBeVisible();
  });

  test('should redirect authenticated users away from register page', async ({
    page,
  }) => {
    await signInAs(page, user);

    await page.goto('/auth/register');
    await expect(page).toHaveURL(/\/expenses$/);
    await expect(page.getByTestId('logout-button-desktop')).toBeVisible();
  });

  // Opening any link in a new tab used to sign the first tab out and straight
  // back in ("Your session has expired", then a redirect to Expenses): each
  // page load moved the stored session out of localStorage and back, and the
  // other open tabs saw it disappear in between. Tabs of one context share
  // storage and its events, like a real browser's tabs.
  test('should stay signed in when the app opens in another tab', async ({
    page,
    context,
  }) => {
    await signInAs(page, user);
    await page.getByTestId('nav-help-desktop').click();
    await expect(page).toHaveURL(/\/help$/);
    await expect(page.getByTestId('help-guides-heading')).toBeVisible();

    // A snackbar shows for only a few seconds, so record every one that opens.
    await page.evaluate(() => {
      const seen: string[] = [];
      (window as unknown as { e2eSnackbars: string[] }).e2eSnackbars = seen;
      new MutationObserver(() => {
        const bars = document.querySelectorAll('[data-testid="snackbar"]');
        for (const el of bars) {
          const text = el.textContent?.trim() ?? '';
          if (text && !seen.includes(text)) seen.push(text);
        }
      }).observe(document.body, { childList: true, subtree: true });
    });

    const secondTab = await context.newPage();
    await secondTab.goto('/guides/split-restaurant-bill');
    await expect(secondTab.getByTestId('article-title')).toHaveText(
      'How to split a restaurant bill'
    );
    // Signed in: the second tab has finished starting its session.
    await expect(secondTab.getByTestId('logout-button-desktop')).toBeVisible();

    const snackbars = await page.evaluate(
      () => (window as unknown as { e2eSnackbars: string[] }).e2eSnackbars
    );
    expect(snackbars).not.toContainEqual(
      expect.stringContaining('session has expired')
    );
    await expect(page).toHaveURL(/\/help$/);
    await expect(page.getByTestId('logout-button-desktop')).toBeVisible();
  });

  test('should allow authenticated user to logout', async ({ page }) => {
    const authPage = new AuthPage(page);

    await signInAs(page, user);
    await authPage.logout();

    // Signed-out shell: login link back, logout button gone.
    await expect(page.getByTestId('nav-login-desktop')).toBeVisible();
    await expect(page.getByTestId('logout-button-desktop')).toBeHidden();
  });
});
