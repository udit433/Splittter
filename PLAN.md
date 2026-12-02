# Splitter — Plan

Personal Android app (sideloaded APK, single user, not on Play Store). Watches bank SMS for
spends, figures out what was bought, splits items among flatmates based on food preferences,
keeps an offline history, and produces a weekly per-group summary to copy into Splitwise.

**Next direction (from 2026-11-29):** the app becomes a broader personal finance app (new name), with Splitter as
one part: track and categorise every payment from all 3 sources, weekly/monthly analysis, SBI statement import,
Rapido driver matching. See [product/finance-analyst.md](product/finance-analyst.md).
**Since 2026-12-02 the app is "Almanac"**; finances are its **Money** chapter (01 Spend · 02 Ledger · 03 Split, where
Split is this splitter). Package id `com.splitter.app` and EAS slug stay. See [product/design-system.md](product/design-system.md).

**Splitwise constraint:** all third-party API access (API key and OAuth) requires Splitwise Pro,
and access stops when Pro lapses. We don't pay for Pro unless the weekly copy-paste proves painful.

---

## 1. Core flow

```
Bank SMS (ICICI acct / SBI acct / ICICI CC)
  → parse: amount, account/card, merchant, time   (ignore credits, OTPs)
  → identify merchant
      ├─ known app (Zepto, Blinkit, Instamart, Flipkart Minutes, Ownly/Rapido, Swiggy, Zomato)
      │     → match against "pending cart" captured from the app's screen (same amount, ~30 min)
      │     → no match: notify "Open the order in <app> to capture items" or share screenshot
      └─ unknown merchant
            → pop-up: "₹X at <merchant> — split?"  [Split] [Ignore]
            → Split: attach bill photo → parse → continue
  → tag items (milk / egg / chicken / alcohol / veg / …)
  → apply preference rules + suggest who's included
  → review screen (edit anything) → save to on-device history
Weekly (or monthly): roll up history per group → one Splitwise entry per group
  ("split by exact amounts", free tier) with copyable per-person amounts + item list for notes
```

Fees, taxes and delivery charges are split proportionally to each person's item share;
discounts are subtracted the same way.

---

## 2. Feasibility findings

| Piece | Status | Notes |
|---|---|---|
| Read bank SMS | ✅ | Sideloaded app may hold SMS permission (no Play policy). Android 15+ requires "Allow restricted settings" once. |
| GPay / card APIs | ❌ | GPay has no public API; Account Aggregator needs an FIU licence. SMS is the source. |
| Item details via email | ❌ | Blinkit, Zepto, Instamart, Flipkart Minutes, Ownly send no itemised emails. Gmail dropped. |
| Item details via screen | ✅ (to verify) | Accessibility Service can read on-screen text of whitelisted apps. Must confirm each app exposes text (Phase 0 spike). |
| Bill photo / screenshot | ✅ | Claude vision extracts items + totals. Universal fallback. |
| Splitwise API | ❌ without Pro | Third-party API access (API key and OAuth) requires Pro; access stops if Pro lapses. Client code exists for a possible later Pro switch. |
| Automating Splitwise web UI | ❌ rejected | Works around their paywall (likely ToS breach), risks the shared flat account, fragile; saves ~2 min/week vs the weekly summary. |
| iOS | ❌ (out of scope) | No SMS or screen access. Android only. |

### Item-source options considered

| Option | Verdict |
|---|---|
| Accessibility Service snapshots cart/checkout screen → "pending cart", **auto-toggled** (see below) | ✅ Primary — zero taps |
| Same service reads the order-details page after the fact | ✅ Fallback |
| Screenshot / long screenshot shared to the app (or auto-detected) | ⚠️ Only for apps the service can't read (Swiggy food) — not a primary path |
| In-app invoice PDF shared to the app | ⚠️ Inconsistent availability |
| Unofficial web APIs / scraping logged-in sessions | ❌ Fragile, session expiry, ToS risk |
| The apps' own push notifications | ❌ No item details |

