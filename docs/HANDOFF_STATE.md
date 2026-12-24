# Fragile Express — Engineering Handoff State

**Last Updated:** 2026-12-25
**Completed Phases:** Phase 0 (Blueprint), Phase 1 (Core 3D Engine & Physics), Phase 2 (World 1 Vertical Slice), Phase 3 (Ghost Racing, Daily Seeded Delivery & `FE1-` Track Codes)
**Next Phase & Ticket:** **Phase 4 — `P4-T1`** (Worlds 2–6 / Stages 11–60, Remaining 8 Traps, 8 Vehicles & 3D Garage)

---

## 1. Completed Tickets
- **Phase 1 (5/5 + Polish):**
  - `P1-T1`: Vite + TypeScript + Three.js + Rapier3D WASM (`@dimforge/rapier3d-compat`) + Vitest scaffold, `vehicles_and_traps.json`, `gameConfig.ts`, `EventBus.ts`, `GameState.ts`.
  - `P1-T2`: `PhysicsWorld.ts` (`1/120s` fixed step, `dt <= 0.05s` clamp, 2.5D Z-locked bodies, raycasting, WASM `dispose()`), single-worker low-RAM Vitest (`singleFork: true`), Low-RAM policy in `docs/02_TECHNICAL_ARCHITECTURE.md`.
  - `P1-T3`: `SceneManager.ts` (`DPR <= 2`, `1024×1024` shadows), `CameraRig.ts` (`38°` side-3/4, `25%` look-ahead, `1.15×` air zoom, `1.35×` portrait pullback), `InputManager.ts` (keyboard + multi-touch pedals + `blur`/`visibilitychange` clear), `HudOverlay.ts`.
  - `P1-T4`: `VehicleRig.ts` (2-wheel raycast suspension + air-pitch torque), `CargoStack.ts` (3-piece pendulum solver, `55ms` hitstop, `0.65s` invuln), `VehicleMeshFactory.ts` (procedural low-poly Tea Moped + teacups/cake + blob shadow).
  - `P1-T5` + `P1-T5b`: `TrackBuilder.ts`, `TrapController.ts` (Collapsing Bridge `0.24s` + Hidden Spring `14.5` impulse), `VFXManager.ts` (1-draw-call `InstancedMesh` pool), visual polish (shadow bias, warm sandstone mesas, muted empty stars).
- **Phase 2 (5/5):**
  - `P2-T1`: `AudioEngine.ts` (zero-asset procedural Web Audio: engine purr, plank snap, spring chirp, porcelain shatter, C-major finish arpeggio, gesture unlock, tab-hide mute).
  - `P2-T2`: `world1Stages.ts` (declarative `WORLD1_STAGES` `w1-s1`..`w1-s10`), generalized `TrackBuilder.buildStage()` with `roadMesh.castShadow = false` and full Rapier/Three.js `dispose()`.
  - `P2-T3`: `WindAndSeesawTraps.ts` (Crosswind Gust `torque_force: 2.6` + animated wind ribbons; Dynamic Seesaw `±0.28 rad` kinematic plank), `StageTrapsManager.ts` (multi-bridge/spring/wind/seesaw orchestration).
  - `P2-T4`: `SaveManager.ts` (`try/catch` `localStorage` `'fragile_express_save_v1'`, coin formula `50 + 25×cargo + 50 Gold`, Stage 5 `fireworks_van` unlock), `StageRunner.ts` (stage lifecycle + `windTorque` -> `CargoStack`), Win modal `Next Stage →` flow, slimmed `main.ts`.
  - `P2-T5`: `StageSelectModal.ts` (World 1 10-stage grid, stars/coins, Fireworks Van Stage 5 unlock bar), clickable stage pill (`STAGE_MENU_TOGGLED`), auto-pause on modal open, 10-stage zero-leak verification suite.
- **Phase 3 (5/5 + Polish):**
  - `P3-T1`: `GhostRecorder.ts` (12.5Hz quantized `Int16Array` delta binary recording, Base64 codec, interpolated playback sampler, 1500-frame cap) + `SaveManager.saveGhost()` / `getGhost()`.
  - `P3-T2`: `GhostVisual.ts` (translucent Cyan `#22D3EE` silhouette + additive `EdgesGeometry` rim accents) + `GhostRaceController.ts` (PB priority, Par Ghost fallback, faster-only PB overwrite, `GHOST_UPDATE` HUD dot sync).
  - `P3-T3`: `TrackCodec.ts` (`FE1-` URL-safe Base64 codec + strict zero-dependency validator matching `schemas/track_code_v1.schema.json`) + `TrackStageAdapter.ts` (`TRACK_UNITS_PER_METER = 25`, bidirectional `TrackCodeV1` <-> `StageDefinition`).
  - `P3-T4`: `DailySeed.ts` (UTC `YYYY-MM-DD` FNV-1a + Mulberry32 deterministic track generator + spoiler-free emoji summary) + `DailyProgressStore.ts` (3 ranked attempts/day, unlimited Practice Mode, UTC consecutive-day win streaks).
  - `P3-T5` + `P3-T5b`: `TrackCodeModal.ts` (Daily Delivery, `FE1-` export/import UI), `StageSelectModal` quick buttons, `InputManager` text-input focus guard, `StageRunner.loadCustomStage()`, inline SVG favicon in `index.html`, and Phase 3 Gate Rapier zero-leak integration tests.

