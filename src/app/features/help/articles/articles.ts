import { Article, ArticleBlock } from './article.model';
import { SPLIT_BILLS_WITH_ROOMMATES } from './guides/split-bills-with-roommates';
import { SPLIT_GROUP_TRIP_COSTS } from './guides/split-group-trip-costs';
import { SPLIT_RESTAURANT_BILL } from './guides/split-restaurant-bill';

const sections = (...ids: string[]): ArticleBlock[] =>
  ids.map((sectionId) => ({ type: 'helpSection', sectionId }));

const topic = (
  article: Omit<Article, 'kind' | 'ogTitle' | 'blocks'> & {
    intro: string;
    blocks: ArticleBlock[];
  }
): Article => {
  const { intro, blocks, ...rest } = article;
  return {
    kind: 'topic',
    ...rest,
    ogTitle: `${rest.title} – PipSplit Help`,
    blocks: [{ type: 'paragraph', text: intro }, ...blocks],
  };
};

/**
 * Every public help page: the help topics, then the scenario guides, each
 * list in the order the Help page shows it. Each article gets its own
 * prerendered, indexable route (article.routes.ts, app.routes.server.ts,
 * PageTitleStrategyService), and every help section appears on exactly one
 * topic.
 */
export const ARTICLES: readonly Article[] = [
  topic({
    slug: 'getting-started',
    title: 'Getting started: groups, members & categories',
    summary:
      'Create a group, add the people you share costs with, and set up categories.',
    description:
      'How to set up PipSplit: create a group, add and invite members, and organize expenses with categories.',
    intro:
      "Everything in PipSplit happens inside a group. Here's how to create one, add the people you share costs with, and set up categories to keep expenses organized.",
    blocks: sections('groups', 'members', 'categories'),
  }),
  topic({
    slug: 'adding-expenses',
    title: 'Adding expenses',
    summary:
      'Record shared expenses, split them evenly or unevenly, and create them from a receipt photo.',
    description:
      'How to add, edit and split shared expenses in PipSplit, by amount, percentage or shares, including creating an expense from a receipt.',
    intro:
      'Expenses are the heart of PipSplit. This page covers the expense list, adding and editing an expense, and creating one straight from a photo of a receipt.',
    blocks: sections('expenses', 'add-edit-expenses', 'scan-receipt'),
  }),
  topic({
    slug: 'recurring-expenses',
    title: 'Recurring expenses',
    summary:
      'Save bills you enter often, like rent or utilities, and add them again in a couple of taps.',
    description:
      'How to use memorized expenses in PipSplit to save recurring bills like rent and utilities and add them again quickly.',
    intro:
      "If you split the same bills every month, memorized expenses save you from typing them in again. Here's how to save one, use it, and keep it up to date.",
    blocks: sections('memorized-expenses', 'add-edit-memorized'),
  }),
  topic({
    slug: 'vacation-rentals',
    title: 'Vacation rentals',
    summary:
      'Split a rental fairly when guests stay different nights or in different rooms.',
    description:
      'How to split a vacation rental in PipSplit by nights and rooms, so each guest pays for the nights they stayed.',
    intro:
      "When not everyone stays the same nights, an even split isn't fair. PipSplit's vacation rental tool splits the cost by who stayed which nights, and in which room.",
    blocks: sections('vacation-rental'),
  }),
  topic({
    slug: 'settling-up',
    title: 'Settling up',
    summary:
      'See who owes whom, record payments, and look back at past payments.',
    description:
      'How to settle up in PipSplit: see who owes whom in the summary, record payments, and review payment history.',
    intro:
      'Once expenses are in, PipSplit works out who owes whom. This page covers the summary, recording payments, and looking back at past payments.',
    blocks: sections('summary', 'history', 'history-detail'),
  }),
  topic({
    slug: 'quick-split',
    title: 'Quick split, no account needed',
    summary: 'Split a single bill right now, without signing up.',
    description:
      "How to use PipSplit's free split calculator to divide one bill by amount, percentage or shares, with no account needed.",
    intro:
      'Need to split one bill, like a dinner check, without setting up a group? The split calculator works without an account.',
    blocks: sections('split'),
  }),
  topic({
    slug: 'troubleshooting',
    title: 'Troubleshooting',
    summary:
      "What to do if PipSplit can't verify your device, and how to report a problem.",
    description:
      'Fixes for common PipSplit problems, including the "can\'t verify your device" message, and how to report an issue.',
    intro:
      "Having trouble? Start here. If your problem isn't covered, use the form at the bottom of this page to let us know.",
    blocks: [...sections('cant-verify-device'), { type: 'reportIssue' }],
  }),
  SPLIT_BILLS_WITH_ROOMMATES,
  SPLIT_GROUP_TRIP_COSTS,
  SPLIT_RESTAURANT_BILL,
];

/** The help topic that shows a given help section, if any. */
export function topicForSection(sectionId: string): Article | undefined {
  return ARTICLES.find(
    (article) =>
      article.kind === 'topic' &&
      article.blocks.some(
        (block) => block.type === 'helpSection' && block.sectionId === sectionId
      )
  );
}
