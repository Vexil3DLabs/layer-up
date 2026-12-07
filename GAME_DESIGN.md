# GAME_DESIGN.md — 3D Print Business Sim (v2)

**Working title:** Layer Up (placeholder — check for clashes with existing games before the store listing)
**Platforms:** Android (Google Play) and iOS (App Store), built as a web app wrapped with Capacitor
**Genre:** Idle / management tycoon with animated rooms
**Business goal:** generate profit for the owner through rewarded ads + in-app purchases (hybrid monetisation)
**Session target:** 2–5 minutes, 4–6 times a day
**Pitch:** Start in your bedroom with one cheap printer. Watch it print, take orders, fight failed prints, buy better machines, and grow from bedroom → garage → rented unit → print farm → factory full of large-format printers. Sell the company, start again in a new city, and grow faster.

---

## 0. What the research says (design rules we follow)

These come from what made Idle Miner Tycoon, AdVenture Capitalist, Egg Inc. and Gold & Goblins successful. Every system below traces back to one of these.

1. **Retention is the business.** Idle games earn mostly from rewarded ads (roughly 60–70% of revenue), and ad revenue scales with how long players stay. Design every system to bring players back.
2. **The whole loop on one screen.** The player should see printers printing, jobs completing and money arriving without changing screens.
3. **You can't lose; you choose how fast you progress.** Speed is what players pay for (ads and IAP). No game over.
4. **Offline earnings are the strongest return hook.** Coming back must always pay off, and doubling it with a rewarded ad is the top ad placement.
5. **Prestige keeps the long-term game alive.** Players replay content faster with permanent bonuses.
6. **Fix the "everything looks the same" problem.** Each prestige run happens in a new city with a new look and a twist.
7. **Avoid the long-timer wall.** Mix short and long timers at every stage, so there is always something quick to tap.
8. **Limited-time events reuse the core loop with different balance**, giving a fast "fresh start" while the main game ticks on. Cheap to make, strong for revenue.
9. **Monetisation is built in from day one**, not bolted on, but opt-in (rewarded ads, not forced ads).
10. **First 5–15 minutes decide everything.** Players who don't see the value quickly never come back.

**Metric targets** (measured in the closed test and soft launch): Day-1 retention ≥ 35% (top-10% games reach ~40%), Day-7 ≥ 10% (top-10% ~12%). Median games sit at ~22% D1 and ~4% D7. Our theme and visuals must beat the median by a wide margin.

---

## 1. Design pillars

1. **Watching printers print is the reward.** Animated printers, parts growing layer by layer, spaghetti on failure. This is our visual hook and our store-screenshot hook.
2. **Real print-business logic, simplified.** Failed prints, nozzle wear, material choice, resale value, the jump from hobby jobs to B2B contracts. True enough that 3D printing hobbyists love it, simple enough for anyone.
3. **Every printer is a decision.** Cheap and unreliable vs. fast vs. big and slow vs. buying used. No printer is best at everything.
4. **Your role changes as you grow.** Early: hands-on (start every print, fix every failure). Late: managerial (staff, automation, contracts, trading machines).
5. **Idle-friendly, never a chore.** Printers keep working while you're away; coming back always feels good.

---

## 2. Core loop

**Moment-to-moment (every 10–60 seconds):**
1. Orders arrive on the **Job Board** (customer, part, material, size, print time, payout, deadline).
2. Drag or tap an order onto an idle printer that fits the size and material.
3. **Watch it print** — the part grows layer by layer.
4. Tap the finished printer to **collect** → coins fly to the counter, reputation goes up. Or clear a **failed print** (retry, refund, or watch an ad for a free retry).
5. Spend: filament, maintenance, upgrades, more printers, bigger rooms.

**Session loop (every visit):** open app → offline earnings summary (double with an ad) → collect finished prints → clear failures → refill filament → queue new jobs → buy one upgrade → claim daily reward/task → close.