---

## 3. Who's included — detection signals

Flatmates won't run the app, so "who's nearby" can't come from their phones. Combine signals
into a pre-ticked list; one-tap confirm.

1. **Item rules (strongest)** — alcohol → drinkers only; chicken → chicken eaters; milk/eggs →
   those who consume them. Quantity hints (3 biryanis ≈ 3 people).
2. **Context** — your GPS at payment time / delivery address: home → flat group;
   restaurant/office → usual people for that place.
3. **History** — who was included in similar past splits (merchant, time of day, weekday, amount band).
   Learns from corrections.
4. **"Away" widget** — home-screen widget to mark "X away till Sunday".
5. **Home Wi-Fi presence (later)** — flatmates' phones keep a stable per-network MAC; read the
   router's connected-clients list (more reliable than LAN scanning from Android).

Rejected: Bluetooth scanning (address randomisation), Google Maps location-sharing scraping
(unofficial, brittle), parsing WhatsApp "who's in?" replies (brittle).

Contacts list is used only for matching names, not for ranking closeness.

---

## 4. Tech stack

- **App:** Expo (React Native) + TypeScript.
- **Native (Kotlin):** SMS BroadcastReceiver (wakes app even when killed); Accessibility Service
  (filtered to the shopping/food app packages only, never banking apps).
- **Storage:** on-device SQLite. **No backend.**
- **LLM:** free tiers only (no paid APIs). Gemini free tier via its OpenAI-compatible endpoint
  (`src/extract/extractItems.ts`); Groq / OpenRouter `:free` are drop-in fallbacks (same request shape).
  Called once per payment on that app's recent captures; result is checked against the bill
  (items sum = item total, stated item count) → if incomplete, ask the user to open the order page.
  Free-tier caveat: Google may use requests to improve its products; phone numbers are masked first.
- **Splitwise:** no API (Pro-only). Weekly copyable summary instead; API client kept for option 4.
- **Build:** EAS cloud build → APK (`eas.json` profile `preview`), no local Android SDK needed.
- **Secrets:** the app's Gemini key is entered in Settings and kept in the phone's Keystore (never in the APK or
  an update). The smoke scripts read keys from untracked `config.yml`; structure in `config.example.yml`.
- **CI:** GitHub Actions (`.github/workflows/ci.yml`) — lint → typecheck → test on push/PR to `main`/`develop`.
  No deploy stage: builds and updates are run by hand with EAS.

### One-time phone setup (sideloaded APK)
Android 13+ (and 15+ for SMS) block restricted permissions for sideloaded apps. For SMS and
Accessibility: try to enable → get blocked → App info → ⋮ → **Allow restricted settings** →
enable again. Menu location may differ on Samsung/Xiaomi.

---

## 5. Phases

| # | Scope | Done when |
|---|---|---|
| **0. Validate inputs** | SMS parsers from real samples (all 3 sources); Accessibility screen-dump spike per app | All samples parse; each app's cart/order text is readable (or marked screenshot-only) |
| **1. Core loop** | SMS receiver, "Split?" pop-up, bill photo parse, preferences, split review, offline history (SQLite) | A real spend is captured, split and saved without opening the app first |
| **2. Known apps** | Pending-cart capture + SMS matching, per-app tuning, screenshot fallback | A Zepto order is split with zero manual input |
| **3. Weekly summary** | Roll up history per group per week/month; copyable per-person amounts + item list | One Splitwise entry per group per week, ~2 min total |
| **4. Smart inclusion** | Item rules, location/address, history, away widget; learning from corrections | Suggested people usually right without edits |
| **5. Presence** | Home Wi-Fi / router presence detection | Flatmates at home auto-detected |

**Splitwise next steps, in order:** weekly copy-paste (Phase 3) → Splitwise Pro only as a last resort
(the existing client then posts automatically). Rejected: Pro trial key (stops working when Pro lapses),
scripted Splitwise web UI (see feasibility table).

