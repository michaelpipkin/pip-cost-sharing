import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Article, articlePath } from './articles/article.model';
import { ARTICLES } from './articles/articles';
import { ReportIssueComponent } from './report-issue/report-issue.component';

interface ArticleLink {
  slug: string;
  path: string;
  title: string;
  summary: string;
}

const linksFor = (kind: Article['kind']): ArticleLink[] =>
  ARTICLES.filter((article) => article.kind === kind).map((article) => ({
    slug: article.slug,
    path: articlePath(article),
    title: article.title,
    summary: article.summary,
  }));

/** The Help page: links to every guide and help topic, then the issue form. */
@Component({
  selector: 'app-help',
  templateUrl: './help.component.html',
  imports: [RouterLink, ReportIssueComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HelpComponent {
  protected readonly guides = linksFor('guide');
  protected readonly topics = linksFor('topic');
}