**Long loop:** reach the next room → unlock new printer class, materials, jobs and systems → eventually **Sell the Company** (prestige) and start again in a new city with permanent bonuses.

---

## 3. Graphics and animation (core feature)

### 3.1 Screen layout (portrait)
- **Top bar:** cash, Gold Filament (premium currency), reputation stars, active boosts.
- **Room scene (top ~60% of the screen):** the current premises, drawn as a front-facing cutaway "dollhouse" view. Printers sit on desks, benches, or racks. Bigger premises scroll vertically and support pinch-zoom.
- **Bottom panel:** context panel (job board drawer, selected printer details) above a bottom tab bar.
- Tapping a printer opens a bottom sheet: status, current job, wear, upgrades, sell/trade-in.

### 3.2 Printer animation (procedural, driven by game state)
Each printer model is built from layered parts: frame, bed, print head (or gantry), spool, status light. Animation is computed from the job's progress, never from separate timers.

| State | What the player sees |
|---|---|
| Idle | Head parked, grey light, small "zzz" bubble |
| Printing | Head moves side to side (bed moves on bed-slinger models, gantry moves on large-format). The part is revealed **bottom-up** as progress rises; a bright line shows the current layer. Head height follows layer height. Spool rotates. Green light. |
| Done | Part glows and bounces, blue light, "collect" bubble with payout |
| Failed | "Spaghetti" blob on the bed, small smoke puff, red light, warning bubble |
| Needs maintenance | Amber light, wrench icon, head jitters slightly |
| Grid outage | Room lights dim, printers pause, battery icon if backup power installed |

- **Filament colour** on the spool and part matches the material (PLA rotates through bright colours, CF-Nylon is black, and so on).
- **Part shapes** are simple recognisable silhouettes per job type: keychain, desk organiser, phone grip, helmet, gear, enclosure box, sign, car body panel.
- Brand silhouettes are distinct: Sproutline (small open bed-slinger), Kestrel Works (fast open frame), Arcwell (enclosed box with a window), Monolith (huge gantry machine).

### 3.3 Rooms (visual progression)
| Tier | Room | Look |
|---|---|---|
| 1 | Bedroom | Bed, cluttered desk, posters (generic), window with real-time day/night |
| 2 | Garage | Roller door, tool wall, workbenches, extension cords everywhere |
| 3 | Rented Unit | Steel shelving racks, small office, roller door, first staff member |
| 4 | Print Farm | Rows of racks, auto-eject trays, staff walking between printers, packing station |
| 5 | Factory | Large-format bay with gantry machines, forklift, loading dock, many staff |

- **Within each room, buying extra slots visibly adds furniture** (another desk, another rack). Frequent small visual upgrades between big room moves.
- **Moving to a new room** plays a short transition: boxes packed, van drives off, new room revealed with confetti.
- Each prestige city (§11) changes the colour palette, window view, and some decor.

### 3.4 "Juice" (feedback that makes it feel good)
Coins fly from printer to counter; floating "+$" numbers; satisfying collect sound; subtle screen shake on contract completion; confetti on room upgrades; printer "unboxing" animation when bought; staff characters walk to printers to fix them.

### 3.5 Art pipeline
- **Milestones 1–4:** clean flat vector art drawn in code (SVG / canvas shapes). Good enough to test whether it's fun.
- **Milestone 5 (art pass):** replace placeholders with final art through an **asset manifest**, so no game code changes. Owner decides: commission a freelance artist for the app icon, key art and printer/room sprites, or use AI-assisted art cleaned up for consistency. The app icon and store screenshots drive installs, so this is the one place spending money on quality is justified.
- No copyrighted characters, logos or real products anywhere.

### 3.6 Performance
- Target 60 fps on a mid-range Android phone; drop to 30 fps when nothing is changing to save battery.
- 40+ animated printers must stay smooth: render with a 2D canvas/WebGL renderer, cull off-screen printers, batch sprites.

---

