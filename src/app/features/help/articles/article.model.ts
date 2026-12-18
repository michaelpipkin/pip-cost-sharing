/**
 * Public help pages: help topics (built from the help sections in
 * HelpContentService) and scenario guides. Kept free of Angular DI: the
 * server routes and the title strategy import the article list too.
 */
export type ArticleKind = 'guide' | 'topic';

export type ArticleBlock =
  | { type: 'paragraph'; text: string }
  /** An existing help section, the same text the in-app help dialog shows. */
  | { type: 'helpSection'; sectionId: string }
  /** The Report an Issue form. */
  | { type: 'reportIssue' };

export interface Article {
  kind: ArticleKind;
  /** The last URL segment, e.g. 'settling-up'. */
  slug: string;
  /** The page's heading and route title. */
  title: string;
  /** One line shown under the article's link on the Help page. */
  summary: string;
  /** The page's meta description. */
  description: string;
  ogTitle?: string;
  blocks: ArticleBlock[];
}

/** The article's router path, without a trailing slash: '/help/settling-up'. */
export function articlePath(article: Article): string {
  const base = article.kind === 'topic' ? 'help' : 'guides';
  return `/${base}/${article.slug}`;
}
