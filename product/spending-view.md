# Spending view

Where my money went: this month so far by default, any of the last 6 months, or all 6.

## What counts as my spend
- Split payment → only my share (the share saved for "Me", person 1). No share for me → not counted.
- "Only mine" → the full amount.
- Not split yet → the full amount for now (marked, so it's clear it may go down).
- Investments and transfers to my own accounts → left out (not spending).
- Month = the payment's date (statement rows have a date only).

## Screen (Home → Spending)
1. **Months**: one column per month (last 6), amount on top; tap one to pick it. Starts on this month.
   "All 6 months" chip next to it.
2. **Total** for the pick, and how many payments.
3. **By category**: ranked bars, biggest first, amount + % of the total. One colour. Tap a bar to filter the
   list to that category (tap again to clear). "Not set" is its own bar, so unsorted spending is visible.
   - Chosen over a pie: 14 categories make thin slices and colours too close to tell apart; bars sort and
     compare exactly. Plain Views, no chart library, so it ships as an OTA update.
4. **Payments**: filter by account (SBI / ICICI UPI / ICICI card / …), sort Biggest or Newest. Each row: payee,
   category, date, my amount (and "of ₹X" when split). Tap → the payment (change category, split).

## Code
- `src/finance/spending.ts`: pure: mySpending, lastMonths, monthTotals, filterSpending, byCategory, sortSpending.
- `src/data/payments.ts`: myShares(db).
- `src/summary/money.ts`: shortRupees (₹950, ₹12.3k, ₹1.2L) for the month columns.
- `src/app/spending.tsx`: the screen; tile on Home.