---

## 2. Verified Build, Test & Line-Count Metrics
- **`npm run typecheck`:** Exit `0` (strict TypeScript)
- **`npm test`:** **`64/64` passed** across 15 test suites (`singleFork: true`)
- **`npm run build`:** **`~913 kB` gzipped total** (`index.html` `0.59 kB`, `index.css` `2.17 kB`, `index.js` `28.93 kB`, `three` `120.51 kB`, `rapier` `761.10 kB`) — well under `< 8 MB` initial boot cap.
- **Source Tree & Line Counts (ALL 30 `.ts` files strictly `< 250` lines):**
  - `src/main.ts` (208)
  - `src/core/EventBus.ts` (165)
  - `src/core/GameState.ts` (70)
  - `src/core/InputManager.ts` (199)
  - `src/core/SaveManager.ts` (206)
  - `src/core/StageRunner.ts` (244 — **FROZEN**)
  - `src/data/gameConfig.ts` (75)
  - `src/data/world1Stages.ts` (178)
  - `src/physics/CargoStack.ts` (148)
  - `src/physics/PhysicsWorld.ts` (230 — **FROZEN**)
  - `src/physics/StageTrapsManager.ts` (241 — **FROZEN**)
  - `src/physics/TrapController.ts` (241 — **FROZEN**, legacy Stage 1 compatibility)
  - `src/physics/VehicleRig.ts` (231 — **FROZEN**)
  - `src/physics/WindAndSeesawTraps.ts` (239 — **FROZEN**)
  - `src/systems/AudioEngine.ts` (249 — **FROZEN**)
  - `src/systems/DailyProgressStore.ts` (193)
  - `src/systems/DailySeed.ts` (188)
  - `src/systems/GhostRaceController.ts` (169)
  - `src/systems/GhostRecorder.ts` (235 — **FROZEN**)
  - `src/systems/TrackCodec.ts` (189)
  - `src/systems/TrackStageAdapter.ts` (162)
  - `src/ui/HudOverlay.ts` (243 — **FROZEN**)
  - `src/ui/StageSelectModal.ts` (179)
  - `src/ui/TrackCodeModal.ts` (206)
  - `src/world/CameraRig.ts` (154)
  - `src/world/GhostVisual.ts` (87)
  - `src/world/SceneManager.ts` (89)
  - `src/world/TrackBuilder.ts` (247 — **FROZEN**)
  - `src/world/VehicleMeshFactory.ts` (209)
  - `src/world/VFXManager.ts` (195)

---

## 3. Hard Constraints & Known Risks
- **Local Hardware Constraint:** Developer is on a **4 GB RAM laptop (~1 GB free)**. Never install Playwright, Puppeteer, Chromium, Blender, or Draco/KTX2 native binaries locally. Keep Vitest `singleFork: true`. Use procedural Three.js geometry and dynamic `import()` code splitting for Phase 4 world data so initial boot stays `< 8 MB`.
- **Frozen Near-250 Files:** `AudioEngine.ts` (249), `TrackBuilder.ts` (247), `StageRunner.ts` (244), `HudOverlay.ts` (243), `StageTrapsManager.ts` (241), `TrapController.ts` (241), `WindAndSeesawTraps.ts` (239), `GhostRecorder.ts` (235), `VehicleRig.ts` (231), `PhysicsWorld.ts` (230). Put all Phase 4 trap/biome/vehicle/garage systems into new modular files (`src/physics/traps/*`, `src/data/world2Stages.ts`..`world6Stages.ts`, `src/ui/GarageModal.ts`, etc.).
- **Active Bugs / Tech Debt:** None. `TrapController.ts` can optionally be retired later once `stage1Integration.test.ts` migrates to `StageTrapsManager`.

---

## 4. Phase 4 Scope (Next Up)
1. **Lazy-Loaded Worlds 2–6 (Stages 11–60):** Dynamic `import()` chunks per biome (`rooftop`, `harbor`, `construction`, `glacier`, `volcano`) with biome palette/lighting/scenery adapters and zero Rapier/Three.js leaks on stage switches.
2. **Modular Trap Registry (`src/physics/traps/*`):** Implement the remaining 8 traps from `schemas/vehicles_and_traps.json` (`ac_updraft`, `fake_finish`, `conveyor`, `glass_panel`, `wrecking_ball`, `ice_patch`, `falling_icicle`, `lava_geyser`) without touching frozen `StageTrapsManager.ts` / `TrapController.ts`.
3. **8 Vehicles & Signature Physics Traits:** Drive all 8 vehicles (`tea_moped` through `crown_limo`) from `schemas/vehicles_and_traps.json`, including procedural meshes and per-vehicle physics/cargo traits (`crate_boost_on_loss`, `slosh_impact_damping`, `wind_gyro_resist`, `coin_bonus_35pct`, `soft_landing_bounce`, `musical_impact_chords`, `endgame_gold_trail`).
4. **3D Garage (`GarageModal.ts`):** Interactive vehicle selector/turntable, coin unlock purchases, stage-gated unlocks, and active vehicle persistence in `SaveManager`.
