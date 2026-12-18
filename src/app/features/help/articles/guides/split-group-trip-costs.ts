import { ROUTE_PATHS } from '@constants/routes.constants';
import { Article } from '../article.model';

/** Guide: splitting the costs of a group trip. */
export const SPLIT_GROUP_TRIP_COSTS: Article = {
  kind: 'guide',
  slug: 'split-group-trip-costs',
  title: 'How to split costs on a group trip',
  summary:
    'Who paid for what, splitting a rental by nights and rooms, and settling up when you get home.',
  description:
    'How to split a group trip fairly: track who paid for what, split a vacation rental by nights stayed, share groceries and the car, and settle up in fewer payments.',
  ogTitle: 'How to split costs on a group trip – PipSplit',
  blocks: [
    {
      type: 'paragraph',
      text: "Group trips are expensive in a particular way: lots of costs, paid by different people at different times, often for different parts of the group. One person books the house months ahead, someone else covers the groceries, and the rental car only matters to the four people who rode in it. By the last day, nobody is quite sure who's even. A little planning before you leave, and a fair way to split the big costs, solves most of it.",
    },
    { type: 'heading', text: "Decide how you'll split before you go" },
    {
      type: 'list',
      items: [
        [
          { strong: 'Who pays for the big things.' },
          " Usually one person puts the rental on a card. That's fine, as long as everyone agrees that every cost gets written down when it's paid.",
        ],
        [
          { strong: "What's shared and what's personal." },
          " The rental and the groceries are group costs; souvenirs and the extra round at the bar aren't. Settle the gray areas, like meals out, before the first one.",
        ],
        [
          { strong: 'What to do about partial stays.' },
          " If someone arrives a day late or leaves early, an even split of the rental charges them for nights they weren't there. Splitting by nights stayed is fairer, and easy once you see how it works.",
        ],
      ],
    },
    { type: 'heading', text: 'Splitting a rental by nights stayed' },
    {
      type: 'paragraph',
      text: "The fairest common method is to divide each night's cost among the people who stayed that night. Take a four-night rental that costs $1,600, or $400 a night, shared by five friends. Ana, Ben and Chris stay all four nights. Dee arrives in time for the second night. Eli stays the first two nights only.",
    },
    {
      type: 'table',
      caption: 'Who stayed each night',
      columns: [
        { label: 'Night', numeric: false },
        { label: 'Who stayed', numeric: false },
        { label: 'Cost each', numeric: true },
      ],
      rows: [
        { cells: ['1', 'Ana, Ben, Chris, Eli', '$100.00'] },
        { cells: ['2', 'All five', '$80.00'] },
        { cells: ['3', 'Ana, Ben, Chris, Dee', '$100.00'] },
        { cells: ['4', 'Ana, Ben, Chris, Dee', '$100.00'] },
      ],
    },
    {
      type: 'paragraph',
      text: "Adding up each person's nights gives Ana, Ben and Chris $380 each, Dee $280 and Eli $180: exactly $1,600. Nobody pays for a night they missed, and on the busiest night everyone pays a little less.",
    },
    {
      type: 'paragraph',
      text: "Rooms can matter too. If a couple gets the primary suite while someone else sleeps on the sofa bed, you can weight the rooms: rate the suite at 1.5 and the sofa bed at 0.5, compared with 1 for a standard room. Each night's cost is then divided by room, and each room's part is split among whoever is in it that night, so two people sharing the suite each pay less than one person who has it alone.",
    },
    { type: 'heading', text: 'Example: the rest of the trip' },
    {
      type: 'paragraph',
      text: 'The rental is the biggest cost, but rarely the only one. On this trip, Ana paid for the house. Ben bought $243 of groceries for all five. Chris rented a car for $210 and spent $54 on gas, and only Ana, Ben, Chris and Dee used it, since Eli drove separately.',
    },
    {
      type: 'table',
      caption: 'The whole trip',
      columns: [
        { label: '', numeric: false },
        { label: 'Ana', numeric: true },
        { label: 'Ben', numeric: true },
        { label: 'Chris', numeric: true },
        { label: 'Dee', numeric: true },
        { label: 'Eli', numeric: true },
      ],
      rows: [
        {
          cells: [
            'Rental (by nights)',
            '$380.00',
            '$380.00',
            '$380.00',
            '$280.00',
            '$180.00',
          ],
        },
        {
          cells: [
            'Groceries (5 ways)',
            '$48.60',
            '$48.60',
            '$48.60',
            '$48.60',
            '$48.60',
          ],
        },
        {
          cells: [
            'Car and gas (4 ways)',
            '$66.00',
            '$66.00',
            '$66.00',
            '$66.00',
            '–',
          ],
        },
        {
          cells: ['Share', '$494.60', '$494.60', '$494.60', '$394.60', '$228.60'],
          total: true,
        },
        { cells: ['Paid', '$1,600.00', '$243.00', '$264.00', '–', '–'] },
        {
          cells: [
            'Balance',
            'is owed $1,105.40',
            'owes $251.60',
            'owes $230.60',
            'owes $394.60',
            'owes $228.60',
          ],
          total: true,
        },
      ],
    },
    {
      type: 'paragraph',
      text: "Settling up takes four payments, all to Ana: Dee pays $394.60, Ben $251.60, Chris $230.60 and Eli $228.60. Ben and Chris don't need to pay each other back for the groceries and the gas separately, because netting it all out takes care of that.",
    },
    { type: 'heading', text: 'How PipSplit handles it' },
    {
      type: 'list',
      items: [
        [
          { strong: 'One group for the trip.' },
          " Create a group, choose the currency you'll be spending in, and add everyone, whether or not they have an account.",
        ],
        [
          { strong: 'Add costs as they happen.' },
          ' From your phone, take a photo of a receipt and PipSplit reads the total, tax, tip and line items, so you can assign items to the people who bought them and split the rest.',
        ],
        [
          { strong: 'A rental wizard for partial stays.' },
          " Enter the rental's cost and number of nights, uncheck the nights each person missed and, if you like, give rooms different rates. PipSplit turns the result into a split you can review before saving, and you can reopen the grid later if plans change.",
        ],
        [
          { strong: 'Split anything else among just the people involved,' },
          ' evenly, by amount, by percentage or by shares.',
        ],
        [
          { strong: "Settle up when you're home." },
          " The Summary page's Fewest Transfers table shows the smallest set of payments that settles the whole group, and Settle Group marks everything paid once those payments are made. You can also email a payment request, in one go, to everyone who owes money and has an account.",
        ],
      ],
    },
    {
      type: 'image',
      name: 'vacation-rental',
      width: 436,
      height: 798,
      alt: "PipSplit's Vacation Rental grid for a three-night stay costing $1,450: four guests, a checkbox for each night each guest stayed, and each guest's shares and amount, from $160.71 to $564.28.",
      caption:
        "The rental grid: uncheck the nights someone wasn't there, and the shares and amounts update.",
    },
    {
      type: 'paragraph',
      text: [
        'Only need to split a single rental, not a whole trip? ',
        { link: 'Quick split', path: ROUTE_PATHS.SPLIT },
        ' has the same night-by-night grid and needs no account.',
      ],
    },
    { type: 'heading', text: 'Tips' },
    {
      type: 'list',
      items: [
        "Log costs the same day. Reconstructing a week of spending from card statements on the drive home is nobody's idea of fun.",
        'Agree on the rental split before anyone books, especially if some people are coming for part of the trip.',
        'Settle up within a week of getting home, while everyone still remembers the details.',
      ],
    },
    {
      type: 'related',
      topics: ['vacation-rentals', 'adding-expenses', 'settling-up'],
      guides: ['split-restaurant-bill'],
    },
  ],
};
