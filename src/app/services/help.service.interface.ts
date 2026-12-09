/** The GitHub issue the submitIssue callable created. */
export interface SubmittedIssue {
  number: number;
  url: string;
}

export interface IHelpService {
  submitIssue(
    title: string,
    body: string,
    email?: string
  ): Promise<SubmittedIssue>;
}
