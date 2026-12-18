import { TestBed } from '@angular/core/testing';
import { HelpContentService } from '@services/help-content.service';
import { beforeEach, describe, expect, it } from 'vitest';
import { Article, articlePath } from './article.model';
import { ARTICLES, topicForSection } from './articles';

const sectionIdsOf = (article: Article): string[] =>
  article.blocks.flatMap((block) =>
    block.type === 'helpSection' ? [block.sectionId] : []
  );

describe('ARTICLES', () => {
  let helpContent: HelpContentService;

  beforeEach(() => {
    helpContent = TestBed.inject(HelpContentService);
  });

  const topics = () => ARTICLES.filter((a) => a.kind === 'topic');
  const guides = () => ARTICLES.filter((a) => a.kind === 'guide');

  /** Every string anywhere in an article's blocks, with the key it sits under. */
  const stringsIn = (value: unknown, key = ''): [string, string][] => {
    if (typeof value === 'string') return [[key, value]];
    if (Array.isArray(value)) return value.flatMap((v) => stringsIn(v, key));
    if (value && typeof value === 'object') {
      return Object.entries(value).flatMap(([k, v]) => stringsIn(v, k));
    }
    return [];
  };

  it('every helpSection block names an existing section', () => {
    const missing = ARTICLES.flatMap(sectionIdsOf).filter(
      (id) => helpContent.getHelpSection(id) === undefined
    );

    expect(missing).toEqual([]);
  });

  it('every help section belongs to exactly one topic', () => {
    const used = topics().flatMap(sectionIdsOf);
    const all = helpContent.getAllHelpSections().map((s) => s.id);

    expect([...used].sort()).toEqual([...all].sort());
    expect(new Set(used).size).toBe(used.length);
  });

  it('slugs are unique per kind', () => {
    for (const kind of ['topic', 'guide'] as const) {
      const slugs = ARTICLES.filter((a) => a.kind === kind).map((a) => a.slug);
      expect(new Set(slugs).size).toBe(slugs.length);
    }
  });

  it('every slug is kebab-case', () => {
    for (const article of ARTICLES) {
      expect(article.slug).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
    }
  });

  it('lists the seven topics, then the three guides, in hub order', () => {
    expect(topics().map((a) => a.slug)).toEqual([
      'getting-started',
      'adding-expenses',
      'recurring-expenses',
      'vacation-rentals',
      'settling-up',
      'quick-split',
      'troubleshooting',
    ]);
    expect(guides().map((a) => a.slug)).toEqual([
      'split-bills-with-roommates',
      'split-group-trip-costs',
      'split-restaurant-bill',
    ]);
    expect(ARTICLES.findIndex((a) => a.kind === 'guide')).toBe(
      topics().length
    );
  });

  it('gives every article an intro paragraph first', () => {
    for (const article of ARTICLES) {
      expect(article.blocks[0]?.type).toBe('paragraph');
    }
  });

  it("titles every topic's og:title as a PipSplit help page", () => {
    for (const article of topics()) {
      expect(article.ogTitle).toBe(`${article.title} – PipSplit Help`);
    }
  });

  it("titles every guide's og:title as a PipSplit page", () => {
    for (const article of guides()) {
      expect(article.ogTitle).toMatch(/^\S.* – PipSplit$/);
    }
  });

  it('names only existing articles in related links', () => {
    const slugsOf = (kind: Article['kind']) =>
      new Set(ARTICLES.filter((a) => a.kind === kind).map((a) => a.slug));
    const topicSlugs = slugsOf('topic');
    const guideSlugs = slugsOf('guide');

    for (const article of ARTICLES) {
      for (const block of article.blocks) {
        if (block.type !== 'related') continue;
        expect(block.topics.filter((s) => !topicSlugs.has(s))).toEqual([]);
        expect((block.guides ?? []).filter((s) => !guideSlugs.has(s))).toEqual(
          []
        );
      }
    }
  });

  it('gives every table row one cell per column', () => {
    for (const article of ARTICLES) {
      for (const block of article.blocks) {
        if (block.type !== 'table') continue;
        for (const row of block.rows) {
          expect(row.cells, `${article.slug}: ${block.caption}`).toHaveLength(
            block.columns.length
          );
        }
      }
    }
  });

  it('keeps markup and HTML entities out of article text', () => {
    const suspect = ARTICLES.flatMap((article) =>
      stringsIn(article.blocks)
        .map(([, text]) => text)
        .filter((text) => /[<>]|&[a-z]+;|\\u[0-9a-f]{4}/i.test(text))
    );

    expect(suspect).toEqual([]);
  });

  it('points no guide at the register page', () => {
    const paths = guides().flatMap((article) =>
      stringsIn(article.blocks)
        .filter(([key]) => key === 'path')
        .map(([, path]) => path)
    );

    expect(paths.length).toBeGreaterThan(0);
    expect(paths.filter((path) => path.startsWith('/auth'))).toEqual([]);
  });

  it('gives only the restaurant guide a call to action', () => {
    const withCta = ARTICLES.filter((article) =>
      article.blocks.some((block) => block.type === 'callToAction')
    ).map((article) => article.slug);

    expect(withCta).toEqual(['split-restaurant-bill']);
  });

  it('troubleshooting ends with the report form', () => {
    const troubleshooting = ARTICLES.find((a) => a.slug === 'troubleshooting');

    expect(troubleshooting?.blocks.at(-1)).toEqual({ type: 'reportIssue' });
  });
});

describe('articlePath', () => {
  const article = (kind: Article['kind'], slug: string): Article => ({
    kind,
    slug,
    title: 't',
    summary: 's',
    description: 'd',
    blocks: [],
  });

  it('puts topics under /help', () => {
    expect(articlePath(article('topic', 'settling-up'))).toBe(
      '/help/settling-up'
    );
  });

  it('puts guides under /guides', () => {
    expect(articlePath(article('guide', 'x'))).toBe('/guides/x');
  });
});

describe('topicForSection', () => {
  it('finds the topic that shows a section', () => {
    expect(topicForSection('history')?.slug).toBe('settling-up');
    expect(topicForSection('scan-receipt')?.slug).toBe('adding-expenses');
  });

  it('returns undefined for an unknown section', () => {
    expect(topicForSection('nope')).toBeUndefined();
  });
});
