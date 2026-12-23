# 03 — Monetization, Economy & Multi-Portal Publishing Strategy

## 1. Portal Target KPIs & Launch Gates
| Portal | Primary Acceptance Gate | Target Metric for Full Launch | Monetization Model |
| :--- | :--- | :--- | :--- |
| **Poki** | ≥ 65% C2P, ≥ 5 min playtime, portrait + desktop | **≥ 75% C2P**, **≥ 10 min playtime**, ≥ 1 ad/DAU | Poki SDK Midroll + Rewarded Video |
| **CrazyGames** | Basic Launch (500+ plays, < 20 MB, < 10s load) | **10+ min playtime**, **10–15% D1**, **80%+ conv** | CG SDK Midgame + Rewarded + Xsolla IAP |
| **YouTube Playables** | < 30 MiB (< 15 MiB rec), < 5s load, ≤ 512 MB heap | Portrait 9:16 + 16:9 responsive, zero external calls | YouTube Playables Ad SDK only |
| **Discord Activities** | Embedded App SDK, 1-tap voice-channel launch | Async Daily Ghost leaderboard per server | Discord Game Shop cosmetic packs |

---

## 2. Ad Pacing & Anti-Fatigue Rules (Strict Compliance)
- **Zero Pre-Play Friction:** Never show an interstitial before Stage 1.
- **First Interstitial Delay:** Delay the very first midgame ad until **after Stage 3 OR 3.5 minutes** of gameplay (protects D1 retention).
- **Cooldown Cap:** Enforce a hard **180-second (3-minute) minimum cooldown** between forced midgame ads, firing **only** on natural transitions (clicking "Next Delivery" or every 3rd crash after cooldown—never mid-drive or on instant `R` press if cooldown isn't met).
- **Rewarded Video Rules:**
  - Always opt-in with clear value; free path always visible.
  - On Poki, never color rewarded-ad buttons green (use warm gold/amber or blue with a crisp film icon).

---

## 3. Rewarded Video & Coin Economy Design
Coins are earned from every completed run (`Base 50 + 25 × CargoIntact + 50 Gold Express Bonus`).

| Placement | Reward | Cap / Scaling | Why Players Click It |
| :--- | :--- | :--- | :--- |
| **Instant Cargo Shield (Pre-Run)** | Absorbs 1st trap hit on next attempt | 1× per stage attempt | Huge pull after failing a tough troll trap twice |
| **Test-Drive Locked Vehicle** | Drive a locked late-game vehicle for 1 stage | 2× per session | Lets Stage 4 players try the Fireworks Van or Piano Flatbed |
| **2× Delivery Payout** | Doubles stage completion coins | Scaled dynamically to 15–20% of next unlock | Natural celebratory moment after a 3-star win |
| **Skip Impossible Stage** | Unlocks next stage immediately | Appears only after 5+ consecutive fails | Prevents rage-quit churn without breaking skill pride |
| **Daily League Bonus Attempt** | +1 ranked attempt on today's Daily Seed | 2× per UTC day | Drives high D7 habitual engagement |

**Cosmetic & Upgrade Sinks (No Pay-to-Win):**
- **Vehicle Unlocks (8 vehicles):** Unlockable via stage milestones OR early via earned coins.
- **3-Tier Garage Upgrades per Vehicle:** Suspension Dampening, Tire Grip, Rack Springs (softened curve so base vehicle can still 3-star every stage).
- **24 Paint Jobs, 12 Wheel Rims & 8 Trail Effects:** Pure self-expression sinks funded by coins or optional CrazyGames Xsolla/Discord bundles.
