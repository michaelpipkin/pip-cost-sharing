import { getFirestore } from 'firebase-admin/firestore';
import { HttpsError, onCall } from 'firebase-functions/v2/https';
import { consumeAllowance, refundAllowance } from './call-allowance';
import { getGithubIssuesToken } from './common';
import {
  buildEmailHtml,
  escapeHtml,
  isSingleEmailAddress,
} from './email-builders';
import {
  type CreatedIssue,
  fileIssue,
  neutralizeMentions,
} from './github-issues';

/** The submission counter's collection. Server-only (rules deny all). */
export const ISSUE_SUBMIT_LIMITS = 'issueSubmitLimits';
/** One counter for every caller: the form is public, so there is no uid. */
export const ISSUE_SUBMIT_LIMIT_KEY = 'global';
/** Submissions accepted per 24 h window, across all callers. */
export const ISSUE_SUBMIT_DAILY_LIMIT = 20;
/** The fixed window the daily limit counts over, from its first submission. */
export const ISSUE_SUBMIT_WINDOW_MS = 24 * 60 * 60 * 1000;
export const ISSUE_SUBMIT_LIMIT_REACHED =
  'Too many reports have been submitted today. Please try again tomorrow.';
export const ISSUE_SUBMIT_FAILED =
  'The issue could not be submitted. Please try again later.';

export const ISSUE_TITLE_MAX_LENGTH = 200;
/** Matches the Help form's own limit (help.component.ts). */
export const ISSUE_BODY_MAX_LENGTH = 2000;

export const ISSUE_NOTIFY_EMAIL = 'admin@pipsplit.com';

export interface IssueSubmission {
  title: string;
  body: string;
  /** '' when the reporter gave none. */
  email: string;
}

/**
 * The report as the handler uses it: title and body trimmed, the optional
 * reporter email trimmed ('' when absent). Throws invalid-argument for
 * anything else, so untrusted input never reaches GitHub or the mail queue.
 */
export function parseIssueSubmission(data: unknown): IssueSubmission {
  const invalid = (message: string) =>
    new HttpsError('invalid-argument', message);
  const { title, body, email } = (
    data !== null && typeof data === 'object' ? data : {}
  ) as Record<string, unknown>;

  if (typeof title !== 'string' || typeof body !== 'string') {
    throw invalid('title and body are required');
  }
  const submission = { title: title.trim(), body: body.trim(), email: '' };
  if (!submission.title || !submission.body) {
    throw invalid('title and body are required');
  }
  if (submission.title.length > ISSUE_TITLE_MAX_LENGTH) {
    throw invalid(`title must be at most ${ISSUE_TITLE_MAX_LENGTH} characters`);
  }
  if (submission.body.length > ISSUE_BODY_MAX_LENGTH) {
    throw invalid(`body must be at most ${ISSUE_BODY_MAX_LENGTH} characters`);
  }

  if (email !== undefined && email !== null) {
    if (typeof email !== 'string') {
      throw invalid('email must be a single email address');
    }
    submission.email = email.trim();
    if (submission.email && !isSingleEmailAddress(submission.email)) {
      throw invalid('email must be a single email address');
    }
  }
  return submission;
}

/** The admin's notification, with the text as the reporter typed it. */
function buildIssueNotification(
  issue: CreatedIssue,
  { title, body, email }: IssueSubmission
): { subject: string; text: string; html: string } {
  const reporterLine = email ? `Reported by: ${email}\n` : '';
  const text =
    `A new issue was filed on PipSplit:\n\n` +
    `Title: ${title}\n` +
    reporterLine +
    `\n${body}\n\n` +
    `View it on GitHub: ${issue.url}`;

  const reporterHtml = email
    ? `<p style="margin:0 0 16px 0;"><strong>Reported by:</strong> ${escapeHtml(email)}</p>`
    : '';
  const html = buildEmailHtml(
    `<p style="color:#105208;font-size:18px;font-weight:bold;margin:0 0 16px 0;">New Issue Filed</p>` +
      `<h3 style="color:#191d17;margin:0 0 12px 0;">${escapeHtml(title)}</h3>` +
      reporterHtml +
      `<p style="margin:0 0 20px 0;white-space:pre-wrap;">${escapeHtml(body)}</p>` +
      `<p style="margin:0;"><a href="${escapeHtml(issue.url)}" style="display:inline-block;background-color:#105208;color:#ffffff;padding:10px 20px;border-radius:6px;text-decoration:none;font-weight:bold;">View Issue #${issue.number} on GitHub</a></p>`,
    'You received this email because you are the PipSplit admin.'
  );

  return {
    subject: `New PipSplit issue #${issue.number}: ${title}`,
    text,
    html,
  };
}

