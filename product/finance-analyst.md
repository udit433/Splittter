# Next direction: from bill splitter to personal finance app (noted 2026-11-28, start 2026-11-29)

## Vision
- The app gets a **new name**. **Splitter becomes one part** of it; the second part is a **personal financial analyst**.
- **Track every payment** from all 3 sources, not only shopping apps:
  - SBI savings account (UPI)
  - ICICI savings account (UPI / debit)
  - ICICI credit card
- **Categorise every payment** by what it's for, e.g. personal, leisure, bike, … (list to be defined; must scale).
- **Weekly and monthly analysis:** where the money goes, biggest categories, trends.
- **Splits are excluded from my spending:** for a split payment only my share counts (flatmates' shares are
  money owed back, not my spend). ✅ Confirmed.

## Problem 1: SBI payments are missing
- ICICI account and ICICI card SMS arrive reliably. **SBI SMS have stopped arriving** (bank side, not Splitter).
- Idea: **fetch the SBI statement on a schedule** (end of day, or every 2–3 days) and import the transactions.
- Research (2026-11-28):
  | Route | Verdict |
  |---|---|
  | SBI public API for personal accounts | None found (API banking is for corporates) |
  | Our app as Account Aggregator FIU | ❌ Needs an RBI-regulated licence + Sahamati certification; sandboxes give mock data only |
  | AA app as a bridge (e.g. Fold pulls SBI daily via AA) | Works, official, no passwords, but CSV export is now paid (Fold Plus) and a third party sees all bank data |
  | Script that logs into OnlineSBI by itself | ❌ Login needs password + OTP (SMS or SBI Secure OTP app); automating it breaks bank terms, risks a locked account, means storing the password |
  | Read YONO's screen | ❌ Banking apps refuse to run with an accessibility service on (seen with GPay/ICICI); we never read banking apps |
  | SMS "ESTMT" request → e-mailed encrypted PDF | Depends on SBI's SMS channel (the broken one) + reading e-mail; brittle |
  | GPay statement / Google Takeout | Only GPay-made payments; Takeout schedule is every 2 months at best |
  | **You download the statement (OnlineSBI/YONO, Excel or PDF) → share/pick it in the app → import** | ✅ Recommended first: official, no stored credentials, ~1 min every 2–3 days with a reminder |
