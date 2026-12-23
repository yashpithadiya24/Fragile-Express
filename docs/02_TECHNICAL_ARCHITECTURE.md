# 02 — Technical Architecture & Engineering Specification

## 1. Locked Tech Stack Decision
We lock **TypeScript + Vite + Three.js (r170+) + Rapier3D WASM (`@dimforge/rapier3d-compat`)** as the primary production stack for Fragile Express.

| Criterion | Three.js + Rapier3D WASM (LOCKED) | Godot 4.7 Web (Alternative) |
| :--- | :--- | :--- |
| **Initial Load Bundle** | **2.8–6.5 MB** gzipped (Draco + KTX2) → **75–82% C2P** | 14–22 MB WASM blob → 60–65% C2P |
| **YouTube Playables (<15 MiB / <5s)** | Native fit; passes without stripping engine | High risk on <5s interactive & iOS 512 MB heap |
| **Portrait + Landscape Dynamic UI** | Effortless HTML/CSS HUD overlay + responsive canvas | Extra anchor/viewport scaling work |
| **Portal SDK Integration** | Direct JS bindings for Poki, CrazyGames, YT, Discord | Requires JS bridge wrappers |

*Note: If you later want a native Steam/iOS port, the TypeScript core wraps cleanly in Capacitor/Electron, or track/vehicle JSON schemas port 1:1 to Godot.*

---

## 2. Modular File Architecture (Strict `< 250 Lines/File` + EventBus)
Every source file MUST stay strictly under **250 lines** and communicate across domains via a typed `EventBus` (zero circular imports):

```text
src/
├── main.ts                     # Bootstrap, RAF loop, fixed-timestep dt clamp
├── core/
│   ├── EventBus.ts             # Typed pub/sub (CARGO_HIT, TRAP_TRIGGER, RUN_WIN, etc.)
│   ├── GameState.ts            # Finite state machine (BOOT, READY, PLAY, WIN, FAIL, GARAGE)
│   ├── InputManager.ts         # Unified Keyboard (A/D, Arrows, R) + Touch Pedals
│   └── SaveManager.ts          # localStorage + Poki/CrazyGames Cloud Save sync
├── physics/
│   ├── PhysicsWorld.ts         # Rapier3D init, fixed 120Hz step, dt <= 0.05s clamp
│   ├── VehicleRig.ts           # 2-wheel raycast suspension + pitch torque controller
│   ├── CargoStack.ts           # Articulated spring-damper fragile cargo solver
│   └── TrapController.ts       # Bridge, spring, wind, seesaw, conveyor triggers
├── world/
│   ├── SceneManager.ts         # Three.js renderer, lighting, shadow map, DPR cap (<=2)
│   ├── CameraRig.ts            # Smooth look-ahead side-3/4 camera + hitstop shake
│   ├── TrackBuilder.ts         # Instanced low-poly terrain, bridges & biome props
│   └── BiomeThemes.ts          # 6 world lighting/fog/skybox presets
├── systems/
│   ├── GhostRecorder.ts        # Delta-compressed 12.5Hz ghost recording & playback
│   ├── TrackCodec.ts           # FE1- Base64 encode/decode + schema validator
│   ├── DailySeed.ts            # Mulberry32 UTC YYYY-MM-DD deterministic generator
│   ├── AudioEngine.ts          # Web Audio procedural engine purr + Foley synth
│   └── VFXManager.ts           # Instanced shatter debris, dust, sparks & confetti
├── platform/
│   ├── PlatformBridge.ts       # Unified adapter interface (ads, cloud save, gameplayStart)
│   ├── PokiAdapter.ts          # Poki SDK v2 integration
│   ├── CrazyGamesAdapter.ts    # CrazyGames SDK v3 integration
│   └── YouTubeAdapter.ts       # YouTube Playables SDK integration
└── ui/
    ├── HudOverlay.ts           # Timer, cargo hearts, progress bar, ghost dot
    ├── GarageModal.ts          # 3D turntable vehicle select & upgrades
    ├── TrackCodeModal.ts       # Import/export/random seed UI
    └── EndRunModal.ts          # Stars, time, ghost diff, rewarded retry & emoji share
```

---

## 3. Performance, Load-Time & Browser Safety Budgets
- **Initial Payload Budget (< 8 MB total before `gameReady`):**
  - Core JS + Three.js tree-shaken + Rapier3D WASM: **~1.9 MB** gzipped
  - World 1 + Starter Vehicle Draco-compressed GLBs: **~1.4 MB**
  - Basis/KTX2 shared palette textures (vertex-color + 256px trim sheets): **~0.6 MB**
  - Procedural Web Audio (zero MP3 bloat on initial load): **~0.05 MB**
  - **Total Initial Boot:** **~3.95 MB** (lazy-load Worlds 2–6 and Vehicles 2–8 in background!).
- **144Hz & Background-Tab Protection:**
  - Clamp raw `deltaTime` to `Math.min(0.05, rawDt)` and step physics in a fixed `1/120s` accumulator.
  - Listen to `visibilitychange` to auto-pause physics & mute audio when tab loses focus.
- **Mobile Safari & Iframe Resilience:**
  - Unlock `AudioContext.resume()` on the first `pointerdown` or `keydown`.
  - Wrap all `localStorage` calls in `try/catch` and mirror progress to portal Cloud Save APIs so Safari's 7-day iframe purge never wipes unlocked vehicles.
  - Cap `devicePixelRatio` at `Math.min(window.devicePixelRatio, 2)` and use `InstancedMesh` for planks, crates, and particles (< 60 draw calls/frame, stable 60 FPS on Intel UHD Chromebooks).

---

## 4. Ghost Encoding & Track Code v1 Spec
- **Ghost Binary Format:** Sample `[x, y, pitchAngle]` at `12.5 Hz` (every 80ms). Store as `Int16Array` quantized deltas (15s run = ~188 frames × 6 bytes = **1.1 KB** per ghost—tiny enough for `localStorage`, Cloud Save, and URL hash sharing).
- **Track Code (`FE1-...`):** JSON object minified → UTF-8 → Base64 URL-safe string prefixed with `FE1-`. Max 40 track modules, validated strictly against `schemas/track_code_v1.schema.json` before instantiation to prevent malformed/crash codes.

### Low-RAM Local Dev & Cloud Offload Policy
- **4 GB RAM Hardware Constraint:** Local development runs on a 4 GB RAM laptop (~1 GB free RAM). Never install Playwright, Puppeteer, Chromium, Draco, or KTX2 native/headless binaries locally.
- **Single-Worker Low-Memory Tests:** Vitest is locked to single-worker mode (`pool: 'forks'`, `singleFork: true`) and physics tests must always call `dispose()` in teardown; use `NODE_OPTIONS=--max-old-space-size=512` when needed.
- **Lightweight Procedural Phase 1–3 Geometry:** Phases 1–3 rely on procedural Three.js geometry and `InstancedMesh` rather than heavy local GLB/texture pipelines.
- **Cloud Offload for Heavy Tooling:** Heavy asset compression (Draco/KTX2) and automated multi-viewport browser QA are offloaded to GitHub Codespaces / CI.
