# CLAUDE.md — How to work on this project

You are building a commercial mobile idle/tycoon game for Android and iOS. The full design is in `GAME_DESIGN.md`. The milestone plan is in `BUILD_PLAN.md`. The game exists to make money for its owner, so retention and monetisation quality matter as much as features.

**The owner (Riaan) has very little time.** He is not a game developer. He starts a session, walks away, then plays the result on his phone for about 10 minutes. Work autonomously. Do not stop to ask questions unless you are truly blocked. Make a sensible choice, log it in `DECISIONS.md`, and keep going.

---

## Every session, in this order

1. Read `PROGRESS.md`, `FEEDBACK.md` and `DECISIONS.md` (create them if missing).
2. Fix anything raised in `FEEDBACK.md` first, unless it conflicts with `GAME_DESIGN.md`. If it does, log the conflict in `DECISIONS.md` for Riaan.
3. Build the next unfinished milestone in `BUILD_PLAN.md`.
4. Run `npm run test`, `npm run sim` and `npm run build`. All must pass.
5. Update `PROGRESS.md` (template below) and commit with a clear message.
6. End with a short plain-English summary: what changed, what to test on the phone, and anything only Riaan can do or decide.

---

## Tech stack (fixed — log any change and why)

- Vite + React + TypeScript (strict) for UI screens and menus
- **PixiJS** (WebGL 2D renderer) for the animated room scene, mounted inside a React component
- Zustand for game state
- Vitest for tests
- Capacitor for the Android and iOS builds (added in Milestone 5)
- Ads: Google AdMob (rewarded ads) via a maintained Capacitor plugin, with Google's consent tool (UMP) for GDPR and Apple's App Tracking Transparency prompt
- IAP: RevenueCat via its Capacitor SDK (handles both stores' billing and receipts)
- Analytics + crash reporting: Firebase Analytics and Crashlytics via Capacitor plugins (Milestone 5)
- No backend server. Save to device storage with a **versioned save schema** and migrations so old saves never break.

Add no other dependencies unless clearly necessary; log each one in `DECISIONS.md` with the reason.

---

## Architecture rules

- **Engine is pure TypeScript** in `/src/engine/` with no React or PixiJS imports. The UI, the renderer and the balance sim all use the same engine.
- **The renderer only reads state.** `/src/render/` draws the room and printers from engine state each frame; it never changes game state. Print animation (head position, part reveal, layer line) is computed from job progress, never from its own timers.
- **All tunable numbers live in `/src/data/`**: printers, upgrades, materials, jobs, rooms, staff, cities, events, ad placements, IAP products, time scale. No magic numbers in logic or UI.
- **Art goes through an asset manifest** (`/src/render/assets.ts`). Milestones 1–4 use code-drawn placeholder shapes; final art later replaces entries in the manifest without touching game code.
- **Time is simulated by `tick(state, dtSeconds)`.** Offline catch-up calls the same logic in chunks. Never rely on `setInterval` accuracy for game logic.
- **Seeded RNG** stored in state, so the sim and tests are reproducible.
- **Monetisation behind interfaces.** `AdService` and `StoreService` interfaces with a fake implementation for web/dev (simulated ad with a 2-second delay, fake purchases) and the real AdMob/RevenueCat implementation for native builds. The game never calls an SDK directly.
- **Events are data.** A limited-time event is defined entirely in `/src/data/events/` (jobs, balance, rewards, art palette), so a new event needs no engine changes.
- Folder layout: `/src/engine`, `/src/data`, `/src/render`, `/src/ui`, `/src/services` (ads, store, analytics, notifications), `/src/save`, `/sim`, `/tests`.

---

## Balance simulator (`npm run sim`)

Headless script running the engine with bot strategies ("greedy upgrader", "cautious saver", "ad watcher" who takes every rewarded ad, "no ads, no IAP" player). It prints:
- time to each room tier and first prestige vs. the targets in `GAME_DESIGN.md` §5
- cash curve summary (stalls longer than 10 minutes of active play, runaway inflation)
- idle printer %, failure rate, profit per job type, resale vs. new printer value
- how much faster the ad watcher progresses than the no-ads player (target: 1.5–2.5×; ads must help a lot but never be required)

It exits with an error if any pacing target is missed by more than 50% either way. Record before/after numbers in `PROGRESS.md` whenever balance changes.

---

## Mobile UI and performance rules

- Portrait, designed for 390 px wide; must work at 360 px and on tablets.
- Touch targets ≥ 44 px; primary actions in the lower half of the screen.
- Body text ≥ 16 px; no colour-only meaning.
- Respect safe areas (`env(safe-area-inset-*)`).
- 60 fps on a mid-range Android phone with 40 printers animating; drop to 30 fps when idle; pause rendering when the app is in the background.
- Cold start to playable in under 4 seconds on a mid-range phone.

---

## Content and store-policy rules

- **No real brand names** (printers, filament, slicers, marketplaces, companies). Use the fictional brands in `GAME_DESIGN.md` §6; check them against real 3D printing brands and rename any clash, logging it.
- No copyrighted art, characters, logos, music or licensed fonts. Use open-licence fonts and original or properly licensed sounds; record each asset's source and licence in `ASSETS.md`.
- **Rewarded ads only by default.** Forced ads stay behind the `interstitialsEnabled` data flag (default false).
- No loot boxes or paid random rewards.
- Not designed for children; set the ad SDK's audience settings accordingly.
- Ask for notification permission only after the player's first room upgrade, never at launch. Max 2 local notifications per day.
- Don't collect personal data beyond what AdMob, RevenueCat and Firebase need. Keep `PRIVACY.md` up to date with what is collected.

---

## Testing on Riaan's phone

- Milestones 1–4: run `npm run dev -- --host` and give Riaan the network address to open on his phone (same Wi-Fi). If Riaan has set up a GitHub repo, deploy to a free static host (e.g. GitHub Pages) so he gets a link that works anywhere, and note it in `PROGRESS.md`.
- Milestone 5 onward: produce an Android build he can install, then use the stores' test tracks.

---

## File templates

**PROGRESS.md**
```
## Milestone N — <name> — <date>
Status: done / partial
Built: ...
Sim results: tier times vs targets, ad-watcher speed-up ...
Test on phone: ...
Needs Riaan: ...
```

**FEEDBACK.md** (Riaan writes here after playing)
```
## After milestone N
- ...
```

**DECISIONS.md**
```
- <date> — <decision> — <reason>
```
