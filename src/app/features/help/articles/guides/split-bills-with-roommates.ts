import { Article } from '../article.model';

/** Guide: splitting household bills with roommates or a partner. */
export const SPLIT_BILLS_WITH_ROOMMATES: Article = {
  kind: 'guide',
  slug: 'split-bills-with-roommates',
  title: 'How to split household bills with roommates or a partner',
  summary:
    'Even splits, splitting by room size or income, recurring bills, and settling up each month.',
  description:
    'How to split rent, utilities and groceries fairly with roommates or a partner: evenly, by room size or by income, with a worked example.',
  ogTitle: 'How to split household bills with roommates – PipSplit',
  blocks: [
    {
      type: 'paragraph',
      text: "Sharing a home means sharing the bills: rent, electricity, internet, groceries, the occasional plumber. Most households start by splitting everything down the middle, and that works until it doesn't. One person has the bigger bedroom, someone works from home and runs the heat all day, or one partner earns a lot more than the other. This guide covers the common ways to divide household costs, walks through a month of real numbers, and shows how to keep track without a spreadsheet.",
    },
    { type: 'heading', text: 'Three ways to split a shared bill' },
    {
      type: 'paragraph',
      text: [
        { strong: 'Split it evenly.' },
        " Everyone pays the same share. It's simple, it feels fair when everyone uses about the same amount, and nobody has to do any math. It's the right default for things like internet, cleaning supplies and shared groceries.",
      ],
    },
    {
      type: 'paragraph',
      text: [
        { strong: 'Split by shares, for example by room size.' },
        " When the rooms aren't equal, the rent usually shouldn't be either. Give each person a number of shares that reflects what they get: say 1.5 shares for the primary bedroom with its own bathroom and 1 share for each standard room. Shares work like a ratio, so nobody has to turn them into percentages. Some households base the shares on square footage instead, which works just as well.",
      ],
    },
    {
      type: 'paragraph',
      text: [
        { strong: 'Split by percentage, for example by income.' },
        ' Couples often split shared costs by income, so each person puts in the same proportion of what they earn. If one partner earns 60% of the household income, they pay 60% of the shared bills. Mixing methods is common too: rent by income, groceries evenly.',
      ],
    },
    {
      type: 'paragraph',
      text: 'Whichever you choose, agree on it up front and write it down. Most money arguments in a shared home are about surprises, not amounts.',
    },
    { type: 'heading', text: 'Example: a month for three roommates' },
    {
      type: 'paragraph',
      text: 'Maya, Jordan and Sam share a three-bedroom apartment. Maya has the primary bedroom with its own bathroom, so they agree that Maya carries 1.5 shares of the rent and the other two 1 share each. Utilities and groceries they split evenly. This month:',
    },
    {
      type: 'list',
      items: [
        'Maya paid the rent: $2,450.',
        'Jordan paid the electricity ($126) and the internet ($75): $201.',
        'Sam did the big grocery run: $312.60.',
      ],
    },
    {
      type: 'table',
      caption: "Each person's share this month",
      columns: [
        { label: '', numeric: false },
        { label: 'Maya', numeric: true },
        { label: 'Jordan', numeric: true },
        { label: 'Sam', numeric: true },
      ],
      rows: [
        {
          cells: ['Rent (1.5 : 1 : 1 shares)', '$1,050.00', '$700.00', '$700.00'],
        },
        { cells: ['Utilities (even)', '$67.00', '$67.00', '$67.00'] },
        { cells: ['Groceries (even)', '$104.20', '$104.20', '$104.20'] },
        { cells: ['Share', '$1,221.20', '$871.20', '$871.20'], total: true },
        { cells: ['Paid', '$2,450.00', '$201.00', '$312.60'] },
        {
          cells: ['Balance', 'is owed $1,228.80', 'owes $670.20', 'owes $558.60'],
          total: true,
        },
      ],
    },
    {
      type: 'paragraph',
      text: "Maya paid $1,228.80 more than Maya's share, and Jordan and Sam owe it between them. Settling each pair separately takes three payments: Jordan pays Maya $633.00, Jordan pays Sam $37.20, and Sam pays Maya $595.80. Netting everything out takes two: Jordan pays Maya $670.20 and Sam pays Maya $558.60. Everyone ends up in the same place either way, with one less payment.",
    },
    { type: 'heading', text: 'Example: a couple splitting by income' },
    {
      type: 'paragraph',
      text: "Alex earns $78,000 a year and Priya earns $52,000. Together that's $130,000, so Alex earns 60% of it and Priya 40%, and they split shared costs the same way. Of a $1,850 mortgage payment, Alex pays $1,110 and Priya $740. Of $640 in groceries, Alex pays $384 and Priya $256. If their incomes change, they change the percentages from then on.",
    },
    { type: 'heading', text: 'How PipSplit handles it' },
    {
      type: 'paragraph',
      text: "PipSplit is a free app for exactly this, on the web and on Android. You create a group for your household and add everyone in it. Housemates who don't want an account can still be added by name, and you can invite them by email later.",
    },
    {
      type: 'list',
      items: [
        [
          { strong: 'Every expense gets its own split.' },
          " When you add an expense, you choose who's in on it and how to divide it: evenly, by amount, by percentage or by shares. PipSplit works out each person's amount and places any leftover cent, so the split always adds up to the total.",
        ],
        [
          { strong: 'Recurring bills take seconds.' },
          ' Save the rent or the internet bill as a memorized expense with its split already set. Each month, click + next to it and the expense form opens filled in: check the amount and date, then save.',
        ],
        [
          { strong: 'Categories show where the money goes.' },
          ' Tag expenses as rent, utilities or groceries, and the Summary page breaks down what each person owes by category.',
        ],
        [
          { strong: 'Settling up is one screen.' },
          " At the end of the month, set the date range on the Summary page. It shows what each pair owes and a Fewest Transfers table: the smallest set of payments that settles everyone, like the two payments above. If housemates add their Venmo, PayPal, Cash App or Zelle handles to their account, those show up when someone pays, and marking a payment records it in the group's history. PipSplit doesn't move money itself; you pay each other however you normally would.",
        ],
      ],
    },
    {
      type: 'image',
      name: 'split-methods',
      width: 602,
      height: 607,
      alt: "PipSplit's split form dividing $96.00 by shares: Alice has 2 shares (50%, $48.00), and Bob and Charlie have 1 share each (25%, $24.00 each).",
      caption:
        "Splitting by shares: a 2 : 1 : 1 ratio, with each person's percentage and amount worked out.",
    },
    {
      type: 'image',
      name: 'settle-up',
      width: 540,
      height: 744,
      alt: "PipSplit's Summary page for a group: a table of what each pair of members owes, and below it a Fewest Transfers Settlement table with the payments that settle the whole group.",
      caption:
        'The Summary page, with the Fewest Transfers table below what each pair owes.',
    },
    { type: 'heading', text: 'Tips for keeping the peace' },
    {
      type: 'list',
      items: [
        'Add expenses when they happen, not at the end of the month. It takes less time than reconstructing a month from bank statements.',
        'Attach the receipt or bill to the expense (a photo or a PDF) so nobody has to ask what it was for.',
        'Pick a settle-up day, like the first of the month, and use the same date range each time so every month settles on its own.',
        'Revisit the split when something changes: a new roommate, a raise, someone moving into the bigger room.',
      ],
    },
    {
      type: 'related',
      topics: ['getting-started', 'recurring-expenses', 'settling-up'],
    },
  ],
};
