# 04 — Art, Audio & UI Direction Bible

## 1. Visual Direction: "Sunlit Toy-Craft 3D"
Inspired by the crisp daylight readability of *Drive Mad*, *PolyTrack*, and *Overcooked*:
- **Geometry:** Low-poly faceted meshes (`150–600 tris` per vehicle, `20–80 tris` per prop) with beveled silhouettes so objects read instantly at 360px mobile portrait width.
- **Shading:** Flat/stylized Lambert-Toon lighting with warm directional sunlight, crisp soft blob shadows under tires (critical for jump depth perception!), and zero muddy dark corridors.
- **Color Palette Tokens:**
  - Sky Horizon: `#38BDF8` → `#FEF3C7` (Canyon), `#0284C7` → `#BAE6FD` (Rooftop), `#0EA5E9` → `#E0F2FE` (Harbor)
  - Primary Hero Yellow (Tea Moped): `#FACC15` | Hero Red (Fireworks Van): `#EF4444` | Hero Cyan (Aquarium): `#06B6D4`
  - Ghost Silhouette: `#22D3EE` (42% opacity + additive Fresnel rim glow)
  - Hazard / Troll Accent: `#F59E0B` & `#111827` caution stripes
  - UI Surface: `rgba(24, 33, 52, 0.88)` with `#F8FAFC` text (WCAG AAA contrast)

## 2. Camera Rig & Responsive Safe Zones
- **Camera Angle:** Side-3/4 perspective (`FOV 38°`, slight `12°` yaw and `10°` pitch) so players see both the side profile for stunt precision AND 3D bridge depth/shadows.
- **Look-Ahead:** Shifts `25%` ahead of velocity vector; zooms out smoothly by `15%` when airborne or moving at max speed.
- **Dual-Orientation HUD:**
  - **16:9 Desktop:** Top-left timer + cargo hearts; top-center slim progress bar with cyan ghost dot; top-right quick icons (`R`, Garage, Code, Mute); bottom corners clean pedals (optional hide on keyboard use).
  - **9:16 Mobile Portrait:** Camera automatically pulls back `1.35×` so upcoming traps stay visible; bottom `18%` reserved exclusively for ergonomic thumb-sized **BRAKE** and **GAS** pedals with zero banner overlap.

## 3. Procedural Web Audio & Tactile Juice Matrix
| Event | Procedural Web Audio Spec | Visual Juice |
| :--- | :--- | :--- |
| **Engine Idle / Rev** | Low-pass sawtooth oscillator pitched dynamically to wheel RPM | Tiny exhaust dust puffs |
| **Plank Creak / Drop** | Short filtered noise burst + descending 240Hz → 85Hz wood snap | Plank flashes amber, tilts, splashes into water |
| **Spring Trap Launch** | Dual-oscillator upward chirp (180Hz → 680Hz) | Coil stretch animation + `"BOING!!"` popup + sparks |
| **Cargo Shatter** | High-frequency metallic/porcelain FM chime + noise burst | **55ms hitstop** + 10px camera shake + 18 3D shards |
| **3-Star Finish** | Bright C-major arpeggio (523, 659, 784, 1046 Hz) | 40-piece confetti burst + slow-mo victory pose |
