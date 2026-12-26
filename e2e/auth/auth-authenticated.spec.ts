import type { Page } from '@playwright/test';
import { expect, test } from '../fixtures';
import { AuthPage } from '../pages/auth.page';
import { AUTH } from '../seed/datasets/auth';
import { signInAs } from '../utils/session';

// The seeded auth user (member of "Auth – Home") signs in through the real
// login form. Nothing here mutates data; every test signs in on its own.
// Signing out is local to the browser context, so it touches no other test.
const user = AUTH.users.authUser;

// A snackbar shows for only a few seconds, so the multi-tab tests record
// every one that opens in a tab, from this call on, and read the record.
async function recordSnackbars(page: Page): Promise<void> {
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
}

function recordedSnackbars(page: Page): Promise<string[]> {
  return page.evaluate(
    () => (window as unknown as { e2eSnackbars: string[] }).e2eSnackbars
  );
}

/** Opens `path` in a second tab of the context, signed in like the first. */
async function openSignedInTab(page: Page, path: string): Promise<Page> {
  const tab = await page.context().newPage();
  await tab.goto(path);
  // Signed in: the second tab has finished starting its session.
  await expect(tab.getByTestId('logout-button-desktop')).toBeVisible();
  return tab;
}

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
  }) => {
    await signInAs(page, user);
    await page.getByTestId('nav-help-desktop').click();
    await expect(page).toHaveURL(/\/help$/);
    await expect(page.getByTestId('help-guides-heading')).toBeVisible();
    await recordSnackbars(page);

    const secondTab = await openSignedInTab(
      page,
      '/guides/split-restaurant-bill'
    );
    await expect(secondTab.getByTestId('article-title')).toHaveText(
      'How to split a restaurant bill'
    );

    expect(await recordedSnackbars(page)).not.toContainEqual(
      expect.stringContaining('session has expired')
    );
    await expect(page).toHaveURL(/\/help$/);
    await expect(page.getByTestId('logout-button-desktop')).toBeVisible();
  });

  // Signing out in one tab signs out every tab. The others used to report
  // "Your session has expired" and go to login, as if the session had been
  // lost; they now say what happened, and leave only signed-in pages.
  test('should tell the other tabs when the user signs out', async ({
    page,
  }) => {
    await signInAs(page, user);
    await page.getByTestId('nav-help-desktop').click();
    await expect(page).toHaveURL(/\/help$/);
    await expect(page.getByTestId('help-guides-heading')).toBeVisible();
    await recordSnackbars(page);

    const secondTab = await openSignedInTab(page, '/help');
    await new AuthPage(secondTab).logout();

    await expect
      .poll(() => recordedSnackbars(page))
      .toContainEqual(expect.stringContaining('You signed out in another tab'));
    expect(await recordedSnackbars(page)).not.toContainEqual(
      expect.stringContaining('session has expired')
    );
    // Help needs no sign-in, so the tab stays on it, signed out.
    await expect(page).toHaveURL(/\/help$/);
    await expect(page.getByTestId('nav-login-desktop')).toBeVisible();
  });

  test('should send another tab on a signed-in page home when the user signs out', async ({
    page,
  }) => {
    await signInAs(page, user);
    await expect(page).toHaveURL(/\/expenses$/);
    await recordSnackbars(page);

    const secondTab = await openSignedInTab(page, '/help');
    await new AuthPage(secondTab).logout();

    await expect
      .poll(() => recordedSnackbars(page))
      .toContainEqual(expect.stringContaining('You signed out in another tab'));
    // Home, like the tab that signed out (not login: nobody asked to sign in).
    await expect(page).toHaveURL(/^http:\/\/[^/]+\/$/);
    await expect(page.getByTestId('nav-login-desktop')).toBeVisible();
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
