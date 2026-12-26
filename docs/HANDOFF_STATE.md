# Fragile Express — Engineering Handoff State

**Last Updated:** 2026-12-26
**Completed Phases:** Phase 0 (Blueprint), Phase 1 (Core 3D Engine & Physics), Phase 2 (World 1 Vertical Slice), Phase 3 (Ghost Racing, Daily Seeded Delivery & `FE1-` Track Codes), Phase 4 (Worlds 2–6 / Stages 11–60, 12 Troll Traps, 8 Vehicles, 3D Garage Turntable), Phase 5 (Accessibility Settings, Mirror Mode, Mastery Crowns, 40-Piece Track Creator, PerfGuard & Phase5RuntimeBridge), Phase 5.5 (Toy-Craft Visual, UI, Audio/HUD Polish & Physics Feel Overhaul)
**Next Phase & Ticket:** **Phase 6 — `P6-T1`** (Portal SDK Integration — `PlatformBridge`, Poki SDK v2, CrazyGames SDK v3, YouTube Playables SDK, Cloud Save sync & ad-cooldown compliance)

---

## 1. Completed Tickets
- **Phase 1 (5/5 + Polish):** Core Three.js + Rapier3D (`@dimforge/rapier3d-compat`, `1/120s` step, 2.5D Z-lock) + Vitest `singleFork: true`, `CameraRig`, `InputManager`, `HudOverlay`, `VehicleRig`, `CargoStack`, `TrackBuilder`, `VFXManager`, Stage 1 bridge & spring traps.
- **Phase 2 (5/5):** Procedural Web Audio (`AudioEngine.ts`), World 1 declarative stages (`w1-s1`..`w1-s10`), `WindAndSeesawTraps`, `StageTrapsManager`, `SaveManager`, `StageRunner`, `StageSelectModal`, and 10-stage zero-leak suite.
- **Phase 3 (5/5 + Polish):** `GhostRecorder`, `GhostVisual`, `GhostRaceController`, `FE1-` `TrackCodec` + `TrackStageAdapter`, UTC `DailySeed` + `DailyProgressStore`, `TrackCodeModal`, and custom stage integration tests.
- **Phase 4 (6/6):** Lazy-loaded Worlds 2–6 (`w2-s1`..`w6-s10`, 60 total campaign stages), `BiomeThemes`, 8 extended traps (`src/physics/traps/`), 8 unlockable vehicles (`vehicleCatalog`, `VehicleTraitEngine`, `VehicleModels`), `GarageStore`, `GarageTurntable`, `GarageModal`, and `Phase4RuntimeBridge`.
- **Phase 5 (4/4):**
  - `P5-T1`: `SettingsStore` (`fragile_express_settings_v1`, Safari-safe `try/catch`), `HighContrastTellManager` (`WeakMap` non-invasive emissive boost), `CameraRig` shake attenuation, WCAG AAA `SettingsModal`, and `settingsStore.test.ts`.
  - `P5-T2`: Deterministic `MirrorMode` (`:mirror` course reflection + force sign flip), `MasteryTracker` (6 World Crowns, Grand Mastery `180/180` -> Mirror Mode + Diamond Ghost unlock, 6 Daily Streak Badge tiers), `GhostVisual` `'diamond'` skin, and `mirrorAndMastery.test.ts`.
  - `P5-T3`: `TrackCreatorModel` (40-piece / 20-bump schema limits, 25-unit snap, 3 presets, live `FE1-` encode/decode) + zero-WebGL pointer-draggable `TrackCreatorModal` + `trackCreator.test.ts`.
  - `P5-T4`: Zero-allocation `PerfGuard` (60-frame `Float32Array` ring buffer, DPR step-down/recovery, `< 60` draw-call budget), `SceneManager` pixel ratio/draw-call hooks, `Phase5RuntimeBridge`, `StageSelectModal` Creator/Settings/Mastery controls, and `phase5Gate.test.ts`.
- **Phase 5.5 Toy-Craft Overhaul (5/5 — Passes A, A2, B, C, D, E):**
  - **Pass A & A2 (Game Feel & Garage Unlock Sync):** Fixed live `GarageModal` / `GarageStore` unlock state synchronization (`stage_locked` / `purchasable` / `owned`), added `DrivingFeelConfig` (`throttle`/`brake` input smoothing, wheelie launch torque, `1.22x` air pitch response, `0.38x` level-landing shock cushion, `0.22s` wobble-save grace window), `CargoStack.getDangerRatio()` + `CLOSE_CALL` detection, zero-extra-draw-call `VFXManager` tire dust & landing bursts, and `ComicPopupOverlay` (`BOING!!`, `CRASH!`, `CLOSE CALL!`).
  - **Pass B & C (Sunlit Toy-Craft World, Hero Vehicles & Ghost):** `SkyAndClouds` (`SKY_DOME_RADIUS = 140 < camera.far = 320`, low-poly cloud layer at `y = 8.85..15.15`, sunlit `0xdbeafe` emissive lift), `BiomeScenery` sculpted flat-shaded landmarks for all 6 biomes, `WorldVisualEnhancer` (legacy mesa hiding, biome road deck tinting, road curbs, bridge rope handrails, animated water foam, caution-stripe spring trim), `RiderAndCargoFactory` (courier rider, coiled spring mount, themed cargo for all 8 vehicles), upgraded `VehicleModels`/`VehicleMeshFactory`, and scooter+rider+streaks `GhostVisual`.
  - **Pass D (Toy-Craft HUD & Sunlit Workshop Garage):** Non-invasive `ToyCraftHudSkin` (SVG pedal plates, stopwatch, checkered finish flag), 9-mesh sunlit showroom `GarageTurntable` (`#f3dfc8` studio, beveled turntable, corner workbench & crates), and warm parchment `#FFFBEB` / tactile beveled CTA button styling in `src/styles.css`.
  - **Pass E (World 1–2 Pacing & Caution Trim):** Varied rolling elevation curves, jump gaps, and calibrated par times across `w1-s2`..`w1-s10` and `w2-s1`..`w2-s10`, plus `WorldVisualEnhancer` yellow/black caution-stripe spring hazard trim (`1` `InstancedMesh` draw call).

