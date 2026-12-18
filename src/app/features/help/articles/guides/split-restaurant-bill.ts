import { ROUTE_PATHS } from '@constants/routes.constants';
import { Article } from '../article.model';

/** Guide: splitting a restaurant bill. */
export const SPLIT_RESTAURANT_BILL: Article = {
  kind: 'guide',
  slug: 'split-restaurant-bill',
  title: 'How to split a restaurant bill',
  summary:
    'Splitting evenly or by what you ordered, sharing appetizers, and dividing tax and tip fairly.',
  description:
    'How to split a restaurant bill fairly: evenly or by what you ordered, with shared appetizers and tax and tip split in proportion. Free calculator, no sign-up.',
  ogTitle: 'How to split a restaurant bill – PipSplit',
  blocks: [
    {
      type: 'paragraph',
      text: "The check arrives and everyone reaches for the calculator on their phone. Splitting a restaurant bill is a small problem, but it comes up all the time, and the quick answer of dividing by the number of people isn't always fair. Here's how to choose a method, what to do about shared dishes, tax and tip, and a worked example with real numbers.",
    },
    { type: 'heading', text: 'Split evenly, or pay for what you ordered?' },
    {
      type: 'paragraph',
      text: [
        { strong: 'Splitting evenly' },
        " is fast, and it's the right call when everyone ordered about the same, or when the same group eats out together often and it evens out over time. It's less fair when orders differ a lot: whoever had a salad and water ends up helping to pay for someone else's steak and cocktails.",
      ],
    },
    {
      type: 'paragraph',
      text: [
        { strong: 'Paying for what you ordered' },
        " is the fairest method, but it's easy to get the details wrong. Adding up your own items isn't enough, because the bill also includes things that belong to everyone: shared dishes, tax and tip.",
      ],
    },
    { type: 'heading', text: 'Shared dishes, tax and tip' },
    {
      type: 'list',
      items: [
        [
          { strong: 'Shared dishes' },
          ', like appetizers, a bottle of wine for the table or desserts passed around, are split evenly among the people who shared them.',
        ],
        [
          { strong: 'Tax and tip' },
          " are split in proportion to what each person spent. If your food was 30% of the bill, you pay 30% of the tax and tip. That's how the tax was charged in the first place, and a tip is usually a percentage of the bill anyway.",
        ],
      ],
    },
    {
      type: 'paragraph',
      text: 'Splitting tax and tip evenly instead quietly charges light eaters more than their share and heavy orderers less.',
    },
    { type: 'heading', text: 'Example: dinner for four' },
    {
      type: 'paragraph',
      text: 'Four friends go out to dinner. Lee orders an $18 dish, Riley $24, Jo $32 and Kai $14, and they share a $16 appetizer. The food comes to $104. Tax is 8% ($8.32), and they tip 20% on the food before tax ($20.80), so the total is $133.12.',
    },
    {
      type: 'list',
      ordered: true,
      items: [
        'Split the appetizer evenly: $4 each.',
        "Add each person's own order. Lee's subtotal is $22, Riley's $28, Jo's $36 and Kai's $18, which adds up to the $104 food total.",
        'Split the tax and tip, $29.12 together, in proportion. $29.12 is 28% of $104, so each person adds 28% to their subtotal.',
      ],
    },
    {
      type: 'table',
      caption: 'What each person pays',
      columns: [
        { label: '', numeric: false },
        { label: 'Own order', numeric: true },
        { label: 'Appetizer', numeric: true },
        { label: 'Tax and tip', numeric: true },
        { label: 'Pays', numeric: true },
      ],
      rows: [
        { cells: ['Lee', '$18.00', '$4.00', '$6.16', '$28.16'] },
        { cells: ['Riley', '$24.00', '$4.00', '$7.84', '$35.84'] },
        { cells: ['Jo', '$32.00', '$4.00', '$10.08', '$46.08'] },
        { cells: ['Kai', '$14.00', '$4.00', '$5.04', '$23.04'] },
        {
          cells: ['Total', '$88.00', '$16.00', '$29.12', '$133.12'],
          total: true,
        },
      ],
    },
    {
      type: 'paragraph',
      text: "An even split would have been $33.28 each. Kai would have paid $10.24 more than Kai's fair share, and Jo $12.80 less.",
    },
    { type: 'heading', text: 'How PipSplit handles it' },
    {
      type: 'paragraph',
      text: [
        "PipSplit's Quick split calculator does this math for you, free and without an account. Enter the total, put the tax and tip together in the Proportional Amount field (every amount field in PipSplit does arithmetic, so you can type ",
        { code: '8.32+20.80' },
        "), then enter each person's own order. Whatever is left, here the appetizer, is split evenly, and the tax and tip are divided in proportion. Generate Summary shows each person's breakdown, and one click copies it for your group chat. The same page also splits evenly, by percentage or by shares, in whatever currency you choose.",
      ],
    },
    {
      type: 'image',
      name: 'proportional',
      width: 296,
      height: 639,
      alt: "PipSplit's expense summary for a $65.33 bill: for each of Alice, Bob and Charlie it lists their own items, their part of the evenly shared amount, and their proportional part of tax and tip.",
      caption:
        'The summary Quick split produces: own items, shared items, and a proportional share of tax and tip.',
    },
    {
      type: 'paragraph',
      text: 'If you eat out with the same people often, a PipSplit group keeps a running tab instead of settling every meal on the spot. In a group, you can photograph the receipt and PipSplit reads the line items, tax and tip. Assign each item to whoever ordered it and leave shared items unassigned: those are split evenly, and the tax and tip are split in proportion, just like in the example above.',
    },
    {
      type: 'image',
      name: 'receipt-scan',
      width: 668,
      height: 844,
      alt: "PipSplit's receipt scanner after reading a $148.10 restaurant receipt: each line item is assigned to the person who ordered it or marked as shared, with totals for each person, for the shared items, and for tax and tip.",
      caption:
        'A scanned receipt: shared items are split evenly, tax and tip in proportion.',
    },
    { type: 'heading', text: 'Tips' },
    {
      type: 'list',
      items: [
        'Agree on the method before you order, especially in a big group.',
        "It's usually quicker for one person to pay and the others to pay them back than to ask the server to split the check several ways.",
        'Count the tip on the food total before tax, unless your group prefers otherwise. Either way, say so up front.',
      ],
    },
    {
      type: 'callToAction',
      text: "Got a bill to split right now? Try the calculator. It's free, and there's nothing to sign up for.",
      label: 'Split a bill now',
      path: ROUTE_PATHS.SPLIT,
    },
    {
      type: 'related',
      topics: ['quick-split', 'adding-expenses'],
      guides: ['split-group-trip-costs'],
    },
  ],
};
