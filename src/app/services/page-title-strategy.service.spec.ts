import { describe, it, expect, beforeEach, vi } from 'vitest';
import { DOCUMENT } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { Meta, Title } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { AnalyticsService } from '@services/analytics.service';
import { createMockAnalyticsService } from '@testing/test-helpers';
import {
  canonicalUrlFor,
  PageTitleStrategyService,
} from './page-title-strategy.service';

describe('PageTitleStrategyService', () => {
  let service: PageTitleStrategyService;
  let titleService: Title;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        PageTitleStrategyService,
        Title,
        provideRouter([]),
        { provide: AnalyticsService, useValue: createMockAnalyticsService() },
      ],
    });
    service = TestBed.inject(PageTitleStrategyService);
    titleService = TestBed.inject(Title);
  });

  const fakeRouterState = (url: string): any => ({
    url,
    root: { firstChild: null, data: {} },
  });

  it('should set title with "PipSplit | " prefix when a title is found', () => {
    vi.spyOn(service as any, 'buildTitle').mockReturnValue('Expenses');
    const setTitleSpy = vi.spyOn(titleService, 'setTitle');

    service.updateTitle(fakeRouterState('/expenses'));

    expect(setTitleSpy).toHaveBeenCalledWith('PipSplit | Expenses');
  });

  it('should set default title when buildTitle returns undefined', () => {
    vi.spyOn(service as any, 'buildTitle').mockReturnValue(undefined);
    const setTitleSpy = vi.spyOn(titleService, 'setTitle');

    service.updateTitle(fakeRouterState('/expenses'));

    expect(setTitleSpy).toHaveBeenCalledWith('PipSplit');
  });

  it('should include the full route title in the page title', () => {
    vi.spyOn(service as any, 'buildTitle').mockReturnValue('History');
    const setTitleSpy = vi.spyOn(titleService, 'setTitle');

    service.updateTitle(fakeRouterState('/history'));

    expect(setTitleSpy).toHaveBeenCalledWith('PipSplit | History');
  });

  describe('canonical URL', () => {
    const canonicalHref = () =>
      TestBed.inject(DOCUMENT)
        .head.querySelector('link[rel="canonical"]')
        ?.getAttribute('href');
    const ogUrl = () =>
      TestBed.inject(Meta).getTag('property="og:url"')?.content;

    beforeEach(() => {
      vi.spyOn(service as any, 'buildTitle').mockReturnValue('Page');
    });

    it.each([
      ['/split', 'https://pipsplit.com/split/'],
      ['/help', 'https://pipsplit.com/help/'],
      ['/auth/register', 'https://pipsplit.com/auth/register/'],
      ['/split?ref=reddit', 'https://pipsplit.com/split/'],
      ['/help#contact', 'https://pipsplit.com/help/'],
    ])('adds a trailing slash for prerendered route %s', (url, expected) => {
      service.updateTitle(fakeRouterState(url));

      expect(canonicalHref()).toBe(expected);
      expect(ogUrl()).toBe(expected);
    });

    it.each(['/', '', '/home'])(
      'points %s at the site root',
      (url) => {
        service.updateTitle(fakeRouterState(url));

        expect(canonicalHref()).toBe('https://pipsplit.com/');
      }
    );

    it('leaves non-indexable routes without a trailing slash and marks them noindex', () => {
      service.updateTitle(fakeRouterState('/expenses'));

      expect(canonicalHref()).toBe('https://pipsplit.com/expenses');
      expect(TestBed.inject(Meta).getTag('name="robots"')?.content).toBe(
        'noindex'
      );
    });

    it('does not mark help topic pages noindex', () => {
      service.updateTitle(fakeRouterState('/expenses'));
      service.updateTitle(fakeRouterState('/help/settling-up'));

      expect(TestBed.inject(Meta).getTag('name="robots"')).toBeNull();
    });

    it('removes a previous noindex tag on an indexable route', () => {
      service.updateTitle(fakeRouterState('/expenses'));
      service.updateTitle(fakeRouterState('/split'));

      expect(TestBed.inject(Meta).getTag('name="robots"')).toBeNull();
    });

    it('reuses a single canonical link element across navigations', () => {
      service.updateTitle(fakeRouterState('/split'));
      service.updateTitle(fakeRouterState('/help'));

      const links = TestBed.inject(DOCUMENT).head.querySelectorAll(
        'link[rel="canonical"]'
      );
      expect(links).toHaveLength(1);
    });
  });
});

describe('canonicalUrlFor', () => {
  it('maps the root and /home to the root URL', () => {
    expect(canonicalUrlFor('/')).toBe('https://pipsplit.com/');
    expect(canonicalUrlFor('/home')).toBe('https://pipsplit.com/');
  });

  it('gives help topic pages a trailing-slash canonical', () => {
    expect(canonicalUrlFor('/help/settling-up')).toBe(
      'https://pipsplit.com/help/settling-up/'
    );
    expect(canonicalUrlFor('/help/troubleshooting')).toBe(
      'https://pipsplit.com/help/troubleshooting/'
    );
  });

  it('gives guide pages a trailing-slash canonical', () => {
    expect(canonicalUrlFor('/guides/split-restaurant-bill')).toBe(
      'https://pipsplit.com/guides/split-restaurant-bill/'
    );
  });

  it('adds a trailing slash to prerendered routes only', () => {
    expect(canonicalUrlFor('/about')).toBe('https://pipsplit.com/about/');
    expect(canonicalUrlFor('/expenses')).toBe('https://pipsplit.com/expenses');
  });
});
