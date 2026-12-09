/**
 * A Cloud Functions callable refusal as the app maps it: its code
 * (`functions/<code>`) and the server's own message. The Functions SDK builds
 * the client error as `new FunctionsError(code, `${message} [${httpStatus}]`)`,
 * so the trailing ` [400]`-style status is stripped to get back the server's
 * stable message (e.g. functions/src/member-email.ts). Found by the B19 e2e
 * journey: matching the raw message never succeeds.
 */
export function callableError(error: unknown): {
  code: string | undefined;
  message: string;
} {
  const code = (error as { code?: unknown } | null)?.code;
  const raw = error instanceof Error ? error.message : '';
  return {
    code: typeof code === 'string' ? code : undefined,
    message: raw.replace(/ \[\d{3}\]$/, ''),
  };
}

/**
 * The member-email callables' refusal of an unverified login email
 * (functions/src/member-email.ts VERIFY_LOGIN_EMAIL), shown as is.
 */
export const VERIFY_LOGIN_EMAIL = 'Verify your login email first.';

/** Whether `error` is that refusal (permission-denied, VERIFY_LOGIN_EMAIL). */
export function isUnverifiedLoginRefusal(error: unknown): boolean {
  const { code, message } = callableError(error);
  return (
    code === 'functions/permission-denied' && message === VERIFY_LOGIN_EMAIL
  );
}

/**
 * The member-email callables' answer when the Auth lookup behind
 * VERIFY_LOGIN_EMAIL failed (functions/src/member-email.ts
 * AUTH_LOOKUP_UNAVAILABLE): an outage, so the remedy is to try again. Shown
 * as is; the server has already logged it.
 */
export const AUTH_LOOKUP_UNAVAILABLE =
  "Couldn't check your account right now. Please try again.";

/** Whether `error` is that answer (unavailable, AUTH_LOOKUP_UNAVAILABLE). */
export function isAuthLookupUnavailable(error: unknown): boolean {
  const { code, message } = callableError(error);
  return (
    code === 'functions/unavailable' && message === AUTH_LOOKUP_UNAVAILABLE
  );
}

/**
 * updateMemberEmails' refusal of a verified login email that is not one
 * valid address (functions/src/member-email.ts LOGIN_EMAIL_INVALID): a legacy
 * account. Retrying can't help.
 */
export const LOGIN_EMAIL_INVALID =
  'Your login email is not a single valid email address.';

/** What the app shows for that refusal. */
export const LOGIN_EMAIL_INVALID_MESSAGE =
  "Your login email is not a single valid email address, so it can't be used as a group email. Change your login email first.";

/** Whether `error` is that refusal (failed-precondition, LOGIN_EMAIL_INVALID). */
export function isInvalidLoginEmailRefusal(error: unknown): boolean {
  const { code, message } = callableError(error);
  return (
    code === 'functions/failed-precondition' && message === LOGIN_EMAIL_INVALID
  );
}

/**
 * The group-mail callables' refusal once the caller has reached their daily
 * allowance (functions/src/mail-allowance.ts GROUP_MAIL_LIMIT_REACHED),
 * shown as is. Payment requests, unpay notices and invites share it.
 */
export const GROUP_MAIL_LIMIT_REACHED =
  "You've reached today's limit for group emails. Try again tomorrow.";

/**
 * The same callables' refusal of a call that needs more than the caller has
 * left today (functions/src/mail-allowance.ts GROUP_MAIL_LIMIT_EXCEEDED).
 */
export const GROUP_MAIL_LIMIT_EXCEEDED =
  "This would go over today's limit for group emails. Try again tomorrow.";

/**
 * Whether `error` is either refusal (resource-exhausted with
 * GROUP_MAIL_LIMIT_REACHED or GROUP_MAIL_LIMIT_EXCEEDED). Callers show the
 * server's message (`callableError(error).message`), which is one of them.
 */
export function isGroupMailLimitRefusal(error: unknown): boolean {
  const { code, message } = callableError(error);
  return (
    code === 'functions/resource-exhausted' &&
    (message === GROUP_MAIL_LIMIT_REACHED ||
      message === GROUP_MAIL_LIMIT_EXCEEDED)
  );
}

/**
 * submitIssue's refusal once the Help form's daily limit is reached
 * (functions/src/submit-issue.ts ISSUE_SUBMIT_LIMIT_REACHED), shown as is.
 * The limit is one count for all visitors, so it is not the caller's doing.
 */
export const ISSUE_SUBMIT_LIMIT_REACHED =
  'Too many reports have been submitted today. Please try again tomorrow.';

/** Whether `error` is that refusal (resource-exhausted, ISSUE_SUBMIT_LIMIT_REACHED). */
export function isIssueLimitRefusal(error: unknown): boolean {
  const { code, message } = callableError(error);
  return (
    code === 'functions/resource-exhausted' &&
    message === ISSUE_SUBMIT_LIMIT_REACHED
  );
}

/**
 * requestMemberEmailChange's refusal of an address that got a confirmation
 * mail within the hour, from any account (functions/src/member-email.ts
 * CONFIRMATION_RECENTLY_SENT), shown as is.
 */
export const CONFIRMATION_RECENTLY_SENT =
  'A confirmation email was sent to that address recently. Try again in an hour.';

/** Whether `error` is that refusal (resource-exhausted, CONFIRMATION_RECENTLY_SENT). */
export function isConfirmationCooldownRefusal(error: unknown): boolean {
  const { code, message } = callableError(error);
  return (
    code === 'functions/resource-exhausted' &&
    message === CONFIRMATION_RECENTLY_SENT
  );
}

/**
 * The app's one wording for an address another member of the same group
 * already has: the client-side checks (member.service
 * DuplicateMemberEmailError) and the member-email callables' refusal
 * (DUPLICATE_MEMBER_EMAIL) are both shown with it.
 */
export const OTHER_MEMBER_HAS_EMAIL =
  'Another member of this group already uses that address.';

/**
 * The member-email callables' refusal of an address another member of the
 * group already has (functions/src/member-email.ts DUPLICATE_MEMBER_EMAIL).
 * Old clients show it as is, so the server keeps this text; the app shows
 * OTHER_MEMBER_HAS_EMAIL instead.
 */
export const DUPLICATE_MEMBER_EMAIL =
  'A member with this email address already exists in the group.';

/** Whether `error` is that refusal (already-exists, DUPLICATE_MEMBER_EMAIL). */
export function isDuplicateMemberEmailRefusal(error: unknown): boolean {
  const { code, message } = callableError(error);
  return (
    code === 'functions/already-exists' && message === DUPLICATE_MEMBER_EMAIL
  );
}
