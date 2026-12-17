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

  it('lists the seven topics in hub order and no guides', () => {
    expect(topics().map((a) => a.slug)).toEqual([
      'getting-started',
      'adding-expenses',
      'recurring-expenses',
      'vacation-rentals',
      'settling-up',
      'quick-split',
      'troubleshooting',
    ]);
    expect(ARTICLES.filter((a) => a.kind === 'guide')).toEqual([]);
  });

  it('gives every topic an intro paragraph first', () => {
    for (const article of topics()) {
      expect(article.blocks[0]?.type).toBe('paragraph');
    }
  });

  it("titles every topic's og:title as a PipSplit help page", () => {
    for (const article of topics()) {
      expect(article.ogTitle).toBe(`${article.title} – PipSplit Help`);
    }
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
