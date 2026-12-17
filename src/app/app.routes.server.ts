import { RenderMode, ServerRoute } from '@angular/ssr';
import { articlePath } from '@features/help/articles/article.model';
import { ARTICLES } from '@features/help/articles/articles';

export const serverRoutes: ServerRoute[] = [
  { path: '', renderMode: RenderMode.Prerender },
  { path: 'home', renderMode: RenderMode.Prerender },
  { path: 'about', renderMode: RenderMode.Prerender },
  { path: 'help', renderMode: RenderMode.Prerender },
  // Help topics and guides (features/help/articles)
  ...ARTICLES.map((article) => ({
    path: articlePath(article).slice(1),
    renderMode: RenderMode.Prerender as const,
  })),
  { path: 'split', renderMode: RenderMode.Prerender },
  { path: 'auth/login', renderMode: RenderMode.Prerender },
  { path: 'auth/register', renderMode: RenderMode.Prerender },
  // All other routes (authed, dynamic) served as client-side SPA shell
  { path: '**', renderMode: RenderMode.Client },
];
