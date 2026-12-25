# Fragile Express — Engineering Handoff State

**Last Updated:** 2026-12-25
**Completed Phases:** Phase 0 (Blueprint), Phase 1 (Core 3D Engine & Physics), Phase 2 (World 1 Vertical Slice), Phase 3 (Ghost Racing, Daily Seeded Delivery & `FE1-` Track Codes), Phase 4 (Worlds 2–6 / Stages 11–60, 12 Troll Traps, 8 Vehicles, 3D Garage Turntable)
**Next Phase & Ticket:** **Phase 5 — `P5-T1`** (40-Piece Track Creator, Mirror Mode, Daily Streak Badges, Accessibility Options & 60 FPS Profiling)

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
- **Phase 4 (6/6):**
  - `P4-T1`: `BiomeThemes.ts` (6 stylized daylight presets + `applyBiomeTheme()`), `world1Stages.ts` (`ExtendedTrapType`/`ExtendedTrapConfig` + optional `biome`/`extendedTraps`), `worldRegistry.ts` (6-world catalog + lazy `import()`), `world2Rooftop.ts` (`w2-s1`..`w2-s10`), `world3Harbor.ts` (`w3-s1`..`w3-s10`).
  - `P4-T2`: `world4Construction.ts` (`w4-s1`..`w4-s10`), `world5Glacier.ts` (`w5-s1`..`w5-s10`), `world6Volcano.ts` (`w6-s1`..`w6-s10` incl. Stage 60 `"The Royal Banquet Gauntlet"`), `worldRegistry.ts` `loadAllWorlds()` + 60-stage audit suite.
  - `P4-T3`: Modular 8-trap architecture under `src/physics/traps/` (`AirAndSurfaceTraps.ts`, `HazardAndBreakableTraps.ts`, `ExtendedTrapsController.ts`) with animated Three.js tells, instant `reset()`, and zero-leak `dispose()`.
  - `P4-T4`: `vehicleCatalog.ts` (all 8 vehicles + 3-tier Cargo Stabilizer math + 6 paint swatches), `VehicleTraitEngine.ts` (8 signature physics/cargo/coin traits), `VehicleModels.ts` (procedural low-poly 3D models & cargo stacks for all 8 vehicles).
  - `P4-T5`: `GarageStore.ts` (`fragile_express_garage_v1`), on-demand `GarageTurntable.ts` (mounts WebGLRenderer only while open), `GarageModal.ts`, `SaveManager.spendCoins()` & `getHighestCompletedStageNumber()`, and multi-world `StageSelectModal.ts` (Worlds 1–6 tabs + `"🔧 Garage"` button).
  - `P4-T6`: `Phase4RuntimeBridge.ts` coordinator, `main.ts` integration, and Phase 4 Gate 60-stage Rapier/Three.js zero-leak + 8-vehicle integration suite.

---

