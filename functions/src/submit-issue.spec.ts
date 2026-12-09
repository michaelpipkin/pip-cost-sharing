import {
  CollectionReference,
  getFirestore,
  Timestamp,
} from 'firebase-admin/firestore';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// The one function that would reach GitHub is replaced for this whole file,
// so no test here can create a real issue. The rest of the module is real.
const github = vi.hoisted(() => ({ fileIssue: vi.fn() }));
vi.mock('./github-issues', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./github-issues')>()),
  fileIssue: github.fileIssue,
}));

// index.ts initialises the Admin SDK and exports the callable.
import { submitIssue } from './index';
import { getGithubIssuesToken } from './common';
import { GithubIssueError } from './github-issues';
import {
  ISSUE_SUBMIT_FAILED,
  ISSUE_SUBMIT_LIMIT_KEY,
  ISSUE_SUBMIT_LIMIT_REACHED,
  ISSUE_SUBMIT_LIMITS,
} from './submit-issue';
import { uniqueId } from './test-fixtures';

// Every mail goes to the one admin address, so each test uses a unique issue
// title and finds its mail by the subject that title produces. The global
// counter document is this file's own: spec files run one at a time, and each
// test starts with it deleted.

const db = getFirestore();
const limitRef = db.collection(ISSUE_SUBMIT_LIMITS).doc(ISSUE_SUBMIT_LIMIT_KEY);

const ISSUE_URL = 'https://github.com/michaelpipkin/pip-cost-sharing/issues/42';
const CREATED = { number: 42, url: ISSUE_URL };

function submit(data: unknown, auth?: { uid: string }) {
  return Promise.resolve(
    submitIssue.run({
      auth: auth ? { ...auth, token: {} } : undefined,
      data,
    } as any)
  );
}

async function mailWithSubject(subject: string) {
  const snap = await db
    .collection('mail')
    .where('message.subject', '==', subject)
    .get();
  return snap.docs.map((d) => d.data());
}

const subjectFor = (title: string, number = 42) =>
  `New PipSplit issue #${number}: ${title}`;

