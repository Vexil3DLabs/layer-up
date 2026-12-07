## 3D room trial — 2026-12-07
Status: done (trial — Riaan to choose 2D or 3D)

Built:
- A **3D version of the bedroom** (Three.js), drawn entirely in code. It's a tilted "dollhouse" view with the back and left walls and wooden floorboards. The room has:
  - a bed, a nightstand lamp that switches on at night, a rug and a plant;
  - a window with the real sky (sun, moon, stars) and a wall clock showing the real time;
  - soft shadows.
- The **3D printer** has every state:
  - The head sweeps, the bed slides and the spool turns.
  - The part grows from the bottom with a bright layer line.
  - Done: green glow and bounce.
  - Failed: a spaghetti tangle in the job's colour, with smoke.
  - Worn: it shakes, with an amber light.
  - A pulsing ring shows when a selected job can go on it.
- Gold 3D coins burst out on collect, along with "+$". A new printer arrives in a cardboard box that wobbles and opens with confetti. A new desk drops in.
- A **2D / 3D button** in the room's top-right corner switches views and is remembered. 3D is the default for now. Each view only loads when picked.
- Bubbles and desk prices are sharp HTML labels over the 3D scene.

Sim results: unchanged (nothing about the game rules changed).

Test on phone:
- Open https://vexil3dlabs.github.io/layer-up/. It starts in 3D. Tap **2D** in the top-right corner of the room to compare, and **3D** to go back.
- Things to check: Is the printer big enough to enjoy watching? Does it feel smooth (no stutter)? Does the phone get warm or the battery drain fast?

Needs Riaan:
- Pick 2D or 3D (or "3D, but…") in `FEEDBACK.md`. If 3D wins, the 2D code is removed and later rooms are built in 3D.

## Milestone 1 — Vertical slice: the bedroom — 2026-12-07
Status: done

Built:
- **Animated bedroom (PixiJS)** in the top part of the screen: bed, rug, desk, window with a real-time sky (day, sunset, night with moon and stars), wall clock showing the real time, a poster. All art is drawn in code via the asset manifest (`src/render/assets.ts`).
- **Printer on the desk with every state** from `GAME_DESIGN.md` §3.2:
  - Idle: "z z z" bubble.
  - Printing: the head sweeps, the bed slides, the spool turns, the part builds up from the bottom with a bright layer line, and a countdown bubble shows. All of it is worked out from job progress, never from separate timers.
  - Done: green glow, bounce and payout bubble.
  - Failed: spaghetti in the job's colour, smoke puffs, red light, "Failed! Tap".
  - Worn (wear 60+): amber light, a shake and a wrench bubble.
  - Servicing: wrench countdown.
- **Job Board drawer** under the room: 3–5 swipeable job cards (part name, filament colour, pay, print time, "leaves in" timer). Tap a card:
  - If one printer is free, it starts at once.
  - If several are free, they glow and you tap the one to use.
  - If none is free, a short message says why (busy, no filament…).
  - A one-line hint above the cards always tells you what to do next.
- **Tap a finished printer** → coins fly and "+$" floats up. "Collect all" appears when two or more are done.
- **Printer sheet** (tap any other printer):
  - Idle: pick a job.
  - Printing: progress.
  - Failed: **▶ Watch ad · free retry** (5 a day, fake 2-second test ad), Retry (uses more filament) or Refund (−0.25★).
  - Always: wear bar, fail chance and Maintain/Repair.
- **Second desk and printer:** a faded desk with "+ Desk $180" sits next to yours. Tap it to buy it and it drops in. Tap the empty desk to go to the Shop. A new printer arrives in a box that wobbles, opens and throws confetti.
- **Shop**: filament 1 kg / 5 kg, desks, Nib ($200) and Nib Plus ($350), a "Coming next: Garage" goal card, and Reset.
- **Jobs tab**: the full job list with a "Print on…" button per free printer.
- **Offline**:
  - Printers finish their current print while you are away (up to 2 hours) but never start new ones.
  - On return, a "Welcome back!" screen shows how long you were gone, prints finished/failed and the cash waiting.
  - Two buttons: **Collect** or **▶ Watch ad · collect double**.
- **Ads and purchases behind interfaces**: `AdService` / `StoreService` with fake versions for the web build (the fake ad is a 2-second "TEST AD" screen). Real AdMob/RevenueCat come in Milestone 5. Interstitials are off (`interstitialsEnabled: false`).
- **Data**: Nib, Nib Plus, PLA in Signal orange / Mint / Sky blue, Keychain batch and Desk organiser, Bedroom (1 → 2 slots), ad placements with daily caps, IAP product list (not sold yet).
- **Save**: schema v1 in `localStorage`, autosaves every 5 s and when you leave. Older saves from the first pass still load (missing fields are filled in).
- **Tests: 50 passing**:
  - Tick, job completion, failure roll and statistics, wear, maintenance and repair.
  - Desks and slot cost, free ad retry and its daily cap, offline bonus.
  - Offline catch-up (2 h cap, summary), save/load round trip.
  - Fake ad/store services, and the animation maths.