## 4. Time and idle rules

- Real-time with offline catch-up; game state advances by elapsed time on load.
- `SECONDS_PER_PRINT_HOUR` controls speed (starting value 6 real seconds per in-game print hour). Tune via the balance sim.
- Real duration = `job.baseHours / printer.speed × SECONDS_PER_PRINT_HOUR`.
- **Mixed timers at every tier:** the job board always offers some quick jobs (seconds) next to long jobs (minutes to hours). Never let the player hit a wall of only long timers.
- **Offline rule:** a printer finishes its current job while offline but does not start a new one unless a Technician or the auto-queue upgrade covers it. Staff and automation are the scaling mechanic.
- **Offline earnings cap:** starts at 2 hours, upgradeable (Storage Shelf upgrades) up to 12 hours. Gives a reason to return and a reason to upgrade.
- **Offline summary screen** on return: what finished, what failed, money earned, with a "Watch ad to double" button.

---

## 5. Rooms and progression

| Tier | Room | Slots (start → max) | Unlocks | Running costs | Unlock requirement (starting values) |
|---|---|---|---|---|---|
| 1 | Bedroom | 1 → 2 | PLA, small hobby jobs | Electricity | Start (1 Nib printer owned) |
| 2 | Garage | 3 → 5 | PETG, TPU, online-store orders, printer upgrades | Electricity | $1,500 + 40 jobs done |
| 3 | Rented Unit | 6 → 10 | ABS/ASA, enclosed printers, staff, B2B prototypes, **selling & trade-ins, used-printer market** | Rent, electricity | $8,000 + 3★ |
| 4 | Print Farm | 12 → 25 | Auto-queue, auto-eject, bulk filament, contracts, refurbishing, **Sell the Company (prestige)** | Rent, wages, electricity | $40,000 + 3.5★ + 5 contracts |
| 5 | Factory | 25 → 40 + large-format bay (4) | Nylon, CF-Nylon, large-format printers, corporate contracts | Rent, wages, electricity | $150,000 + 4★ + 20 contracts |

- Extra slots within a room are bought one at a time with escalating cost (`slotCost × 1.6^n`).
- Pacing targets (balance sim must check): 2nd printer within ~3 minutes, Garage in ~20 minutes of active play, Rented Unit in ~2 hours, Print Farm in ~1–2 days of normal check-ins, Factory in ~1 week, first prestige in ~1–2 weeks.

---

## 6. Fictional brands

No real brand names anywhere: printers, filament, slicers, marketplaces, companies. Claude Code must check each name against real 3D printing brands and replace any that clash, logging it in DECISIONS.md.

**Printer brands**
- **Sproutline** — budget entry machines. Cheap, slow, temperamental. Every player starts on one.
- **Kestrel Works** — prosumer speed machines. Fast, good value, open frame.
- **Arcwell** — enclosed engineering printers. Difficult materials, very reliable, pricey.
- **Monolith Systems** — commercial large-format. Huge build volumes, huge prices.

**Filament brands**
- **Spoolhouse** — budget filament: cheaper, slightly more failures.
- **Prism Polymers** — premium filament: costs more, fewer failures.

**Hidden partner hook:** config flag `partnerBrand: null` so a real sponsor could be added later without a refactor. Off by default; build no partner content.

---

## 7. Economy — starting values

All values live in `/src/data/`. These are starting points for the balance sim, not final numbers. Currency displays with a configurable symbol (default `$`).

**Currencies**
- **Cash** — soft currency, earned from jobs.
- **Gold Filament** — premium currency. Earned slowly (daily rewards, achievements, events) and sold as IAP. Spent on skips, cosmetic printer skins, extra job-board refreshes, instant upgrades.
- **Legacy Points** — prestige currency (§11).

