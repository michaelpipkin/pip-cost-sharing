/**
 * Public help pages: help topics (built from the help sections in
 * HelpContentService) and scenario guides. Kept free of Angular DI: the
 * server routes and the title strategy import the article list too.
 */
export type ArticleKind = 'guide' | 'topic';

/** A run of inline text: plain, bold, code, or a link to an app route. */
export type InlineSegment =
  | string
  | { strong: string }
  | { code: string }
  | { link: string; path: string };

/** Inline text: a plain string, or segments for bold, code and links. */
export type RichText = string | readonly InlineSegment[];

/** The feature-tour screenshots (src/assets/images/feature-tour/<name>-desktop.png). */
export type FeatureTourImage =
  | 'and-more'
  | 'expenses'
  | 'proportional'
  | 'receipt-scan'
  | 'settle-up'
  | 'split-methods'
  | 'vacation-rental';

/** An example table column; columns[0] holds each row's header cell. */
export interface TableColumn {
  label: string;
  /** Money or counts: end-aligned. */
  numeric: boolean;
}

export interface TableRow {
  cells: readonly string[];
  /** A summing row, set off from the rows above it. */
  total?: boolean;
}

export type ArticleBlock =
  | { type: 'paragraph'; text: RichText }
  /** A section heading (an h2). */
  | { type: 'heading'; text: string }
  | { type: 'list'; ordered?: boolean; items: readonly RichText[] }
  | {
      type: 'table';
      caption: string;
      columns: readonly TableColumn[];
      rows: readonly TableRow[];
    }
  /** A desktop feature-tour screenshot, at its own pixel size. */
  | {
      type: 'image';
      name: FeatureTourImage;
      width: number;
      height: number;
      alt: string;
      caption: string;
    }
  | { type: 'callToAction'; text: string; label: string; path: string }
  /** Links to other articles, by slug. */
  | {
      type: 'related';
      topics: readonly string[];
      guides?: readonly string[];
    }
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