---

## 2. Verified Build, Test & Line-Count Metrics
- **`npm run typecheck`:** Exit `0` (`tsc --noEmit`)
- **`npm test`:** **`130/130` passed** across **29 test suites** (`vitest run`, `singleFork: true`; includes 60-stage integrity, Mirrored Stage 60, Daily track, 40-piece Custom Track Rapier zero-leak, Garage unlock sync, driving physics, world visuals, hero vehicles, and Toy-Craft HUD checks)
- **`npm run build`:** **`949.63 kB` (~`0.93 MiB`) gzipped initial boot** (`dist/index.html` `0.59 kB`, `index.css` `3.64 kB`, `index.js` `61.53 kB`, `three` `122.77 kB`, `rapier` `761.10 kB`) + lazy Worlds 2–6 chunks (`1.11–1.34 kB` gzipped each) — well below the `< 1.05 MB` Phase 5.5 target
- **Source Tree Line Audit (ALL 71 `.ts` files in `src/` strictly `< 250` lines; `12,878` total lines):**
  - Strictly Frozen Files (13 untouched files — DO NOT EDIT):
    - `src/systems/AudioEngine.ts` (249)
    - `src/world/TrackBuilder.ts` (247)
    - `src/core/StageRunner.ts` (244)
    - `src/ui/HudOverlay.ts` (243)
    - `src/main.ts` (243)
    - `src/physics/StageTrapsManager.ts` (241)
    - `src/physics/TrapController.ts` (241)
    - `src/physics/WindAndSeesawTraps.ts` (239)
    - `src/systems/GhostRecorder.ts` (235)
    - `src/physics/PhysicsWorld.ts` (230)
    - `src/physics/traps/HazardAndBreakableTraps.ts` (230)
    - `src/physics/traps/AirAndSurfaceTraps.ts` (229)
    - `src/core/SaveManager.ts` (229)
  - Other Near-250 Files (keep `< 250`):
    - `src/physics/VehicleRig.ts` (242), `src/ui/GarageModal.ts` (242), `src/world/WorldVisualEnhancer.ts` (242), `src/world/VehicleMeshFactory.ts` (241), `src/core/Phase5RuntimeBridge.ts` (228), `src/ui/StageSelectModal.ts` (227), `src/systems/GarageStore.ts` (220), `src/ui/TrackCreatorModal.ts` (219), `src/world/VFXManager.ts` (219), `src/physics/CargoStack.ts` (216), `src/world/RiderAndCargoFactory.ts` (214), `src/world/VehicleModels.ts` (213), `src/data/world1Stages.ts` (209), `src/world/BiomeScenery.ts` (209), `src/ui/TrackCodeModal.ts` (206)

---

## 3. Hard Constraints & Known Risks
- **Local Hardware Constraint:** Developer is on a **4 GB RAM laptop (~1 GB free)**. Never install Playwright, Puppeteer, Chromium, Blender, or native binaries locally. Keep Vitest `singleFork: true` and `npm run build` initial gzipped boot `< 1.05 MB` (hard ceiling `< 8 MB`).
- **Frozen File Discipline:** Route all Phase 6 portal hooks, save adapters, lifecycle pause/mute events, and ad-cooldown triggers through new modular files wired via `Phase5RuntimeBridge.ts` / `EventBus.ts` rather than editing any of the 13 strictly frozen files.
- **Safety Invariants:** Wrap all `localStorage` and portal SDK calls in defensive `try/catch` with graceful offline/web-standalone fallback so headless Node tests and iframe sandboxes never throw.

---

## 4. Phase 6 Scope (`P6-T1` Next Up)
1. **Portal SDK Integration (`PlatformBridge`):** Unified runtime abstraction detecting and bridging **Poki SDK v2**, **CrazyGames SDK v3**, and **YouTube Playables SDK** alongside standalone web fallback.
2. **Lifecycle & Audio Sync:** Hook gameplay start/stop, loading-ready, stage-complete happy-time signals, and portal-forced mute/pause events through `EventBus` / `Phase5RuntimeBridge`.
3. **Cloud Save Sync:** Bidirectional merge/sync helpers wrapping local save data (`SaveManager`, `GarageStore`, `SettingsStore`, `DailyProgressStore`) with portal cloud storage APIs when available.
4. **Ad-Cooldown Compliance:** Rewarded-ad / mid-roll cooldown gate respecting portal rules (never interrupting active gameplay or exceeding frequency caps) plus comprehensive mocked unit/integration tests for all 3 SDK adapters.