### 7.1 Printers
| Model | Brand | Price | Speed | Size | Base fail % | Materials | Power $/hr | Tier |
|---|---|---|---|---|---|---|---|---|
| Nib | Sproutline | 200 | 1.0 | S | 12% | PLA | 0.02 | 1 |
| Nib Plus | Sproutline | 350 | 1.3 | M | 9% | PLA, PETG | 0.03 | 1 |
| K2 | Kestrel Works | 600 | 2.5 | M | 6% | PLA, PETG, TPU | 0.04 | 2 |
| K2 Max | Kestrel Works | 900 | 2.5 | L | 5% | PLA, PETG, TPU | 0.06 | 2 |
| Vault | Arcwell | 1,800 | 2.8 | M | 4% | + ABS, ASA, Nylon | 0.08 | 3 |
| Vault Pro | Arcwell | 3,500 | 3.2 | L | 3% | + CF-Nylon, multi-material | 0.10 | 4 |
| M1 | Monolith Systems | 12,000 | 2.0 | XL | 5% | PLA, PETG, ABS, ASA | 0.60 | 5 |
| M3 | Monolith Systems | 45,000 | 3.0 | XXL | 2% | All | 1.50 | 5 |

A printer can take a job if its size ≥ the job's size and it supports the material. Large-format printers (M1, M3) only go in the large-format bay.

### 7.2 Printer upgrades (Tier 2+, per printer)
| Upgrade | Effect | Cost (% of printer price) |
|---|---|---|
| Auto bed levelling | −25% fail chance | 15% |
| High-flow hotend | +20% speed | 20% |
| Hardened nozzle | Wear rises 40% slower | 10% |
| Enclosure kit (open printers only) | Allows ABS/ASA without the fail penalty | 25% |
| Smart camera | Failures detected early: lose only half the filament | 12% |

Upgrades add to resale value (§8).

### 7.3 Filament (per kg)
| Material | Cost | Fail modifier | Notes |
|---|---|---|---|
| PLA | 18 | +0% | Starter |
| PETG | 20 | +1% | |
| TPU | 30 | +3% | Flexible, speed ×0.7 |
| ABS | 22 | +4% (+0% enclosed) | |
| ASA | 28 | +3% (+0% enclosed) | |
| Nylon | 45 | +4% | Enclosed only |
| CF-Nylon | 70 | +3% | Vault Pro / M3 only |

Spoolhouse: cost ×0.85, fail +2%. Prism Polymers: cost ×1.25, fail −2%. Bulk filament (Tier 4+): −15% on 10 kg+.

### 7.4 Job types
| Job | Size | Material | kg | Base hours | Base payout | Tier |
|---|---|---|---|---|---|---|
| Keychain batch | S | PLA | 0.05 | 1 | 8 | 1 |
| Desk organiser | S | PLA | 0.15 | 3 | 22 | 1 |
| Replacement part | M | PETG | 0.15 | 3 | 35 | 2 |
| Phone grips | S | TPU | 0.10 | 2 | 28 | 2 |
| Cosplay helmet | L | PLA | 0.90 | 14 | 140 | 2 |
| Engineering prototype | M | ABS/ASA | 0.40 | 8 | 160 | 3 |
| Enclosure batch (B2B) | M | ASA | 1.20 | 20 | 420 | 3 |
| Jigs & fixtures contract | L | CF-Nylon | 3.00 | 36 | 1,200 | 4 |
| Signage / display piece | XL | PETG | 6.00 | 48 | 1,800 | 5 |
| Vehicle body panel | XXL | ASA | 14.00 | 90 | 5,500 | 5 |

Payout: `basePayout × reputationMultiplier × randomVariance(0.85–1.15)`. Rush jobs pay ×1.4 with shorter deadlines. Small quick jobs stay on the board at every tier (scaled payouts) so there's always something fast to do.

