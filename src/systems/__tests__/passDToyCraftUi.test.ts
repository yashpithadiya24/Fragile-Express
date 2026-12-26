import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { ToyCraftHudSkin } from '../../ui/ToyCraftHudSkin';
import { buildWorkshopStudio } from '../../world/GarageTurntable';
import { SkyAndClouds } from '../../world/SkyAndClouds';

function createFakeHudDom() {
  const created: Array<{ className: string; innerHTML: string; attrs: Record<string, string>; removed: boolean }> = [];
  const makeNode = (cls = '') => {
    const attrs: Record<string, string> = {};
    const node: any = {
      className: cls,
      innerHTML: '',
      firstChild: { nodeType: 3 },
      classList: {
        set: new Set<string>(),
        add(c: string) { this.set.add(c); },
        remove(c: string) { this.set.delete(c); },
        contains(c: string) { return this.set.has(c); },
      },
      children: [] as any[],
      setAttribute(k: string, v: string) { attrs[k] = v; },
      getAttribute(k: string) { return attrs[k]; },
      insertBefore(el: any, ref: any) {
        const idx = node.children.indexOf(ref);
        if (idx >= 0) node.children.splice(idx, 0, el);
        else node.children.unshift(el);
        return el;
      },
      appendChild(el: any) { node.children.push(el); return el; },
      remove() { node.removed = true; },
      attrs,
      removed: false,
    };
    return node;
  };

  const status = makeNode('hud-status');
  const timer = makeNode('hud-timer');
  status.appendChild(timer);
  const track = makeNode('hud-progress-track');
  const brake = makeNode('pedal-brake');
  const gas = makeNode('pedal-gas');

  const body = makeNode('body');
  const selectorMap: Record<string, any> = {
    '.hud-status': status,
    '[data-role="timer"]': timer,
    '.hud-progress-track': track,
    '[data-role="brake"]': brake,
    '[data-role="gas"]': gas,
  };

  const root: any = {
    querySelector: (sel: string) => selectorMap[sel] ?? null,
    querySelectorAll: (sel: string) => (sel === '[data-fe-toycraft]' ? created.filter((c) => !c.removed) : []),
  };
  status.querySelector = (sel: string) => {
    if (sel === '[data-role="timer"]') return timer;
    return created.find((c) => !c.removed && sel.includes(c.attrs['data-fe-toycraft'])) ?? null;
  };
  track.querySelector = (sel: string) => created.find((c) => !c.removed && sel.includes(c.attrs['data-fe-toycraft'])) ?? null;
  brake.querySelector = (sel: string) => created.find((c) => !c.removed && sel.includes(c.attrs['data-fe-toycraft'])) ?? null;
  gas.querySelector = (sel: string) => created.find((c) => !c.removed && sel.includes(c.attrs['data-fe-toycraft'])) ?? null;

  const doc: any = {
    body,
    createElement: () => {
      const node = makeNode();
      created.push(node);
      return node;
    },
  };
  return { root, body, created, doc, status, track, brake, gas };
}

describe('Phase 5.5 Pass D Toy-Craft HUD, Garage Studio & Cloud Polish', () => {
  it('ToyCraftHudSkin applies and disposes safely in Node (no DOM) and in a mocked DOM', () => {
    const skinNoDom = new ToyCraftHudSkin();
    expect(() => skinNoDom.apply()).not.toThrow();
    expect(() => skinNoDom.dispose()).not.toThrow();

    const prevDoc = (globalThis as { document?: Document }).document;
    const fake = createFakeHudDom();
    (globalThis as { document?: unknown }).document = fake.doc;
    try {
      const skin = new ToyCraftHudSkin(fake.root as HTMLElement);
      skin.apply();
      skin.apply(); // idempotent check
      expect(fake.body.classList.contains('fe-toycraft-hud')).toBe(true);
      expect(fake.created).toHaveLength(4);
      expect(fake.brake.children[0].innerHTML).toContain('<svg');
      expect(fake.gas.children[0].innerHTML).toContain('<svg');

      skin.dispose();
      expect(fake.body.classList.contains('fe-toycraft-hud')).toBe(false);
      expect(fake.created.every((c) => c.removed)).toBe(true);
    } finally {
      (globalThis as { document?: Document }).document = prevDoc;
    }
  });

  it('buildWorkshopStudio constructs sunlit turntable + corner workshop props (< 10 meshes) and disposes cleanly', () => {
    const studio = buildWorkshopStudio();
    let meshCount = 0;
    studio.group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) meshCount += 1;
    });
    expect(meshCount).toBe(9);
    expect(meshCount).toBeLessThan(10);
    expect(() => studio.dispose()).not.toThrow();
  });

  it('SkyAndClouds applies bright sunlit emissive lift on clouds', () => {
    const sky = new SkyAndClouds('canyon');
    const cloudMesh = sky.getGroup().children.find((c) => c instanceof THREE.InstancedMesh) as THREE.InstancedMesh;
    const cloudMat = cloudMesh.material as THREE.MeshLambertMaterial;
    expect(cloudMat.emissive.getHex()).toBe(0xdbeafe);
    expect(cloudMat.emissiveIntensity).toBeGreaterThan(0);
    sky.dispose();
  });
});
