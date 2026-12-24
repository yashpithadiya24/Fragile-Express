import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { EventBus } from '../src/core/EventBus';
import { ExtendedTrapsController } from '../src/physics/traps/ExtendedTrapsController';

describe('ExtendedTrapsController (8 Phase 4 Traps)', () => {
  it('applies ac_updraft forceY inside zone and 0 outside', () => {
    const scene = new THREE.Scene();
    const bus = new EventBus();
    const ctrl = new ExtendedTrapsController(scene, bus, [{ type: 'ac_updraft', x: 30, width: 4, force: 11.0 }]);

    expect(ctrl.update(0.016, { x: 20, y: 1 }).forceY).toBe(0);
    expect(ctrl.update(0.016, { x: 30, y: 1 }).forceY).toBe(11.0);
    expect(ctrl.update(0.016, { x: 30, y: 9 }).forceY).toBe(0);
    ctrl.dispose();
  });

  it('triggers fake_finish once on crossing and re-arms after reset()', () => {
    const scene = new THREE.Scene();
    const bus = new EventBus();
    let triggeredEvents = 0;
    bus.on('TRAP_TRIGGERED', () => {
      triggeredEvents += 1;
    });

    const ctrl = new ExtendedTrapsController(scene, bus, [{ type: 'fake_finish', x: 50, width: 2.2, force: 13.0 }]);
    expect(ctrl.update(0.016, { x: 50, y: 0.9 }).impulseY).toBe(13.0);
    expect(ctrl.update(0.016, { x: 50, y: 0.9 }).impulseY).toBe(0);
    expect(triggeredEvents).toBe(1);

    ctrl.reset();
    expect(ctrl.update(0.016, { x: 50, y: 0.9 }).impulseY).toBe(13.0);
    expect(triggeredEvents).toBe(2);
    ctrl.dispose();
  });

  it('applies conveyor forceX and ice_patch frictionMult only when grounded', () => {
    const scene = new THREE.Scene();
    const bus = new EventBus();
    const ctrl = new ExtendedTrapsController(scene, bus, [
      { type: 'conveyor', x: 20, width: 6, beltSpeed: -7.5 },
      { type: 'ice_patch', x: 40, width: 6, frictionMult: 0.18 },
    ]);

    const convAir = ctrl.update(0.016, { x: 20, y: 1.5 }, false);
    expect(convAir.forceX).toBe(0);
    const convGround = ctrl.update(0.016, { x: 20, y: 0.5 }, true);
    expect(convGround.forceX).toBe(-7.5);

    const iceOutside = ctrl.update(0.016, { x: 30, y: 0.5 }, true);
    expect(iceOutside.frictionMult).toBe(1.0);
    const iceGround = ctrl.update(0.016, { x: 40, y: 0.5 }, true);
    expect(iceGround.frictionMult).toBe(0.18);
    ctrl.dispose();
  });

  it('cracks glass_panel on 1st touch, shatters on 2nd entry, and restores on reset()', () => {
    const scene = new THREE.Scene();
    const bus = new EventBus();
    const ctrl = new ExtendedTrapsController(scene, bus, [{ type: 'glass_panel', x: 25, width: 4.5, maxTouches: 1 }]);

    // Touch 1: cracks safely
    expect(ctrl.update(0.016, { x: 25, y: 0.5 }).cargoHit).toBe(false);
    // Still inside: no second entry yet
    expect(ctrl.update(0.016, { x: 25.5, y: 0.5 }).cargoHit).toBe(false);
    // Exit then re-enter: shatters
    expect(ctrl.update(0.016, { x: 32, y: 0.5 }).cargoHit).toBe(false);
    const shatter = ctrl.update(0.016, { x: 25, y: 0.5 });
    expect(shatter.cargoHit).toBe(true);
    expect(shatter.impulseY).toBe(-3.5);

    // Restores intact on reset
    ctrl.reset();
    expect(ctrl.update(0.016, { x: 25, y: 0.5 }).cargoHit).toBe(false);
    ctrl.dispose();
  });

  it('swings wrecking_ball with periodSec 2.4 and hits overlapping vehicle', () => {
    const scene = new THREE.Scene();
    const bus = new EventBus();
    const ctrl = new ExtendedTrapsController(scene, bus, [{ type: 'wrecking_ball', x: 30, periodSec: 2.4 }]);

    // At t=0.6s (quarter period), sin(pi/2)=1 -> angle=0.85 rad -> bx = 30 + sin(0.85)*3.8 ≈ 32.85, by = 5.6 - cos(0.85)*3.8 ≈ 3.09
    ctrl.update(0.58, { x: 10, y: 0 });
    const angle = Math.sin(((0.58 + 0.02) * 2 * Math.PI) / 2.4) * 0.85;
    const bx = 30 + Math.sin(angle) * 3.8;
    const by = 5.6 - Math.cos(angle) * 3.8;

    const hit = ctrl.update(0.02, { x: bx, y: by - 1.3 });
    expect(hit.cargoHit).toBe(true);
    expect(hit.cargoTorque).not.toBe(0);
    ctrl.dispose();
  });

  it('triggers falling_icicle shake, drop impact, and reset()', () => {
    const scene = new THREE.Scene();
    const bus = new EventBus();
    const ctrl = new ExtendedTrapsController(scene, bus, [{ type: 'falling_icicle', x: 40, tellDelaySec: 0.6 }]);

    // Far away: remains idle even after time passes
    expect(ctrl.update(1.0, { x: 10, y: 0 }).cargoHit).toBe(false);

    // Approach within 9m ahead -> starts shaking for 0.6s
    expect(ctrl.update(0.1, { x: 35, y: 0 }).cargoHit).toBe(false);
    expect(ctrl.update(0.55, { x: 40, y: 0 }).cargoHit).toBe(false);

    // Crosses tellDelaySec (0.6s) and falls down toward groundY=0
    let hitObserved = false;
    for (let i = 0; i < 40; i += 1) {
      const fx = ctrl.update(0.03, { x: 40, y: 0.5 });
      if (fx.cargoHit) hitObserved = true;
    }
    expect(hitObserved).toBe(true);

    // Reset restores overhead idle state
    ctrl.reset();
    expect(ctrl.update(0.1, { x: 35, y: 0 }).cargoHit).toBe(false);
    ctrl.dispose();
  });

  it('cycles lava_geyser through quiet/telegraph phases and hits during eruption', () => {
    const scene = new THREE.Scene();
    const bus = new EventBus();
    const ctrl = new ExtendedTrapsController(scene, bus, [{ type: 'lava_geyser', x: 50, width: 2.6, periodSec: 3.0 }]);

    // Quiet (0.5s) & telegraph (1.7s) remain safe
    expect(ctrl.update(0.5, { x: 50, y: 0.5 }).cargoHit).toBe(false);
    expect(ctrl.update(1.2, { x: 50, y: 0.5 }).cargoHit).toBe(false);

    // Eruption window (t = 2.3s in 3.0s cycle)
    const erupt = ctrl.update(0.6, { x: 50, y: 0.5 });
    expect(erupt.cargoHit).toBe(true);
    expect(erupt.impulseY).toBe(12.5);
    ctrl.dispose();
  });

  it('adds trap groups to Three.js scene and disposes 100% of them cleanly', () => {
    const scene = new THREE.Scene();
    const bus = new EventBus();
    const ctrl = new ExtendedTrapsController(scene, bus, [
      { type: 'ac_updraft', x: 20 },
      { type: 'fake_finish', x: 30 },
      { type: 'conveyor', x: 40 },
      { type: 'ice_patch', x: 50 },
      { type: 'glass_panel', x: 60 },
      { type: 'wrecking_ball', x: 70 },
      { type: 'falling_icicle', x: 80 },
      { type: 'lava_geyser', x: 90 },
    ]);

    expect(ctrl.getTrapCount()).toBe(8);
    expect(scene.children.length).toBe(2);

    ctrl.dispose();
    expect(scene.children.length).toBe(0);
    // Idempotent second dispose
    ctrl.dispose();
    expect(scene.children.length).toBe(0);
  });
});
