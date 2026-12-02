# Design system: "Almanac" (Swiss editorial × neo-brutalist blocks)

The app is a personal almanac; **Money** is its first chapter. Splitter lives on as the **Split** part of Money.

## Names
- **Almanac**: the app (umbrella; more chapters later). Names live in `src/ui/brand.ts`.
- **Money**: the finance chapter. Its parts, numbered like a publication's sections:
  - **01 Spend**: where the money went (this month by default).
  - **02 Ledger**: every payment from every account; add one, import the SBI statement.
  - **03 Split**: shares to settle with friends (Splitwise summary, history).
- **Setup**: everything configured once: people, groups, saved items, item categories, capture, settings, capture log.

## Home shows only the main thing
Masthead (app, chapter, date) → this month's spend as the headline number → one action block when payments
wait to be split (or capture needs setting up) → the three parts as an index → Setup at the foot.

## Principles
- **Swiss structure:** flush-left, one column on a 16px grid, big tight display type, numbered sections, 2px ink
  rules between sections; no decoration that carries no information.
- **Brutalist blocks for what you act on:** buttons and the headline action are flat colour blocks with a 2px ink
  border and a hard offset shadow (no blur). Pressing one shifts it into its shadow; nothing else moves.
- **Calm where you read:** lists and numbers are plain ink on paper (finance needs legibility; NN/g warns
  neobrutalism can hurt it). Colour marks state, never decoration.
- **No icons or emoji:** typographic marks only (01, →, ✓).

## Tokens (`src/ui/theme.ts`)
- Paper `#F1ECE1`, card `#FFFCF5`, ink `#141414`, ink-soft `#56524A`, rule `#D8D1C1`.
- Red `#E4412B` (brand, the shadow of the primary button, the chosen month), yellow `#FFD23F` (waiting for
  you: to split), blue `#2F55E4` (links, data), green `#1E8C4E` (done).
- Type: Schibsted Grotesk (a news publisher's grotesk: display 900/800, headings 700, body 400/500);
  IBM Plex Mono for labels, dates and section numbers. Display tracking tight (−1 to −2), labels tracked wide.
- Radius 4 everywhere (blocks, chips, inputs); border 2px for blocks, 1.5px for chips/inputs.

## References
- Swiss / International Typographic Style: grid, asymmetric flush-left layout, objective sans type.
- Neo-brutalism: thick outlines, hard offset shadows, flat saturated fills (NN/g, design-trend write-ups);
  for finance keep it to actions and headers, keep figures clean.
