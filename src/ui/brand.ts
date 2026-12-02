// Names in one place (product/design-system.md): the app, its chapters, and the chapter's parts.
export const brand = {
  app: 'Almanac',
  chapter: 'Money',
  parts: {
    spend: { no: '01', name: 'Spend', about: 'Where it went' },
    ledger: { no: '02', name: 'Ledger', about: 'Every payment, every account' },
    split: { no: '03', name: 'Split', about: 'Shares to settle with friends' },
  },
} as const;
