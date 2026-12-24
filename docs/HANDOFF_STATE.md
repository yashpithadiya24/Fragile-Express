# Fragile Express — Engineering Handoff State

**Last Updated:** 2026-12-24
**Completed Phases:** Phase 0 (Blueprint), Phase 1 (Core 3D Engine & Physics), Phase 2 (World 1 Vertical Slice)
**Next Phase & Ticket:** **Phase 3 — `P3-T1`** (Ghost Racing, Daily Seeded Delivery & `FE1-` Track Codes)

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

---

## 2. Verified Build, Test & Line-Count Metrics
- **`npm run typecheck`:** Exit `0` (strict TypeScript)
- **`npm test`:** **`42/42` passed** across 10 test suites (`2.33s`, `singleFork: true`)
- **`npm run build`:** **`~903 kB` gzipped total** (`index.html` `0.39 kB`, `index.css` `1.98 kB`, `index.js` `20.36 kB`, `three` `119.05 kB`, `rapier` `761.10 kB`) — well under `< 8 MB` initial boot cap.
- **Source Tree & Line Counts (ALL strictly `< 250` lines):**
  - `src/main.ts` (154)
  - `src/core/EventBus.ts` (153)
  - `src/core/GameState.ts` (70)
  - `src/core/InputManager.ts` (193)
  - `src/core/SaveManager.ts` (178)
  - `src/core/StageRunner.ts` (224)
  - `src/data/gameConfig.ts` (75)
  - `src/data/world1Stages.ts` (178)
  - `src/physics/CargoStack.ts` (148)
  - `src/physics/PhysicsWorld.ts` (230 — **FROZEN**)
  - `src/physics/StageTrapsManager.ts` (241 — **FROZEN**)
  - `src/physics/TrapController.ts` (241 — **FROZEN**, legacy Stage 1 compatibility)
  - `src/physics/VehicleRig.ts` (231 — **FROZEN**)
  - `src/physics/WindAndSeesawTraps.ts` (239 — **FROZEN**)
  - `src/systems/AudioEngine.ts` (249 — **FROZEN**)
  - `src/ui/HudOverlay.ts` (236 — **NEAR CAP, avoid adding lines**)
  - `src/ui/StageSelectModal.ts` (149)
  - `src/world/CameraRig.ts` (154)
  - `src/world/SceneManager.ts` (89)
  - `src/world/TrackBuilder.ts` (247 — **FROZEN**)
  - `src/world/VehicleMeshFactory.ts` (209)
  - `src/world/VFXManager.ts` (195)

---

## 3. Hard Constraints & Known Risks
- **Local Hardware Constraint:** Developer is on a **4 GB RAM laptop (~1 GB free)**. Never install Playwright, Puppeteer, Chromium, Blender, or Draco/KTX2 native binaries locally. Keep Vitest `singleFork: true`. Use procedural Three.js geometry for Phases 1–3; offload heavy compression/browser QA to GitHub Codespaces in Phases 4–6.
- **Frozen Near-250 Files:** `AudioEngine.ts` (249), `TrackBuilder.ts` (247), `StageTrapsManager.ts` (241), `TrapController.ts` (241), `WindAndSeesawTraps.ts` (239), `HudOverlay.ts` (236), `VehicleRig.ts` (231), `PhysicsWorld.ts` (230). Put all Phase 3 features into new modular files (`src/systems/GhostRecorder.ts`, `src/world/GhostVisual.ts`, `src/systems/TrackCodec.ts`, `src/systems/DailySeed.ts`, `src/ui/TrackCodeModal.ts`).
- **Active Bugs / Tech Debt:** None. `TrapController.ts` can optionally be retired later once `stage1Integration.test.ts` migrates to `StageTrapsManager`.

---

## 4. Phase 3 Scope (Next Up)
1. `P3-T1`: `GhostRecorder.ts` (12.5Hz quantized `Int16Array` delta binary recording/playback + `SaveManager` ghost persistence).
2. `P3-T2`: Cyan Ghost 3D Fresnel/translucent silhouette (`GhostVisual.ts`) + live HUD cyan ghost dot sync + Par Ghost fallback.
3. `P3-T3`: `TrackCodec.ts` (`FE1-` URL-safe Base64 encode/decode + strict `track_code_v1.schema.json` validator) + round-trip tests.
4. `P3-T4`: `DailySeed.ts` (Mulberry32 UTC `YYYY-MM-DD` deterministic generator + 3 ranked attempts + spoiler-free emoji summary copy).
5. `P3-T5`: `TrackCodeModal.ts` (Import/Export/Daily Seed UI) + Phase 3 Gate playtest & integration tests.
