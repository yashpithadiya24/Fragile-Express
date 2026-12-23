# Fragile Express — Master Production Blueprint & Playable Prototype

**Genre:** Stylized 3D Physics Stunt Delivery + Troll Surprises + Async Ghost Racing & Shareable Track Codes  
**Target Platforms:** Poki, CrazyGames, YouTube Playables (Portrait & Landscape), Discord Activities  
**Target Initial Bundle:** < 8 MB (Hard Ceiling: < 15 MB) | **Target First-Frame Load:** < 3.5s  
**Date Locked:** December 2026

## Package Contents
- `prototype/fragile_express_prototype.html` — Playable zero-dependency HTML5 Canvas vertical-slice prototype (3 vehicles, 5 handcrafted levels, Daily Seeded Delivery, live ghost racing, and `FE1-` Track Code import/export). Open directly in any modern browser.
- `docs/01_GAME_DESIGN_DOCUMENT.md` — Finalized end-to-end GDD covering Early, Mid, Late, and Endgame progression (6 Worlds / 60 levels, 8 vehicles, 12 troll traps, Daily League, Track Creator).
- `docs/02_TECHNICAL_ARCHITECTURE.md` — Locked tech stack (**TypeScript + Vite + Three.js + Rapier3D WASM**), strict `< 250 lines/file` EventBus modular architecture, `< 8 MB` Draco/KTX2 asset budget, fixed-timestep physics, cloud save sync, and binary ghost encoding.
- `docs/03_MONETIZATION_AND_PORTAL_STRATEGY.md` — Poki, CrazyGames, YouTube Playables, and Discord certification specs, dynamic rewarded-ad economy, 3-minute interstitial pacing, and soft-launch KPI gates.
- `docs/04_ART_AUDIO_AND_UI_BIBLE.md` — Toy-craft 3D visual direction, hex color tokens, camera rig, responsive 16:9 & 9:16 portrait HUD safe zones, and procedural Web Audio Foley table.
- `docs/05_PRODUCTION_ROADMAP.md` — Phase 0 through Phase 7 execution plan, automated verification gates, and a ready-to-paste **Phase 1 Kickoff Prompt** for your fresh development chat.
- `schemas/vehicles_and_traps.json` — Machine-readable vehicle physics and trap configs.
- `schemas/track_code_v1.schema.json` — JSON Schema for `FE1-` shareable track codes.
- `concept_art/` — 3 high-resolution 16:9 look-dev mockups (Canyon Bridge Gameplay, Rooftop Troll Trap, Garage Showcase).

## How to Start Phase 1 in a Fresh Chat
1. Unzip this archive into your project workspace.
2. Open `prototype/fragile_express_prototype.html` in Chrome/Edge to verify core feel and controls.
3. Upload or reference `docs/01_GAME_DESIGN_DOCUMENT.md`, `docs/02_TECHNICAL_ARCHITECTURE.md`, and `docs/05_PRODUCTION_ROADMAP.md` in a fresh chat and paste the **Phase 1 Kickoff Prompt** from Section 4 of `05_PRODUCTION_ROADMAP.md`.
