import { Routes } from '@angular/router';
import { articlePath } from './article.model';
import { ARTICLES } from './articles';

/**
 * One route per article, so each page has its own title, description and
 * prerendered HTML (app.routes.server.ts), followed by catch-alls that send a
 * mistyped or retired help or guide address to the Help page.
 */
export const ARTICLE_ROUTES: Routes = [
  ...ARTICLES.map((article) => ({
    path: articlePath(article).slice(1),
    title: article.title,
    loadComponent: () =>
      import('./article.component').then((m) => m.ArticleComponent),
    data: {
      article,
      description: article.description,
      ogTitle: article.ogTitle,
    },
  })),
  { path: 'help/**', redirectTo: 'help' },
  { path: 'guides/**', redirectTo: 'help' },
];