### Phase 0 status

| Item | Code | Verified |
|---|---|---|
| ICICI CC SMS parser + merchant keyword match (`src/sms/`) | ✅ | ✅ unit tests |
| ICICI acct UPI + SBI acct UPI SMS parsers; Instamart merchant keyword | ✅ | ✅ unit tests (real samples) |
| Splitwise client (`src/splitwise/client.ts`) | ✅ | ✅ unit tests (contract from splitwise/api-docs OpenAPI) |
| Splitwise live test expense (`npm run splitwise:smoke`) | ✅ | ⛔ parked — needs Pro |
| Accessibility screen-dump spike (`modules/screen-reader`, `src/app/index.tsx`) | ✅ | ✅ readable: Instamart, Zepto, Flipkart Minutes, Ownly, Zomato, Blinkit · ❌ Swiggy food (diagnosing) |
| LLM item extraction (`src/extract/`, `npm run extract:smoke`) | ✅ | ✅ unit tests · ✅ live run (gemini-3.5-flash-lite): 6/6 full screens correct, ~1.5 s each; gaps flagged on Blinkit checkout + Zepto cart (items off-screen) |

Spike note: the service is limited by an XML `packageNames` whitelist of the verified app ids
(`screen_dump_config.xml`). Never set `isAccessibilityTool="true"`. Rapido not yet whitelisted (id unverified).

**Payment-app blocking (verified on phone):** GPay and ICICI iMobile refuse to work while *any*
downloaded accessibility service is **enabled** — the package whitelist doesn't help. Disabling it
unblocks them instantly (no restart). → The service is **off except while a shopping app is in front**:
- On/off switch (`CaptureSwitch.kt`): writes `Settings.Secure` directly; only Splitter's own entry is
  touched. Needs one-time `adb shell pm grant com.splitter.app android.permission.WRITE_SECURE_SETTINGS`.
- Watcher (`AppWatcher.kt`, foreground service): reads which app is in front (Usage access) once a
  second while the screen is on; shopping app in front → on, anything else → off. Starts on app open,
  boot and app update. Not exported; no wake locks, alarms, network or disk writes; its notification
  shows only in the Task Manager (no notification permission). ✅ on phone (GPay pays fine, S badge on time).
- Cart fully captured (`CartCheck.kt`: payable total + bill breakdown / item count / cart list scrolled to
  its end) → ✓, and capture **stays on** inside the app (cart edits are captured again). It turns itself off
  (`disableSelf()`) on a pay tap, a card/UPI entry screen, or ~0.2 s after another app comes in front of a
  captured cart. Status icon (`CaptureOverlay.kt`), shown whenever capture is on: S (on) → ⏳ reading a
  cart → ↓ scroll to the bill → ✓ captured. No icon = off = safe to pay.
- Payment apps are never in the service's package list; opening one (also from a cart's UPI step)
  switches capture off within ~1 s. GPay may show its block for that second.
- Fixed (✅ on phone): cart captured → back inside the same app → add → cart again used to stay off
  (the watcher only acts when the front app changes). Now capture stays on until paying (see above).
- Order pages (past orders) are saved too and show ↓ until their bill section is read, then ✓; S again on leaving.
- Crossed-out MRPs: Zomato and Blinkit draw the strike in a way accessibility doesn't pass on, so no
  `~~` markers there; the model picks the selling price from context (verified), bill check backs it up.
- Swiggy food can't be read at all (no text in the view tree) → screenshot fallback only for it.

### Phase 1 — core loop (in progress)

Build order: people & groups → split maths → SMS receiver → match SMS to captured cart → extract +
tag items → review screen → save to history.

