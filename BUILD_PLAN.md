# BUILD_PLAN.md — Milestones

Build one milestone per session, in order (large milestones may take two sessions). A milestone is done only when every checkbox passes, and `npm run test`, `npm run sim` (from Milestone 2) and `npm run build` pass. Tick boxes as you go.

Owner time budget: Riaan's hands-on time for Milestones 1–4 should total ~2 hours. If something would need more of his time, simplify it.

---

## Milestone 1 — Vertical slice: the bedroom

Goal: the smallest version that shows the hook — a printer you can watch printing — and proves the first 5 minutes are fun.

- [x] Project scaffolded per `CLAUDE.md` (Vite, React, TS strict, PixiJS, Zustand, Vitest, folder layout, AdService/StoreService interfaces with fake implementations)
- [x] `PROGRESS.md`, `FEEDBACK.md`, `DECISIONS.md`, `ASSETS.md` created
- [x] Fictional brand names checked against real brands; clashes renamed and logged
- [x] `/src/data` holds Nib and Nib Plus, PLA in 3 colours, and the two Tier 1 jobs
- [x] Start: Bedroom with 1 slot, 1× Nib, $250, 1 kg PLA, 2★
- [x] **Animated bedroom scene**: bed, desk, window; printer on the desk with all states from `GAME_DESIGN.md` §3.2 (idle, printing with moving head and bottom-up part reveal, done, failed spaghetti, needs maintenance)
- [x] Job Board drawer: 3–5 jobs that refresh; assign by tap; print; tap to collect with flying coins and "+$"
- [x] Failures per formula; retry or refund; "watch ad for free retry" using the fake AdService
- [x] Wear and maintenance
- [x] Buy filament; buy the 2nd slot (a second desk appears) and a 2nd printer (unboxing animation)
- [x] Save/load with schema version 1; offline catch-up with the offline summary screen (2-hour cap, "double with ad" via fake AdService)
- [x] Floor, Jobs and Shop tabs; playable at 390 px; 60 fps
- [x] Engine tests: tick, job completion, failure roll, wear, offline catch-up, save/load round-trip
- [x] Phone test instructions in `PROGRESS.md`

**Riaan tests:** Is watching the printer satisfying? Is the first 5 minutes fun and clear without help? Does he want the second printer?

---

## Milestone 2 — Garage + balance sim

- [ ] Garage room (3 → 5 slots) with unlock requirement, slot purchases and the moving-day transition animation
- [ ] PETG and TPU; Spoolhouse vs Prism Polymers filament; spool/part colours by material
- [ ] Kestrel K2 and K2 Max with distinct silhouettes; all Tier 2 jobs and part shapes
- [ ] Printer upgrades (`GAME_DESIGN.md` §7.2), shown visually on the printer where practical
- [ ] Rush jobs, deadlines, reputation effects; quick jobs always on the board
- [ ] Business tab: cash flow, reputation
- [ ] Gold Filament currency; daily reward calendar; 3 daily tasks; achievements (first set)
- [ ] Rewarded-ad placements from §13.1 that apply to Tiers 1–2, using the fake AdService, with daily caps from data
- [ ] Balance simulator with all four bot strategies, per `CLAUDE.md`
- [ ] 2nd printer in ~3 min and Garage in ~20 min of simulated active play (± 50%); ad-watcher speed-up 1.5–2.5×
- [ ] Save migration v1 → v2 tested

**Riaan tests:** Does the Garage move feel like a reward? Any moment of waiting with nothing to do? Would he tap the ad buttons?

---

## Milestone 3 — Scale-up: Rented Unit, Print Farm, Factory

- [ ] Three remaining rooms with their look, slots, rent and unlock requirements; scene scrolls and pinch-zooms
- [ ] ABS, ASA, Nylon, CF-Nylon and enclosure rules
- [ ] Arcwell and Monolith printers; large-format bay with gantry animation
- [ ] All remaining job types and part shapes
- [ ] **Printer lifecycle** (§8): resale value, sell, trade-in with +15% credit, refurbish, used-printer market with hidden condition and inspections, printer catalogue
- [ ] Team tab and staff (§9), with staff characters walking to printers
- [ ] Auto-queue and offline rules (§4), offline cap upgrades
- [ ] Contracts and recurring contracts (§10)
- [ ] Random events, max one per session (grid outage + backup power, filament sale, viral order, clogged nozzle, big client)
- [ ] Performance: 40+ animated printers at 60 fps; 24-hour offline catch-up in under 1 second
- [ ] All Tier 3–5 pacing targets pass in the sim