- **SBI WhatsApp banking (owner's idea, tried it, works):** +91 90226 90226 (verified badge; registered once by
  SMS `WAREG <account no>` to +91 72089 33148). "Hi" → menu → mini statement. Count unconfirmed: sources say
  last 5, some say up to 10. Run once at ~9 PM to cover the day.
  - SBI sees an ordinary WhatsApp chat from the registered number, so there's nothing for SBI to block.
  - **WhatsApp's own terms forbid automated messaging** from personal accounts (bans possible without warning). Very
    low risk at 1 message a day, but the risk is to the WhatsApp account, not the bank account.
  - Proposed: **semi-automatic**. 9 PM notification → tap → WhatsApp opens the SBI chat, Splitter's screen reader is
    on for WhatsApp for ~3 min only, and only the SBI chat is read → you tap Send + "Mini statement" → Splitter
    reads the reply, adds new payments (de-duplicated), turns off. Fully automatic tapping = possible, but it's the
    part WhatsApp's terms forbid: owner's call.
  - Needs: one sample reply (account no. masked); typical max SBI payments per day (>5 → run twice a day).
  - Gaps beyond 5–10 a day are caught by the occasional full statement import (below).
  - **Tried 2026-11-30: the mini statement is useless for us**: last 5 lines of date + amount + "DR,BY TRFR" only,
    no payee. → Use WhatsApp's **Account statement** instead (SBI's WhatsApp page lists a PDF statement; third-party
    guides: OTP step, up to 250 transactions; PDF password rule unconfirmed).
  - **Scripting WhatsApp, researched 2026-11-30 (must be free):**
    | Way | Cost | Risk | Verdict |
    |---|---|---|---|
    | Splitter's own screen reader drives the real WhatsApp app on the phone (taps the menu, saves the PDF) | ₹0 | WhatsApp sees its normal app; 1 chat/day with a business you're registered with. Terms still forbid automated messaging → very low but not zero | ✅ Only viable way |
    | WhatsApp Web libraries (Baileys, whatsapp-web.js) on a PC/server | ₹0 libs, but an always-on computer | Unofficial clients are detected; higher ban risk; links your WhatsApp to a script | ❌ |
    | Official WhatsApp Business Cloud API | Paid per message from Oct 2026 (third-party reports) | Your personal number would have to move to the API (no normal WhatsApp on it); SBI needs the registered number | ❌ |
  - Limits of the on-device way: phone must be **unlocked with the screen on** (start it from the 9 PM notification);
    banking/payment apps are blocked for the ~30 s it runs; the OTP (if any) comes by SMS, which SBI may not deliver.
  - PDF on the phone: decrypt + read text with Android's PDF tools (password support version to verify), or render
    pages and let Gemini (free) read them.
  - **Tried 2026-11-30:** OTP asked, arrives by SMS instantly (so SBI SMS do reach the phone: it's the debit alerts
    that are missing). Any period offered; use the default **1st of the month → today** (overlap is fine, rows are
    de-duplicated). PDF is password-protected with a fixed password → entered once in Settings, kept in the
    Keystore (never in config.yml or code: it's built from personal details).
  - **Statement format (WhatsApp PDF, Nov 2026, 5 pages, 63 rows):** text extracts cleanly (no OCR/LLM needed; parse
    on the phone, nothing leaves it). Row = `Txn date  Value date  Description…  amount  balance`; description wraps
    over lines (join, then split by `/`). Debit vs credit: from the balance change (and WDL/DR vs DEP/CR).
    - `WDL TFR UPI/DR/<12-digit UPI ref>/<payee, cut to 8 chars>/<payee bank>/<UPI id, cut>/<note>` — 58 rows
    - `DEP TFR UPI/CR/…` or `DEP TFR IMPS/<ref>/…` — money in
    - `DIRECT DR <account> OF <own name>` — transfer to own account (not spend)
    - `POS ATM PURCH <gateway> <ref><MERCHANT> <city>` — card purchase
    - Example: 8 × ₹5,000 to `groww.iccl` = investments, not spend → finance needs transfer / investment / income
      types besides spend.
  - **De-duplication:** the UPI ref in `UPI/DR/<ref>/` is the same ref SBI's SMS ("Refno") and UPI apps show →
    exact match. Hand-added payments: same account + amount + day → linked, not added twice.
  - **Reading the PDF on the phone:** decrypt + extract text natively (candidate: PdfBox-Android, Apache-2.0, works
    on every Android version; or Android's own PdfRenderer if the phone is new enough: to verify). Then a
    deterministic parser (unit-tested on a synthetic copy of this format; the real PDF stays out of git).
  - **Flow (proposed):** 9 PM notification → tap → WhatsApp opens the SBI chat, reader on for ~3 min → Splitter taps
    "Hi" → Account statement → default period → **you type the OTP** (a human step each run) → Splitter taps the
    PDF to download → reads it from WhatsApp's Documents folder (one-time folder permission) → adds new SBI rows →
    reader off, notification "N new SBI payments".
- Plan: **WhatsApp mini statement daily first** (shared parts: import + de-duplicate into the ledger). Then the
  **statement importer** (SBI Excel/PDF picked in the app) as the occasional backstop for days with more payments
  than the mini statement shows.
- Still worth fixing the SBI SMS at the bank: SMS is real-time; statements are the backstop.
- Needed from the owner: how OnlineSBI login works today (OTP by SMS or Secure OTP app); one SBI statement in
  Excel (and PDF) to see its columns (personal data removed); whether SBI UPI payments go mostly through GPay.
- Statement import must **de-duplicate** against SMS and hand-added payments (same amount/date/ref no.).

## Problem 2: Rapido (and Uber-like rides)
- Add Rapido to the target apps (package id still to verify).
- **The payee is the driver, not the company:** the UPI SMS shows a person's name, so merchant keywords can't
  recognise it. → Capture the **driver's name** from the Rapido ride screen and link the payment by
  **driver name + time**.
- **The fare isn't fixed:** the amount paid often differs from the quoted fare (waiting time, route changes).
  → Matching can't require an exact amount: allow a tolerance, or use the final-fare screen if it is captured.
- Same approach later for Uber / Ola / other ride apps.

## Shape of the change (to design)
- **A ledger of all transactions** becomes the core; "split" becomes one optional step on a transaction.
- Spending categories (finance) are separate from item categories (who-eats-what for splits).
- Every source (SMS, statement import, hand-added, ride/shop captures) feeds the same ledger.
- Constraints carry over: on-device only, no backend, free LLMs only, simple light UI, careful with
  security and battery.

## Deferred
- Part 3 (smart "who's in", Wi-Fi presence) waits until after this.

## Build plan (decided 2026-11-30)
- **SBI: manual for now** (owner's call, no WhatsApp automation): in the SBI WhatsApp chat ask for the account
  statement → **Share → Splitter** → Splitter opens it with the password from Settings (Keystore) and imports
  every SBI payment of the **last 6 months** (statement may be longer; older rows skipped). Receiving the share:
  `expo-sharing` (SDK 58, Android share intent: experimental). Reading the PDF: own Kotlin module with
  PdfBox-Android 2.0.27.0 (decrypt + text) → statement parser in TypeScript (unit-tested).
- **Spending categories** (separate from item categories): Groceries, Food & dining, Commute, Fuel, Bike maintenance,
  Entertainment & subscriptions, Clothing, Shopping, Rent, Maid & home help, Bills & recharges, Health & fitness,
  Travel, Other; not spending: Investments, Own accounts. Every payment gets one: learned payee → brand keyword table
  (10–15 major Indian brands per category, `src/finance/brandKeywords.ts`) → else "pick one".
  Picking one for a payee **saves it** (payee name / UPI id → category) and is used automatically next time.
- Review screen: category dropdown + the split (optional). "Only mine" = full amount is my spend.
- Next after this: **Rapido** capture (driver name + fare tolerance), then the weekly/monthly analysis screens.

## Statement import, weekly (2026-12-01)
- The statement is shared about once a week. Its rows from the last 8 days come in "to split"; older ones as "only mine".
- Captured carts/order pages are kept 8 days (was: last 100 per app), so a week-old statement payment still finds its cart.
- On the phone, PdfBox orders text by position: a row's amounts can sit mid-description. The parser takes the one
  amount pair anywhere in the row; payee = the part after `UPI/DR/<ref>/` (nothing after it required).
- Importing again fixes the payee of rows read badly before (by reference, or by date+amount+balance when the
  reference was missed); the owner's category stays. The result screen lists where every debit went.
- Payee rename: per payee (UPI id, else bank name), applies to all their payments; empty = back to the bank name.
- Own spending categories: "+ New category" in the category dropdown; they count as spending.