### 7.5 Failure and maintenance
- `failChance = (printer.baseFail + material.mod + brand.mod) × (1 + wear / 50) × upgradeModifiers`, reduced further by Technicians.
- Failure is rolled at a random point in the print; filament used so far is lost (half with Smart camera).
- After a failure: retry (costs filament and time), refund (reputation hit), or **watch an ad for a free retry**.
- Wear: +1 per print hour (0–100). Maintenance resets wear (2% of printer price, short downtime). At 100 wear the printer stops and needs a repair (10% of price).

### 7.6 Reputation
0–5 stars, start 2★. On-time delivery raises it; late jobs, refunds and missed contracts lower it. Scales payouts (×0.8 at 1★ → ×1.3 at 5★) and unlocks better jobs and contracts.

### 7.7 Running costs
Electricity per printer per print hour; rent per day (Tier 3 $40, Tier 4 $180, Tier 5 $600); wages per staff member per day. Negative cash blocks purchases and shows a warning — no game over.

---

## 8. Printer lifecycle: selling, trade-ins, used market (Tier 3+)

Unlocked at the Rented Unit. Turns printers into assets the player manages, not just things they buy.

- **Resale value** = `price × conditionFactor × ageFactor + upgradeValue`
  - `conditionFactor` = 0.70 at 0 wear, falling linearly to 0.30 at 100 wear
  - `ageFactor` = loses 1% per in-game day owned, floored at 0.6
  - `upgradeValue` = 40% of what was spent on upgrades
- **Sell:** instant cash at resale value. Frees the slot.
- **Trade-in:** when buying a new printer, trade an old one for resale value **+15% bonus** credit. This is the main way to upgrade a full room.
- **Refurbish (Tier 4+):** pay 15% of the printer's price to reset wear to 0 and restore the condition factor. Sometimes worth it before selling.
- **Used-printer market:** a board of 3–5 second-hand listings that refreshes every few hours. Listed at 40–70% of new price with **hidden condition** (wear 20–80). A Technician can "inspect" one listing per refresh to reveal its condition. A bargain or a lemon — a light, fun gamble with no real money involved.
- **Printer catalogue:** a collection screen of every model the player has owned (collection appeal; drives "I want the next one").

---

## 9. Staff (Tier 3+)

| Role | Wage/day | Effect |
|---|---|---|
| Technician | 60 | Auto-starts queued jobs on up to 6 printers; −20% fail chance; auto-maintains at 70 wear; inspects used listings |
| Sales Rep | 80 | +1 job board slot, +10% payouts, brings recurring contracts |
| Designer | 100 | Unlocks "custom design" jobs (×2 payout, longer lead time) |
| Floor Manager | 150 | Tier 4+; each Technician covers 12 printers |

Staff appear as small characters walking to printers in the room scene.

---

## 10. Contracts (Tier 3+)

Multi-part business orders, e.g. "40 enclosures in 5 days." Large lump-sum payment on completion, penalty for missing the deadline. Recurring contracts (Tier 4+) refresh weekly while reputation stays above a threshold. Contracts drive the jump from workshop to print farm. A rewarded ad can double one contract payout per day.

---

## 11. Prestige: "Sell the Company"

Available from the Print Farm (Tier 4); worth much more from the Factory.

- The player **sells their company to an investor** and earns **Legacy Points**: `floor(sqrt(lifetimeEarnings / 10,000))` (tune in sim).
- They restart in a **new city**: back to a bedroom, but with permanent perks bought with Legacy Points.
- **Legacy perks:** +% income, +% print speed, starting cash, keep one printer, start with a Technician, higher offline cap, better used-market deals.
- **Cities** (fictional; each has a new palette, window view and a twist):
  1. **Ridgeview** — the starter city, balanced
  2. **Harbour Bay** — cheap rent, expensive electricity
  3. **Sun Valley** — cosplay and hobby jobs pay double, B2B is scarce
  4. **Steelport** — industrial city: B2B and contracts pay more, hobby jobs are rare
  5. **Neon Heights** — fast pace: everything prints faster, failures cost more
  More cities can be added as content updates.

This fixes the classic idle-game problem that later runs look and feel the same.

---

