import { expect, test } from '../fixtures';
import { findMail } from '../utils/auth-emulator';

// The Help page is public: nobody signs in and no seeded data is read or
// written, so this spec has no dataset. The form calls the submitIssue
// function, which under the test emulators' demo- project never calls GitHub:
// it answers with a placeholder issue #0 (functions/src/github-issues.ts,
// fileIssue). The admin mail it queues is found by the unique title in its
// subject, because the admin address receives other specs' mail too.
//
// Each submission counts against the function's global limit of 20 a day, so
// this test is refused after 20 runs in one emulator session (--repeat-each).

const ADMIN_EMAIL = 'admin@pipsplit.com';
const REPORTER = 'help-reporter@pipsplit.test';

test.describe('Help - Report an Issue', { tag: ['@help'] }, () => {
  // On a wide screen the form is wide enough to show the email hint on one
  // line, on the Help page and on the troubleshooting topic that also has it.
  test('should show the email hint on one line on a wide screen', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    for (const path of ['/help', '/help/troubleshooting/']) {
      await page.goto(path);
      const hint = page.getByTestId('issue-email-hint');
      await expect(hint).toBeVisible();

      const lines = await hint.evaluate((el) => {
        const range = document.createRange();
        range.selectNodeContents(el);
        const tops = [...range.getClientRects()].map((r) => Math.round(r.top));
        return new Set(tops).size;
      });
      expect(lines, path).toBe(1);
    }
  });

  test('should let a signed-out visitor report an issue and notify the admin', async ({
    page,
  }) => {
    const title = `E2E report ${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const titleInput = page.getByTestId('issue-title-input');

    await page.goto('/help');
    await titleInput.fill(title);
    await page.getByTestId('issue-email-input').fill(REPORTER);
    await page
      .getByTestId('issue-body-input')
      .fill('Steps to reproduce the problem.');
    await page.getByTestId('submit-issue-button').click();

    await expect(
      page
        .getByTestId('snackbar')
        .filter({ hasText: 'Issue submitted. Thank you!' })
    ).toBeVisible();
    await expect(titleInput).toHaveValue('');

    // The function queues the mail before it answers; the subject carries the
    // placeholder number and the title exactly as typed.
    await expect
      .poll(
        async () =>
          (await findMail(ADMIN_EMAIL, `New PipSplit issue #0: ${title}`))?.[
            'message'
          ]?.text ?? null,
        { message: 'the admin notification was never queued', timeout: 30_000 }
      )
      .toContain(`Reported by: ${REPORTER}`);
  });
});