- **Checked in the preview at 390 × 844 and 360 × 740:**
  - Job → print → collect.
  - Buying a desk, then a printer (unboxing).
  - Failed print → ad retry.
  - A 3-hour absence → summary → ad double.
  - Job selection with two free printers.
  - No console errors.

Sim results (`npm run sim`, 20 seeds per bot; before → after tuning the desk price from $120 to $180):
| Bot | 2nd printer (target ~3 min, 1.5–4.5 ok) | Garage goal $1,500 + 40 jobs (target ~20 min, 10–30 ok) |
|---|---|---|
| Greedy upgrader | 1.6 → **2.8 min** PASS | 15.6 → **16.7 min** PASS |
| Cautious saver | 6.0 → **3.6 min** PASS (it now buys the Nib) | 16.1 → **14.7 min** PASS |
| Ad watcher | 2.3 → **3.3 min** PASS | 16.1 → **17.1 min** PASS |
| No ads, no IAP | 2.3 → **3.3 min** PASS | 16.1 → **17.3 min** PASS |
- Longest stall with no growth: 1.3 min (limit 10). No runaway minutes.
- Failure rate: 24% (greedy, never maintains) vs 16% (cautious, maintains at 40 wear). Maintenance pays off.
- Printer time: 69–84% printing, 12–30% waiting to be collected (bots tap every 4–6 s; the jobs are only 6–18 s long).
- Profit per job: Keychain ≈ $8.3 (≈ $83 per print-minute), Desk organiser ≈ $23.5 (≈ $78 per print-minute). Both are worth doing.
- **Ad watcher vs no-ads: 1.05× faster** (target 1.5–2.5×). Not enforced yet: Milestone 1 only has the two small ad rewards (free retry, double offline). The bigger ad boosts arrive in Milestone 4 and must close this gap.
- Resale value, rooms 3+ and prestige are not built yet, so they are not measured.

Test on phone:
1. Open **https://vexil3dlabs.github.io/layer-up/** on your phone (it updates a minute or two after I push). Your old save from the first version carries over. To start fresh: Shop → Reset game.
2. Optional: tap Share → **Add to Home Screen** so it opens full-screen like an app.
3. Play 10 minutes. Things to try:
   - Tap a job card under the room and watch the printer print it. Tap the printer when it glows to collect.
   - Buy the second desk (tap the faded desk), then a printer for it, and watch the box open.
   - When a print fails (about 1 in 8), tap the smoking printer and try the free-retry ad.
   - Let the wear bar go past 60 and see the printer start to shake. Then tap it and Maintain.
   - Close the browser for 10+ minutes with both printers busy, then come back for the "Welcome back!" screen.
4. Local Wi-Fi alternative (only needed if the link is down): in a new terminal run `npm run dev -- --host` in the project folder and open the `Network:` address (e.g. `http://192.168.68.105:5173`) on your phone.

Needs Riaan:
- Play it and write your thoughts in `FEEDBACK.md` under "After milestone 1". Most useful: Is watching the printer satisfying? Is it clear what to tap? Does the second printer come too fast or too slow?
- The GitHub repo is **public** (free Pages needs that), so `GAME_DESIGN.md` and the business plan details in it are visible to anyone. Say if you'd rather pay for a private repo or host the test link elsewhere.
- Still open from before: move the project out of OneDrive (thousands of `node_modules` files sync slowly), and do a quick web search of the fictional brand names before any store listing.

## Earlier first pass — Vertical slice (Garage, one printer, text UI, old plan) — 2026-11-08
Superseded by the entry above after the design docs were rewritten. Kept for history.

Status: done

