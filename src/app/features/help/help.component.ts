import { DOCUMENT } from '@angular/common';
import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  inject,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { Article, articlePath } from './articles/article.model';
import { ARTICLES } from './articles/articles';
import { ReportIssueComponent } from './report-issue/report-issue.component';
import { scrollOutletToTop } from './scroll-outlet';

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
  protected readonly document = inject(DOCUMENT);

  protected readonly guides = linksFor('guide');
  protected readonly topics = linksFor('topic');

  constructor() {
    // Coming back from the bottom of a long topic must not open the hub
    // part-way down (the app scrolls inside #outlet, not the window).
    afterNextRender(() => scrollOutletToTop(this.document));
  }
}