**Riaan tests:** Does the print farm feel different from the bedroom? Is trading printers fun or a chore? Is late game too fast or too slow?

---

## Milestone 4 — Long-term game: prestige, events, retention

- [ ] **Sell the Company** prestige (§11) with Legacy Points, perk tree and the 5 cities (palette, window view, twist)
- [ ] First limited-time event defined in data ("Comic Con Rush"), with event currency and exclusive printer skins; event framework documented so new events take one session
- [ ] Local push notifications (prints done, storage full, daily reward), permission asked after first room upgrade
- [ ] First-time tutorial: short, skippable, teaches by doing
- [ ] Audio with separate music/sound toggles; licences logged in `ASSETS.md`
- [ ] Number formatting for big values (1.2k, 3.4M)
- [ ] Accessibility pass: contrast, text size, no colour-only meaning
- [ ] Sim: first prestige in ~1–2 weeks of normal play; second run noticeably faster

**Riaan tests:** Is selling the company and restarting exciting or annoying? Does the event feel fresh?

---

## ⛔ Gate 1 — Friends-and-family test (Riaan, ~1 week)

Deploy the web build to a link and share it with 15–20 people (include 3D printing hobbyists and people who play mobile games). Riaan records results in `FEEDBACK.md`:
- How many came back the next day without being reminded? **Target ≥ 35%.**
- How many were still playing after a week? **Target ≥ 10%.**

If both are well below target, fix the first 15 minutes before going further. If they're still below after one round of fixes, stop the project. Do not start Milestone 5 until Riaan writes "Gate 1 passed" in `FEEDBACK.md`.

---

## Milestone 5 — Native apps, real monetisation, final art

Only after Gate 1 passes.

- [ ] Capacitor Android and iOS projects; app runs natively with save data working
- [ ] Real AdService (AdMob rewarded ads, UMP consent, iOS tracking prompt) using test ad units until store review
- [ ] Real StoreService (RevenueCat) with the IAP products from §13.3, restore purchases, sandbox testing
- [ ] Firebase Analytics events: tutorial steps, room upgrades, ad views by placement, purchases, session length, retention; Crashlytics
- [ ] Final art pass through the asset manifest: app icon, key art, printers, rooms, staff (Riaan decides freelancer vs AI-assisted; this is the one place to spend money)
- [ ] Store assets: 6–8 screenshots that show printers printing and the bedroom → factory journey, a 15–30 s preview video, short and long descriptions
- [ ] `PRIVACY.md` turned into a hosted privacy policy page; data-safety (Google) and privacy-label (Apple) answers drafted
- [ ] Age rating questionnaire answers drafted (not designed for children)
- [ ] Build targets the current required Android API level and iOS SDK
- [ ] A list of every step only Riaan can do, in order (see Milestone 6)

---

## Milestone 6 — Store launch (mostly Riaan's account steps)

**Riaan's steps (Claude Code prepares everything else):**
1. Decide the developer account type. **Organisation account** under a registered company (needs a free D-U-N-S number, can take up to ~30 days to get) avoids Google's closed-testing rule. A **new personal account** must run a closed test with **at least 12 testers opted in for 14 continuous days** before it can apply for production. Recruit 15–20 testers to be safe.
2. Pay the Google Play registration fee (US$25 once) and the Apple Developer Program fee (US$99/year).
3. Set up AdMob, RevenueCat and Firebase accounts; set up payment/tax details in Play Console and App Store Connect.
4. Upload builds; run the closed test (Android) and TestFlight (iOS).

**Claude Code:**
- [ ] Soft launch plan: release in 2–3 smaller markets first (e.g. South Africa plus a couple of low-cost English-speaking markets), measure D1/D7 retention, ad views per user and revenue per user for 2–4 weeks
- [ ] Fix and rebalance from real analytics before worldwide release
- [ ] Worldwide release checklist

---

## Milestone 7+ — Live ops (ongoing, ~1 hour/month of Riaan's time)

- [ ] A new limited-time event every 2 weeks (one Claude Code session each)
- [ ] A new city every 1–2 months
- [ ] Season pass once there are enough events
- [ ] Monthly analytics review: retention, ad revenue per user, IAP conversion; tune placements and balance in data files