Built:
- Vite + React + TypeScript (strict) + Zustand + Vitest, folder layout per `CLAUDE.md`.
- Pure TypeScript engine in `/src/engine` (no React): `tick(state, dt)`, seeded RNG, job/print/failure/wear/maintenance logic, shop actions.
- All tunables in `/src/data` (printers Nib + Nib Plus, PLA, the two Tier 1 jobs, Garage with 2 slots, time scale, wear, reputation, job board).
- Start: $250, 1× Nib, 1 kg PLA, 2★.
- Job Board with 3–5 jobs that expire and refresh over time.
- Assign job → printer prints with a progress bar → Collect → cash + reputation.
- Failures follow `(baseFail + materialMod) × (1 + wear/50)`; rolled per attempt, filament used up to the failure point is lost. Retry (more filament + time) or Refund (−0.25★).
- Wear (+1 per print hour), Maintenance (2% of price, resets wear), Repair at 100 wear (10% of price, and the print fails if wear hits 100 mid-print).
- Shop: buy filament (1 kg / 5 kg), buy a second printer (Garage has 2 slots).
- Save/load to `localStorage`, schema version 1, with a migration framework (v1 → v2 is tested in Milestone 2). Autosaves every 5 s and when the app is hidden/closed.
- Offline catch-up: on reopening (or returning to the tab) the elapsed time runs through the same `tick`. Finished prints wait for you; printers never start a new job on their own. Capped at 24 h.
- Floor, Job Board and Shop screens with a bottom tab bar, checked at 390 px and 360 px. Welcome-back banner after being away, plain-English "what to do next" hint on the Floor, and a "Next goal" card.
- Tests: 28 passing (tick, job completion, failure formula + seeded statistics, wear, maintenance, breakdown/repair, shop, save/load round-trip, corrupt/future saves, offline catch-up, 24 h catch-up speed).
- Balance sim (`npm run sim`) built early, with two bots (greedy upgrader, cautious saver).

Sim results (first run, so no "before"):
| Bot | Tier 2 unlock ($1,500 + 50 jobs) | Target | Result |
|---|---|---|---|
| Greedy upgrader (checks in every 4 s) | median 14.3 min (13.3–15.0) | ~20 min (10–30 allowed) | PASS |
| Cautious saver (checks in every 6 s) | median 14.8 min (14.1–15.5) | ~20 min (10–30 allowed) | PASS |

- Tier 2 (Home Workshop) is not built yet. The sim measures how long the bots take to *meet its unlock requirement* inside the Garage. Tiers 3–5 are not built, so there is nothing to measure yet.
- Failure rate: 23.8% of attempts for the greedy bot (it ignores maintenance), 15.6% for the cautious bot (maintains at 35 wear). Maintenance clearly pays off.
- Printer time (greedy): printing 74%, waiting to be collected 24%, maintenance 2%, idle 0%. The bot is always on the screen. Real players will be slower, so ~14 min of bot play should feel like ~20 min for a human. I left it alone until Riaan has played it.
- Profit per job: Keychain batch ≈ $8.2 (≈ $82 per print-minute), Desk organiser ≈ $23 (≈ $77 per print-minute). They are nearly equal per minute, so the small jobs are not a trap and the big ones are not a must.
- Cash curve (median): 5 min ≈ $510 (greedy) / $170 (cautious), 10 min ≈ $1,080 / $800. No explosions. Some flat minutes ("stalls") from buying printers or maintenance.

Test on phone:
1. Open a **new** terminal window (Node.js was installed during this session, so older terminals will not find `npm`).
2. Go to the project and start the dev server:
   ```
   cd "C:\Users\riaan\OneDrive\Vexil 3D Labs\(Vexil 3D Labs)\Business Plan\Claude\layer-up"
   npm run dev -- --host
   ```
3. If Windows asks about the firewall for Node.js, tick **Private networks** and click Allow.
4. Put your phone on the **same Wi-Fi** as this PC. Open the address that says `Network:` in the terminal. This PC's address looked like `http://192.168.68.105:5173`, but use whatever the terminal prints.
5. Play the first 5 minutes without any help from me. Things to try:
   - Jobs tab → tap a job → watch it print on the Floor → Collect.
   - Buy a second printer in the Shop (you can afford a Nib straight away, or save for the Nib Plus).
   - Let a print fail (about 1 in 8) and try Retry and Refund.
   - Watch the Wear bar. Try Maintain before it gets high.
   - Close the browser tab for a few minutes, then reopen it. You should see "Welcome back!" and finished prints waiting.
6. Stop the server with Ctrl+C when done. (The dev server only works while it runs on the PC. A link that works anywhere needs the GitHub repo + Pages step.)

**Link that works anywhere (GitHub Pages): https://vexil3dlabs.github.io/layer-up/** — repo: https://github.com/Vexil3DLabs/layer-up (public). It redeploys automatically on every push to `main` (tests must pass first). Open it on your phone, no Wi-Fi setup needed. The save lives in that browser on that device, so the phone and PC have separate saves.

Needs Riaan:
- Play it and write your feedback in `FEEDBACK.md`, especially: Is the first 5 minutes fun? Is it clear what to do without help?
- Decide whether to put the project on GitHub so I can add a free link that works anywhere (otherwise it is local Wi-Fi only).
- Optional: the project folder lives in OneDrive, and `node_modules` has thousands of small files that OneDrive will try to sync. Consider moving the project outside OneDrive (e.g. `C:\dev\layer-up`). See `DECISIONS.md`.
- Optional: do a quick web search for the fictional brand names (see `DECISIONS.md`). I could only check them against my own knowledge, not the live internet.
