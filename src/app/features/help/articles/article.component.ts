import { DOCUMENT } from '@angular/common';
import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  inject,
} from '@angular/core';
import { MatButton } from '@angular/material/button';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ROUTE_PATHS } from '@constants/routes.constants';
import {
  HelpContentService,
  HelpSection,
} from '@services/help-content.service';
import { ReportIssueComponent } from '../report-issue/report-issue.component';
import { scrollOutletToTop } from '../scroll-outlet';
import { ArticleTextComponent } from './article-text.component';
import {
  Article,
  ArticleBlock,
  ArticleKind,
  articlePath,
} from './article.model';
import { ARTICLES } from './articles';

type ImageBlock = Extract<ArticleBlock, { type: 'image' }>;

interface RelatedLink {
  slug: string;
  title: string;
  path: string;
}

/** One line of related links: "Related help:" or "Related guide(s):". */
interface RelatedGroup {
  label: string;
  links: RelatedLink[];
}

type RenderedBlock =
  | Exclude<
      ArticleBlock,
      { type: 'helpSection' } | { type: 'image' } | { type: 'related' }
    >
  | { type: 'helpSection'; section: HelpSection }
  | (ImageBlock & { src: string })
  | { type: 'related'; groups: RelatedGroup[] };

/** Links to the articles of one kind named by slug; unknown slugs are skipped. */
const relatedLinks = (
  kind: ArticleKind,
  slugs: readonly string[] = []
): RelatedLink[] =>
  slugs.flatMap((slug) => {
    const article = ARTICLES.find((a) => a.kind === kind && a.slug === slug);
    return article
      ? [{ slug, title: article.title, path: articlePath(article) }]
      : [];
  });

/**
 * One public help page (a help topic or a guide), taken from its route's
 * `data.article` (article.routes.ts). Every article has its own route, so the
 * article never changes for the life of the component.
 */
@Component({
  selector: 'app-article',
  templateUrl: './article.component.html',
  imports: [RouterLink, MatButton, ReportIssueComponent, ArticleTextComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ArticleComponent {
  protected readonly route = inject(ActivatedRoute);
  protected readonly document = inject(DOCUMENT);
  protected readonly helpContent = inject(HelpContentService);

  protected readonly helpPath = ROUTE_PATHS.HELP;
  protected readonly article: Article = this.route.snapshot.data['article'];
  protected readonly backLinkText =
    this.article.kind === 'guide'
      ? 'All guides and help topics'
      : 'All help topics';

  /**
   * The article's blocks, ready to render: help sections and related links
   * resolved (missing ones skipped), and each image given its asset path.
   */
  protected readonly blocks: RenderedBlock[] = this.article.blocks.flatMap(
    (block): RenderedBlock[] => {
      switch (block.type) {
        case 'helpSection': {
          const section = this.helpContent.getHelpSection(block.sectionId);
          return section ? [{ type: 'helpSection', section }] : [];
        }
        case 'image':
          return [
            {
              ...block,
              src: `/assets/images/feature-tour/${block.name}-desktop.png`,
            },
          ];
        case 'related': {
          const topics = relatedLinks('topic', block.topics);
          const guides = relatedLinks('guide', block.guides);
          const groups: RelatedGroup[] = [
            { label: 'Related help:', links: topics },
            {
              label: guides.length === 1 ? 'Related guide:' : 'Related guides:',
              links: guides,
            },
          ];
          return [
            { type: 'related', groups: groups.filter((g) => g.links.length) },
          ];
        }
        default:
          return [block];
      }
    }
  );

  constructor() {
    // The app scrolls inside #outlet, not the window, so the router's own
    // anchor scrolling and scroll reset can't reach it: scroll to the
    // fragment's section here, or else to the top.
    afterNextRender(() => {
      const fragment = this.route.snapshot.fragment;
      const section = fragment ? this.document.getElementById(fragment) : null;
      if (section) section.scrollIntoView({ block: 'start' });
      else scrollOutletToTop(this.document);
    });
  }
}
