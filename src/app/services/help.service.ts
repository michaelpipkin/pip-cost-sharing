import { inject, Injectable } from '@angular/core';
import { getFunctions, httpsCallable } from 'firebase/functions';
import { IHelpService, SubmittedIssue } from './help.service.interface';

@Injectable({
  providedIn: 'root',
})
export class HelpService implements IHelpService {
  protected readonly functions = inject(getFunctions);

  /**
   * Files a "Report an Issue" submission through the submitIssue callable
   * (functions/src/submit-issue.ts), which creates the GitHub issue and
   * emails the admin. The GitHub token lives only on the server: the browser
   * must never call the GitHub API itself.
   */
  async submitIssue(
    title: string,
    body: string,
    email?: string
  ): Promise<SubmittedIssue> {
    const fn = httpsCallable<
      { title: string; body: string; email?: string },
      SubmittedIssue
    >(this.functions, 'submitIssue');
    const result = await fn({ title, body, ...(email ? { email } : {}) });
    return result.data;
  }
}
