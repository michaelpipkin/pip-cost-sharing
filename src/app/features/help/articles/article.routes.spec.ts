import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Route, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { describe, expect, it } from 'vitest';
import { articlePath } from './article.model';
import { ARTICLE_ROUTES } from './article.routes';
import { ARTICLES } from './articles';

@Component({ selector: 'app-hub-stub', template: 'hub' })
class HubStubComponent {}

describe('ARTICLE_ROUTES', () => {
  const routeFor = (path: string): Route | undefined =>
    ARTICLE_ROUTES.find((route) => route.path === path);

  it('creates one route per article', () => {
    for (const article of ARTICLES) {
      expect(routeFor(articlePath(article).slice(1))).toBeDefined();
    }
  });

  it("gives each route the article's title, description and og:title", () => {
    const settlingUp = ARTICLES.find((a) => a.slug === 'settling-up')!;
    const route = routeFor('help/settling-up')!;

    expect(route.title).toBe('Settling up');
    expect(route.data?.['article']).toBe(settlingUp);
    expect(route.data?.['description']).toBe(settlingUp.description);
    expect(route.data?.['ogTitle']).toBe('Settling up – PipSplit Help');
    expect(route.loadComponent).toBeTypeOf('function');
  });

  it("gives a guide route the guide's title and og:title", () => {
    const route = routeFor('guides/split-restaurant-bill')!;

    expect(route.title).toBe('How to split a restaurant bill');
    expect(route.data?.['ogTitle']).toBe(
      'How to split a restaurant bill – PipSplit'
    );
  });

  it.each([
    '/help/nope',
    '/help/nope/deeper',
    '/guides',
    '/guides/nope',
    '/guides/nope/deeper',
  ])(
    'redirects the unknown help or guide path %s to the hub',
    async (url) => {
      TestBed.configureTestingModule({
        providers: [
          provideRouter([
            { path: 'help', component: HubStubComponent },
            ...ARTICLE_ROUTES,
          ]),
        ],
      });
      const harness = await RouterTestingHarness.create();

      await harness.navigateByUrl(url);

      expect(TestBed.inject(Router).url).toBe('/help');
    }
  );
});
