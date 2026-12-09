import { describe, expect, it, vi } from 'vitest';
import {
  createGithubIssue,
  fileIssue,
  GITHUB_ISSUES_API_URL,
  GITHUB_ISSUES_HTML_URL,
  GithubIssueError,
  neutralizeMentions,
} from './github-issues';

// Every test hands the module a fake fetch, so nothing here can reach GitHub.

const ISSUE_URL = 'https://github.com/michaelpipkin/pip-cost-sharing/issues/7';
const issue = { title: 'T', body: 'B' };

function fakeFetch(reply: { ok?: boolean; status?: number; json?: unknown }) {
  const mock = vi.fn(async () => ({
    ok: reply.ok ?? true,
    status: reply.status ?? 201,
    json: async () => reply.json,
  }));
  return { mock, fetchFn: mock as unknown as typeof fetch };
}

const created = () =>
  fakeFetch({ json: { number: 7, html_url: ISSUE_URL, title: 'T' } });

async function rejection(promise: Promise<unknown>): Promise<GithubIssueError> {
  return promise.then(
    () => {
      throw new Error('expected a rejection');
    },
    (error: GithubIssueError) => error
  );
}

describe('neutralizeMentions', () => {
  it('puts a zero-width space after each @ that starts a name', () => {
    expect(neutralizeMentions('ping @octocat and @org/team')).toBe(
      'ping @\u200boctocat and @\u200borg/team'
    );
  });

  it.each(['a @ b', 'trailing @', 'no mention here'])(
    'leaves %j unchanged',
    (text) => {
      expect(neutralizeMentions(text)).toBe(text);
    }
  );

  // Independent of how the separator is spelled in this file or the source:
  // if an editor strips the invisible character from both, this still fails.
  it('leaves no @ directly followed by a letter or digit', () => {
    const out = neutralizeMentions('ping @octocat, @org/team and @9lives');

    expect(out).not.toMatch(/@[A-Za-z0-9]/);
    expect(out).toHaveLength('ping @octocat, @org/team and @9lives'.length + 3);
  });

  // GitHub decodes character references before it looks for mentions, so an
  // @ spelled as one must be neutralized too.
  it.each(['&#64;', '&#064;', '&#x40;', '&#X0040;', '&commat;'])(
    'treats %s as an @',
    (reference) => {
      const out = neutralizeMentions(`cc ${reference}octocat`);

      expect(out).toBe(neutralizeMentions('cc @octocat'));
      expect(out).not.toContain('&');
    }
  );

  it('leaves other character references alone', () => {
    expect(neutralizeMentions('Tom &amp; Jerry &#65; &#x41;')).toBe(
      'Tom &amp; Jerry &#65; &#x41;'
    );
  });
});

describe('createGithubIssue', () => {
  it('posts the issue to the repository and returns its number and page', async () => {
    const { mock, fetchFn } = created();

    await expect(createGithubIssue('tok', issue, fetchFn)).resolves.toEqual({
      number: 7,
      url: ISSUE_URL,
    });

    expect(mock).toHaveBeenCalledTimes(1);
    const [url, init] = mock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(GITHUB_ISSUES_API_URL);
    expect(init.method).toBe('POST');
    expect(init.headers).toEqual({
      Authorization: 'Bearer tok',
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'Content-Type': 'application/json',
      'User-Agent': 'pipsplit-functions',
    });
    expect(JSON.parse(init.body as string)).toEqual({
      title: 'T',
      body: 'B',
      assignees: ['michaelpipkin'],
    });
    expect(init.signal).toBeInstanceOf(AbortSignal);
  });

  it.each([401, 403, 422, 500])(
    'rejects an HTTP %i reply with that status and no token in the message',
    async (status) => {
      const { fetchFn } = fakeFetch({ ok: false, status, json: {} });

      const error = await rejection(createGithubIssue('tok', issue, fetchFn));

      expect(error).toBeInstanceOf(GithubIssueError);
      expect(error.status).toBe(status);
      expect(error.message).not.toContain('tok');
    }
  );

  it.each([
    ['no issue fields', {}],
    ['a number that is a string', { number: '7', html_url: ISSUE_URL }],
    ['no page address', { number: 7 }],
  ])('rejects a success reply with %s', async (_label, json) => {
    const { fetchFn } = fakeFetch({ json });

    const error = await rejection(createGithubIssue('tok', issue, fetchFn));

    expect(error).toBeInstanceOf(GithubIssueError);
  });

  it('rejects with status 0 and its own message when the request never completes', async () => {
    const mock = vi.fn().mockRejectedValue(new Error('socket hang up tok'));

    const error = await rejection(
      createGithubIssue('tok', issue, mock as unknown as typeof fetch)
    );

    expect(error).toBeInstanceOf(GithubIssueError);
    expect(error.status).toBe(0);
    expect(error.message).not.toContain('tok');
  });
});

describe('fileIssue', () => {
  it('returns a placeholder under a demo project without a token or a request', async () => {
    const { mock, fetchFn } = created();
    const getToken = vi.fn(async () => 'tok');

    await expect(
      fileIssue(issue, { projectId: 'demo-pipsplit-test', getToken, fetchFn })
    ).resolves.toEqual({ number: 0, url: GITHUB_ISSUES_HTML_URL });

    expect(getToken).not.toHaveBeenCalled();
    expect(mock).not.toHaveBeenCalled();
  });

  it('creates the issue with the token it is given under a real project', async () => {
    const { mock, fetchFn } = created();

    await expect(
      fileIssue(issue, {
        projectId: 'pip-cost-sharing',
        getToken: async () => 'tok',
        fetchFn,
      })
    ).resolves.toEqual({ number: 7, url: ISSUE_URL });

    const [, init] = mock.mock.calls[0] as unknown as [string, RequestInit];
    expect(init.headers).toMatchObject({ Authorization: 'Bearer tok' });
  });

  it.each([undefined, ''])(
    'rejects with status 0 and makes no request when the token is %j',
    async (token) => {
      const { mock, fetchFn } = created();

      const error = await rejection(
        fileIssue(issue, {
          projectId: 'pip-cost-sharing',
          getToken: async () => token,
          fetchFn,
        })
      );

      expect(error).toBeInstanceOf(GithubIssueError);
      expect(error.status).toBe(0);
      expect(mock).not.toHaveBeenCalled();
    }
  );
});
