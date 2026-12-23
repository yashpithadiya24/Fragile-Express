# 01 — Fragile Express: Finalized Game Design Document (GDD)

## 1. High-Concept & Core Pillars
**Logline:** *Drive Mad* meets *Level Devil* meets *PolyTrack* — pilot absurdly top-heavy, fragile delivery contraptions across 25-second trap-laced stunt courses, race glowing player ghosts, and share custom routes with one text code.

**Four Non-Negotiable Pillars:**
1. **Two-Button Mastery (Zero Tutorial Wall):** Hold **GAS** (`D` / `Right` / Right Pedal) to drive & pitch nose-up; hold **BRAKE** (`A` / `Left` / Left Pedal) to brake, reverse & pitch nose-down. Playable in 3 seconds on desktop, Chromebook, and mobile portrait.
2. **Slapstick Fragility:** Every vehicle carries a visible, physics-simulated cargo tower (teacups, fireworks, aquarium, wedding cake). Crashes are funny, readable, and punish with a **0.2-second instant respawn (`R`)**—never a slow menu.
3. **Playful Subversion ("Fair Trolls"):** Levels introduce one visual surprise per stage (collapsing planks, spring-loaded manhole covers, sudden wind gusts, fake finish banners). Every trap has a 0.3s visual/audio tell on replay so mastery feels earned.
4. **Infinite Social Replayability:** Every level features an async **Cyan Ghost** (Par Ghost → Personal Best → Friend/Global Top-10%), a **Daily Seeded Delivery** with spoiler-free emoji sharing, and copy-paste **`FE1-` Track Codes**.

---

## 2. Core Loop & First-60-Seconds Onboarding
- **0–3s (Zero Menu Drop):** App boots straight into **World 1, Stage 1** on the starting line with the yellow **Tea Moped** idling. Floating animated pedal icons pulse gently until the first input. No text walls, no login wall.
- **3–15s (Safe First Win):** Player crosses a gentle ramp and a 6-plank creaking wooden bridge that drops *behind* their rear wheel, giving an instant rush without killing them.
- **15–35s (First Slapstick Hook):** Stage 2 introduces a hidden spring pad mid-road—likely launching the teacups in a hilarious shatter. Instant 0.2s restart triggers the "one more try" impulse.
- **35–60s (Progression & Ghost Hook):** Clearing Stage 2 unlocks coins, displays the player's **Cyan Ghost** on retry, and teases the **Fireworks Van** unlock progress bar.

---

## 3. Physics & Cargo Fragility Math
- **Chassis:** 2-wheel raycast/spring-damper suspension vehicle on a constrained 2.5D plane (Z-locked 3D visuals with genuine 3D camera sway and 3D shattering debris).
- **Cargo Tower:** Articulated spring-damper pendulum chain (`N = 3 to 5` stacked segments).
  - External Torque = `(-accelX * inertiaGain) + (chassisSlope * gravityGain) + windTorque + impulseShock`.
  - **Damage Trigger:** If `|cargoTilt| > tiltLimit` OR landing vertical impulse `> impactThreshold`, top cargo segment detaches with 3D shatter particles, 55ms hitstop, and 0.65s invulnerability window.
  - **Star Rating per Stage:**
    - ⭐ **1 Star:** Finish with ≥ 1 cargo intact.
    - ⭐⭐ **2 Stars:** Finish with **100% cargo intact**.
    - ⭐⭐⭐ **3 Stars (Gold Express):** 100% cargo intact **AND** beat the stage **Par Time** (beating the Cyan Par Ghost).

---

## 4. Complete End-to-End Progression (Early → Mid → Late → Endgame)

### Early Game: Worlds 1–2 (Stages 1–20 | Minutes 0–25)
- **World 1 — Sunlit Canyon (Stages 1–10):** Introduces Collapsing Plank Bridges, Ramp Jumps, and Pop-Up Spring Pads. Unlocks **Tea Moped** (starter) and **Fireworks Van** (Stage 5).
- **World 2 — Rooftop Highway (Stages 11–20):** Introduces AC Vent Updrafts, Sliding Construction Gaps, and Fake Finish Bounce Pads. Unlocks **Aquarium Pickup** (Stage 12) and **Pizza Gyro-Trike** (Stage 18).
- **Meta Unlocks:** Daily Delivery unlocks after Stage 3; Ghost Racing toggle active from Stage 2.

