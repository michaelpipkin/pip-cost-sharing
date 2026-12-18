import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { inject, Injectable, PLATFORM_ID } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import {
  ActivatedRouteSnapshot,
  RouterStateSnapshot,
  TitleStrategy,
} from '@angular/router';
import { articlePath } from '@features/help/articles/article.model';
import { ARTICLES } from '@features/help/articles/articles';
import { AnalyticsService } from './analytics.service';

const BASE_URL = 'https://pipsplit.com';

// Prerendered public routes. Keep in sync with app.routes.server.ts; the help
// articles come from their list, and scripts/generate-sitemap.js reads the
// prerendered pages' canonical URLs, so neither needs a hand-kept copy.
const INDEXABLE_ROUTES = new Set([
  '/',
  '/home',
  '/about',
  '/help',
  '/split',
  '/auth/login',
  '/auth/register',
  ...ARTICLES.map(articlePath),
]);

// Duplicate routes whose canonical URL is another route's.
const CANONICAL_ALIASES: Record<string, string> = {
  '/home': '/',
};

/**
 * Firebase Hosting serves each prerendered route from a directory
 * (e.g. split/index.html) and 301-redirects `/split` to `/split/`, so the
 * canonical URL of an indexable route must end with a slash to match the
 * URL Google actually lands on.
 */
export function canonicalUrlFor(path: string): string {
  if (!INDEXABLE_ROUTES.has(path)) {
    return `${BASE_URL}${path}`;
  }
  const target = CANONICAL_ALIASES[path] ?? path;
  return target === '/' ? `${BASE_URL}/` : `${BASE_URL}${target}/`;
}

@Injectable({
  providedIn: 'root',
})
export class PageTitleStrategyService extends TitleStrategy {
  protected readonly title = inject(Title);
  protected readonly document = inject(DOCUMENT);
  protected readonly analytics = inject(AnalyticsService);
  protected readonly meta = inject(Meta);
  protected readonly platformId = inject(PLATFORM_ID);

  override updateTitle(routerState: RouterStateSnapshot) {
    const title = this.buildTitle(routerState);
    const pageLink = routerState.url.split(/[?#]/)[0] || '/';
    const pageTitle = title === undefined ? 'PipSplit' : `PipSplit | ${title}`;

    this.title.setTitle(pageTitle);

    if (title !== undefined && isPlatformBrowser(this.platformId)) {
      const excludedScreens = [
        'Admin Reports',
        'App Error Log',
        'Email Delivery Log',
      ];
      if (!excludedScreens.includes(title)) {
        void this.analytics.logScreenView(title);
      }
    }

    const canonicalUrl = canonicalUrlFor(pageLink);
    this.updateCanonical(canonicalUrl);

    const shouldIndex = INDEXABLE_ROUTES.has(pageLink);
    if (shouldIndex) {
      this.meta.removeTag('name="robots"');
    } else {
      this.meta.updateTag({ name: 'robots', content: 'noindex' });
    }

    const leafRoute = this.getLeafRoute(routerState.root);
    const description = leafRoute.data['description'] as string | undefined;
    const ogTitle = (leafRoute.data['ogTitle'] as string | undefined) ?? pageTitle;

    if (description) {
      this.meta.updateTag({ name: 'description', content: description });
      this.meta.updateTag({ property: 'og:description', content: description });
      this.meta.updateTag({ name: 'twitter:description', content: description });
    }
    this.meta.updateTag({ property: 'og:title', content: ogTitle });
    this.meta.updateTag({ name: 'twitter:title', content: ogTitle });
    this.meta.updateTag({ property: 'og:url', content: canonicalUrl });
  }

  private getLeafRoute(route: ActivatedRouteSnapshot): ActivatedRouteSnapshot {
    while (route.firstChild) {
      route = route.firstChild;
    }
    return route;
  }

  private updateCanonical(href: string): void {
    const head = this.document.head;
    let link = head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!link) {
      link = this.document.createElement('link');
      link.setAttribute('rel', 'canonical');
      head.appendChild(link);
    }
    link.setAttribute('href', href);
  }
}