## 12. Retention systems

- **Offline summary + double-with-ad** (§4).
- **Daily reward calendar** (7-day streak, Gold Filament and boosts; day 7 is big).
- **Daily tasks** (3 per day, e.g. "complete 10 PETG jobs") and **weekly goals**.
- **Achievements** with Gold Filament rewards.
- **Local push notifications** (permission asked after the first exciting moment, not at launch): "Your prints are done", "Offline storage is full", "Daily reward ready". Max 2 per day; player can turn them off.
- **Limited-time events** (every 1–2 weeks, 3–5 days each): a separate pop-up premises that **reuses the core loop with different balance and fast timers**, e.g. "Comic Con Rush" (cosplay jobs), "Back to School" (stationery prints), "Maker Faire" (mixed). Event currency buys exclusive printer skins and Gold Filament. Events are defined entirely in data files so a new one can be made in one Claude Code session.
- **Season pass** (later, live ops): free and premium reward tracks tied to events.

---

## 13. Monetisation

Hybrid model: rewarded ads first, IAP for players who want to pay. All prices use the stores' standard price tiers (local currencies such as ZAR are set automatically).

### 13.1 Rewarded ads (opt-in only — the player chooses to watch)
| Placement | Reward | Limit (tunable) |
|---|---|---|
| Offline summary | Double offline earnings | Every return |
| Boost button | 2× income for 30 min (stacks up to 4 h) | Unlimited until cap |
| Failed print | Free retry, no filament lost | 5/day |
| Printing printer | Instantly finish a job under 30 min | 5/day |
| Filament crate | Free filament bundle | Every 4 h |
| Job board | Refresh board / extra rush job | 3/day |
| Contract complete | Double payout | 1/day |
| Used market | Extra free inspection | 2/day |

### 13.2 Forced (interstitial) ads
None in the first 3 days of a player's life. After that, behind a data flag (default **off**), max one per 10 minutes, never mid-action. Only switched on if testing shows it doesn't hurt retention.

### 13.3 In-app purchases
| Product | Price tier (USD reference) | Contents |
|---|---|---|
| Starter Pack | $1.99, one-time | Shown after reaching the Garage: a Kestrel K2, 5 kg filament, 200 Gold Filament |
| No Ads + Instant Rewards | $4.99 | Removes forced ads; rewarded-ad rewards granted without watching |
| Investor Deal | $9.99 | Permanent 2× income |
| Gold Filament packs | $0.99 – $19.99 | Premium currency |
| Printer skins | $0.99 – $2.99 | Cosmetic liveries |
| Season pass | $4.99 / season | Premium track (live ops phase) |

**Rules:** no loot boxes or paid random rewards (avoids gambling rules and app store disclosure issues). No pay-to-unlock walls — everything can be earned by playing.

### 13.4 Audience and compliance
- Rated for teens/adults; **not designed for children** (keeps us out of the stricter families ad rules).
- GDPR consent prompt for ads (Google's consent tool) and Apple's tracking prompt on iOS.
- Privacy policy page and store data-safety forms required before launch.

---

## 14. Screens

1. **Floor** (home) — the animated room scene plus job drawer
2. **Jobs** — job board and contracts
3. **Shop** — printers (new and used), filament, upgrades, rooms
4. **Team** (Tier 3+) — staff
5. **Business** — cash flow, reputation, achievements, daily tasks, Sell the Company
Plus: offline summary, daily reward calendar, event screen, store (IAP), settings (sound, notifications, privacy).

Bottom tab bar, portrait only, one-thumb reachable.

---

## 15. Audio

Light upbeat background loop; printer hum and stepper-motor chirps (quiet); collect "ding"; failure "splat"; room-upgrade fanfare. Separate music/sound toggles. All sounds original or properly licensed.

---

## 16. Out of scope for version 1

Multiplayer, leaderboards (need a server), cloud save, chat, localisation beyond English, 3D graphics, real brand partnerships.