| Item | Code | Verified |
|---|---|---|
| Navigation (Expo Router, `src/app/`) + on-device SQLite (`src/data/`, migrations via `PRAGMA user_version`) | ✅ | ✅ unit tests (same SQL on Node's SQLite) · ✅ on phone |
| Item categories (`src/items/categories.ts`, ~30 in sections, edit in code): each item gets ONE category = what it is (tiramisu → desserts, not eggs + dairy). Open Food Facts' taxonomy checked — far too fine-grained | ✅ | ✅ unit tests |
| People: name + categories they don't have; seeded Me, Amit (everything), Anita (Meat & fish section), Sonal (milk, eggs) | ✅ | ✅ unit tests |
| Groups: name + ticked members (copy of a Splitwise group); seeded Pine House (all four) | ✅ | ✅ unit tests |
| Items screen: owner's item → category corrections; override the model and are sent to it as examples | ✅ | ✅ unit tests |
| Split (`src/split/splitBill.ts`): item → people who have its category; fees/discounts pro rata; paise-exact | ✅ | ✅ unit tests |
| Extractor picks a category per item; retries a busy model (503) before falling back; 429 → next model | ✅ | ✅ unit tests · ✅ live run 14 screens |
| Bank SMS receiver (`modules/bank-sms`): saves debit SMS even when closed; Payments screen lists them | ✅ | ✅ unit tests (parsing) · ✅ on phone (ICICI; SBI SMS stopped arriving on the bank's side) |
| EAS Update (channel `preview`, runtime policy `fingerprint`): `npm run update -- "message"` | ✅ | ✅ on phone. Any Kotlin change = new fingerprint = new APK; updates only reach the build with the same runtime. `.gitignore` is part of the fingerprint too. Check with `npx eas-cli@latest fingerprint:compare --build-id <id>` before publishing |
| Settings → App version (build fingerprint + running update) and **Check for update** (downloads and restarts: the order-watch service keeps the app alive, so closing it doesn't load an update) | ✅ | ✅ unit tests · ✅ on phone |
| Categories added in the app (`src/data/categories.ts`, ids `my-…`, own sections); offered to the model | ✅ | ✅ unit tests |
| UI: shared theme + building blocks (`src/ui/`); list screens open a separate add/edit screen | ✅ | ✅ shipped by EAS Update |
| Cart matching, review screen, summary + Settle now, history, 6-month cleanup, payment notification, bill photo | ✅ | ✅ unit tests · ✅ on phone |
| Add a payment by hand (no SMS came, e.g. SBI): amount, app, today/yesterday + HH:MM → usual review | ✅ | ✅ unit tests · ✅ on phone |
| SMS reader for the common Indian bank wordings + reference number; sender check (verified ICICI/SBI headers; others held for the owner to confirm; `src/sms/senders.ts`) | ✅ | ✅ unit tests · ⬜ on phone |
| Spending categories (`src/finance/`): brand table (10–25 major Indian brands per category), owner's pick saved per payee (UPI id or name) and reused; review screen dropdown; "Only mine" | ✅ | ✅ unit tests · ⬜ on phone |
| SBI statement import: Share → Splitter (expo-sharing) or pick; PDF opened on the phone (`modules/pdf-text`, PdfBox-Android) with the password from Settings; parser (`src/statement/`) checked on a real 63-row statement (all balances add up); 6 months; matched to SMS/hand-added payments by reference or day + amount | ✅ | ✅ unit tests · ⬜ on phone |
| Statement on the phone: amounts can sit mid-row in PdfBox's text; payee = part after `UPI/DR/<ref>/`; re-import fixes payees read badly before; result lists where every debit went (added / fixed / known / too old / not spending / unread) | ✅ | ✅ unit tests · ⬜ on phone |
| Weekly statements: rows from the last 8 days are "to split"; captures kept 8 days (cap 1000 per app) | ✅ | ✅ unit tests · ⬜ on phone (build f8fbd541) |
| Spend screen (`src/app/spending.tsx`, product/spending-view.md): month columns (last 6), ranked category bars, account filter, sort; only my share of splits | ✅ | ✅ unit tests · ✅ on phone (crash on a month with payments fixed) |
| Payee rename (per UPI id / name, all their payments) and own spending categories ("+ New category") | ✅ | ✅ unit tests · ⬜ on phone |
| Split methods: by items / equally, exact amounts, percent, shares (ratio); paise-exact; method saved with the split (schema v6) | ✅ | ✅ unit tests · ⬜ on phone |
| Error screen on every route (Go back / Try again) instead of a black app | ✅ | ⬜ on phone |
| Redesign "Almanac" (product/design-system.md): app renamed; Money chapter with 01 Spend · 02 Ledger · 03 Split; Home shows only this month's spend + what waits; Setup holds the rest; Swiss editorial type (Schibsted Grotesk, IBM Plex Mono) + brutalist blocks | ✅ | ⬜ on phone (needs a new build: app name + fonts) |
| Swiggy food capture | ❌ | still not readable (diagnosing) |

#### Core loop design (decided 2026-11-25)
- **Every payment is reviewed** (only the owner knows the group/people): SMS → notification "New payment, tap to
  split" → review screen. Notification permission asked once (the quiet watcher notice then also shows, silent).
- **Review:** finds the cart (`src/match/findCart.ts`: that app's captures from 60 min before the SMS to 24 h after,
  or any time later if they show the SMS amount; showing the amount first, **order pages before carts** — an order page
  is what was charged and lists every item, the last cart snapshot is often just its bill). Up to 3 captures are read;
  the first whose total matches with no problems wins, else the best one. "No cart" re-reads on each open until one is
  captured. → Gemini extracts items (cached on the payment) → pick group +
  people → live shares → **Save** or **Ignore**. No cart / unknown merchant → **bill photo** (camera or gallery,
  Gemini vision) or **split the total equally**. Tapping an item fixes its category (saved as a known item).
- **Summary:** all saved, unsettled splits per group: per-person totals + item notes, **Copy** for Splitwise.
  **Settle now** (button only, no auto weekly close) closes the period → History keeps each closed period.
- **Retention:** payments, splits and periods older than **6 months** are deleted on app open; SMS files too.
- **Gemini key on the phone:** entered once in Settings, kept in the Keystore (expo-secure-store); never in the APK
  or an EAS Update bundle.
- **Recapture fix:** after ✓ the service stays on while you're in the app (back to the store, add, cart again →
  recaptured, which also closes the "cart edits missed" gap). It turns off when you tap a pay button
  ("Pay…", "Place order"), when a card/UPI-entry screen shows (never saved), or ~0.2 s after another app (GPay)
  comes to the front. Slide-to-pay (Instamart) isn't a tap but tested fine on phone (GPay pays).

Rules: an item nobody in the group can have is split among everyone and flagged on review.
Uncategorised items are shared by everyone.
Gemini free tier: 503 = Google's capacity (retry), 429 = our per-model quota (bursts of test runs hit it;
the smoke script now paces requests 5 s apart). Real use is ~1 request per payment.
Deleting a person removes them from groups (history will need soft-delete once it exists).

---

## 6. Open inputs

- SMS samples for the merchant names each app pays to (any of the 3 sources): Rapido (and its app id).
  Blinkit (`BLINKIT`, `BLINK COMMERCE`) and Flipkart (`FLIPKART`) keywords were added from public descriptors,
  not yet from a real SMS. Payees not recognised at import are re-checked when keywords are added.
  - Have: ICICI CC (`… on ZEPTO MARKETPLA.`), ICICI UPI (`…; SWIGGY INSTAMAR credited.`),
    SBI UPI (`… trf to SWIGGY INSTAMART Refno …`); also SWIIGY INSTAMAR, PYU*INSTAMRT G (Instamart),
    SWIGGY (food), CTRLX TECHNOLOG (Ownly), ZOMATO CYBS. Names are truncated → match by keyword.
- Flatmates and their preferences; existing Splitwise group?
- Expo account for EAS builds (free tier).