beforeEach(async () => {
  github.fileIssue.mockReset();
  github.fileIssue.mockResolvedValue(CREATED);
  await limitRef.delete();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('submitIssue: validation', () => {
  it.each([
    ['a null payload', null],
    ['a string payload', 'text'],
    ['no title', { body: 'b' }],
    ['no body', { title: 't' }],
    ['a blank title', { title: '   ', body: 'b' }],
    ['a blank body', { title: 't', body: ' \n ' }],
    ['a title that is not text', { title: 5, body: 'b' }],
    ['a body that is not text', { title: 't', body: {} }],
    ['a 201-character title', { title: 'x'.repeat(201), body: 'b' }],
    ['a 2001-character body', { title: 't', body: 'x'.repeat(2001) }],
    ['an invalid email', { title: 't', body: 'b', email: 'not-an-email' }],
    [
      'a list of emails',
      { title: 't', body: 'b', email: 'a@x.test, b@x.test' },
    ],
    ['an email that is not text', { title: 't', body: 'b', email: 7 }],
    // 172 characters typed, 258 once each @ gains its separator: over
    // GitHub's 256-character title limit, so GitHub would refuse it.
    [
      'a title too long for GitHub once its mentions are neutralized',
      { title: '@a'.repeat(86), body: 'b' },
    ],
  ])(
    'rejects %s as invalid-argument without filing or counting it',
    async (_label, data) => {
      await expect(submit(data)).rejects.toMatchObject({
        code: 'invalid-argument',
      });

      expect(github.fileIssue).not.toHaveBeenCalled();
      expect((await limitRef.get()).exists).toBe(false);
    }
  );

  it('accepts a 200-character title with a 2000-character body', async () => {
    const title = uniqueId('max').padEnd(200, 'x');

    await expect(submit({ title, body: 'y'.repeat(2000) })).resolves.toEqual(
      CREATED
    );
  });

  it("accepts a title that is exactly at GitHub's limit once neutralized", async () => {
    // 85 mentions: 170 characters typed, 255 sent; one more makes 256.
    const title = `${'@a'.repeat(85)}x`;

    await expect(submit({ title, body: 'Body' })).resolves.toEqual(CREATED);

    expect(github.fileIssue.mock.calls[0]?.[0].title).toHaveLength(256);
  });
});

describe('submitIssue: filing the issue', () => {
  it('files the trimmed report and mails the admin, without a signed-in caller', async () => {
    const title = uniqueId('Crash on save');

    await expect(
      submit({ title: `  ${title} `, body: ' Steps ' })
    ).resolves.toEqual(CREATED);

    expect(github.fileIssue).toHaveBeenCalledTimes(1);
    expect(github.fileIssue).toHaveBeenCalledWith(
      { title, body: 'Steps' },
      {
        projectId: process.env['GCLOUD_PROJECT'],
        getToken: getGithubIssuesToken,
      }
    );

    const mail = await mailWithSubject(subjectFor(title));
    expect(mail).toHaveLength(1);
    expect(mail[0]?.['to']).toBe('admin@pipsplit.com');
    expect(mail[0]?.['message'].text).toContain(`Title: ${title}`);
    expect(mail[0]?.['message'].text).toContain('\nSteps\n');
    expect(mail[0]?.['message'].text).toContain(
      `View it on GitHub: ${ISSUE_URL}`
    );
    expect(mail[0]?.['message'].html).toContain('View Issue #42 on GitHub');
    expect((await limitRef.get()).get('count')).toBe(1);
  });

  it('works the same for a signed-in caller', async () => {
    const title = uniqueId('Signed in');

    await expect(
      submit({ title, body: 'Body' }, { uid: uniqueId('u') })
    ).resolves.toEqual(CREATED);

    expect(await mailWithSubject(subjectFor(title))).toHaveLength(1);
  });

  it('adds the reporter to the issue and the mail only when an email is given', async () => {
    const withTitle = uniqueId('with');
    const withoutTitle = uniqueId('without');

    await submit({
      title: withTitle,
      body: 'Steps to reproduce',
      email: ' reporter@x.test ',
    });
    await submit({
      title: withoutTitle,
      body: 'Steps to reproduce',
      email: '',
    });

    expect(github.fileIssue.mock.calls[0]?.[0]).toEqual({
      title: withTitle,
      body: 'Steps to reproduce\n\nSubmitted by: reporter@x.test',
    });
    expect(github.fileIssue.mock.calls[1]?.[0]).toEqual({
      title: withoutTitle,
      body: 'Steps to reproduce',
    });

    const [full] = await mailWithSubject(subjectFor(withTitle));
    expect(full?.['message'].html).toContain('Reported by:');
    expect(full?.['message'].html).toContain('reporter@x.test');
    expect(full?.['message'].html).toContain('Steps to reproduce');
    expect(full?.['message'].text).toContain('Reported by: reporter@x.test');

    const [bare] = await mailWithSubject(subjectFor(withoutTitle));
    expect(bare?.['message'].html).not.toContain('Reported by:');
    expect(bare?.['message'].text).not.toContain('Reported by');
    expect(bare?.['message'].text).toContain('Steps to reproduce');
  });

  it('sends GitHub no @mention, and mails the admin the text as typed', async () => {
    const id = uniqueId('mention');
    const title = `@octocat ${id}`;

    await submit({ title, body: 'cc @org/team' });

    expect(github.fileIssue.mock.calls[0]?.[0]).toEqual({
      title: `@\u200boctocat ${id}`,
      body: 'cc @\u200borg/team',
    });
    const [mail] = await mailWithSubject(subjectFor(title));
    expect(mail?.['message'].text).toContain(`Title: ${title}`);
    expect(mail?.['message'].text).toContain('cc @org/team');
  });

  it("uses GitHub's issue number and address, never ones the caller sends", async () => {
    const title = uniqueId('spoof');

    await expect(
      submit({ title, body: 'Body', number: 999, url: 'https://evil.test/x' })
    ).resolves.toEqual(CREATED);

    expect(await mailWithSubject(subjectFor(title, 999))).toHaveLength(0);
    const [mail] = await mailWithSubject(subjectFor(title));
    expect(mail?.['message'].text).toContain(ISSUE_URL);
    expect(mail?.['message'].text).not.toContain('evil.test');
    expect(mail?.['message'].html).not.toContain('evil.test');
  });

  it('HTML-escapes the title, body, reporter and address in the html part', async () => {
    const id = uniqueId('esc');
    const title = `<b>Bold</b> & "quoted" ${id}`;
    github.fileIssue.mockResolvedValue({
      number: 7,
      url: 'https://x.test/?a=1&b="2"',
    });

    await submit({
      title,
      body: '<script>alert(1)</script>',
      email: 'rep&orter@x.test',
    });

    const [mail] = await mailWithSubject(subjectFor(title, 7));
    // The subject and plain text carry the title as typed.
    expect(mail?.['message'].text).toContain(`Title: ${title}`);
    const html: string = mail?.['message'].html;
    expect(html).toContain(
      `&lt;b&gt;Bold&lt;/b&gt; &amp; &quot;quoted&quot; ${id}`
    );
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(html).toContain('rep&amp;orter@x.test');
    expect(html).toContain('href="https://x.test/?a=1&amp;b=&quot;2&quot;"');
    expect(html).not.toContain('<script>');
    expect(html).not.toContain('<b>Bold</b>');
  });
});

describe('submitIssue: the daily limit', () => {
  it('refuses a submission once the day has had 20, without filing it', async () => {
    await limitRef.set({ windowStart: Timestamp.now(), count: 20 });

    await expect(
      submit({ title: uniqueId('over'), body: 'Body' })
    ).rejects.toMatchObject({
      code: 'resource-exhausted',
      message: ISSUE_SUBMIT_LIMIT_REACHED,
    });

    expect(github.fileIssue).not.toHaveBeenCalled();
  });

  it('accepts the 20th submission of a day', async () => {
    await limitRef.set({ windowStart: Timestamp.now(), count: 19 });

    await expect(
      submit({ title: uniqueId('twentieth'), body: 'Body' })
    ).resolves.toEqual(CREATED);

    expect((await limitRef.get()).get('count')).toBe(20);
  });

  it('starts a new count once 24 hours have passed', async () => {
    await limitRef.set({
      windowStart: Timestamp.fromMillis(Date.now() - 25 * 60 * 60 * 1000),
      count: 20,
    });

    await expect(
      submit({ title: uniqueId('next-day'), body: 'Body' })
    ).resolves.toEqual(CREATED);

    expect((await limitRef.get()).get('count')).toBe(1);
  });
});

describe('submitIssue: failures', () => {
  it('reports one generic failure, gives the submission back and sends no mail when GitHub refuses', async () => {
    const title = uniqueId('refused');
    github.fileIssue.mockRejectedValueOnce(
      new GithubIssueError(401, 'HTTP 401')
    );
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {});

    await expect(submit({ title, body: 'Body' })).rejects.toMatchObject({
      code: 'unavailable',
      message: ISSUE_SUBMIT_FAILED,
    });

    expect((await limitRef.get()).get('count')).toBe(0);
    expect(await mailWithSubject(subjectFor(title))).toHaveLength(0);
    expect(logged).toHaveBeenCalled();
  });

  // A failure the report cannot cause (no answer, the token or repository is
  // wrong, GitHub is limiting or down) is given back.
  it.each([0, 401, 403, 404, 429, 500, 503])(
    'gives the submission back when GitHub fails with status %i',
    async (status) => {
      github.fileIssue.mockRejectedValueOnce(
        new GithubIssueError(status, `HTTP ${status}`)
      );
      vi.spyOn(console, 'error').mockImplementation(() => {});

      await expect(
        submit({ title: uniqueId('given-back'), body: 'Body' })
      ).rejects.toMatchObject({ code: 'unavailable' });

      expect((await limitRef.get()).get('count')).toBe(0);
    }
  );

  // A report GitHub itself refuses (400, 422), or one it may have created
  // without a usable answer (a 2xx), stays counted: otherwise a caller could
  // repeat it without limit, each time sending a request with the owner's
  // token.
  it.each([400, 410, 422, 201])(
    'keeps the submission counted when GitHub answers the report with status %i',
    async (status) => {
      const title = uniqueId('kept');
      github.fileIssue.mockRejectedValueOnce(
        new GithubIssueError(status, `HTTP ${status}`)
      );
      vi.spyOn(console, 'error').mockImplementation(() => {});

      await expect(submit({ title, body: 'Body' })).rejects.toMatchObject({
        code: 'unavailable',
        message: ISSUE_SUBMIT_FAILED,
      });

      expect((await limitRef.get()).get('count')).toBe(1);
      expect(await mailWithSubject(subjectFor(title))).toHaveLength(0);
    }
  );

  it('gives the submission back when the token cannot be read', async () => {
    github.fileIssue.mockRejectedValueOnce(new Error('secret manager down'));
    vi.spyOn(console, 'error').mockImplementation(() => {});

    await expect(
      submit({ title: uniqueId('no-token'), body: 'Body' })
    ).rejects.toMatchObject({
      code: 'unavailable',
      message: ISSUE_SUBMIT_FAILED,
    });

    expect((await limitRef.get()).get('count')).toBe(0);
  });

  it('still returns the issue when queueing the admin mail fails', async () => {
    const title = uniqueId('mail-down');
    vi.spyOn(CollectionReference.prototype, 'add').mockRejectedValueOnce(
      new Error('mail down')
    );
    vi.spyOn(console, 'error').mockImplementation(() => {});

    await expect(submit({ title, body: 'Body' })).resolves.toEqual(CREATED);

    expect(await mailWithSubject(subjectFor(title))).toHaveLength(0);
  });
});
