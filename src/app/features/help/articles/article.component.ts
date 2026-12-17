import { DOCUMENT } from '@angular/common';
import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  inject,
} from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ROUTE_PATHS } from '@constants/routes.constants';
import {
  HelpContentService,
  HelpSection,
} from '@services/help-content.service';
import { ReportIssueComponent } from '../report-issue/report-issue.component';
import { Article, ArticleBlock } from './article.model';

type RenderedBlock =
  | Exclude<ArticleBlock, { type: 'helpSection' }>
  | { type: 'helpSection'; section: HelpSection };

/**
 * One public help page (a help topic or a guide), taken from its route's
 * `data.article` (article.routes.ts). Every article has its own route, so the
 * article never changes for the life of the component.
 */
@Component({
  selector: 'app-article',
  templateUrl: './article.component.html',
  imports: [RouterLink, ReportIssueComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ArticleComponent {
  protected readonly route = inject(ActivatedRoute);
  protected readonly document = inject(DOCUMENT);
  protected readonly helpContent = inject(HelpContentService);

  protected readonly helpPath = ROUTE_PATHS.HELP;
  protected readonly article: Article = this.route.snapshot.data['article'];

  /** The article's blocks, with help sections resolved (missing ones skipped). */
  protected readonly blocks: RenderedBlock[] = this.article.blocks.flatMap(
    (block): RenderedBlock[] => {
      if (block.type !== 'helpSection') return [block];
      const section = this.helpContent.getHelpSection(block.sectionId);
      return section ? [{ type: 'helpSection', section }] : [];
    }
  );

  constructor() {
    // The app scrolls inside #outlet, not the window, so the router's own
    // anchor scrolling can't reach a section: scroll to the fragment here.
    afterNextRender(() => {
      const fragment = this.route.snapshot.fragment;
      if (fragment) {
        this.document
          .getElementById(fragment)
          ?.scrollIntoView({ block: 'start' });
      }
    });
  }
}