## 2. Verified Build, Test & Line-Count Metrics
- **`npm run typecheck`:** Exit `0` (strict TypeScript)
- **`npm test`:** **`92/92` passed** across 21 test suites (`3.63s`, `singleFork: true`; all 60 stages verified `0` Rapier/Three.js leaks)
- **`npm run build`:** **`~926 kB` gzipped initial boot** (`index.html` `0.59 kB`, `index.css` `2.61 kB`, `index.js` `39.89 kB`, `three` `121.90 kB`, `rapier` `761.10 kB`) + lazy Worlds 2–6 chunks (`1.11–1.34 kB` gzipped each) — well under `< 8 MB` initial boot cap.
- **Source Tree & Line Counts (ALL 47 `.ts` files strictly `< 250` lines, `8,516` total lines):**
  - `src/main.ts` (243 — **FROZEN**)
  - `src/core/EventBus.ts` (169)
  - `src/core/GameState.ts` (70)
  - `src/core/InputManager.ts` (199)
  - `src/core/Phase4RuntimeBridge.ts` (126)
  - `src/core/SaveManager.ts` (229 — **FROZEN**)
  - `src/core/StageRunner.ts` (244 — **FROZEN**)
  - `src/data/gameConfig.ts` (75)
  - `src/data/vehicleCatalog.ts` (179)
  - `src/data/world1Stages.ts` (187)
  - `src/data/worldRegistry.ts` (120)
  - `src/data/worlds/world2Rooftop.ts` (142)
  - `src/data/worlds/world3Harbor.ts` (151)
  - `src/data/worlds/world4Construction.ts` (148)
  - `src/data/worlds/world5Glacier.ts` (169)
  - `src/data/worlds/world6Volcano.ts` (172)
  - `src/physics/CargoStack.ts` (148)
  - `src/physics/PhysicsWorld.ts` (230 — **FROZEN**)
  - `src/physics/StageTrapsManager.ts` (241 — **FROZEN**)
  - `src/physics/TrapController.ts` (241 — **FROZEN**, legacy Stage 1 compatibility)
  - `src/physics/VehicleRig.ts` (231 — **FROZEN**)
  - `src/physics/WindAndSeesawTraps.ts` (239 — **FROZEN**)
  - `src/physics/traps/AirAndSurfaceTraps.ts` (229 — **FROZEN**)
  - `src/physics/traps/ExtendedTrapsController.ts` (100)
  - `src/physics/traps/HazardAndBreakableTraps.ts` (230 — **FROZEN**)
  - `src/systems/AudioEngine.ts` (249 — **FROZEN**)
  - `src/systems/DailyProgressStore.ts` (193)
  - `src/systems/DailySeed.ts` (188)
  - `src/systems/GarageStore.ts` (197)
  - `src/systems/GhostRaceController.ts` (169)
  - `src/systems/GhostRecorder.ts` (235 — **FROZEN**)
  - `src/systems/TrackCodec.ts` (189)
  - `src/systems/TrackStageAdapter.ts` (162)
  - `src/systems/VehicleTraitEngine.ts` (65)
  - `src/ui/GarageModal.ts` (231 — **FROZEN**)
  - `src/ui/HudOverlay.ts` (243 — **FROZEN**)
  - `src/ui/StageSelectModal.ts` (218)
  - `src/ui/TrackCodeModal.ts` (206)
  - `src/world/BiomeThemes.ts` (145)
  - `src/world/CameraRig.ts` (154)
  - `src/world/GarageTurntable.ts` (128)
  - `src/world/GhostVisual.ts` (87)
  - `src/world/SceneManager.ts` (89)
  - `src/world/TrackBuilder.ts` (247 — **FROZEN**)
  - `src/world/VehicleMeshFactory.ts` (209)
  - `src/world/VehicleModels.ts` (205)
  - `src/world/VFXManager.ts` (195)

---

## 3. Hard Constraints & Known Risks
- **Local Hardware Constraint:** Developer is on a **4 GB RAM laptop (~1 GB free)**. Never install Playwright, Puppeteer, Chromium, Blender, or Draco/KTX2 native binaries locally. Keep Vitest `singleFork: true`. Use procedural Three.js geometry and dynamic `import()` code splitting so initial boot stays `< 8 MB`.
- **Frozen Near-250 Files:** `AudioEngine.ts` (249), `TrackBuilder.ts` (247), `StageRunner.ts` (244), `HudOverlay.ts` (243), `main.ts` (243), `StageTrapsManager.ts` (241), `TrapController.ts` (241), `WindAndSeesawTraps.ts` (239), `GhostRecorder.ts` (235), `VehicleRig.ts` (231), `GarageModal.ts` (231), `PhysicsWorld.ts` (230), `HazardAndBreakableTraps.ts` (230), `AirAndSurfaceTraps.ts` (229), `SaveManager.ts` (229). Put Phase 5 systems into new modular files (`src/systems/SettingsStore.ts`, `src/ui/TrackCreatorModal.ts`, `src/systems/MirrorMode.ts`, `src/systems/PerfGuard.ts`, etc.) and wire through `Phase4RuntimeBridge.ts` or a dedicated Phase 5 bridge.
- **Active Bugs / Tech Debt:** None. `TrapController.ts` can optionally be retired later once `stage1Integration.test.ts` migrates to `StageTrapsManager`.

---

## 4. Phase 5 Scope (Next Up)
1. **`P5-T1` — Accessibility & Settings Store:** Reduced Shake, High-Contrast Trap Tells, Mirror Mode unlock/toggle, and Audio Mute persistence.
2. **`P5-T2` — Mirror Mode Runtime + Daily Streak Badges & Mastery Crowns:** 180/180 Stars -> Diamond Ghost Skin + Mirror Mode stage transform + streak badge progression.
3. **`P5-T3` — Lightweight 40-Piece Track Creator UI:** Drag/place bumps & traps, live `FE1-` export, and instant playtest.
4. **`P5-T4` — 60 FPS Performance Profiler / Draw-Call Guard + Phase 5 Gate End-to-End Integration Suite:** Automated frame-budget/draw-call guard and full Stage 1 -> Stage 60 + Daily + Custom Track integration verification.