### Mid-Game: Worlds 3–4 (Stages 21–40 | Minutes 25–75)
- **World 3 — Gusty Harbor (Stages 21–30):** Introduces Crosswind Zones, Dynamic Seesaw Planks, and Swinging Crane Hooks. Unlocks **Skyscraper Van** (Stage 25).
- **World 4 — Neon Construction Site (Stages 31–40):** Introduces Conveyor Belts (reverse/boost), Crumbling Glass Panels, and Wrecking Ball Pendulums. Unlocks **Bouncy Castle Bus** (Stage 34).
- **Meta Unlocks:** Track Code Importer/Exporter unlocks at Stage 15; Garage Paint & Wheel Cosmetics + **Cargo Stabilizer Upgrades** (3 tiers per vehicle, strictly balanced so skill remains king).

### Late-Game: Worlds 5–6 (Stages 41–60 | Minutes 75–150)
- **World 5 — Glacier Ridge (Stages 41–50):** Introduces Low-Friction Ice Patches, Falling Icicles, and Split-Path High/Low Risk Routes. Unlocks **Grand Piano Flatbed** (Stage 45).
- **World 6 — Volcano Express (Stages 51–60):** Combines all 12 traps at high speed with Lava Geyser Updrafts, Collapsing Lava Bridges, and Stage 60 **"The Royal Banquet Gauntlet"** boss course (60-second multi-trap marathon). Unlocks **Golden Crown Limo** (Stage 60 clear).

### Endgame & Infinite Loop (Post-Stage 60)
1. **Daily Seeded Delivery League:** One deterministic global track per UTC day (`YYYY-MM-DD`). Players get 3 free ranked attempts (plus unlimited practice / optional rewarded retry) and earn **Daily Streak Badges** + spoiler-free emoji grids (`🚚 Fragile Express #142 | ⏱️ 00:11.84 | ❤️❤️❤️`).
2. **Track Creator & `FE1-` Code Sharing:** Lightweight drag-and-drop modular track builder (max 40 pieces) exporting a compact Base64 text string for Reddit/Discord/TikTok sharing.
3. **Mastery Crowns (180/180 Stars):** Collecting all 3-Star Gold Express medals unlocks **Mirror Mode** and the **Diamond Ghost Chassis** skin.

---

## 5. Complete Roster: 8 Unlockable Vehicles

| # | Vehicle | Cargo Visual | Unlock | Speed | Stability | Signature Physics Trait |
| :- | :--- | :--- | :--- | :-: | :-: | :--- |
| 1 | **Tea Moped** | Porcelain Teacups + Cake | Starter | 7/10 | 6/10 | Snappy air-pitch control; agile wheelbase |
| 2 | **Fireworks Van** | Sparking Boom Crates | Stage 5 | 9/10 | 5/10 | Exploding lost crate gives a tiny forward boost! |
| 3 | **Aquarium Pickup** | Glass Tank + Goldfish | Stage 12 | 6/10 | 9/10 | Heavy sloshing water dampens sudden jolts |
| 4 | **Pizza Gyro-Trike** | 12-Box Pizza Tower | Stage 18 | 8/10 | 7/10 | Self-righting gyro resists mild wind gusts |
| 5 | **Skyscraper Van** | Mini 5-Story Building | Stage 25 | 6/10 | 5/10 | Extreme height; huge coin multiplier (+35%) |
| 6 | **Bouncy Castle Bus** | Inflatable Castle | Stage 34 | 7/10 | 8/10 | Absorbs hard landings; extra bouncy on springs |
| 7 | **Grand Piano Flatbed** | Glossy Grand Piano | Stage 45 | 8/10 | 6/10 | Plays dramatic piano chords on every bump/crash |
| 8 | **Golden Crown Limo** | Giant Crystal Crown | Stage 60 | 10/10 | 8/10 | Prestige endgame vehicle with gold particle trail |

---

## 6. Complete Catalog: 12 Troll Traps & Hazards
1. **Collapsing Plank Bridge:** Creaks on touch, drops 0.24s later (forces commitment).
2. **Hidden Spring Pad:** Flush hazard panel; launches axle upward with comedic boing.
3. **Crosswind Gust Zone:** Animated wind ribbons push cargo tower left/right.
4. **Dynamic Seesaw Plank:** Pivots under vehicle weight; requires throttle timing.
5. **Fake Finish Banner:** Paper banner + hidden spring 10m before the real Finish Arch.
6. **AC Vent Updraft:** Vertical air column lifts light vehicles mid-jump.
7. **Reverse Conveyor Strip:** Suddenly pulls wheels backward unless boosted.
8. **Crumbling Glass Panel:** Shatters instantly on second touch (no braking allowed).
9. **Wrecking Ball Pendulum:** Rhythmic overhead hazard that clips tall cargo towers.
10. **Low-Friction Ice Patch:** Kills braking grip; turns tilt management into a drift puzzle.
11. **Falling Icicle / Rock Tell:** Shakes with dust particles for 0.6s before dropping.
12. **Lava Geyser Burst:** Timed vertical burst with glowing floor telegraph.