// ---------------------------------------------------------------------------
// The Help page's "Report an Issue" form. Creates the GitHub issue on the
// server (github-issues.ts), so the GitHub token never reaches a browser,
// then emails the admin: issues are created as the repository owner, and
// GitHub does not notify us of issues we "create ourselves."
//
// Deliberately NOT gated behind request.auth: the /help page is public and
// the app does not use anonymous sign-in, so a logged-out bug reporter must
// still be able to file one.
//
// Also deliberately NOT App Check-enforced, same reasoning as logAppError:
// this is the in-app "ask for help" channel, so enforcing it would block the
// exact users who most need it - anyone hitting an App Check failure
// themselves.
//
// What an anonymous caller can do is therefore bounded here instead:
//  - the input is validated and length-limited before anything else;
//  - one global counter caps submissions at ISSUE_SUBMIT_DAILY_LIMIT a day
//    (a refused or failed submission does not count), which also caps the
//    admin mail, so this is exempt from the per-caller group-mail allowance
//    (mail-allowance.ts);
//  - @mentions are neutralized, so the owner's account notifies nobody;
//  - the admin mail's recipient is fixed, and its link is the address GitHub
//    returned, never one the caller supplied.
// ---------------------------------------------------------------------------

export const submitIssue = onCall<unknown, Promise<CreatedIssue>>(
  async (request) => {
    const submission = parseIssueSubmission(request.data);
    const { title, body, email } = submission;

    const db = getFirestore();
    const allowance = {
      collection: ISSUE_SUBMIT_LIMITS,
      uid: ISSUE_SUBMIT_LIMIT_KEY,
      windowMs: ISSUE_SUBMIT_WINDOW_MS,
      nowMs: Date.now(),
    };
    await consumeAllowance(db, {
      ...allowance,
      limit: ISSUE_SUBMIT_DAILY_LIMIT,
      exhaustedMessage: ISSUE_SUBMIT_LIMIT_REACHED,
    });

    let issue: CreatedIssue;
    try {
      issue = await fileIssue(
        {
          title: neutralizeMentions(title),
          body:
            neutralizeMentions(body) +
            (email ? `\n\nSubmitted by: ${email}` : ''),
        },
        {
          projectId: process.env.GCLOUD_PROJECT,
          getToken: getGithubIssuesToken,
        }
      );
    } catch (error) {
      // GithubIssueError messages are safe to log (no token, no response
      // body); the reporter only ever sees the generic message.
      console.error(
        'submitIssue: the GitHub issue was not created:',
        error instanceof Error ? error.message : 'Unknown error'
      );
      await refundAllowance(db, allowance).catch((refundError: unknown) =>
        console.error(
          'submitIssue: refunding the submission failed:',
          refundError
        )
      );
      throw new HttpsError('unavailable', ISSUE_SUBMIT_FAILED);
    }

    // The issue exists either way, so a mail-queue failure must not make the
    // reporter retry and file a duplicate.
    try {
      await db.collection('mail').add({
        to: ISSUE_NOTIFY_EMAIL,
        message: buildIssueNotification(issue, submission),
      });
    } catch (error) {
      console.error(
        `submitIssue: issue #${issue.number} was created but its admin notification was not queued:`,
        error
      );
    }

    console.log(`Issue #${issue.number} submitted from the Help page`);
    return issue;
  }
);
