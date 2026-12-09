import { isDemoProject } from './common';

// ---------------------------------------------------------------------------
// GitHub issue creation for the Help page's "Report an Issue" form (see
// submit-issue.ts). The token stays on the server: the browser calls the
// submitIssue callable and never GitHub. The request function is a parameter
// so a spec can drive this module without the network.
// ---------------------------------------------------------------------------

export const GITHUB_ISSUES_API_URL =
  'https://api.github.com/repos/michaelpipkin/pip-cost-sharing/issues';
export const GITHUB_ISSUES_HTML_URL =
  'https://github.com/michaelpipkin/pip-cost-sharing/issues';
export const ISSUE_ASSIGNEE = 'michaelpipkin';
/** GitHub's limit on an issue title, in characters. */
export const GITHUB_TITLE_MAX_LENGTH = 256;
export const GITHUB_REQUEST_TIMEOUT_MS = 10_000;

export interface IssueInput {
  title: string;
  body: string;
}

export interface CreatedIssue {
  number: number;
  url: string;
}

/**
 * Every GitHub failure. `status` is the HTTP status, 0 when there was no
 * response. The message names only the kind of failure: never the token, the
 * underlying error or GitHub's response body, so it is safe to log.
 */
export class GithubIssueError extends Error {
  constructor(
    readonly status: number,
    detail: string
  ) {
    super(`GitHub issue request failed (${detail})`);
    this.name = 'GithubIssueError';
  }
}

/**
 * Issues are created as the repository owner, so an `@name` in a public
 * form's text would make the owner's account notify that GitHub user. A
 * zero-width space after every `@` stops GitHub reading it as a mention.
 * GitHub decodes character references before it looks for mentions, so an
 * `@` spelled as one (`&#64;`, `&#x40;`, `&commat;`) is turned into a plain
 * `@` first, and every `@` gets the space, not only one followed by a letter:
 * `@&#111;ctocat` mentions octocat too. Each case was checked against
 * GitHub's markdown renderer on 2026-12-09.
 *
 * This also separates an `@` that was never a mention (an email address, a
 * package name such as `@angular/core`), which reads the same on GitHub. The
 * admin's notification mail carries the text as typed.
 */
export function neutralizeMentions(text: string): string {
  return text
    .replace(/&(?:#0*64|#[xX]0*40|commat);/g, '@')
    .replaceAll('@', '@\u200b');
}

export async function createGithubIssue(
  token: string,
  issue: IssueInput,
  fetchFn: typeof fetch = fetch
): Promise<CreatedIssue> {
  let response: Response;
  try {
    response = await fetchFn(GITHUB_ISSUES_API_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        'Content-Type': 'application/json',
        'User-Agent': 'pipsplit-functions',
      },
      body: JSON.stringify({
        title: issue.title,
        body: issue.body,
        assignees: [ISSUE_ASSIGNEE],
      }),
      signal: AbortSignal.timeout(GITHUB_REQUEST_TIMEOUT_MS),
    });
  } catch {
    throw new GithubIssueError(0, 'no response');
  }
  if (!response.ok) {
    throw new GithubIssueError(response.status, `HTTP ${response.status}`);
  }

  const created: unknown = await response.json().catch(() => null);
  const { number, html_url: url } = (created ?? {}) as {
    number?: unknown;
    html_url?: unknown;
  };
  if (typeof number !== 'number' || typeof url !== 'string') {
    throw new GithubIssueError(response.status, 'unexpected response');
  }
  return { number, url };
}

/**
 * Creates the issue, or under a `demo-*` project (the test emulators) returns
 * a placeholder without asking for the token or calling GitHub. Callers pass
 * process.env.GCLOUD_PROJECT explicitly, as with isDemoProject.
 */
export async function fileIssue(
  issue: IssueInput,
  deps: {
    projectId: string | undefined;
    getToken: () => Promise<string | undefined>;
    fetchFn?: typeof fetch;
  }
): Promise<CreatedIssue> {
  if (isDemoProject(deps.projectId)) {
    return { number: 0, url: GITHUB_ISSUES_HTML_URL };
  }
  const token = await deps.getToken();
  if (!token) {
    throw new GithubIssueError(0, 'no token configured');
  }
  return createGithubIssue(token, issue, deps.fetchFn);
}
