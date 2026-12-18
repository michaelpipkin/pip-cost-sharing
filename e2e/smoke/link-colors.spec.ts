import { expect, test } from '../fixtures';

// Links are the nav bar's primary green in both themes (the base `a` rule in
// src/styles.scss), except on the green bars, whose links keep the bar's
// own text colour. Chromium's getComputedStyle always reports a link's
// unvisited colour, so these assertions read the unvisited state; the rule
// has no :link or :visited qualifier, so a visited link gets the same green.
// Public pages only: no seeded data is read.
const THEMES = [
  { theme: 'light', primary: 'rgb(16, 82, 8)' }, // #105208, primary tone 30
  { theme: 'dark', primary: 'rgb(120, 188, 103)' }, // #78bc67, primary tone 70
] as const;

test.describe('Link colours', { tag: '@shell' }, () => {
  for (const { theme, primary } of THEMES) {
    test(`should show links in the nav bar's green in the ${theme} theme`, async ({
      page,
    }) => {
      await page.addInitScript((mode) => {
        localStorage.setItem('app-theme-preference', mode);
      }, theme);
      await page.goto('/help');

      await expect(page.getByTestId('main-toolbar')).toHaveCSS(
        'background-color',
        primary
      );
      await expect(
        page.getByTestId('help-topic-link-settling-up')
      ).toHaveCSS('color', primary);

      // A footer link sits on a coloured bar: it keeps the bar's text colour.
      const footer = page.getByTestId('app-footer');
      const footerText = await footer.evaluate(
        (el) => getComputedStyle(el).color
      );
      await expect(footer.getByTestId('about-link')).toHaveCSS(
        'color',
        footerText
      );

      // The About page's own link rule must not override the shared colour.
      await footer.getByTestId('about-link').click();
      await expect(page).toHaveURL(/\/about$/);
      await expect(page.getByTestId('help-link')).toHaveCSS('color', primary);

      // The sign-in pages' links had their own primary-link class; the
      // shared rule colours them now.
      await page.getByTestId('nav-login-desktop').click();
      await expect(page).toHaveURL(/\/auth\/login$/);
      await expect(page.getByTestId('forgot-password-link')).toHaveCSS(
        'color',
        primary
      );
    });
  }
});
