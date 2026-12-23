# 05 — End-to-End Production Roadmap (Phase 0 → Phase 7)

## Phase Overview & Verification Gates

### Phase 0 — Concept & Playable Prototype *(COMPLETE — Included in this ZIP)*
- **Deliverables:** Playable HTML5 Canvas prototype (`prototype/fragile_express_prototype.html`), finalized GDD, Technical Architecture, Monetization Plan, Art/Audio Bible, JSON schemas, and 3 gameplay concept art images.

### Phase 1 — Core 3D Engine, Physics & EventBus Foundation (Week 1)
- **Scope:** Scaffold Vite + TypeScript + Three.js + Rapier3D WASM project; implement `EventBus`, `PhysicsWorld` (fixed 120Hz, clamped `dt`), `VehicleRig`, `CargoStack`, `CameraRig`, and `InputManager` (Keyboard + Touch).
- **Gate:** Tea Moped drives across a flat + ramp test track at 60 FPS with wobbling 3D teacups, `< 250 lines/file`, and automated Vitest unit tests for physics determinism & `dt` clamping.

### Phase 2 — Vertical Slice: World 1 (Stages 1–10) + Traps + Juice (Week 2)
- **Scope:** Build `TrackBuilder`, `TrapController` (Bridges, Springs, Wind, Seesaws), `VFXManager`, `AudioEngine`, and the full 10-stage Sunlit Canyon world with 0.2s instant restart.
- **Gate:** Visual playtest pass across desktop 16:9 and mobile 9:16 portrait; initial gzipped bundle `< 5 MB`; zero console errors.

### Phase 3 — Ghost Racing, Daily Seeded Delivery & Track Codes (Week 3)
- **Scope:** Implement `GhostRecorder` (12.5Hz quantized binary ghosts), `DailySeed` (UTC deterministic generator), `TrackCodec` (`FE1-` Base64 import/export + validator), and emoji run-summary sharing.
- **Gate:** Exported track codes round-trip 100% identically; ghost playback stays within ±2px sync; automated codec & PRNG tests pass.

### Phase 4 — Full Content Expansion: Worlds 2–6 (Stages 11–60) & 8 Vehicles (Weeks 4–5)
- **Scope:** Implement remaining 5 biomes (Rooftop, Harbor, Construction, Glacier, Volcano), remaining 8 troll traps, all 8 vehicles with signature physics traits, and the 3D Garage turntable + upgrade/cosmetic economy.
- **Gate:** Every stage 1–60 verified completable with 3-Star Par Time; lazy-loaded world chunks keep initial boot `< 8 MB`.

### Phase 5 — Track Creator, Endgame Mastery & Polish Pass (Week 6)
- **Scope:** Build lightweight 40-piece drag-and-drop Track Creator, Mirror Mode, Daily Streak badges, accessibility options (reduced shake, high-contrast tells), and Chromebook 60 FPS profiling.
- **Gate:** End-to-end playthrough from Stage 1 to Stage 60 + Daily + Custom Track with zero softlocks.

### Phase 6 — Portal SDK Integration & Monetization QA (Week 7)
- **Scope:** Wire `PlatformBridge` adapters for Poki SDK v2, CrazyGames SDK v3, YouTube Playables SDK, and Cloud Save sync; implement 3-min interstitial cooldown & dynamic rewarded-ad placements.
- **Gate:** Pass Poki QA checklist, CrazyGames Basic Launch checklist, and YouTube Playables `< 15 MiB / < 5s / <= 512 MB heap` certification audit.

### Phase 7 — Soft Launch, Telemetry Tuning & Global Release (Week 8)
- **Scope:** Launch CrazyGames Basic Launch & Poki Player Fit test; tune Stage 1–5 difficulty curve and ad triggers based on C2P, Avg Playtime, and D1 retention; ship Full Launch + Discord Activity build.

---

## Ready-to-Paste Phase 1 Kickoff Prompt (For Your New Fresh Chat)
Copy and paste this into your new chat along with the unzipped `docs/` and `schemas/` folders:

> **Phase 1 Kickoff — Fragile Express:**
> We are starting **Phase 1** of **Fragile Express** based on the attached finalized blueprint (`01_GAME_DESIGN_DOCUMENT.md`, `02_TECHNICAL_ARCHITECTURE.md`, `04_ART_AUDIO_AND_UI_BIBLE.md`, `05_PRODUCTION_ROADMAP.md`, and `schemas/vehicles_and_traps.json`).
>
> **Strict Rules:**
> 1. Tech stack: **TypeScript + Vite + Three.js + Rapier3D WASM (`@dimforge/rapier3d-compat`)**.
> 2. Keep every source file strictly **under 250 lines** and decouple systems via `src/core/EventBus.ts`.
> 3. Fixed `1/120s` physics timestep with `dt <= 0.05s` clamp for 144Hz/background-tab safety, plus responsive 16:9 desktop + 9:16 mobile portrait controls.
> 4. Implement Phase 1 completely (project scaffold, `EventBus`, `PhysicsWorld`, `VehicleRig`, `CargoStack`, `CameraRig`, `InputManager`, Stage 1 test track with Collapsing Bridge & Spring Trap, and Vitest unit tests), verify with a production build + visual screenshot check, and deliver as a downloadable ZIP.
